import { describe, expect, it } from 'vitest';
import { barHeights, euros, monthLabel } from './statsFormat';

describe('dashboard number formats', () => {
    it('shows whole euros in the app language', () => {
        expect(euros(1990849, 'en')).toBe('€19,908');
        expect(euros(1990849, 'et').replace(/\s/g, ' ')).toBe('19 908 €');
        expect(euros(0, 'fun')).toBe('€0');
    });

    it('names the months', () => {
        expect(monthLabel('2026-11', 'en', 'long')).toBe('November 2026');
        expect(monthLabel('2026-01', 'et', 'narrow')).toBe('J');
        expect(monthLabel('2026-12', 'en', 'short')).toBe('Dec');
    });

    it('sizes the bars against the highest month, and none when nothing was billed', () => {
        expect(barHeights([{ net: 50 }, { net: 200 }, { net: 0 }])).toEqual([25, 100, 0]);
        expect(barHeights([{ net: 0 }, { net: 0 }])).toEqual([0, 0]);
        // A credit note month (below zero) draws no bar
        expect(barHeights([{ net: -100 }, { net: 100 }])).toEqual([0, 100]);
    });
});
