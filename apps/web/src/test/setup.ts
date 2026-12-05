import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { installMatchMedia, resetWidth } from './screenWidth';

// Not in a test that runs in Node's environment (changelogFile.test.ts)
if (typeof window !== 'undefined') {
    installMatchMedia();
}

// Automatically unmounts React trees after each test to prevent memory leaks
afterEach(() => {
    cleanup();

    if (typeof window !== 'undefined') {
        resetWidth();
    }
});
