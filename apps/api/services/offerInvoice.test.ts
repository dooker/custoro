import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request } from "express";
import { createFakeDb } from "../helper/testing/fakeDb";
import { testCaller } from "../helper/testing/caller";

// An offer made into an invoice (issue 59): the refusals, and that the offer is linked in the same
// transaction as the invoice is made. The real database run is offers.api.spec.ts.
const fake = createFakeDb();

vi.mock("../db", () => ({ getPool: () => fake.pool }));
vi.mock("@sentry/node", () => ({ captureException: vi.fn() }));

const { postInvoiceFromOffer } = await import("./offerInvoice");

const request = () =>
    ({ database: "shop", user: testCaller, params: { id: "7" } }) as unknown as Request;

const offerRow = (parts: object = {}) => ({
    invoice_type: "offer",
    invoiced_as: null,
    customer_id: 3,
    payment_type: "cash",
    locked: 0,
    ...parts
});

const respond = (offer: object | undefined, lastInvoiceId = "41") =>
    fake.respondWith((sql) => {
        if (/SELECT invoice_type/.test(sql)) return offer ? [offer] : [];
        if (/name = 'vat'/.test(sql)) return [{ value: 24 }];
        if (/name = 'lastInvoiceId'/.test(sql) && /SELECT/.test(sql)) {
            return [{ value: lastInvoiceId }];
        }
        if (/MAX\(number_sort\)/.test(sql)) return [{ highest: "40" }];
        if (/FROM invoice_items/.test(sql)) {
            return [
                {
                    worksheet_id: 5,
                    product_id: 2,
                    quantity: 2,
                    code: "H",
                    name: "Hour",
                    price: 30,
                    discount_price: 25,
                    unit: "h",
                    comment: ""
                }
            ];
        }
        if (/INSERT INTO invoices/.test(sql)) return { insertId: 99 };
        if (/UPDATE worksheets\s+SET invoice = \?/.test(sql)) return { affectedRows: 1 };

        return { affectedRows: 1 };
    });

beforeEach(() => {
    fake.reset();
});

describe("POST /invoice/from-offer/:id", () => {
    it("makes invoice 42 from the offer's lines and links the offer, in one transaction", async () => {
        respond(offerRow());

        expect(await postInvoiceFromOffer(request())).toEqual({
            success: true,
            lastId: 99,
            number: "42"
        });
        expect(fake.statements(/SELECT invoice_type/)[0].sql).toContain("FOR UPDATE");
        expect(fake.statements(/INSERT INTO invoice_items/)[0].params).toEqual([
            [[testCaller.tenantId, 5, 2, 99, 2, "H", "Hour", 30, 25, "h", ""]]
        ]);
        expect(fake.statements(/SET payment_type = \?/)[0].params).toEqual([
            "cash",
            testCaller.tenantId,
            99
        ]);
        // The offer keeps its customer as sent
        expect(fake.statements(/SET invoices.invoiced_as = \?/)[0].sql).toContain(
            "invoices.customer_name = customers.name"
        );
        expect(fake.statements(/SET invoices.invoiced_as = \?/)[0].params).toEqual([
            99,
            testCaller.tenantId,
            "7"
        ]);
        expect(fake.connection.commit).toHaveBeenCalled();
    });

    it("answers an 18-digit number exactly as it was given", async () => {
        respond(offerRow(), "9007199254740992");

        expect(await postInvoiceFromOffer(request())).toMatchObject({
            success: true,
            number: "9007199254740993"
        });
        expect(fake.statements(/INSERT INTO invoices/)[0].params).toContain("9007199254740993");
    });

    it("moves the worksheets of an open offer to the invoice", async () => {
        respond(offerRow());

        await postInvoiceFromOffer(request());

        expect(fake.statements(/UPDATE worksheets\s+SET invoice = NULL/)).toHaveLength(1);
        expect(fake.statements(/UPDATE invoice_items\s+SET worksheet_id = NULL/)).toHaveLength(1);
    });

    it("leaves a paid offer as it is: its worksheets stay, the invoice gets the lines only", async () => {
        respond(offerRow({ locked: 1 }));

        expect(await postInvoiceFromOffer(request())).toMatchObject({ success: true });
        expect(fake.statements(/SET invoice = NULL/)).toHaveLength(0);
        expect(fake.statements(/SET worksheet_id = NULL/)).toHaveLength(0);
        expect(fake.statements(/INSERT INTO invoice_items/)[0].params).toEqual([
            [[testCaller.tenantId, null, 2, 99, 2, "H", "Hour", 30, 25, "h", ""]]
        ]);
    });

    it.each([
        ["another company's or a missing row", undefined, "notFound"],
        ["an invoice", offerRow({ invoice_type: "invoice" }), "offer.notOffer"],
        ["an offer made into an invoice already", offerRow({ invoiced_as: 12 }), "offer.invoiced"]
    ])("refuses %s and makes nothing", async (_, offer, message) => {
        respond(offer);

        expect(await postInvoiceFromOffer(request())).toEqual({ success: false, message });
        expect(fake.statements(/INSERT INTO invoices/)).toHaveLength(0);
        expect(fake.connection.commit).not.toHaveBeenCalled();
    });
});
