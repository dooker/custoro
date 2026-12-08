import { test, expect } from '@playwright/test';
import { apiHeaders, apiUrl, getApiToken } from './helpers/api';
import { getRegularUser } from './helpers/login';

// GET /stats: the dashboard's numbers (issue 53). The billed months must be what the accountant's
// export says, invoice by invoice with the PDF's rounding; the companies are kept apart in
// tenants.api.spec.ts and the token is checked in authorization.api.spec.ts.
interface StatsIF {
    month: string;
    billed: { thisMonth: number; lastMonth: number };
    unpaid: { count: number; total: number };
    overdue: { count: number; total: number };
    openWorksheets: number;
    months: { month: string; net: number }[];
}

const cents = (amount: string) => Math.round(Number(amount.replace(',', '.')) * 100);

const lastDay = (month: string) => {
    const [year, number] = month.split('-').map(Number);

    return `${month}-${String(new Date(Date.UTC(year, number, 0)).getUTCDate()).padStart(2, '0')}`;
};

test.describe('dashboard numbers', () => {
    test('bill each month what the export says, without VAT', async ({ request }) => {
        const headers = apiHeaders(await getApiToken(request));
        const stats = (await (await request.get(`${apiUrl}/stats`, { headers })).json()) as {
            success: boolean;
            data: StatsIF;
        };

        expect(stats.success).toBe(true);

        const { months, billed, unpaid, overdue } = stats.data;
        const from = `${months[0].month}-01`;
        const to = lastDay(months[11].month);
        const csv = await (
            await request.get(`${apiUrl}/export/invoices?from=${from}&to=${to}&language=en`, {
                headers,
            })
        ).text();
        const [header, ...lines] = csv
            .replace(/^﻿/, '')
            .trimEnd()
            .split('\r\n')
            .map((line) => line.split(';'));
        const date = header.indexOf('Date');
        const net = header.indexOf('Net');
        const exported = new Map<string, number>();

        for (const line of lines) {
            const month = line[date].slice(0, 7);

            exported.set(month, (exported.get(month) ?? 0) + cents(line[net]));
        }

        expect(months).toHaveLength(12);
        expect(months.map(({ month, net: amount }) => [month, amount])).toEqual(
            months.map(({ month }) => [month, exported.get(month) ?? 0])
        );
        expect(billed.thisMonth).toBe(months[11].net);
        expect(billed.lastMonth).toBe(months[10].net);
        expect(overdue.count).toBeLessThanOrEqual(unpaid.count);
        expect(overdue.total).toBeLessThanOrEqual(unpaid.total);
    });

    test('are there for a regular user too', async ({ request }) => {
        const token = await getApiToken(request, getRegularUser());
        const body = await (
            await request.get(`${apiUrl}/stats`, { headers: apiHeaders(token) })
        ).json();

        expect(body.success).toBe(true);
        expect(body.data.months).toHaveLength(12);
    });
});
