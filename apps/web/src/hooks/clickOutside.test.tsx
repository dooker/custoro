import { useRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useOutsideAlerter } from './clickOutside';

const Popup = ({ onOutside }: { onOutside: () => void }) => {
    const ref = useRef<HTMLDivElement>(null);

    useOutsideAlerter({ ref, callback: onOutside });

    return (
        <>
            <div ref={ref}>
                <button type="button">Inside</button>
            </div>
            <p>Page</p>
        </>
    );
};

const setup = () => {
    const onOutside = vi.fn();

    render(<Popup onOutside={onOutside} />);

    return { onOutside, page: screen.getByText('Page'), inside: screen.getByText('Inside') };
};

describe('useOutsideAlerter', () => {
    it('calls back for a tap or click outside', () => {
        const { onOutside, page } = setup();

        fireEvent.pointerDown(page, { clientX: 20, clientY: 300 });
        fireEvent.pointerUp(page, { clientX: 22, clientY: 303 });

        expect(onOutside).toHaveBeenCalledTimes(1);
    });

    it('does not for a tap inside', () => {
        const { onOutside, inside } = setup();

        fireEvent.pointerDown(inside, { clientX: 20, clientY: 20 });
        fireEvent.pointerUp(inside, { clientX: 20, clientY: 20 });

        expect(onOutside).not.toHaveBeenCalled();
    });

    // Review of PR 50: with pointerdown alone, starting to scroll the page closed the date picker
    it('does not for a swipe that scrolls the page', () => {
        const { onOutside, page } = setup();

        fireEvent.pointerDown(page, { clientX: 20, clientY: 300 });
        fireEvent.pointerCancel(page);
        fireEvent.pointerUp(page, { clientX: 20, clientY: 120 });

        expect(onOutside).not.toHaveBeenCalled();
    });

    it('does not when the pointer comes up somewhere else', () => {
        const { onOutside, page } = setup();

        fireEvent.pointerDown(page, { clientX: 20, clientY: 300 });
        fireEvent.pointerUp(page, { clientX: 20, clientY: 200 });

        expect(onOutside).not.toHaveBeenCalled();
    });
});
