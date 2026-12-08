import { describe, expect, it } from 'vitest';
import {
    isCurrentOrLater,
    lastMonth,
    monthName,
    monthPeriod,
    previousMonth,
    shiftMonth,
} from './exportPeriod';

describe('previousMonth', () => {
    it('is the whole calendar month before today', () => {
        expect(previousMonth(new Date(2026, 10, 8))).toEqual({
            from: '2026-10-01',
            to: '2026-10-31',
        });
    });

    it('goes back over the new year and knows February', () => {
        expect(previousMonth(new Date(2027, 0, 15))).toEqual({
            from: '2026-12-01',
            to: '2026-12-31',
        });
        expect(previousMonth(new Date(2028, 2, 1))).toEqual({
            from: '2028-02-01',
            to: '2028-02-29',
        });
    });
});

describe('the month stepper', () => {
    it('starts on the month before today, over the new year', () => {
        expect(lastMonth(new Date(2027, 0, 15))).toEqual({ year: 2026, month: 11 });
    });

    it('steps over year ends both ways', () => {
        expect(shiftMonth({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 });
        expect(shiftMonth({ year: 2026, month: 0 }, -1)).toEqual({ year: 2025, month: 11 });
    });

    it('goes no further than the running month', () => {
        const today = new Date(2026, 11, 8);

        expect(isCurrentOrLater({ year: 2026, month: 10 }, today)).toBe(false);
        expect(isCurrentOrLater({ year: 2026, month: 11 }, today)).toBe(true);
        expect(isCurrentOrLater({ year: 2027, month: 0 }, today)).toBe(true);
    });

    it('names the month in English and in Estonian with a capital', () => {
        expect(monthName({ year: 2026, month: 10 }, 'en')).toBe('November 2026');
        expect(monthName({ year: 2026, month: 10 }, 'fun')).toBe('November 2026');
        expect(monthName({ year: 2026, month: 10 }, 'et')).toBe('November 2026');
        expect(monthPeriod({ year: 2028, month: 1 })).toEqual({
            from: '2028-02-01',
            to: '2028-02-29',
        });
    });
});
