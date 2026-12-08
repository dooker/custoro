import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request } from "express";
import { testCaller } from "../helper/testing/caller";

const queryMock = vi.fn();

vi.mock("../db", () => ({ getPool: () => ({}) }));
vi.mock("@sentry/node", () => ({ captureException: vi.fn() }));
vi.mock("../helper/query", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../helper/query")>()),
    query: queryMock
}));

const { getStats } = await import("./stats");

const request = () => ({ database: "shop", user: testCaller, params: {} }) as unknown as Request;
const now = new Date(2026, 11, 8, 12);

beforeEach(() => {
    queryMock.mockReset();
});

describe("GET /stats", () => {
    it("reads the person's company only, invoices of the chart's months and every unpaid one", async () => {
        queryMock.mockResolvedValue({ success: true, data: [] });

        await getStats(request(), now);

        const [invoices, worksheets] = queryMock.mock.calls.map(([call]) => call);

        expect(invoices.params).toEqual([testCaller.tenantId, "2026-01-01"]);
        expect(invoices.sql).toContain("invoices.tenant_id = ?");
        expect(invoices.sql).toContain("invoice_items.tenant_id = invoices.tenant_id");
        expect(invoices.sql).toContain("invoices.invoice_type = 'invoice'");
        expect(invoices.sql).toContain("invoices.invoice_date >= ? OR invoices.locked = 0");
        // An open invoice is due as its PDF says: the customer's period, none means the same day
        // (components/Invoice/Header.tsx), not the invoice's old copy or 14 days
        expect(invoices.sql).toMatch(/customers\.payment_period\) AS paymentPeriod/);
        expect(worksheets.params).toEqual([testCaller.tenantId]);
        expect(worksheets.sql).toContain("worksheets.tenant_id = ?");
    });

    it("answers the numbers", async () => {
        queryMock
            .mockResolvedValueOnce({
                success: true,
                data: [
                    {
                        invoiceDate: "2026-12-01 00:00:00",
                        net: 100,
                        vat: 24,
                        vatNumber: null,
                        paymentPeriod: 14,
                        locked: 0
                    }
                ]
            })
            .mockResolvedValueOnce({ success: true, data: [{ total: 2 }] });

        const answer = await getStats(request(), now);

        expect(answer).toMatchObject({
            success: true,
            data: {
                month: "2026-12",
                billed: { thisMonth: 10000, lastMonth: 0 },
                unpaid: { count: 1, total: 12400 },
                overdue: { count: 0, total: 0 },
                openWorksheets: 2
            }
        });
    });

    it("answers the general error when a read fails", async () => {
        queryMock
            .mockResolvedValueOnce({ success: true, data: [] })
            .mockResolvedValueOnce({ success: false, data: [], message: "error" });

        expect(await getStats(request(), now)).toEqual({ success: false, message: "error" });
    });
});
