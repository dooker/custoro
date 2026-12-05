export const productName = 'Custoro';

// The browser tab's title: the page, the company and Custoro (issue 66: every tab said only
// "Custoro"), e.g. "Invoice #28572 · Quantum Desk Co. · Custoro"
export const pageTitle = (page: string, company?: string | null) =>
    [page, company, productName].filter(Boolean).join(' · ');
