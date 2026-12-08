import * as Sentry from '@sentry/react';
import { scrubSentryPayload } from './sentryScrub';
import { releaseName } from './buildInfo';

const startSentry = (dsn: string) =>
    Sentry.init({
        dsn,
        // Errors are grouped by the build they happened in, named like the API's
        release: releaseName(__APP_VERSION__, __APP_BUILD__),
        integrations: [
            Sentry.browserTracingIntegration(),
            Sentry.replayIntegration({ beforeAddRecordingEvent: scrubSentryPayload }),
        ],
        // Keeps password reset tokens and public PDF links out of everything sent to Sentry
        beforeSend: scrubSentryPayload,
        beforeSendTransaction: scrubSentryPayload,
        beforeBreadcrumb: scrubSentryPayload,
        // A tenth of the page loads in production, like the API (SENTRY_TRACES_SAMPLE_RATE)
        tracesSampleRate: import.meta.env.PROD ? 0.1 : 1.0,
        // Replays (text and inputs masked, Sentry's default) only of sessions that had an error:
        // customer and invoice data stay off Sentry otherwise
        replaysSessionSampleRate: 0,
        replaysOnErrorSampleRate: 1.0,
        // Traces follow requests to the API of this origin (/api), the default; the example
        // host that was here sent trace headers to any localhost
    });

/**
 * Error tracking in the browser, off unless a DSN is set: one built in (VITE_SENTRY_DSN, an image
 * built with WEB_SENTRY_DSN) starts it at once; otherwise the API's GET / names one from the
 * server's WEB_SENTRY_DSN, so the prebuilt bundle and images report too. Without a DSN, or with
 * the API unreachable, nothing is sent and nothing breaks.
 */
export const setUpSentry = async (
    builtIn: string | undefined,
    apiEndpoint: string,
    fetchJson: (url: string) => Promise<unknown> = (url) =>
        fetch(url, { credentials: 'omit' }).then((response) => response.json())
): Promise<string | undefined> => {
    let dsn = builtIn?.trim() || undefined;

    if (!dsn) {
        try {
            const info = (await fetchJson(`${apiEndpoint}/`)) as { webSentryDsn?: unknown };

            dsn = typeof info?.webSentryDsn === 'string' ? info.webSentryDsn : undefined;
        } catch {
            dsn = undefined;
        }
    }

    if (dsn) {
        startSentry(dsn);
    }

    return dsn;
};
