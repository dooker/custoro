import { RefObject, useEffect, useRef } from 'react';

interface OutsideAlerterIF {
    ref: RefObject<HTMLDivElement | null>;
    callback: () => void;
}

// A finger that moves further than this is scrolling, not tapping
const tapSlop = 10;

// A tap or click outside the element calls back, a swipe that scrolls the page does not. Pointer
// events, not mousedown: iOS sends no mousedown for a tap on something that is not clickable (the
// page's background), so the open list stayed open on an iPhone; but pointerdown alone also came
// at the start of every swipe, so it waits for the pointer to come up where it went down (a
// scroll the browser takes over ends in pointercancel instead). The callback is read when the
// pointer comes up: a callback made anew in each render must not restart the listeners between
// down and up, which forgot where the tap began (a PDF that finished loading mid-tap)
export const useOutsideAlerter = ({ ref, callback }: OutsideAlerterIF) => {
    const callbackRef = useRef(callback);

    useEffect(() => {
        callbackRef.current = callback;
    }, [callback]);

    useEffect(() => {
        let start: { x: number; y: number } | null = null;

        const onDown = (event: PointerEvent) => {
            const outside = !!ref.current && !ref.current.contains(event.target as Node);

            start = outside ? { x: event.clientX, y: event.clientY } : null;
        };
        const onUp = (event: PointerEvent) => {
            if (
                start &&
                Math.abs(event.clientX - start.x) <= tapSlop &&
                Math.abs(event.clientY - start.y) <= tapSlop
            ) {
                callbackRef.current();
            }

            start = null;
        };
        const onCancel = () => {
            start = null;
        };

        document.addEventListener('pointerdown', onDown);
        document.addEventListener('pointerup', onUp);
        document.addEventListener('pointercancel', onCancel);

        return () => {
            document.removeEventListener('pointerdown', onDown);
            document.removeEventListener('pointerup', onUp);
            document.removeEventListener('pointercancel', onCancel);
        };
    }, [ref]);
};
