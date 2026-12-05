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
const menu = () => document.getElementById('main-menu') as HTMLElement;

describe('Navigation on a phone', () => {
    // On every path, as in the app: the menu stays while the page under it changes
    const phone = () => {
        asPhone();
        renderScreen(<Navigation />, { path: '/customers/1/', route: '*' });
    };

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
