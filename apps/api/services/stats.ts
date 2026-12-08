import type { Request } from "express";
import { query } from "../helper/query";
import { tenantOf } from "../helpers/tenant";
import {
    chartStart,
    dashboardStats,
    localDay,
    type StatsInvoiceRow
} from "../helpers/dashboardStats";

// Invoices only, never offers: of the months the chart shows, and every one not yet paid, however
// old. The customer's VAT number and payment period as the PDF prints them (services/export.ts):
// a paid invoice its own copy, an open one the customer as it is now (no period: due on the
// invoice date, as on the PDF). The lines are added in the database, each rounded to cents as on
// the PDF (ROUND of an exact DECIMAL is half away from zero on MySQL and MariaDB), so one row
// comes back per invoice.
const billed = "invoices.locked = 1 AND invoices.customer_id IS NOT NULL";
const invoicesSql = `
    SELECT invoices.invoice_date AS invoiceDate,
           invoices.vat,
           invoices.locked,
           IF(${billed}, COALESCE(invoices.customer_vat_number, ''), customers.vat_number) AS vatNumber,
           IF(${billed},
              COALESCE(invoices.customer_payment_period, invoices.payment_period, 14),
              customers.payment_period) AS paymentPeriod,
           (SELECT SUM(ROUND(invoice_items.price * invoice_items.quantity, 2))
            FROM invoice_items
            WHERE invoice_items.tenant_id = invoices.tenant_id
              AND invoice_items.invoice_id = invoices.id) AS net
    FROM invoices
             LEFT JOIN customers ON customers.tenant_id = invoices.tenant_id
                 AND customers.id = invoices.customer_id
    WHERE invoices.tenant_id = ?
      AND invoices.invoice_type = 'invoice'
      AND (invoices.invoice_date >= ? OR invoices.locked = 0)`;

// Not yet on an invoice; the index (tenant_id, invoice) answers it
const openWorksheetsSql = `
    SELECT COUNT(*) AS total
    FROM worksheets
    WHERE worksheets.tenant_id = ?
      AND worksheets.invoice IS NULL`;

/** GET /stats: the dashboard's numbers and the billed months, for the person's company */
export const getStats = async (request: Request, now = new Date()) => {
    const { database } = request;
    const tenantId = tenantOf(request);
    const today = localDay(now);

    const [invoices, worksheets] = await Promise.all([
        query<StatsInvoiceRow>({
            database,
            sql: invoicesSql,
            params: [tenantId, chartStart(today)],
            logger: "Dashboard invoices"
        }),
        query<{ total: number }>({
            database,
            sql: openWorksheetsSql,
            params: [tenantId],
            logger: "Dashboard worksheets"
        })
    ]);

    if (!invoices.success || !worksheets.success) {
        return { success: false as const, message: "error" };
    }

    return {
        success: true as const,
        data: dashboardStats(invoices.data ?? [], Number(worksheets.data?.[0]?.total ?? 0), today)
    };
};
