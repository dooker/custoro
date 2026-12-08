import Header from '../_shared/Header/Header';
import ListWidget from '../_shared/List/ListWidget';
import { useSafeTranslation } from '../../hooks/useSafeTranslation';
import { useAuth } from '../../contexts/Auth';
import { customerColumns, customerHref } from '../Customers/Customers';
import { productColumns, productHref } from '../Products/Products';
import { invoiceColumns, invoiceHref } from '../Invoices/Invoices';
import { worksheetCustomerColumns, worksheetCustomerHref } from '../Worksheets/Worksheets';
import type { InvoiceWithCustomerIF, ProductIF, WorksheetIF } from '../../types';
import type { CustomerIF } from '../../types/customer';
import { PATHS, RESOURCE } from '../../variables';
import { menuItems } from '../_shared/Navigation/Navigation';
import Stats from './Stats';
import styles from './Home.module.sass';

// The newest first; worksheets and invoices are listed newest first anyway
const newestFirst = { order: 'id', direction: 'DESC' };

// A small list's title links to the whole list, with the list's icon: both the menu's
const fromMenu = (resource: string) => {
    const { link, Icon } = menuItems.find(({ selector }) => selector === resource) ?? {};

    return { href: link, icon: Icon };
};

// The dashboard: the numbers that matter first (Stats), then the latest of each list. It has its own title and no buttons: the small lists
// never change the header (they did, and the last one to load won).
const Home = () => {
    const { t } = useSafeTranslation();
    const { user } = useAuth();

    return (
        <>
            <Header title={t('home.dashboard')} />

            <div className={styles.dashboard}>
                <Stats />

                {/* The menu's order (Navigation menuItems) */}
                <div className={styles.lists}>
                    <ListWidget<ProductIF>
                        resource={RESOURCE.PRODUCTS}
                        path={PATHS.PRODUCTS}
                        title="products.plural"
                        {...fromMenu(RESOURCE.PRODUCTS)}
                        columns={productColumns(!!Number(user?.discount))}
                        rowHref={(row) => productHref(row)}
                        params={newestFirst}
                    />
                    <ListWidget<CustomerIF>
                        resource={RESOURCE.CUSTOMERS}
                        path={PATHS.CUSTOMERS}
                        title="customers.plural"
                        {...fromMenu(RESOURCE.CUSTOMERS)}
                        columns={customerColumns}
                        rowHref={(row) => customerHref(row)}
                        params={newestFirst}
                    />
                    <ListWidget<WorksheetIF>
                        resource={RESOURCE.WORKSHEETS}
                        path={PATHS.WORKSHEETS}
                        title="worksheets.plural"
                        {...fromMenu(RESOURCE.WORKSHEETS)}
                        columns={worksheetCustomerColumns}
                        rowHref={(row) => worksheetCustomerHref(row)}
                    />
                    <ListWidget<InvoiceWithCustomerIF>
                        resource={RESOURCE.INVOICES}
                        path={PATHS.INVOICES}
                        title="invoices.plural"
                        {...fromMenu(RESOURCE.INVOICES)}
                        columns={invoiceColumns()}
                        rowHref={(row) => invoiceHref(row)}
                    />
                </div>
            </div>
        </>
    );
};

export default Home;
