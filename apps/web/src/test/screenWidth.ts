import { act } from '@testing-library/react';

// jsdom has no matchMedia, and the layout is mobile first (useMediaQuery answers "a phone" without
// it). This one answers min-width and max-width from window.innerWidth: jsdom's 1024 is a wide
// screen, asPhone() makes it a phone, and setWidth() turns the screen while a test runs (a tablet
// rotated), telling every useMediaQuery whose answer changed. setup.ts installs it and puts the
// wide screen back after each test.
export const wideWidth = 1024;
export const phoneWidth = 375;

type Listener = (event: MediaQueryListEvent) => void;

const listeners = new Map<string, Set<Listener>>();

/** Only a query about the width: anything else (prefers-reduced-motion, print) does not match */
export const widthMatches = (query: string, width = window.innerWidth): boolean => {
    const sides = [...query.matchAll(/\((min|max)-width:\s*(\d+(?:\.\d+)?)px\)/g)];

    return (
        sides.length > 0 &&
        sides.every(([, side, px]) => (side === 'min' ? width >= Number(px) : width <= Number(px)))
    );
};

export const installMatchMedia = () => {
    window.matchMedia = (query: string): MediaQueryList => {
        const add = (_: string, listener: Listener) => {
            listeners.set(query, (listeners.get(query) ?? new Set()).add(listener));
        };
        const remove = (_: string, listener: Listener) => listeners.get(query)?.delete(listener);

        return {
            media: query,
            get matches() {
                return widthMatches(query);
            },
            onchange: null,
            addListener: (listener) => add('change', listener as Listener),
            removeListener: (listener) => remove('change', listener as Listener),
            addEventListener: (type: string, listener: EventListenerOrEventListenerObject) =>
                add(type, listener as Listener),
            removeEventListener: (type: string, listener: EventListenerOrEventListenerObject) =>
                remove(type, listener as Listener),
            dispatchEvent: () => false,
        } as MediaQueryList;
    };
};

/** A phone's screen (mobile first: the drawer menu, the settings' section picker) */
export const asPhone = () => {
    window.innerWidth = phoneWidth;
};

/** The screen turned to another width while the page is open */
export const setWidth = (width: number) =>
    act(() => {
        const before = window.innerWidth;

        window.innerWidth = width;
        listeners.forEach((set, query) => {
            const matches = widthMatches(query);

            if (matches !== widthMatches(query, before)) {
                set.forEach((listener) =>
                    listener({ matches, media: query } as MediaQueryListEvent)
                );
            }
        });
    });

export const resetWidth = () => {
    window.innerWidth = wideWidth;
    listeners.clear();
};
