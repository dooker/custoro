import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Axios } from '../../Axios';
import { useSafeTranslation } from '../../hooks/useSafeTranslation';
import { capitalizeFirst } from '../../utils/_helpers';
import { endpoint, PATHS } from '../../variables';
import { barHeights, euros, monthLabel, type DashboardStatsIF } from './statsFormat';
import styles from './Stats.module.sass';

const getStats = async () => {
    const { data } = await Axios.get<{ success: boolean; data?: DashboardStatsIF }>(
        `${endpoint}/stats`
    );

    if (!data.success || !data.data) {
        throw new Error('stats');
    }

    return data.data;
};

interface TileIF {
    label: string;
    value: string;
    detail: string;
    href?: string;
    testId: string;
}

const Tile = ({ label, value, detail, href, testId }: TileIF) => {
    const body = (
        <>
            <span className={styles.label}>{label}</span>
            <span className={styles.value} data-testid={testId}>
                {value}
            </span>
            <span className={styles.detail}>{detail}</span>
        </>
    );

    return (
        <li className={styles.tile}>
            {href ? (
                <Link to={href} className={styles.tileLink}>
                    {body}
                </Link>
            ) : (
                body
            )}
        </li>
    );
};

/**
 * The numbers on top of the dashboard (issue 53): billed this month against last, what is not
 * paid and what is overdue, the worksheets not yet billed, and the twelve months billed. Read anew
 * each time Home opens (an invoice marked paid a moment ago counts), the last numbers shown
 * meanwhile.
 */
const Stats = () => {
    const { t, i18n } = useSafeTranslation();
    const language = i18n.language;
    const { data, isPending, isError } = useQuery({
        queryKey: ['stats'],
        queryFn: getStats,
        staleTime: 0,
        retry: 1,
    });

    if (isError && !data) {
        return (
            <section className={styles.stats} aria-label={t('home.stats.title')}>
                <p className={styles.message} role="alert">
                    {t('home.stats.failed')}
                </p>
            </section>
        );
    }

    if (isPending || !data) {
        return (
            <section
                className={`${styles.stats} ${styles.loading}`}
                aria-label={t('home.stats.title')}
                aria-busy="true"
                data-testid="stats-loading"
            >
                <ul className={styles.tiles}>
                    {[0, 1, 2, 3].map((index) => (
                        <li key={index} className={styles.tile} />
                    ))}
                </ul>
                <div className={styles.chart} />
            </section>
        );
    }

    const { billed, unpaid, overdue, openWorksheets, months } = data;
    const heights = barHeights(months);
    const nothingBilled = months.every(({ net }) => net === 0);
    const count = (key: string, value: number) => t(key, { count: value });

    return (
        <section className={styles.stats} aria-label={t('home.stats.title')}>
            <ul className={styles.tiles}>
                <Tile
                    label={t('home.stats.billed')}
                    value={euros(billed.thisMonth, language)}
                    detail={t('home.stats.lastMonth', {
                        amount: euros(billed.lastMonth, language),
                    })}
                    testId="stats-billed"
                />
                <Tile
                    label={t('home.stats.unpaid')}
                    value={euros(unpaid.total, language)}
                    detail={count('home.stats.invoices', unpaid.count)}
                    testId="stats-unpaid"
                />
                <Tile
                    label={t('home.stats.overdue')}
                    value={euros(overdue.total, language)}
                    detail={count('home.stats.invoices', overdue.count)}
                    testId="stats-overdue"
                />
                <Tile
                    label={t('home.stats.openWorksheets')}
                    value={String(openWorksheets)}
                    detail={t('home.stats.notBilled')}
                    href={`${PATHS.WORKSHEETS}1/`}
                    testId="stats-worksheets"
                />
            </ul>

            <figure className={styles.chart}>
                <figcaption className={styles.chartTitle}>{t('home.stats.chartTitle')}</figcaption>
                {nothingBilled && <p className={styles.empty}>{t('home.stats.nothingBilled')}</p>}
                <ol className={styles.bars} data-testid="stats-chart">
                    {months.map(({ month, net }, index) => {
                        const current = index === months.length - 1;
                        const name = capitalizeFirst(monthLabel(month, language, 'long'));
                        const amount = euros(net, language);

                        return (
                            <li
                                key={month}
                                className={`${styles.column} ${current ? styles.current : ''}`}
                                // Hover and keyboard both show the amount; a screen reader reads it
                                tabIndex={0}
                                aria-label={`${name}: ${amount}`}
                            >
                                <span className={styles.tip} aria-hidden="true">
                                    {name}
                                    <strong>{amount}</strong>
                                </span>
                                <span className={styles.track} aria-hidden="true">
                                    <span
                                        className={styles.bar}
                                        style={{ height: `${heights[index]}%` }}
                                    >
                                        {/* This month's amount on its bar; the others on hover */}
                                        {current && net > 0 && (
                                            <span className={styles.amount}>{amount}</span>
                                        )}
                                    </span>
                                </span>
                                <span className={styles.month} aria-hidden="true">
                                    <span className={styles.short}>
                                        {monthLabel(month, language, 'short').replace('.', '')}
                                    </span>
                                    <span className={styles.narrow}>
                                        {monthLabel(month, language, 'narrow')}
                                    </span>
                                </span>
                            </li>
                        );
                    })}
                </ol>
            </figure>
        </section>
    );
};

export default Stats;
