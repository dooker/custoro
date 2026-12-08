import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { AxiosResponse } from 'axios';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Axios } from '../../Axios';
import '../../test/renderScreen';
import { RESOURCE } from '../../variables';
import type { InvoiceIF } from '../../types';
import { Actions } from './Actions';

vi.mock('../../Axios', () => ({ Axios: { post: vi.fn(), put: vi.fn() } }));

const invoice = {
    id: 5,
    hash: 'abc',
    customerId: 1,
    locked: 0,
    sentDate: null,
} as unknown as InvoiceIF;
const key = [RESOURCE.INVOICE, '5'];

// The invoice page shows the invoice from the query cache, so that is where the date must be
const open = (client: QueryClient) =>
    render(
        <QueryClientProvider client={client}>
            <MemoryRouter>
                <Actions
                    markAsPaid={vi.fn()}
                    makeInvoice={vi.fn()}
                    draft={client.getQueryData<InvoiceIF>(key) ?? null}
                />
            </MemoryRouter>
        </QueryClientProvider>
    );

beforeEach(() => {
    vi.resetAllMocks();
});

describe('sending an invoice', () => {
    it('shows when it was emailed, also after leaving the invoice and coming back', async () => {
        const client = new QueryClient();

        client.setQueryData(key, invoice);
        vi.mocked(Axios.post).mockResolvedValue({
            data: { success: true, sentDate: '2026-11-08T07:30:00.000Z' },
        } as AxiosResponse);

        const page = open(client);

        expect(screen.queryByTestId('invoice-sent')).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'Send email' }));

        expect(await screen.findByTestId('invoice-sent')).toHaveTextContent('Emailed 08/11/2026');
        expect(client.getQueryData<InvoiceIF>(key)?.sentDate).toBe('2026-11-08T07:30:00.000Z');

        // Away and back: the page opens the invoice from the cache again
        page.unmount();
        open(client);

        expect(screen.getByTestId('invoice-sent')).toHaveTextContent('Emailed 08/11/2026');
    });

    it('keeps the old date when the email was not sent', async () => {
        const client = new QueryClient();

        client.setQueryData(key, { ...invoice, sentDate: '2026-10-01T10:00:00.000Z' });
        vi.mocked(Axios.post).mockResolvedValue({
            data: { success: false, message: 'missingInfo' },
        } as AxiosResponse);
        open(client);

        fireEvent.click(screen.getByRole('button', { name: 'Send email' }));

        await vi.waitFor(() => expect(Axios.post).toHaveBeenCalled());
        expect(screen.getByTestId('invoice-sent')).toHaveTextContent('Emailed 01/10/2026');
        expect(client.getQueryData<InvoiceIF>(key)?.sentDate).toBe('2026-10-01T10:00:00.000Z');
    });
});

// Issue 58: the date stood between PDF and Send email, as if it belonged to one of them
describe('when the invoice was emailed', () => {
    it('stands under all the buttons, not between them', () => {
        const client = new QueryClient();

        client.setQueryData(key, { ...invoice, sentDate: '2026-11-08T07:30:00.000Z' });
        open(client);

        const sent = screen.getByTestId('invoice-sent');

        for (const button of screen.getAllByRole('button')) {
            expect(button.compareDocumentPosition(sent) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
                Node.DOCUMENT_POSITION_FOLLOWING
            );
            expect(button.parentElement?.contains(sent)).toBe(false);
        }
    });
});

// Issue 59: an offer becomes an invoice from a button; afterwards each links to the other
describe('an offer', () => {
    const show = (draft: Partial<InvoiceIF>, makeInvoice = vi.fn()) => {
        render(
            <QueryClientProvider client={new QueryClient()}>
                <MemoryRouter>
                    <Actions
                        markAsPaid={vi.fn()}
                        makeInvoice={makeInvoice}
                        draft={{ ...invoice, ...draft } as InvoiceIF}
                    />
                </MemoryRouter>
            </QueryClientProvider>
        );

        return makeInvoice;
    };

    it('has a Make invoice button while it is not an invoice yet', () => {
        const makeInvoice = show({ invoiceType: 'offer', invoicedAs: null });

        fireEvent.click(screen.getByTestId('offer-make-invoice'));

        expect(makeInvoice).toHaveBeenCalledTimes(1);
        expect(screen.queryByTestId('offer-invoiced-as')).toBeNull();
    });

    it('links to the invoice it was made into, and has no button then', () => {
        show({ invoiceType: 'offer', invoicedAs: 41, invoicedAsNumber: '26042' });

        expect(screen.queryByTestId('offer-make-invoice')).toBeNull();
        expect(screen.getByTestId('offer-invoiced-as')).toHaveTextContent('Invoiced as #26042');
        expect(screen.getByTestId('offer-invoiced-as')).toHaveAttribute('href', '/invoice/1/41/');
    });

    it('an invoice made from an offer links back to it, and an invoice has no button', () => {
        show({ invoiceType: 'invoice', fromOffer: 7, fromOfferNumber: '26001' });

        expect(screen.queryByTestId('offer-make-invoice')).toBeNull();
        expect(screen.getByTestId('invoice-from-offer')).toHaveTextContent('From offer #26001');
        expect(screen.getByTestId('invoice-from-offer')).toHaveAttribute('href', '/invoice/1/7/');
    });
});
