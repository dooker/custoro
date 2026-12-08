import { describe, expect, it } from "vitest";
import { chartStart, dashboardStats, localDay, type StatsInvoiceRow } from "./dashboardStats";

const row = (parts: Partial<StatsInvoiceRow>): StatsInvoiceRow => ({
    invoiceDate: "2026-12-03 00:00:00",
    net: 100,
    vat: 24,
    vatNumber: null,
    paymentPeriod: 14,
    locked: 1,
    ...parts
});

describe("dashboardStats", () => {
    it("has twelve months, the oldest first, across the turn of the year", () => {
        const { months, month } = dashboardStats([], 0, "2026-02-10");

        expect(month).toBe("2026-02");
        expect(months.map((entry) => entry.month)).toEqual([
            "2025-03",
            "2025-04",
            "2025-05",
            "2025-06",
            "2025-07",
            "2025-08",
            "2025-09",
            "2025-10",
            "2025-11",
            "2025-12",
            "2026-01",
            "2026-02"
        ]);
        expect(chartStart("2026-02-10")).toBe("2025-03-01");
        expect(chartStart("2026-12-31")).toBe("2026-01-01");
    });

    it("counts billed without VAT, this month and last", () => {
        const stats = dashboardStats(
            [
                row({ invoiceDate: "2026-12-01 00:00:00", net: 100 }),
                row({ invoiceDate: "2026-12-08 00:00:00", net: "19.99" }),
                row({ invoiceDate: "2026-11-30 00:00:00", net: 50 }),
                row({ invoiceDate: "2025-12-31 00:00:00", net: 70 })
            ],
            0,
            "2026-12-08"
        );

        expect(stats.billed).toEqual({ thisMonth: 11999, lastMonth: 5000 });
        expect(stats.months[0]).toEqual({ month: "2026-01", net: 0 });
    });

    it("counts what is not paid with VAT, and no VAT for a foreign VAT number", () => {
        const stats = dashboardStats(
            [
                row({ locked: 0, net: 100, vat: 24 }),
                row({ locked: 0, net: 100, vat: 24, vatNumber: "FI12345678" }),
                row({ locked: 1, net: 1000 })
            ],
            0,
            "2026-12-08"
        );

        expect(stats.unpaid).toEqual({ count: 2, total: 12400 + 10000 });
    });

    it("is overdue from the day after the last day of the payment period, however old", () => {
        const stats = dashboardStats(
            [
                // Due 2026-12-08: not yet overdue
                row({ locked: 0, invoiceDate: "2026-11-24 00:00:00", net: 10, vat: 0 }),
                // Due 2026-12-07
                row({ locked: 0, invoiceDate: "2026-11-23 00:00:00", net: 20, vat: 0 }),
                // Older than the chart: still owed
                row({ locked: 0, invoiceDate: "2024-01-01 00:00:00", net: 30, vat: 0 }),
                // Paid
                row({ locked: 1, invoiceDate: "2026-01-01 00:00:00", net: 40, vat: 0 })
            ],
            3,
            "2026-12-08"
        );

        expect(stats.overdue).toEqual({ count: 2, total: 5000 });
        expect(stats.unpaid).toEqual({ count: 3, total: 6000 });
        expect(stats.openWorksheets).toBe(3);
    });

    it("takes a customer without a payment period as due on the invoice date, as the PDF does", () => {
        const stats = dashboardStats(
            [
                row({ locked: 0, invoiceDate: "2026-12-08 00:00:00", paymentPeriod: null }),
                row({ locked: 0, invoiceDate: "2026-12-07 00:00:00", paymentPeriod: null })
            ],
            0,
            "2026-12-08"
        );

        expect(stats.overdue.count).toBe(1);
    });

    it("counts an invoice without lines as zero", () => {
        const stats = dashboardStats([row({ net: null, locked: 0 })], 0, "2026-12-08");

        expect(stats.billed.thisMonth).toBe(0);
        expect(stats.unpaid).toEqual({ count: 1, total: 0 });
    });

    it("rounds the VAT once, on the net, as the PDF does", () => {
        // 3 x 0.335 lines are 0.34 each on the PDF: 1.02 net, VAT 24 % 0.2448 -> 0.24
        const stats = dashboardStats([row({ net: "1.02", locked: 0 })], 0, "2026-12-08");

        expect(stats.unpaid.total).toBe(126);
    });

    it("reads today in the server's own time zone", () => {
        expect(localDay(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05");
    });
});
