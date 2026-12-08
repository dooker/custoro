import { useState } from 'react';
import Button from '../../_shared/Form/Button';
import DateField from '../../_shared/Form/DateField';
import { Axios } from '../../../Axios';
import { endpoint } from '../../../variables';
import { useSafeTranslation } from '../../../hooks/useSafeTranslation';
import { useNotificationHandler } from '../../../hooks/useNotificationHandler';
import { displayDay } from '../../../shared/helpers';
import {
    isCurrentOrLater,
    lastMonth,
    monthName,
    monthPeriod,
    shiftMonth,
    type Period,
} from './exportPeriod';
import styles from './Export.module.sass';

// The invoices of a period as a CSV file for the accountant (GET /export/invoices, admin only):
// number, dates, customer, net, VAT and total as the PDFs print them, paid and emailed.
// The period is a calendar month, last month first, stepped with the arrows (not past the running
// month); "Custom period" picks any From and To instead, starting from the month on screen.
const Export = () => {
    const { t, i18n } = useSafeTranslation();
    const notification = useNotificationHandler();
    const [month, setMonth] = useState(() => lastMonth());
    const [custom, setCustom] = useState<Period | null>(null);
    const [loading, setLoading] = useState(false);
    const period = custom ?? monthPeriod(month);
    const backwards = custom !== null && custom.to < custom.from;

    const download = async () => {
        setLoading(true);

        try {
            const response = await Axios.get<Blob>(`${endpoint}/export/invoices`, {
                params: { ...period, language: i18n.language === 'et' ? 'et' : 'en' },
                responseType: 'blob',
            });
            const blob = response.data;

            // A refusal is the usual JSON answer, not a file
            if (blob.type.includes('application/json')) {
                const { success, message } = JSON.parse(await blob.text());

                await notification({ success, message, show: true });
                return;
            }

            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');

            link.href = url;
            link.download = `invoices_${period.from}_${period.to}.csv`;
            link.click();
            URL.revokeObjectURL(url);
        } catch {
            await notification({ success: false, message: 'error', show: true });
        } finally {
            setLoading(false);
        }
    };

    return (
        <section className={`general-form ${styles.export}`}>
            <p>{t('settings.export.description')}</p>

            {custom ? (
                <div className={styles.period}>
                    <DateField
                        id="export-from"
                        label={t('settings.export.from')}
                        value={custom.from}
                        onChange={(from) => setCustom({ ...custom, from })}
                    />
                    <DateField
                        id="export-to"
                        label={t('settings.export.to')}
                        value={custom.to}
                        onChange={(to) => setCustom({ ...custom, to })}
                    />
                </div>
            ) : (
                <div className={styles.month}>
                    <button
                        type="button"
                        className={`${styles.step} ${styles.previous}`}
                        aria-label={t('settings.export.previousMonth')}
                        data-testid="export-previous-month"
                        onClick={() => setMonth(shiftMonth(month, -1))}
                    />
                    <div className={styles.monthName} aria-live="polite">
                        <strong data-testid="export-month">
                            {monthName(month, i18n.language)}
                        </strong>
                        <span>
                            {displayDay(period.from)} – {displayDay(period.to)}
                        </span>
                    </div>
                    <button
                        type="button"
                        className={`${styles.step} ${styles.next}`}
                        aria-label={t('settings.export.nextMonth')}
                        data-testid="export-next-month"
                        disabled={isCurrentOrLater(month)}
                        onClick={() => setMonth(shiftMonth(month, 1))}
                    />
                </div>
            )}

            {backwards && (
                <p className={styles.error} role="alert">
                    {t('settings.export.backwards')}
                </p>
            )}

            <div className={styles.actions}>
                <button
                    type="button"
                    className={styles.switch}
                    data-testid="export-mode"
                    onClick={() => setCustom(custom ? null : monthPeriod(month))}
                >
                    {t(custom ? 'settings.export.wholeMonth' : 'settings.export.customPeriod')}
                </button>
                <Button
                    additionalClassName="primary large"
                    text={t('settings.export.download')}
                    loading={loading ? true : undefined}
                    disabled={loading || backwards}
                    onClick={() => void download()}
                    dataTestId="export-invoices"
                />
            </div>
        </section>
    );
};

export default Export;
