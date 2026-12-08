// The dashboard's numbers as GET /stats answers them (apps/api/helpers/dashboardStats.ts):
// amounts in cents, months as YYYY-MM, the oldest first
export interface DashboardStatsIF {
    month: string;
    billed: { thisMonth: number; lastMonth: number };
    unpaid: { count: number; total: number };
    overdue: { count: number; total: number };
    openWorksheets: number;
    months: { month: string; net: number }[];
}

const locale = (language: string) => (language === 'et' ? 'et-EE' : 'en-GB');

/** Whole euros: a dashboard is read at a glance; the invoices have the cents */
export const euros = (cents: number, language: string) =>
    new Intl.NumberFormat(locale(language), {
        style: 'currency',
        currency: 'EUR',
        maximumFractionDigits: 0,
    }).format(Math.round(cents / 100));

/** YYYY-MM as the month's name: long "November 2026", short "Nov", narrow "N" */
export const monthLabel = (month: string, language: string, form: 'long' | 'short' | 'narrow') => {
    const [year, number] = month.split('-').map(Number);
    const date = new Date(Date.UTC(year, number - 1, 1));

    return new Intl.DateTimeFormat(locale(language), {
        month: form,
        ...(form === 'long' ? { year: 'numeric' } : {}),
        timeZone: 'UTC',
    }).format(date);
};

/** Each bar's height in percent of the highest; all 0 when nothing was billed */
export const barHeights = (months: { net: number }[]) => {
    const highest = Math.max(0, ...months.map(({ net }) => net));

    return months.map(({ net }) => (highest > 0 ? Math.max(0, (net / highest) * 100) : 0));
};
