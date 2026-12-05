import type { ReactNode } from 'react';
import type { AxiosResponse } from 'axios';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Axios } from '../Axios';
import { listQueryKey, useResourceList } from './useResourceList';
import { RESOURCE } from '../variables';
import { queryConfig } from '../queryConfig';

vi.mock('../Axios', () => ({ Axios: { get: vi.fn() } }));

const options = { resource: RESOURCE.INVOICES, path: '/invoices/', page: 1, limit: 10 };

// Issue 57: a list opened again showed what it read before (fresh for five minutes) without what
// changed elsewhere since; every visit reads it again, showing the rows it has meanwhile
describe('useResourceList', () => {
    it('reads the list again on every visit, showing the rows it has meanwhile', async () => {
        // The app's cache: what it read counts as fresh for five minutes
        const client = new QueryClient(queryConfig);
        const wrapper = ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={client}>{children}</QueryClientProvider>
        );

        client.setQueryData(listQueryKey(options), { resource: [{ id: 1 }], meta: { pages: 1 } });
        vi.mocked(Axios.get).mockResolvedValue({
            data: { success: true, resource: [{ id: 2 }, { id: 1 }], meta: { pages: 1 } },
        } as AxiosResponse);

        const { result } = renderHook(() => useResourceList<{ id: number }>(options), {
            wrapper,
        });

        expect(result.current.data?.resource).toEqual([{ id: 1 }]);
        await waitFor(() => expect(result.current.data?.resource).toEqual([{ id: 2 }, { id: 1 }]));
        expect(Axios.get).toHaveBeenCalledTimes(1);
    });

    // Copilot review of PR 75: a list that fits its rows to the window starts without a size
    // (limit null, nothing asked), then asks with the measured one; that list, fresh in the cache,
    // was not read again
    it('reads the list again once its size is measured', async () => {
        const client = new QueryClient(queryConfig);
        const wrapper = ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={client}>{children}</QueryClientProvider>
        );

        client.setQueryData(listQueryKey(options), { resource: [{ id: 1 }], meta: { pages: 1 } });
        vi.mocked(Axios.get).mockResolvedValue({
            data: { success: true, resource: [{ id: 2 }, { id: 1 }], meta: { pages: 1 } },
        } as AxiosResponse);

        const { result, rerender } = renderHook(
            ({ limit }: { limit: number | null }) =>
                useResourceList<{ id: number }>({ ...options, limit }),
            { wrapper, initialProps: { limit: null as number | null } }
        );

        expect(Axios.get).not.toHaveBeenCalled();

        rerender({ limit: 10 });

        await waitFor(() => expect(result.current.data?.resource).toEqual([{ id: 2 }, { id: 1 }]));
    });
});
