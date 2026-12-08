import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as Sentry from '@sentry/react';
import { setUpSentry } from './sentry';

vi.mock('@sentry/react', () => ({
    init: vi.fn(),
    browserTracingIntegration: vi.fn(),
    replayIntegration: vi.fn(),
}));

const dsn = 'https://abc123@o4507.ingest.de.sentry.io/4508';

describe('setUpSentry', () => {
    beforeEach(() => vi.mocked(Sentry.init).mockClear());

    it('starts with a built-in DSN without asking the API', async () => {
        const fetchJson = vi.fn();

        expect(await setUpSentry(dsn, '/api', fetchJson)).toBe(dsn);
        expect(fetchJson).not.toHaveBeenCalled();
        expect(Sentry.init).toHaveBeenCalledWith(expect.objectContaining({ dsn }));
    });

    it('takes the DSN the API names when none is built in', async () => {
        const fetchJson = vi.fn().mockResolvedValue({ message: 'Custoro API', webSentryDsn: dsn });

        expect(await setUpSentry('', '/api', fetchJson)).toBe(dsn);
        expect(fetchJson).toHaveBeenCalledWith('/api/');
        expect(Sentry.init).toHaveBeenCalledWith(expect.objectContaining({ dsn }));
    });

    it('stays off when the API names none, answers oddly or cannot be reached', async () => {
        for (const fetchJson of [
            vi.fn().mockResolvedValue({ message: 'Custoro API' }),
            vi.fn().mockResolvedValue({ webSentryDsn: 42 }),
            vi.fn().mockResolvedValue(null),
            vi.fn().mockRejectedValue(new TypeError('Failed to fetch')),
        ]) {
            expect(await setUpSentry(undefined, '/api', fetchJson)).toBeUndefined();
        }

        expect(Sentry.init).not.toHaveBeenCalled();
    });
});
