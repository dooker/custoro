import DateField from '../_shared/Form/DateField';
import { formattedDate } from '../../shared/helpers';
import { useSafeTranslation } from '../../hooks/useSafeTranslation';

interface DatePickerProps {
    invoiceDate: Date | string;
    onChange: (date: Date) => void;
    isLocked: boolean;
}

// The invoice's date in Custoro's calendar (DateField); a locked invoice cannot change it
const InvoiceDatePicker = ({ invoiceDate, onChange, isLocked }: DatePickerProps) => {
    const { t } = useSafeTranslation();

    return (
        <DateField
            id="date-field"
            className="date"
            label={t('invoices.form.invoice-date')}
            value={formattedDate(new Date(invoiceDate))}
            disabled={isLocked}
            // The form keeps the day as YYYY-MM-DD, as it did before the shared field
            onChange={(value) => onChange(value as unknown as Date)}
        />
    );
};

export default InvoiceDatePicker;
