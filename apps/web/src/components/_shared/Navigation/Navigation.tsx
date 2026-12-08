import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { Link, useLocation, useNavigate, useNavigationType } from 'react-router';
import useMediaQuery from '@mui/material/useMediaQuery';
import LanguageSelector from './LanguageSelector';
import { useAuth } from '../../../contexts/Auth';
import { useEscape } from '../../../hooks/useEscape';
import { useFocusOnLayoutChange } from '../../../hooks/useFocusOnLayoutChange';
import { useImage } from '../../../hooks/useImage';
import { NavItem } from './NavItem';
import Button from '../Form/Button';
import Product from '../Icons/Product';
import Customer from '../Icons/Customer';
import Worksheet from '../Icons/Worksheet';
import Invoice from '../Icons/Invoice';
import Home from '../Icons/Home';
import Settings from '../Icons/Settings';
import Users from '../Icons/Users';
import { useSafeTranslation } from '../../../hooks/useSafeTranslation';
import { endpoint, PATHS, RESOURCE, wideScreen } from '../../../variables';
import { Axios } from '../../../Axios';
import { getLogoutUrl, revokeSession } from '../../../utils/auth';
import { useNotification } from '../../../store/notification';
import { versionLabel } from '../../../utils/buildInfo';
import styles from './Navigation.module.sass';

// Settings is always the last item: a new menu item goes above it
export const menuItems = [
    { selector: RESOURCE.HOME, link: PATHS.HOME, Icon: Home },
    { selector: RESOURCE.PRODUCTS, link: `${PATHS.PRODUCTS}1/`, Icon: Product },
    { selector: RESOURCE.CUSTOMERS, link: `${PATHS.CUSTOMERS}1/`, Icon: Customer },
    { selector: RESOURCE.WORKSHEETS, link: `${PATHS.WORKSHEETS}1/`, Icon: Worksheet },
    { selector: RESOURCE.INVOICES, link: `${PATHS.INVOICES}1/`, Icon: Invoice },
    { selector: RESOURCE.USERS, link: `${PATHS.USERS}1/`, Icon: Users, level: 'admin' },
    { selector: RESOURCE.TENANTS, link: `${PATHS.TENANTS}1/`, Icon: Users, level: 'owner' },
    { selector: RESOURCE.SETTINGS, link: `${PATHS.SETTINGS}`, Icon: Settings, level: 'admin' },
];

// The same list on another page: /products/3/ and /products/5/, not /products/5/ and /products/;
// a customer's worksheets too: /worksheets/1/7/2/ and /worksheets/1/7/3/, not those of customer 8
const sameList = (from: string, to: string) => {
    const list = (path: string) => /^(\/[^/]+\/(?:\d+\/\d+\/)?)\d+\/$/.exec(path)?.[1];

    return !!list(from) && list(from) === list(to);
};

