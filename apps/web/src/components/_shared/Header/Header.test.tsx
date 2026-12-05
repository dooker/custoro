import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import Header from './Header';
import { pageTitle } from '../../../shared/pageTitle';

// The login Header reads its company from; none unless a test sets one
const auth = vi.hoisted(() => ({
    current: undefined as { user: { companyName: string } } | undefined,
}));

vi.mock('../../../contexts/Auth', () => ({ useOptionalAuth: () => auth.current }));

// Copilot review of PR 46: the company page marked its Save and Switch buttons with a "disabled"
// class while a request ran, which stops the mouse (pointer-events) but not Enter or Space on a
// focused button, so a second request could start before the first one answered.
describe('Header buttons', () => {
    it('a disabled button is disabled for the keyboard too, not only greyed', () => {
        const onClick = vi.fn();
        render(
            <Header
                title="Company"
                buttons={[{ label: 'button.save', onClick, disabled: true, dataTestId: 'save' }]}
            />
        );

        const save = screen.getByTestId('save');

        expect(save).toBeDisabled();
        fireEvent.click(save);
        expect(onClick).not.toHaveBeenCalled();
    });

    it('takes the old "disabled" class as disabled as well', () => {
        render(
            <Header
                title="Company"
                buttons={[
                    { label: 'button.save', classname: 'primary disabled', dataTestId: 'save' },
                ]}
            />
        );

        expect(screen.getByTestId('save')).toBeDisabled();
    });

    it('leaves the other buttons as they are', () => {
        const onClick = vi.fn();
        render(
            <Header
                title="Company"
                buttons={[{ label: 'button.save', onClick, dataTestId: 'save' }]}
            />
        );

        fireEvent.click(screen.getByTestId('save'));
        expect(screen.getByTestId('save')).toBeEnabled();
        expect(onClick).toHaveBeenCalledOnce();
    });
});

// Issue 66: every browser tab said only "Custoro"
describe('the browser tab', () => {
    it('names the page, the company and Custoro, and only Custoro again when the page goes', () => {
        const page = render(<Header title="Invoice #28572" />);

        expect(document.title).toBe('Invoice #28572 · Custoro');

        page.unmount();
        expect(document.title).toBe('Custoro');
    });

    it("puts the signed-in user's company between the page and Custoro", () => {
        auth.current = { user: { companyName: 'Quantum Desk Co.' } };
        try {
            render(<Header title="Customers" />);

            expect(document.title).toBe('Customers · Quantum Desk Co. · Custoro');
        } finally {
            auth.current = undefined;
        }
    });

    it('leaves out a company that is not known', () => {
        expect(pageTitle('Customers', 'Quantum Desk Co.')).toBe(
            'Customers · Quantum Desk Co. · Custoro'
        );
        expect(pageTitle('Customers', undefined)).toBe('Customers · Custoro');
        expect(pageTitle('Customers', '')).toBe('Customers · Custoro');
    });
});
