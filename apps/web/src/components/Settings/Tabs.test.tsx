import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderScreen } from '../../test/renderScreen';
import { asPhone } from '../../test/screenWidth';
import { Tabs } from './Tabs';

// Below tablet landscape the sections are a list under one button
const phone = () => {
    asPhone();
    renderScreen(<Tabs doSave={vi.fn()} activeTab="general" setActiveTab={vi.fn()} />, {
        path: '/settings/general/',
        route: '*',
    });
};

const current = () => screen.getByTestId('settings-sections');

// Copilot review of PR 50: the focused section's button went away with the list, and the focus
// with it
describe('Settings sections on a phone', () => {
    it('gives the focus back to the section button on Escape', () => {
        phone();
        fireEvent.click(current());
        screen.getAllByRole('listitem')[1].querySelector('button')?.focus();

        fireEvent.keyDown(document, { key: 'Escape' });

        expect(current()).toHaveAttribute('aria-expanded', 'false');
        expect(current()).toHaveFocus();
    });

    it('gives the focus back to the section button when a section is picked', () => {
        phone();
        fireEvent.click(current());

        fireEvent.click(screen.getAllByRole('listitem')[1].querySelector('button') as Element);

        expect(screen.queryByRole('list')).toBeNull();
        expect(current()).toHaveFocus();
    });

    it('closes on a tap outside it without taking the focus', () => {
        phone();
        fireEvent.click(current());

        fireEvent.pointerDown(document.body);

        expect(current()).toHaveAttribute('aria-expanded', 'false');
        expect(current()).not.toHaveFocus();
    });
});
