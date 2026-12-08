import { test, expect, type APIRequestContext } from '@playwright/test';
import { login } from './helpers/login';
import { apiHeaders, apiUrl, getApiToken } from './helpers/api';

// Issue 59 in the browser: an accepted offer is made into an invoice with one button, each links
// to the other, and the invoice list shows offers or invoices. Creates a customer, a product and
// two invoices: local or test databases only.
const unique = Date.now().toString(36);

let made = 0;

const makeOffer = async (request: APIRequestContext) => {
    // Product codes are unique: one per offer
    made += 1;

    const headers = apiHeaders(await getApiToken(request));
    const call = async (method: 'post' | 'put' | 'get', path: string, data?: object) =>
        (await request[method](`${apiUrl}${path}`, { headers, ...(data ? { data } : {}) })).json();
    const customer = (
        await call('post', '/customer', {
            name: `Offer page ${unique} n${made}`,
            contact: 'Test',
            regNumber: '',
            vatNumber: '',
            phone: '',
            phone2: '',
            address: '',
            email: `offer-page-${unique}-${made}@example.test`,
            invoiceEmail: '',
            www: '',
            paymentPeriod: 14,
            additionalInfo: '',
            shippingInfo: '',
            department: '',
        })
    ).insertId as number;
    const product = (
        await call('post', '/product', {
            code: `OP-${unique}-${made}`,
            name: `Offer page product ${unique}`,
            price: 40,
            discountPrice: 0,
            unit: 'hour',
            comment: '',
        })
    ).insertId as number;
    const id = (
        await call('post', '/invoice', {
            customerId: customer,
            items: [{ productId: product, quantity: 2 }],
        })
    ).lastId as number;
    const { number } = (await call('get', `/invoice/${id}`)).data[0];

    await call('put', '/invoice', {
        id,
        customerId: customer,
        number,
        invoiceDate: '2026-01-15',
        paymentType: 'transfer',
        invoiceType: 'offer',
    });

    return { id, number: number as string, customer: `Offer page ${unique} n${made}` };
};

test('an offer is made into an invoice, and each links to the other', async ({ page, request }) => {
    const offer = await makeOffer(request);

    await login({ page, request });
    await page.goto(`/invoice/1/${offer.id}/`);
    await page.getByTestId('offer-make-invoice').click();
    await page.getByRole('button', { name: 'Yes' }).click();

    // On the new invoice, which came from the offer
    await expect(page.getByTestId('invoice-from-offer')).toHaveText(`From offer #${offer.number}`);
    await expect(page.getByTestId('offer-make-invoice')).toHaveCount(0);
    // It stays an invoice: no type switch, but it can still be saved and get lines
    await expect(page.getByText(/^Invoice Type: Invoice$/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add', exact: true })).toBeVisible();
    await expect(page).not.toHaveURL(new RegExp(`/invoice/1/${offer.id}/`));

    const invoiceNumber = (await page.getByRole('heading', { level: 1 }).textContent())?.replace(
        /^\D+/,
        ''
    );

    await page.getByTestId('invoice-from-offer').click();
    await expect(page.getByTestId('offer-invoiced-as')).toHaveText(`Invoiced as #${invoiceNumber}`);
    await expect(page.getByTestId('offer-make-invoice')).toHaveCount(0);
    // The offer is only read now: no Save, no new lines
    await expect(page.getByRole('button', { name: 'Save' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Add', exact: true })).toHaveCount(0);
});

// Copilot review of PR 80: a quantity typed just before "Make invoice" was still waiting to be
// saved, so the invoice got the old one and the save was then refused (the offer had become read-only)
test('a quantity typed just before "Make invoice" is on the invoice', async ({ page, request }) => {
    const offer = await makeOffer(request);

    await login({ page, request });
    await page.goto(`/invoice/1/${offer.id}/`);

    const quantity = page.locator('input[name="quantity"]').first();

    await expect(quantity).toHaveValue('2');
    await quantity.fill('7');
    await page.getByTestId('offer-make-invoice').click();
    await page.getByRole('button', { name: 'Yes' }).click();

    await expect(page.getByTestId('invoice-from-offer')).toBeVisible();
    await expect(page.locator('input[name="quantity"]').first()).toHaveValue('7');
    await page.getByTestId('invoice-from-offer').click();
    // The offer says what was typed too: the save came first
    await expect(page.getByTestId('offer-invoiced-as')).toBeVisible();
    await expect(page.getByText('Offer page product').first()).toBeVisible();
    await expect(page.locator('td', { hasText: /^7$/ }).first()).toBeVisible();
});

test('the invoice list shows all, only invoices or only offers, and keeps the choice', async ({
    page,
    request,
}) => {
    const offer = await makeOffer(request);

    await login({ page, request });
    await page.goto('/invoices/1/');
    await expect(page.getByTestId('invoices-filter-all')).toHaveAttribute('aria-pressed', 'true');

    await page.getByTestId('invoices-filter-offers').click();
    await expect(page).toHaveURL(/\/invoices\/1\/\?type=offer/);
    await expect(page.getByTestId('invoices-filter-offers')).toHaveAttribute(
        'aria-pressed',
        'true'
    );

    const rows = page.locator('tbody tr');

    // Every row has the Offer tag (the customers' names say "Offer" too: the tag's exact text)
    const tag = page.getByText('Offer', { exact: true });

    await expect(rows.filter({ hasText: offer.number })).toHaveCount(1);
    await expect(rows.filter({ hasNot: tag })).toHaveCount(0);

    // A search keeps the filter
    await page.getByTestId('search-button').click();
    await page.getByRole('searchbox').fill(offer.customer);
    await expect(page).toHaveURL(/\?q=Offer%20page%20.*&type=offer/);
    await expect(rows).toHaveCount(1);

    await page.getByTestId('invoices-filter-invoices').click();
    await expect(page).toHaveURL(/type=invoice/);
    await expect(rows.filter({ hasText: offer.number })).toHaveCount(0);
});
