import { test, expect, type APIRequestContext } from '@playwright/test';
import { apiHeaders, apiUrl, getApiToken } from './helpers/api';

// An accepted offer made into an invoice (issue 59): a new invoice with the next number, today's
// date and the offer's lines; the offer stays as it was and points to it. Creates customers,
// products, worksheets and invoices, which the API cannot delete: local or test databases only.
test.describe.configure({ mode: 'serial' });

const unique = Date.now().toString(36);

let request: APIRequestContext;
let headers: ReturnType<typeof apiHeaders>;

test.beforeAll(async ({ playwright }) => {
    request = await playwright.request.newContext();
    headers = apiHeaders(await getApiToken(request));
});

test.afterAll(async () => {
    await request.dispose();
});

const call = async (method: 'get' | 'post' | 'put' | 'delete', path: string, data?: object) =>
    (await request[method](`${apiUrl}${path}`, { headers, ...(data ? { data } : {}) })).json();

const getInvoice = async (id: number) => (await call('get', `/invoice/${id}`)).data[0];

// A customer, a product, a worksheet, and an offer with a line of the product and one from the
// worksheet, paid by cash
const makeOffer = async () => {
    const customer = (
        await call('post', '/customer', {
            name: `Offer ${unique}`,
            contact: 'Test',
            regNumber: '',
            vatNumber: '',
            phone: '',
            phone2: '',
            address: '',
            email: `offer-${unique}@example.test`,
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
            code: `OFFER-${unique}-${Math.random().toString(36).slice(2, 6)}`,
            name: `Offer product ${unique}`,
            price: 12.5,
            discountPrice: 10,
            unit: 'hour',
            comment: 'on site',
        })
    ).insertId as number;
    const worksheet = (
        await call('post', '/worksheet', { customer, product_id: product, quantity: 3 })
    ).insertId as number;
    const id = (
        await call('post', '/invoice', {
            customerId: customer,
            items: [
                { productId: product, quantity: 2 },
                { worksheetId: worksheet, productId: product, quantity: 3 },
            ],
        })
    ).lastId as number;
    expect({ customer, product, worksheet, id }).toEqual({
        customer: expect.any(Number),
        product: expect.any(Number),
        worksheet: expect.any(Number),
        id: expect.any(Number),
    });

    const created = await getInvoice(id);

    expect(
        await call('put', '/invoice', {
            id,
            customerId: customer,
            number: created.number,
            invoiceDate: '2026-01-15',
            paymentType: 'cash',
            invoiceType: 'offer',
        })
    ).toMatchObject({ success: true });

    return { id, customer, product, worksheet };
};

