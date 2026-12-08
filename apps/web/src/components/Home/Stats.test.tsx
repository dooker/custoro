import { screen } from '@testing-library/react';
import type { AxiosResponse } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Axios } from '../../Axios';
import { renderScreen } from '../../test/renderScreen';
import Stats from './Stats';

vi.mock('../../Axios', () => ({ Axios: { get: vi.fn() } }));

const months = Array.from({ length: 12 }, (_, index) => ({
    month: `2026-${String(index + 1).padStart(2, '0')}`,
    net: index === 10 ? 1990849 : index === 11 ? 285400 : 0,
}));

const answer = (data: object) => vi.mocked(Axios.get).mockResolvedValue({ data } as AxiosResponse);

beforeEach(() => {
    vi.resetAllMocks();
});

describe('Dashboard numbers', () => {
    it('shows billed, not paid, overdue, open worksheets and the months', async () => {
        answer({
            success: true,
            data: {
                month: '2026-12',
                billed: { thisMonth: 285400, lastMonth: 1990849 },
                unpaid: { count: 3, total: 2273800 },
                overdue: { count: 1, total: 1928000 },
                openWorksheets: 295,
                months,
            },
        });
        renderScreen(<Stats />, { path: '/' });

        expect(await screen.findByTestId('stats-billed')).toHaveTextContent('€2,854');
        expect(screen.getByText('Last month €19,908')).toBeInTheDocument();
        expect(screen.getByTestId('stats-unpaid')).toHaveTextContent('€22,738');
        expect(screen.getByText('3 invoices')).toBeInTheDocument();
        expect(screen.getByText('1 invoice')).toBeInTheDocument();
        expect(screen.getByTestId('stats-worksheets').closest('a')).toHaveAttribute(
            'href',
            '/worksheets/1/'
        );
        expect(screen.getByLabelText('November 2026: €19,908')).toBeInTheDocument();
        expect(screen.getAllByRole('listitem', { name: /2026:/ })).toHaveLength(12);
        expect(screen.queryByText('Nothing billed in the last 12 months')).toBeNull();
    });

    it('says when nothing was billed', async () => {
        answer({
            success: true,
            data: {
                month: '2026-12',
                billed: { thisMonth: 0, lastMonth: 0 },
                unpaid: { count: 0, total: 0 },
                overdue: { count: 0, total: 0 },
                openWorksheets: 0,
                months: months.map(({ month }) => ({ month, net: 0 })),
            },
        });
        renderScreen(<Stats />, { path: '/' });

        expect(await screen.findByText('Nothing billed in the last 12 months')).toBeInTheDocument();
    });

    it('says when the numbers could not be loaded', async () => {
        answer({ success: false, message: 'error' });
        renderScreen(<Stats />, { path: '/' });

        expect(
            await screen.findByText(
                'The numbers could not be loaded. Try again in a moment.',
                {},
                { timeout: 3000 }
            )
        ).toBeInTheDocument();
    });

    it('shows empty tiles while loading', () => {
        vi.mocked(Axios.get).mockReturnValue(new Promise(() => undefined));
        renderScreen(<Stats />, { path: '/' });

        expect(screen.getByTestId('stats-loading')).toHaveAttribute('aria-busy', 'true');
    });
});
