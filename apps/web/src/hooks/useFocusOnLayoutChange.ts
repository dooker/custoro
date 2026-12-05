import { useEffect, useRef } from 'react';

interface FocusOnLayoutChangeIF {
    // The answer of the media query that swaps the layout (wideScreen)
    matches: boolean;
    // Whether an element belongs to this part of the page, in either layout
    inside: (element: Element) => boolean;
    // What takes the focus in the new layout
    target: () => HTMLElement | null | undefined;
}

/**
 * Keeps the keyboard's place when the screen turns: a tablet rotated or a window resized past a
 * breakpoint swaps one layout for another (the sidebar for the phone's menu, the settings' tabs for
 * their list), and the focused button went with the old one, leaving the focus nowhere. If the
 * focus was last in this part of the page and is now lost (on the body, or still on the hidden
 * element), the new layout's target gets it.
 *
 * Where the focus is gets noted all along, not when the query changes: in a browser React has
 * already swapped the layout by then (its own listener ran first), and a removed element gives no
 * focus event. A tap counts too, so a click on the page's background after the menu is not taken
 * for focus in the menu.
 */
export const useFocusOnLayoutChange = ({ matches, inside, target }: FocusOnLayoutChangeIF) => {
    const wasInsideRef = useRef(false);
    const latestRef = useRef({ inside, target });

    useEffect(() => {
        latestRef.current = { inside, target };
    });

    useEffect(() => {
        const note = (event: Event) => {
            wasInsideRef.current =
                event.target instanceof Element && latestRef.current.inside(event.target);
        };

        document.addEventListener('focusin', note);
        document.addEventListener('pointerdown', note);

        return () => {
            document.removeEventListener('focusin', note);
            document.removeEventListener('pointerdown', note);
        };
    }, []);

    useEffect(() => {
        const focused = document.activeElement;
        const lost = !focused || focused === document.body || latestRef.current.inside(focused);

        if (wasInsideRef.current && lost) {
            latestRef.current.target()?.focus();
        }
        // Only when the layout changes, not on every render
    }, [matches]);
};
