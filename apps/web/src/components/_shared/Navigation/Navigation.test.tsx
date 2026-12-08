import { fireEvent, screen, waitFor } from '@testing-library/react';
import { useNavigate } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { renderScreen } from '../../../test/renderScreen';
import { asPhone, setWidth } from '../../../test/screenWidth';
import Navigation from './Navigation';

vi.mock('../../../contexts/Auth', () => ({
    useAuth: () => ({
        user: { name: 'Captain Ledger', role: 'admin', owner: 1 },
        logout: vi.fn(),
    }),
}));

const openMenu = () => screen.getByRole('button', { name: 'Open the menu' });
const closeMenu = () => screen.getByRole('button', { name: 'Close the menu' });

// A page change that is not a link in the menu: Back, or the page itself going elsewhere
const GoBack = () => {
    const navigate = useNavigate();

    return (
        <button type="button" onClick={() => navigate('/products/1/')}>
            Back
        </button>
    );
};
// The same list filtered, then Back to it unfiltered; and a list that writes the rows that fit
// into its address (useFitRows), which replaces the entry: the page stays the same
const ListHistory = () => {
    const navigate = useNavigate();

    return (
        <>
            <button type="button" onClick={() => navigate('/customers/1/?q=Orbit')}>
                Filter
            </button>
            <button type="button" onClick={() => navigate(-1)}>
                History back
            </button>
            <button
                type="button"
                onClick={() => navigate('/customers/1/?size=12', { replace: true })}
            >
                Fit
            </button>
            <button
                type="button"
                onClick={() => navigate('/customers/3/?size=8', { replace: true })}
            >
                Fit fewer
            </button>
            <button type="button" onClick={() => navigate('/products/1/', { replace: true })}>
                Replace with another list
            </button>
            <button
                type="button"
                onClick={() => navigate('/worksheets/1/7/3/?size=8', { replace: true })}
            >
                Fit fewer worksheets
            </button>
            <button
                type="button"
                onClick={() => navigate('/worksheets/1/8/2/?size=8', { replace: true })}
            >
                Replace with another customer's worksheets
            </button>
        </>
    );
};
const menu = () => document.getElementById('main-menu') as HTMLElement;

// On every path, as in the app: the menu stays while the page under it changes
const phone = () => {
    asPhone();
    renderScreen(<Navigation />, { path: '/customers/1/', route: '*' });
};

