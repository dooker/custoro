// The period of the invoice export: a calendar month (the usual one for the accountant), or any
// From/To the admin picks. Days are YYYY-MM-DD of the local calendar, as the API takes them.
const day = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export interface Period {
    from: string;
    to: string;
}

// month: 0 for January, as Date counts them
export interface Month {
    year: number;
    month: number;
}

const monthOf = (date: Date): Month => ({ year: date.getFullYear(), month: date.getMonth() });

/** The month `delta` months after (or before, negative) the given one, over year ends */
export const shiftMonth = ({ year, month }: Month, delta: number): Month =>
    monthOf(new Date(year, month + delta, 1));

/** The month the export starts with: the one before today's */
export const lastMonth = (today: Date = new Date()): Month => shiftMonth(monthOf(today), -1);

/** Whether the month is today's or later: the stepper goes no further than the running month */
export const isCurrentOrLater = ({ year, month }: Month, today: Date = new Date()) =>
    year * 12 + month >= today.getFullYear() * 12 + today.getMonth();

/** The first and the last day of the month */
export const monthPeriod = ({ year, month }: Month): Period => ({
    from: day(new Date(year, month, 1)),
    to: day(new Date(year, month + 1, 0)),
});

export const previousMonth = (today: Date = new Date()): Period => monthPeriod(lastMonth(today));

/** "November 2026", "november 2026" in Estonian with a capital: the stepper's label */
export const monthName = ({ year, month }: Month, language: string) => {
    const name = new Intl.DateTimeFormat(language === 'et' ? 'et-EE' : 'en-GB', {
        month: 'long',
        year: 'numeric',
    }).format(new Date(year, month, 1));

    return name.charAt(0).toUpperCase() + name.slice(1);
};
