import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderScreen } from '../../test/renderScreen';
import { asPhone, setWidth } from '../../test/screenWidth';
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

    // Review of PR 50: Tab past the last section left the list over the form's first field
    it('closes when the focus leaves it', () => {
        phone();
        fireEvent.click(current());

        const sections = screen
            .getAllByRole('listitem')
            .map((item) => item.querySelector('button'));
        const field = document.createElement('input');

        document.body.appendChild(field);
        fireEvent.blur(sections[5] as Element, { relatedTarget: field });

        expect(current()).toHaveAttribute('aria-expanded', 'false');
        field.remove();
    });

    // Review of 5.4.0: Safari focuses no button on a click and takes the focus off the one that
    // has it when another is pressed, so the list closed before the click and the pick was lost
    it('takes a section pressed in Safari, which blurs the section button to nowhere', () => {
        const setActiveTab = vi.fn();

        asPhone();
        renderScreen(<Tabs doSave={vi.fn()} activeTab="general" setActiveTab={setActiveTab} />, {
            path: '/settings/general/',
            route: '*',
        });
        fireEvent.click(current());
        fireEvent.click(screen.getAllByRole('listitem')[1].querySelector('button') as Element);
        fireEvent.click(current());

        fireEvent.blur(current(), { relatedTarget: null });
        fireEvent.click(screen.getAllByRole('listitem')[2].querySelector('button') as Element);

        expect(setActiveTab).toHaveBeenLastCalledWith('invoice');
    });

    it('stays open while the focus moves inside it', () => {
        phone();
        fireEvent.click(current());

        const sections = screen
            .getAllByRole('listitem')
            .map((item) => item.querySelector('button'));

        fireEvent.blur(sections[0] as Element, { relatedTarget: sections[1] });

        expect(current()).toHaveAttribute('aria-expanded', 'true');
        expect(current()).toHaveAttribute('aria-controls', 'settings-sections');
    });

    // Review of PR 50: aria-controls named a list that is not there while closed
    it('names the list it controls only while it is open', () => {
        phone();

        expect(current()).not.toHaveAttribute('aria-controls');
    });

    // Review of PR 50: turned to the tabs and back, a tablet found the list open again
    it('is closed again after the screen was wide for a while', () => {
        phone();
        fireEvent.click(current());

        setWidth(1024);
        setWidth(375);

        expect(current()).toHaveAttribute('aria-expanded', 'false');
    });

    it('closes on a tap outside it without taking the focus', () => {
        phone();
        fireEvent.click(current());

        fireEvent.pointerDown(document.body);
        fireEvent.pointerUp(document.body);

        expect(current()).toHaveAttribute('aria-expanded', 'false');
        expect(current()).not.toHaveFocus();
    });
});

// Copilot review of PR 50 (needs a closer look): the focused tab or section button went away with
// its layout when the screen turned
describe('Settings sections when the screen turns', () => {
    it('gives the focus to the section button when the tabs become the list', () => {
        renderScreen(<Tabs doSave={vi.fn()} activeTab="pdf" setActiveTab={vi.fn()} />, {
            path: '/settings/pdf/',
            route: '*',
        });
        screen.getAllByRole('button')[3].focus();

        setWidth(375);

        expect(current()).toHaveFocus();
    });

    it('gives the focus to the open section’s tab when the list becomes tabs', () => {
        asPhone();
        renderScreen(<Tabs doSave={vi.fn()} activeTab="pdf" setActiveTab={vi.fn()} />, {
            path: '/settings/pdf/',
            route: '*',
        });
        current().focus();

        setWidth(1024);

        expect(screen.getByRole('button', { name: 'Pdf settings' })).toHaveFocus();
    });
});