describe('Navigation on a phone', () => {
    it('starts closed, out of reach of Tab and screen readers', () => {
        phone();

        expect(openMenu()).toHaveAttribute('aria-expanded', 'false');
        expect(menu()).toHaveAttribute('inert');
    });

    it('opens over the page from the toggle, which then closes it', () => {
        phone();

        fireEvent.click(openMenu());

        const close = screen.getByRole('button', { name: 'Close the menu' });

        expect(close).toHaveAttribute('aria-expanded', 'true');
        expect(menu()).not.toHaveAttribute('inert');
        // The page under it does not scroll with a swipe
        expect(document.body.style.overflow).toBe('hidden');

        fireEvent.click(close);

        expect(openMenu()).toHaveAttribute('aria-expanded', 'false');
        expect(document.body.style.overflow).toBe('');
    });

    it('closes with Escape', () => {
        phone();
        fireEvent.click(openMenu());

        fireEvent.keyDown(document, { key: 'Escape' });

        expect(openMenu()).toHaveAttribute('aria-expanded', 'false');
        expect(menu()).toHaveAttribute('inert');
        // Back on the toggle that opened it, not lost on the page (Copilot, PR 50)
        expect(openMenu()).toHaveFocus();
    });

    // Copilot review of PR 50: Tab went past the menu to the covered page's fields
    it('keeps Tab and screen readers out of the page under it while open', () => {
        asPhone();

        const { container } = renderScreen(
            <>
                <Navigation />
                <main data-testid="page">
                    <button type="button">Save</button>
                </main>
            </>,
            { path: '/customers/1/', route: '*' }
        );
        const page = screen.getByTestId('page');

        expect(page).not.toHaveAttribute('inert');

        fireEvent.click(openMenu());

        expect(page).toHaveAttribute('inert');
        expect(container.querySelector('nav')).not.toHaveAttribute('inert');

        fireEvent.click(closeMenu());

        expect(page).not.toHaveAttribute('inert');
    });

    it('closes when a page is opened from it', () => {
        phone();
        fireEvent.click(openMenu());

        fireEvent.click(screen.getByTestId('main-link-products'));

        expect(openMenu()).toHaveAttribute('aria-expanded', 'false');
        expect(menu()).toHaveAttribute('inert');
    });

    // Copilot review of PR 50: a link chosen with the keyboard left the focus on it, out of sight
    it.each([
        ['another page', 'main-link-products'],
        ['the page already open', 'main-link-customers'],
    ])('gives the focus back to the toggle after a link to %s', (_, link) => {
        phone();
        fireEvent.click(openMenu());
        screen.getByTestId(link).focus();

        fireEvent.click(screen.getByTestId(link));

        expect(openMenu()).toHaveFocus();
    });

    // Review of PR 50: Back left the menu open over the new page, which Tab could reach
    it('closes on any page change, Back too, and the page is reachable again', () => {
        asPhone();
        renderScreen(
            <>
                <Navigation />
                <GoBack />
            </>,
            { path: '/customers/1/', route: '*' }
        );
        fireEvent.click(openMenu());

        fireEvent.click(screen.getByRole('button', { name: 'Back' }));

        expect(openMenu()).toHaveAttribute('aria-expanded', 'false');
        expect(document.body.style.overflow).toBe('');
        expect(document.querySelectorAll('[inert]:not(#main-menu)')).toHaveLength(0);
    });

    // Copilot review of PR 50: Back from a filtered list to the same list left the menu open
    it('closes on Back that changes only the query', () => {
        asPhone();
        renderScreen(
            <>
                <Navigation />
                <ListHistory />
            </>,
            { path: '/customers/1/', route: '*' }
        );
        fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
        fireEvent.click(openMenu());

        fireEvent.click(screen.getByRole('button', { name: 'History back' }));

        expect(openMenu()).toHaveAttribute('aria-expanded', 'false');
        expect(document.querySelectorAll('[inert]:not(#main-menu)')).toHaveLength(0);
    });

    // The list under it writing its rows into the address is not a page change
    it('stays open when the page under it only rewrites its query', () => {
        asPhone();
        renderScreen(
            <>
                <Navigation />
                <ListHistory />
            </>,
            { path: '/customers/1/', route: '*' }
        );
        fireEvent.click(openMenu());

        fireEvent.click(screen.getByRole('button', { name: 'Fit' }));

        expect(closeMenu()).toHaveAttribute('aria-expanded', 'true');
    });

    // Review of 5.4.0: a turned phone fits fewer rows, and the list moves to the page that keeps
    // its first row on screen
    it('stays open when the list under it moves to the page that fits', () => {
        asPhone();
        renderScreen(
            <>
                <Navigation />
                <ListHistory />
            </>,
            { path: '/customers/2/', route: '*' }
        );
        fireEvent.click(openMenu());

        fireEvent.click(screen.getByRole('button', { name: 'Fit fewer' }));

        expect(closeMenu()).toHaveAttribute('aria-expanded', 'true');
    });

    // Copilot review of PR 80: a customer's worksheets (/worksheets/1/7/2/) are paged as well
    it("stays open when a customer's worksheets move to the page that fits", () => {
        asPhone();
        renderScreen(
            <>
                <Navigation />
                <ListHistory />
            </>,
            { path: '/worksheets/1/7/2/', route: '*' }
        );
        fireEvent.click(openMenu());

        fireEvent.click(screen.getByRole('button', { name: 'Fit fewer worksheets' }));

        expect(closeMenu()).toHaveAttribute('aria-expanded', 'true');
    });

    it("closes when another customer's worksheets replace the page under it", () => {
        asPhone();
        renderScreen(
            <>
                <Navigation />
                <ListHistory />
            </>,
            { path: '/worksheets/1/7/2/', route: '*' }
        );
        fireEvent.click(openMenu());

        fireEvent.click(
            screen.getByRole('button', { name: "Replace with another customer's worksheets" })
        );

        expect(openMenu()).toHaveAttribute('aria-expanded', 'false');
    });

    it('closes when another list replaces the page under it', () => {
        asPhone();
        renderScreen(
            <>
                <Navigation />
                <ListHistory />
            </>,
            { path: '/customers/2/', route: '*' }
        );
        fireEvent.click(openMenu());

        fireEvent.click(screen.getByRole('button', { name: 'Replace with another list' }));

        expect(openMenu()).toHaveAttribute('aria-expanded', 'false');
    });

    // Review of PR 50: a page that loaded after the menu opened (a Loader first) was reachable
    it('keeps out of reach a page that shows up while it is open', async () => {
        asPhone();

        const { container } = renderScreen(<Navigation />, { path: '/customers/1/', route: '*' });

        fireEvent.click(openMenu());

        const late = document.createElement('main');

        container.appendChild(late);
        await waitFor(() => expect(late).toHaveAttribute('inert'));

        fireEvent.click(closeMenu());

        expect(late).not.toHaveAttribute('inert');
    });

    // Review of PR 50: turned to a sidebar and back, a tablet found the menu open again
    it('stays closed after the screen was wide for a while', () => {
        phone();
        fireEvent.click(openMenu());

        setWidth(1024);
        setWidth(375);

        expect(openMenu()).toHaveAttribute('aria-expanded', 'false');
        expect(document.body.style.overflow).toBe('');
    });
});

