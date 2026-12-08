import { useRef, useState, type KeyboardEvent } from 'react';
import { DayPicker } from 'react-day-picker';
import { enGB, et } from 'react-day-picker/locale';
import 'react-day-picker/style.css';
import { useOutsideAlerter } from '../../../hooks/clickOutside';
import { useSafeTranslation } from '../../../hooks/useSafeTranslation';
import { displayDay, formattedDate } from '../../../shared/helpers';
import styles from './DateField.module.sass';

interface DateFieldProps {
    id: string;
    label: string;
    // YYYY-MM-DD, a day of the local calendar
    value: string;
    onChange: (value: string) => void;
    disabled?: boolean;
    className?: string;
}

// YYYY-MM-DD as the local day it names (new Date('2026-11-01') would be UTC midnight)
const parseDay = (value: string) => {
    const [year, month, day] = value.split('-').map(Number);

    return new Date(year, month - 1, day);
};

/**
 * A date field with Custoro's own calendar (react-day-picker in the app's colours) instead of the
 * browser's: the field shows dd.mm.yyyy, a click or focus opens the calendar under it, a day closes
 * it, as do Escape and a click outside. Weeks start on Monday; Estonian month and day names in et.
 */
const DateField = ({ id, label, value, onChange, disabled, className }: DateFieldProps) => {
    const { i18n } = useSafeTranslation();
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    // Focus going back to the field after Escape must not open the calendar again
    const reopenOnFocusRef = useRef(true);
    const selected = parseDay(value);

    // Escape anywhere in the field or the calendar (a day, the month arrows) closes it, and the
    // focus goes back to the field, where Tab goes on from (Copilot review of PR 80)
    const closeOnEscape = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key !== 'Escape' || !open) {
            return;
        }

        event.stopPropagation();
        setOpen(false);
        reopenOnFocusRef.current = false;
        inputRef.current?.focus();
        reopenOnFocusRef.current = true;
    };

    useOutsideAlerter({ ref, callback: () => setOpen(false) });

    return (
        <div
            ref={ref}
            className={`${styles.dateField} ${className ?? ''}`}
            onKeyDown={closeOnEscape}
        >
            <label htmlFor={id}>{label}</label>
            <input
                ref={inputRef}
                id={id}
                name={id}
                value={displayDay(value)}
                className="date-input"
                readOnly
                disabled={disabled}
                aria-haspopup="dialog"
                aria-expanded={open}
                onFocus={() => !disabled && reopenOnFocusRef.current && setOpen(true)}
                onClick={() => !disabled && setOpen(true)}
            />

            {open && !disabled && (
                <div className={styles.picker} role="dialog" aria-label={label}>
                    <DayPicker
                        mode="single"
                        required
                        selected={selected}
                        defaultMonth={selected}
                        locale={i18n.language === 'et' ? et : enGB}
                        weekStartsOn={1}
                        onSelect={(date) => {
                            setOpen(false);
                            onChange(formattedDate(date));
                        }}
                    />
                </div>
            )}
        </div>
    );
};

export default DateField;