const Navigation = () => {
    const { t } = useSafeTranslation();
    const { logout, user } = useAuth();
    const navigate = useNavigate();
    const { name, avatar, companyName } = user || {};
    // A phone opens the menu over the whole screen; a wide screen always shows it as a sidebar
    // noSsr: the real answer on the first render, so a wide screen never starts as a phone
    const wide = useMediaQuery(wideScreen, { noSsr: true });
    const [open, setOpen] = useState(false);
    const { pathname, key } = useLocation();
    const navigationType = useNavigationType();
    const [seen, setSeen] = useState({ pathname, key });
    // Another page, or Back and Forward even to the same page with another query (a list filtered
    // and not); but not the list under the menu writing the rows that fit into its address, which
    // replaces the entry (useFitRows), and moves it to the page that keeps its first row when a
    // turned phone fits fewer rows (/products/3/ to /products/5/)
    const fitted = navigationType === 'REPLACE' && sameList(seen.pathname, pathname);
    const moved =
        (seen.pathname !== pathname && !fitted) || (seen.key !== key && navigationType === 'POP');

    // Closed by any page change (Back too, not only a link in it), and by a wide screen: turned to
    // a sidebar and back, a tablet does not find the menu open again over another page
    if (open && (wide || moved)) {
        setOpen(false);
    }

    if (seen.key !== key) {
        setSeen({ pathname, key });
    }

    const drawerOpen = open && !wide;
    const navRef = useRef<HTMLElement>(null);
    const toggleRef = useRef<HTMLButtonElement>(null);
    const close = useCallback(() => setOpen(false), []);

    // Turned past the breakpoint with the focus in the menu: the sidebar's link to this page (the
    // toggle is hidden there), or the toggle of the phone's menu, which is closed and inert
    useFocusOnLayoutChange({
        matches: wide,
        inside: (focused) => !!navRef.current?.contains(focused),
        target: () =>
            wide
                ? (navRef.current?.querySelector<HTMLElement>(
                      '#main-menu a[aria-current="page"]'
                  ) ?? navRef.current?.querySelector<HTMLElement>('#main-menu a'))
                : toggleRef.current,
    });

    // Escape closes it and gives the focus back to the toggle, which opened it
    useEscape(
        drawerOpen,
        useCallback(() => {
            setOpen(false);
            toggleRef.current?.focus();
        }, [])
    );

    // Closed on a phone by a link in it, the profile, Back or the toggle: the focus was in the menu,
    // now out of sight and inert, so it goes to the toggle, which opens it again (as Escape does);
    // not taken from where it is when it is somewhere on the page
    const wasOpenRef = useRef(false);

    useEffect(() => {
        if (wasOpenRef.current && !drawerOpen && !wide) {
            const focused = document.activeElement;

            if (!focused || focused === document.body || navRef.current?.contains(focused)) {
                toggleRef.current?.focus();
            }
        }

        wasOpenRef.current = drawerOpen;
    }, [drawerOpen, wide]);

    // Open, the menu is all there is: the page under it (the menu's siblings in #root) neither
    // scrolls with a swipe nor takes the focus from Tab, and screen readers skip it
    useEffect(() => {
        const nav = navRef.current;

        if (!drawerOpen || !nav) {
            return;
        }

        const { overflow } = document.body.style;
        const root = nav.parentElement;
        // The ones made inert here: not one that was inert already, it stays so when the menu closes
        const page = new Set<Element>();
        const hide = (element: Element) => {
            if (element !== nav && !element.hasAttribute('inert')) {
                element.setAttribute('inert', '');
                page.add(element);
            }
        };
        // A page that shows up while the menu is open (its data loaded after a Loader) too
        const observer = new MutationObserver((changes) =>
            changes.forEach(({ addedNodes }) =>
                addedNodes.forEach((node) => node instanceof Element && hide(node))
            )
        );

        document.body.style.overflow = 'hidden';
        [...(root?.children ?? [])].forEach(hide);

        if (root) {
            observer.observe(root, { childList: true });
        }

        return () => {
            observer.disconnect();
            document.body.style.overflow = overflow;
            page.forEach((element) => element.removeAttribute('inert'));
        };
    }, [drawerOpen]);

    // A link in the menu closes it, also one to the page already open
    const closeOnLink = (event: MouseEvent<HTMLElement>) => {
        if ((event.target as Element).closest('a')) {
            close();
        }
    };

    // The API ends the session on every device first (the token is still needed for that). The
    // browser forgets the token either way; unless the API confirmed it (it refused, did not answer
    // in time, or no longer took this token), the login page says the other sessions may still be
    // valid.
    const handleLogout = async () => {
        const revoked = await revokeSession(() =>
            Axios.post(getLogoutUrl(endpoint), {}, { timeout: 5000 })
        );

        logout();
        navigate('/login', { replace: true });

        if (!revoked) {
            const notification = useNotification.getState();

            notification.updateMessage('logoutFailed');
            notification.updateError(true);
            notification.updateShow(true);
        }
    };

    return (
        <nav
            className={`${styles.sidebar} ${drawerOpen ? styles.open : ''}`}
            aria-label={t('menu.navigation')}
            ref={navRef}
        >
            {/* Three lines that turn into an X: above the open menu, so it closes it too */}
            <button
                type="button"
                className={styles.toggle}
                ref={toggleRef}
                aria-expanded={drawerOpen}
                aria-controls="main-menu"
                aria-label={t(drawerOpen ? 'menu.close' : 'menu.open')}
                data-testid="menu-toggle"
                onClick={() => setOpen(!open)}
            >
                <span />
                <span />
                <span />
            </button>

            <div
                id="main-menu"
                className={styles.container}
                // Closed on a phone: out of sight, and out of reach of Tab and screen readers
                inert={!wide && !drawerOpen}
                onClick={closeOnLink}
            >
                <div>
                    <div
                        className={styles.profile}
                        onClick={() => {
                            close();
                            navigate(PATHS.PROFILE);
                        }}
                    >
                        <div className={styles.avatar}>
                            {useImage({
                                src: avatar && `${endpoint}/uploads/${avatar}`,
                                alt: name,
                            })}
                        </div>
                        <div className={styles.who}>
                            {name}
                            {companyName && <small data-testid="company-name">{companyName}</small>}
                        </div>
                    </div>

                    <ul className={styles.menu}>
                        {menuItems.map((item) => {
                            return (
                                <NavItem
                                    dataTestId={`main-link-${item.selector}`}
                                    key={item.selector}
                                    {...item}
                                />
                            );
                        })}
                    </ul>
                </div>

                <div className={styles.footer}>
                    <div className={styles.actions}>
                        <Button
                            text={t('button.logout')}
                            additionalClassName="large secondary"
                            onClick={() => void handleLogout()}
                        />
                    </div>

                    <div className={styles.version}>
                        <LanguageSelector></LanguageSelector>

                        <span title={__APP_BUILT_AT__}>
                            {versionLabel(__APP_VERSION__, __APP_BUILD__)}
                        </span>

                        <Link to={PATHS.CHANGELOG}>{t('changelog')}</Link>
                    </div>
                </div>
            </div>
        </nav>
    );
};

export default Navigation;
