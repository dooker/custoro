import { invoiceTotals, type Amount } from "./invoiceTotals";
import { isForeignVatNumber } from "./foreignVatNumber";

// The numbers on top of the dashboard (issue 53), from the company's invoices: offers never count.
// Billed is the net, without VAT, as an accountant counts turnover; unpaid and overdue are what
// the customers owe, with VAT, as on the PDF. The amounts are in cents, with the PDF's rounding:
// the database adds the lines each rounded to cents (helpers/invoiceTotals.ts), here the VAT.

export interface StatsInvoiceRow {
    invoiceDate: string;
    /** The sum of the lines, each rounded to cents; null for an invoice without lines */
    net: Amount;
    vat: Amount;
    vatNumber: string | null;
    paymentPeriod: number | null;
    locked: number;
}

export interface DashboardStats {
    /** YYYY-MM of today */
    month: string;
    billed: { thisMonth: number; lastMonth: number };
    unpaid: { count: number; total: number };
    overdue: { count: number; total: number };
    openWorksheets: number;
    /** Twelve months, the oldest first, ending with this one */
    months: { month: string; net: number }[];
}

export const monthsShown = 12;

const pad = (value: number) => String(value).padStart(2, "0");

/** The month `back` months before YYYY-MM-DD's, as YYYY-MM */
const monthBefore = (today: string, back: number) => {
    const year = Number(today.slice(0, 4));
    const index = year * 12 + Number(today.slice(5, 7)) - 1 - back;

    return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
};

/** The first day of the oldest month shown: invoices from it on count for the chart */
export const chartStart = (today: string) => `${monthBefore(today, monthsShown - 1)}-01`;

/** YYYY-MM-DD plus whole days */
const addDays = (day: string, days: number) => {
    const date = new Date(`${day}T00:00:00Z`);

    date.setUTCDate(date.getUTCDate() + days);

    return date.toISOString().slice(0, 10);
};

/** today as YYYY-MM-DD, by the server's clock and time zone, as invoice dates are written */
export const localDay = (now: Date) =>
    `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

export const dashboardStats = (
    rows: StatsInvoiceRow[],
    openWorksheets: number,
    today: string
): DashboardStats => {
    const months = Array.from({ length: monthsShown }, (_, index) => ({
        month: monthBefore(today, monthsShown - 1 - index),
        net: 0
    }));
    const byMonth = new Map(months.map((entry) => [entry.month, entry]));
    const unpaid = { count: 0, total: 0 };
    const overdue = { count: 0, total: 0 };

    for (const row of rows) {
        const day = row.invoiceDate.slice(0, 10);
        const noVat = isForeignVatNumber(row.vatNumber ?? undefined);
        // The net as one line: already the sum of lines rounded to cents, so it is exact
        const { net, total } = invoiceTotals([{ price: row.net, quantity: 1 }], row.vat, noVat);
        const shown = byMonth.get(day.slice(0, 7));

        if (shown) {
            shown.net += net;
        }

        if (row.locked !== 1) {
            unpaid.count += 1;
            unpaid.total += total;

            // Due on the last day of the payment period: overdue from the day after
            if (addDays(day, Number(row.paymentPeriod ?? 0)) < today) {
                overdue.count += 1;
                overdue.total += total;
            }
        }
    }

    return {
        month: today.slice(0, 7),
        billed: {
            thisMonth: months[monthsShown - 1].net,
            lastMonth: months[monthsShown - 2].net
        },
        unpaid,
        overdue,
        openWorksheets,
        months
    };
};
