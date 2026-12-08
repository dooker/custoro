import ListPage from '../_shared/List/ListPage';
import type { ColumnIF } from '../_shared/List/ListTable';
import type { InvoiceWithCustomerIF } from '../../types';
import { PATHS, RESOURCE } from '../../variables';
import Lock from '../_shared/Icons/Lock';
import styles from './Invoices.module.sass';
import { t } from 'i18next';

// An offer says so in a list of invoices: it shares their numbers (issue 59)
const offerTag = ({ invoiceType }: InvoiceWithCustomerIF) =>
    invoiceType === 'offer' ? (
        <span className={styles.offerTag}>{t('invoices.form.offer')}</span>
    ) : null;

// Also the small lists on Home and on a customer's page (without the customer column there). The
// lock column only when the rows have a paid invoice.
export const invoiceColumns =
    (withCustomer = true) =>
    (rows: InvoiceWithCustomerIF[]): ColumnIF<InvoiceWithCustomerIF>[] => [
        ...(rows.some((row) => row.locked === 1)
            ? [
                  {
                      key: 'locked',
                      className: styles.locked,
                      render: ({ locked }: InvoiceWithCustomerIF) => (locked ? <Lock /> : null),
                  },
              ]
            : []),
        {
            key: 'number',
            label: '#',
            className: 'id',
            // Without a customer column the number carries the offer's tag
            render: (row: InvoiceWithCustomerIF) => (
                <>
                    {row.number}
                    {!withCustomer && offerTag(row)}
                </>
            ),
        },
        ...(withCustomer
            ? [
                  {
                      key: 'name',
                      label: 'invoices.form.customer',
                      className: 'name',
                      // First in the wide column, so a long name never cuts it off on a phone
                      render: (row: InvoiceWithCustomerIF) => (
                          <>
                              {offerTag(row)}
                              {row.name}
                          </>
                      ),
                  },
              ]
            : []),
        { key: 'total', label: 'invoices.form.products', className: 'items' },
    ];

export const invoiceHref = ({ id }: InvoiceWithCustomerIF, page = 1) =>
    `${PATHS.INVOICE}${page}/${id}/`;

// Offers share the list and the numbers with invoices: a filter shows one kind (issue 59)
const kinds = [
    { value: '', label: 'invoices.filter.all', testId: 'invoices-filter-all' },
    { value: 'invoice', label: 'invoices.plural', testId: 'invoices-filter-invoices' },
    { value: 'offer', label: 'invoices.filter.offers', testId: 'invoices-filter-offers' },
];

const Invoices = () => (
    <ListPage<InvoiceWithCustomerIF>
        resource={RESOURCE.INVOICES}
        path={PATHS.INVOICES}
        title="invoices.plural"
        columns={invoiceColumns()}
        rowHref={invoiceHref}
        addHref={(page) => `${PATHS.INVOICE}${page}/0/`}
        addTestId="add-invoice"
        filters={kinds}
    />
);

export default Invoices;
