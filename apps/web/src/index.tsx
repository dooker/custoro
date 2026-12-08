import { Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './i18n';
import Loader from './components/_shared/Loader/Loader';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { queryConfig } from './queryConfig';
import { setUpSentry } from './utils/sentry';
import { endpoint } from './variables';

// Error tracking in the browser: a DSN built in, or the one the API names (utils/sentry.ts)
void setUpSentry(import.meta.env.VITE_SENTRY_DSN, endpoint);

const queryClient = new QueryClient(queryConfig);

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Root element not found');

createRoot(rootElement).render(
    <Suspense fallback={<Loader />}>
        <QueryClientProvider client={queryClient}>
            <App />
        </QueryClientProvider>
    </Suspense>
);
