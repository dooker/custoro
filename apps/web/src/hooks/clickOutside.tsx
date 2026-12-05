import { RefObject, useEffect } from 'react';

interface OutsideAlerterIF {
    ref: RefObject<HTMLDivElement | null>;
    callback: () => void;
}

// pointerdown, not mousedown: iOS sends no mousedown for a tap on something that is not clickable
// (the page's background), so the open list stayed open on an iPhone
export const useOutsideAlerter = ({ ref, callback }: OutsideAlerterIF) => {
    useEffect(() => {
        const handleClickOutside = (event: Event) => {
            if (ref && ref.current && !ref.current.contains(event.target as Node)) {
                callback();
            }
        };

        document.addEventListener('pointerdown', handleClickOutside);

        return () => {
            document.removeEventListener('pointerdown', handleClickOutside);
        };
    }, [ref, callback]);
};
