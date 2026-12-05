import { type ComponentType } from 'react';
import { Link, useLocation } from 'react-router';
import { useSafeTranslation } from '../../../hooks/useSafeTranslation';
import { useAuth } from '../../../contexts/Auth';
import styles from './Navigation.module.sass';

interface LinkIF {
    selector: string;
    link: string;
    Icon?: ComponentType | false;
    dataTestId?: string;
    level?: string;
}

export const NavItem = ({ selector, link, Icon, dataTestId, level }: LinkIF) => {
    const { t } = useSafeTranslation();
    const { user } = useAuth();
    const { role, owner } = user || {};
    // The router's address, not window.location: the same in the app, and right in tests too
    const { pathname } = useLocation();

    if ((level === 'admin' && role !== 'admin') || (level === 'owner' && Number(owner) !== 1)) {
        return null;
    }

    const active = pathname.split('/')[1].includes(link.split('/')[1].slice(0, -1));

    return (
        <li className={active ? styles.active : ''}>
            <Link
                to={link}
                // Screen readers say which page is open, as the highlight shows it
                aria-current={active ? 'page' : undefined}
                {...(dataTestId ? { 'data-testid': dataTestId } : {})}
            >
                {Icon && <Icon />}
                {t(`${selector}.plural`)}
            </Link>
        </li>
    );
};
