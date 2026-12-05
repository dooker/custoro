import type { ReactNode } from 'react';
import type { AxiosResponse } from 'axios';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Axios } from '../Axios';
import { useWorksheetActions } from './useWorksheetActions';
import { RESOURCE } from '../variables';

vi.mock('../Axios', () => ({ Axios: { post: vi.fn(), put: vi.fn() } }));

// Issue 57: worksheets added to a new invoice, then the invoice list showed the list read before
// it (kept for five minutes) without the new invoice until a reload
describe('useWorksheetActions', () => {
    it('reads every invoice list and the worksheets again after adding to an invoice', async () => {
        const client = new QueryClient();
        const invalidate = vi.spyOn(client, 'invalidateQueries');
        const wrapper = ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={client}>{children}</QueryClientProvider>
        );

        vi.mocked(Axios.post).mockResolvedValue({ data: { success: true } } as AxiosResponse);

        const { result } = renderHook(
            () => useWorksheetActions([RESOURCE.WORKSHEETS_PER_CUSTOMER, 'list']),
            { wrapper }
        );

        act(() => result.current.doInvoice({ customerId: 7, items: [] }));

        await waitFor(() =>
            expect(invalidate).toHaveBeenCalledWith({ queryKey: [RESOURCE.INVOICES] })
        );
        expect(invalidate).toHaveBeenCalledWith({ queryKey: [RESOURCE.WORKSHEETS] });
    });
});
