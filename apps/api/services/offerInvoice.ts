import type { Request } from "express";
import type { RowDataPacket } from "mysql2/promise";
import { insertInvoiceWithNextNumber } from "../helper/invoiceNumber";
import type { InvoiceLineIF } from "../helper/invoiceLines";
import { TransactionRefusal, withTransaction } from "../helper/transaction";
import { customerCopySql } from "../helpers/billedCustomer";
import { tenantOf } from "../helpers/tenant";

export const offerInvoicedMessage = "offer.invoiced";

/**
 * POST /invoice/from-offer/:id: an accepted offer becomes a new invoice (issue 59), with the next
 * invoice number, today's date, the company's VAT rate of today, the offer's customer, payment type
 * and lines (each with its own copy of code, name and prices, as the offer has them). The offer
 * stays as it was sent and points to the invoice (invoiced_as); a second time is refused.
 *
 * One transaction: the offer row is locked first, so two clicks make one invoice (the unique key
 * on invoiced_as stops a second as well). A worksheet billed on the offer moves to the invoice: it
 * is billed once, and the invoice is where it is billed now; a paid offer keeps its worksheets.
 * Afterwards the offer cannot be changed (refuseLockedInvoice in services/invoice.ts).
 */
export const postInvoiceFromOffer = async (request: Request) => {
    const {
        database,
        params: { id }
    } = request;
    const tenantId = tenantOf(request);

    const made = await withTransaction(
        database,
        "Make an invoice from an offer",
        "post.newInvoice",
        async (connection) => {
            const [offers] = await connection.query<RowDataPacket[]>(
                `SELECT invoice_type, invoiced_as, customer_id, payment_type, locked
                 FROM invoices
                 WHERE tenant_id = ?
                   AND id = ?
                     FOR UPDATE;`,
                [tenantId, id]
            );
            const offer = offers[0];

            if (!offer) {
                throw new TransactionRefusal("notFound");
            }

            if (offer.invoice_type !== "offer") {
                throw new TransactionRefusal("offer.notOffer");
            }

            if (offer.invoiced_as !== null) {
                throw new TransactionRefusal(offerInvoicedMessage);
            }

            const [vatRows] = await connection.query<RowDataPacket[]>(
                `SELECT value
                 FROM config
                 WHERE tenant_id = ?
                   AND name = 'vat';`,
                [tenantId]
            );
            const vat = vatRows[0]?.value;

            if (vat === undefined || vat === null || vat === "") {
                throw new TransactionRefusal("get.vat");
            }

            const [items] = await connection.query<RowDataPacket[]>(
                `SELECT worksheet_id, product_id, quantity, code, name, price, discount_price,
                        unit, comment
                 FROM invoice_items
                 WHERE tenant_id = ?
                   AND invoice_id = ?
                 ORDER BY id
                     FOR UPDATE;`,
                [tenantId, id]
            );
            // A paid offer is locked: its lines and its worksheets stay as they are, and the
            // invoice gets the lines without the worksheets (fresh review of PR 80)
            const paid = Number(offer.locked) === 1;
            const lines: InvoiceLineIF[] = items.map((item) => ({
                worksheetId: paid ? null : item.worksheet_id,
                productId: item.product_id,
                quantity: item.quantity,
                code: item.code,
                name: item.name,
                price: item.price,
                discountPrice: item.discount_price,
                unit: item.unit,
                comment: item.comment
            }));

            // The worksheets leave an open offer before the invoice bills them
            if (!paid) {
                await connection.query(
                    `UPDATE worksheets
                     SET invoice = NULL
                     WHERE tenant_id = ?
                       AND invoice = ?;`,
                    [tenantId, id]
                );
                await connection.query(
                    `UPDATE invoice_items
                     SET worksheet_id = NULL
                     WHERE tenant_id = ?
                       AND invoice_id = ?;`,
                    [tenantId, id]
                );
            }

            const invoice = await insertInvoiceWithNextNumber(connection, {
                tenantId,
                customerId: offer.customer_id,
                vat,
                lines
            });

            await connection.query(
                `UPDATE invoices
                 SET payment_type = ?
                 WHERE tenant_id = ?
                   AND id = ?;`,
                [offer.payment_type, tenantId, invoice.id]
            );
            // The offer keeps its customer as it was sent, as a paid invoice does: its PDF and page
            // read this copy from now on (helpers/billedCustomer.ts)
            await connection.query(
                `UPDATE invoices
                     LEFT JOIN customers ON customers.tenant_id = invoices.tenant_id
                         AND customers.id = invoices.customer_id
                 SET invoices.invoiced_as = ?,
                     invoices.change_date = NOW(),
                     ${customerCopySql}
                 WHERE invoices.tenant_id = ?
                   AND invoices.id = ?;`,
                [invoice.id, tenantId, id]
            );

            return invoice;
        }
    );

    if (!made.ok) {
        return { success: false, message: made.message };
    }

    return { success: true, lastId: made.value.id, number: made.value.number };
};
