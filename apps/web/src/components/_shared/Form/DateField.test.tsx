import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import DateField from './DateField';

vi.mock('../../../hooks/useSafeTranslation', () => ({
    useSafeTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));

const renderField = () =>
    render(<DateField id="day" label="Invoice date" value="2026-12-08" onChange={vi.fn()} />);

describe('DateField', () => {
    it('opens the calendar from the field, and Escape there closes it', () => {
        renderField();
        fireEvent.click(screen.getByLabelText('Invoice date', { selector: 'input' }));
        expect(screen.getByRole('dialog')).toBeTruthy();

        fireEvent.keyDown(screen.getByLabelText('Invoice date', { selector: 'input' }), {
            key: 'Escape',
        });
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    // Copilot review of PR 80: with the focus on a day or a month arrow, Escape did nothing
    it('closes on Escape from a day of the calendar, and gives the focus back to the field', () => {
        renderField();

        const field = screen.getByLabelText('Invoice date', { selector: 'input' });

        fireEvent.click(field);

        const day = screen
            .getAllByRole('button')
            .find((button) => /8/.test(button.textContent ?? ''));

        act(() => day?.focus());
        fireEvent.keyDown(day as HTMLElement, { key: 'Escape' });

        expect(screen.queryByRole('dialog')).toBeNull();
        expect(document.activeElement).toBe(field);
    });
});