// Copilot review of PR 50 (needs a closer look): a resize past the breakpoint hid the focused
// link or toggle, and the focus was nowhere
describe('Navigation when the screen turns', () => {
    it('gives the focus to the toggle when the sidebar becomes the phone menu', () => {
        renderScreen(<Navigation />, { path: '/customers/1/', route: '*' });
        screen.getByTestId('main-link-products').focus();

        setWidth(375);

        expect(openMenu()).toHaveFocus();
    });

    it('gives the focus to the link of the page open when the toggle is hidden', () => {
        phone();
        openMenu().focus();
        // The stylesheet hides it from 900 px; jsdom has none
        openMenu().style.display = 'none';

        setWidth(1024);

        expect(screen.getByTestId('main-link-customers')).toHaveFocus();
    });

    // Copilot review of PR 73: the open menu's link stays where it was as the sidebar, and the
    // focus was taken from it
    it('leaves the focus on a menu link that is still there', () => {
        phone();
        fireEvent.click(openMenu());
        screen.getByTestId('main-link-products').focus();

        setWidth(1024);

        expect(screen.getByTestId('main-link-products')).toHaveFocus();
    });

    it('leaves the focus alone after a tap on the page’s background', () => {
        renderScreen(<Navigation />, { path: '/customers/1/', route: '*' });
        const link = screen.getByTestId('main-link-products');

        link.focus();
        fireEvent.pointerDown(document.body);
        link.blur();

        setWidth(375);

        expect(document.body).toHaveFocus();
    });

    it('leaves the focus where it is when it was on the page', () => {
        renderScreen(
            <>
                <Navigation />
                <button type="button">Save</button>
            </>,
            { path: '/customers/1/', route: '*' }
        );
        screen.getByRole('button', { name: 'Save' }).focus();

        setWidth(375);

        expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();
    });
});

describe('Navigation on a wide screen', () => {
    it('is always there as a sidebar, whatever the toggle says', () => {
        renderScreen(<Navigation />, { path: '/customers/1/' });

        expect(menu()).not.toHaveAttribute('inert');

        fireEvent.click(openMenu());

        // The toggle is hidden by the stylesheet there; a click on it changes nothing
        expect(openMenu()).toHaveAttribute('aria-expanded', 'false');
        expect(document.body.style.overflow).toBe('');
    });
});
