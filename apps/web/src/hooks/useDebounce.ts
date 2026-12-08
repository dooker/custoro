import { useEffect, useMemo, useRef } from 'react';

interface DebounceOptionsIF {
    // Drop a call still waiting when the component is gone. A search box wants this (it must not
    // move the user back to a list they left); a form's autosave does not (it saves what was
    // typed just before leaving).
    cancelOnUnmount?: boolean;
}

/**
 * A function that calls `callback` once typing pauses for `delay` ms, with the last arguments.
 * It calls the newest `callback`, so a waiting call uses the current state (the list's page size,
 * the form's other fields), not the state of the render it was made in.
 */
export const useDebounce = <T extends Array<unknown>>(
    callback: (...args: T) => void,
    delay: number,
    { cancelOnUnmount = false }: DebounceOptionsIF = {}
) => {
    const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const latestRef = useRef(callback);

    useEffect(() => {
        latestRef.current = callback;
    });

    useEffect(
        () => () => {
            if (cancelOnUnmount && timerRef.current !== undefined) {
                clearTimeout(timerRef.current);
            }
        },
        [cancelOnUnmount]
    );

    // The arguments of the call still waiting, for flush()
    const pendingRef = useRef<T | undefined>(undefined);

    return useMemo(() => {
        const debounced = (...args: T) => {
            if (timerRef.current !== undefined) {
                clearTimeout(timerRef.current);
            }

            pendingRef.current = args;
            timerRef.current = setTimeout(() => {
                timerRef.current = undefined;
                pendingRef.current = undefined;
                latestRef.current(...args);
            }, delay);
        };

        // Makes the waiting call now, if there is one: a step that needs what was just typed (an
        // offer made into an invoice copies its lines) must not run before it is saved
        const flush = () => {
            const args = pendingRef.current;

            if (timerRef.current === undefined || args === undefined) {
                return;
            }

            clearTimeout(timerRef.current);
            timerRef.current = undefined;
            pendingRef.current = undefined;
            latestRef.current(...args);
        };

        return Object.assign(debounced, { flush });
    }, [delay]);
};
