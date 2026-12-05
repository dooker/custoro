import { useEffect } from 'react';

/** Escape calls onEscape while active: the open menu or list over the page closes */
export const useEscape = (active: boolean, onEscape: () => void) => {
    useEffect(() => {
        if (!active) {
            return;
        }

        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onEscape();
            }
        };

        document.addEventListener('keydown', onKey);

        return () => document.removeEventListener('keydown', onKey);
    }, [active, onEscape]);
};
