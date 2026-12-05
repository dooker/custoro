import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderScreen } from '../../../test/renderScreen';
import { asPhone } from '../../../test/screenWidth';
import Navigation from './Navigation';

vi.mock('../../../contexts/Auth', () => ({
    useAuth: () => ({
        user: { name: 'Captain Ledger', role: 'admin', owner: 1 },
        logout: vi.fn(),
    }),
}));

const openMenu = () => screen.getByRole('button', { name: 'Open the menu' });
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

        fireEvent.click(screen.getByRole('button', { name: 'Close the menu' }));

        expect(page).not.toHaveAttribute('inert');
    });

    it('closes when a page is opened from it', () => {
        phone();
        fireEvent.click(openMenu());

        fireEvent.click(screen.getByTestId('main-link-products'));

        expect(openMenu()).toHaveAttribute('aria-expanded', 'false');
        expect(menu()).toHaveAttribute('inert');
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