const today = () => {
    const now = new Date();

    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

test('an offer becomes a new invoice with the next number, and stays as it was', async () => {
    const offer = await makeOffer();
    const before = await getInvoice(offer.id);
    const last = (await call('get', '/invoice/last/')).data as string;

    const made = await call('post', `/invoice/from-offer/${offer.id}`);

    expect(made).toMatchObject({ success: true, number: String(BigInt(last) + 1n) });

    const invoice = await getInvoice(made.lastId);
    const after = await getInvoice(offer.id);
    const lines = (rows: { code: string; name: string; price: number; quantity: number }[]) =>
        rows.map(({ code, name, price, discountPrice, quantity, unit, comment }) => ({
            code,
            name,
            price,
            discountPrice,
            quantity,
            unit,
            comment,
        }));

    expect(invoice).toMatchObject({
        invoiceType: 'invoice',
        number: made.number,
        customerId: offer.customer,
        paymentType: 'cash',
        fromOffer: offer.id,
        fromOfferNumber: before.number,
        invoicedAs: null,
    });
    expect(invoice.invoiceDate.slice(0, 10)).toBe(today());
    expect(lines(invoice.items)).toEqual(lines(before.items));
    // The offer: its number, date, type and lines as they were, and where it went
    expect(after).toMatchObject({
        invoiceType: 'offer',
        number: before.number,
        invoiceDate: before.invoiceDate,
        invoicedAs: made.lastId,
        invoicedAsNumber: made.number,
    });
    expect(lines(after.items)).toEqual(lines(before.items));

    // The worksheet is billed once, on the invoice now
    const worksheet = await call('get', `/worksheet/${offer.worksheet}`);

    expect(JSON.stringify(worksheet)).toContain(`"invoice":${made.lastId}`);

    // The list filter: the offer under offers, the invoice under invoices
    const listed = async (type: string) =>
        (
            await call(
                'get',
                `/invoices?type=${type}&keyword=${encodeURIComponent(`Offer ${unique}`)}`
            )
        ).resource as { id: number; invoiceType: string }[];

    expect((await listed('offer')).map(({ id }) => id)).toContain(offer.id);
    expect((await listed('offer')).every(({ invoiceType }) => invoiceType === 'offer')).toBe(true);
    expect((await listed('invoice')).map(({ id }) => id)).toEqual(
        expect.arrayContaining([made.lastId])
    );
    expect((await listed('invoice')).map(({ id }) => id)).not.toContain(offer.id);
});

test('an offer makes one invoice, even with two clicks at once', async () => {
    const offer = await makeOffer();

    const answers = await Promise.all([
        call('post', `/invoice/from-offer/${offer.id}`),
        call('post', `/invoice/from-offer/${offer.id}`),
    ]);

    expect(answers.filter(({ success }) => success)).toHaveLength(1);
    expect(answers.filter(({ success }) => !success)).toEqual([
        { success: false, message: 'offer.invoiced' },
    ]);
    expect(await call('post', `/invoice/from-offer/${offer.id}`)).toEqual({
        success: false,
        message: 'offer.invoiced',
    });
});

test('an offer made into an invoice cannot be switched to an invoice itself', async () => {
    const offer = await makeOffer();
    const before = await getInvoice(offer.id);

    await call('post', `/invoice/from-offer/${offer.id}`);

    expect(
        await call('put', '/invoice', {
            id: offer.id,
            customerId: offer.customer,
            number: before.number,
            invoiceDate: '2026-01-15',
            paymentType: 'cash',
            invoiceType: 'invoice',
        })
    ).toEqual({ success: false, message: 'offer.invoiced' });
    expect((await getInvoice(offer.id)).invoiceType).toBe('offer');
});

test('an offer made into an invoice keeps its lines, so nothing is added that is billed nowhere', async () => {
    const offer = await makeOffer();
    const before = await getInvoice(offer.id);
    const made = await call('post', `/invoice/from-offer/${offer.id}`);

    // A worksheet is offered the invoice, not the offer, to be added to
    const targets = (await call('get', `/invoice/all/${offer.customer}`)).data as { id: number }[];

    expect(targets.map(({ id }) => id)).toContain(made.lastId);
    expect(targets.map(({ id }) => id)).not.toContain(offer.id);

    const refused = { success: false, message: 'offer.invoiced' };
    const line = before.items[0].id as number;

    expect(
        await call('put', `/invoice/${offer.id}`, {
            invoiceId: offer.id,
            items: [{ productId: offer.product, quantity: 1 }],
        })
    ).toEqual(refused);
    expect(await call('put', `/invoice/${offer.id}/${line}`, { value: 9 })).toEqual(refused);
    expect(await call('delete', `/invoice/${offer.id}/${line}`)).toEqual(refused);
    expect((await getInvoice(offer.id)).items).toEqual(before.items);
});

test('an offer made into an invoice keeps its customer as it was sent', async () => {
    const offer = await makeOffer();

    await call('post', `/invoice/from-offer/${offer.id}`);
    expect(
        await call('put', `/customer/${offer.customer}`, {
            name: `Renamed ${unique}`,
            vatNumber: 'DE123456789',
            paymentPeriod: 30,
        })
    ).toMatchObject({ success: true });

    expect(await getInvoice(offer.id)).toMatchObject({
        customerName: `Offer ${unique}`,
        customerVatNumber: '',
        customerPaymentPeriod: 14,
    });
});

test('an invoice made from an offer stays an invoice, so it is not made into one again', async () => {
    const offer = await makeOffer();
    const made = await call('post', `/invoice/from-offer/${offer.id}`);
    const invoice = await getInvoice(made.lastId);
    const details = (invoiceType: string) => ({
        id: made.lastId,
        customerId: offer.customer,
        number: invoice.number,
        invoiceDate: invoice.invoiceDate.slice(0, 10),
        paymentType: 'transfer',
        invoiceType,
    });

    expect(await call('put', '/invoice', details('offer'))).toEqual({
        success: false,
        message: 'invoice.fromOffer',
    });
    expect((await getInvoice(made.lastId)).invoiceType).toBe('invoice');
    // Its other details still change
    expect(await call('put', '/invoice', details('invoice'))).toEqual({ success: true });
    expect((await getInvoice(made.lastId)).paymentType).toBe('transfer');
});

test('a paid offer becomes an invoice and keeps its lines and worksheet', async () => {
    const offer = await makeOffer();

    expect(await call('put', `/invoice/paid/${offer.id}`, {})).toMatchObject({ success: true });

    const before = await getInvoice(offer.id);
    const made = await call('post', `/invoice/from-offer/${offer.id}`);

    expect(made).toMatchObject({ success: true });
    expect((await getInvoice(offer.id)).items).toEqual(before.items);
    expect(JSON.stringify(await call('get', `/worksheet/${offer.worksheet}`))).toContain(
        `"invoice":${offer.id}`
    );
    expect((await getInvoice(made.lastId)).items).toHaveLength(before.items.length);
});

test('only an offer of the company is made into an invoice', async () => {
    const invoice = (await call('post', '/invoice', {})).lastId as number;

    expect(await call('post', `/invoice/from-offer/${invoice}`)).toEqual({
        success: false,
        message: 'offer.notOffer',
    });
    expect(await call('post', '/invoice/from-offer/999999999')).toEqual({
        success: false,
        message: 'notFound',
    });
    expect(await call('post', '/invoice/from-offer/1%20OR%201=1')).toEqual({
        success: false,
        message: 'error',
    });
    expect((await request.post(`${apiUrl}/invoice/from-offer/${invoice}`)).status()).toBe(401);
});
