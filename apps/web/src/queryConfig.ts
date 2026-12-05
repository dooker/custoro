import type { QueryClientConfig } from '@tanstack/react-query';

// The app's query cache: an answer counts as fresh for five minutes, so a form opened again shows
// at once without asking the API. Lists are never fresh, they read again on every visit (useResourceList)
export const queryConfig: QueryClientConfig = {
    defaultOptions: {
        queries: {
            staleTime: 1000 * 60 * 5,
        },
    },
};
