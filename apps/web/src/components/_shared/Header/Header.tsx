import { useEffect, type ComponentType } from 'react';
import { ConditionalWrapper } from '../../../utils/_helpers';
import { useOptionalAuth } from '../../../contexts/Auth';
import { useSafeTranslation } from '../../../hooks/useSafeTranslation';
import { Search } from './Search';
import Button from '../Form/Button';
import type { HeaderButtonIF, HeaderIF } from '../../../types/header';
import styles from './Header.module.sass';
import { pageTitle, productName } from '../../../shared/pageTitle';
import { Back, List, Plus, Power, ToInvoice, Trash, Worksheets } from '../Icons/HeaderIcons';

// On a phone the header's buttons are icons on the title's row (issue 52); a form's Save is not:
// it stays big at the bottom of the screen (keepInView). A label without an icon keeps its text.
const phoneIcons: Record<string, ComponentType> = {
    'button.add': Plus,
    'button.delete': Trash,
    'button.goBack': Back,
    'button.list': List,
    'button.toInvoice': ToInvoice,
    'worksheets.plural': Worksheets,
    'tenants.activate': Power,
    'tenants.deactivate': Power,
};

/**
 * The page's title and buttons. Every page renders its own, so nothing else on the screen (the
 * small lists on Home, a list inside a form) can change them.
 */
const Header = ({ title, buttons = [], search }: HeaderIF) => {
    const { t } = useSafeTranslation();
    const companyName = useOptionalAuth()?.user?.companyName;

    // Back to the product's name when the page goes (the login page has no header)
    useEffect(() => {
        document.title = pageTitle(title, companyName);

        return () => {
            document.title = productName;
        };
    }, [title, companyName]);

    // A form's Save stays in view on a phone while the form scrolls (Header.module.sass)
    const renderButton = (
        { label, classname, onClick, dropdown, dataTestId, disabled, keepInView }: HeaderButtonIF,
        index: number
    ) => (
        <ConditionalWrapper
            condition={!!dropdown || !!keepInView}
            wrapper={(children) => (
                <div className={dropdown ? styles.wrapper : styles.keepInView}>{children}</div>
            )}
            key={index}
        >
            <Button
                additionalClassName={`large ${classname || 'primary'}`}
                text={t(label)}
                phoneIcon={keepInView ? undefined : phoneIcons[label]}
                onClick={onClick}
                // The native disabled attribute: Enter and Space on a focused button too
                disabled={disabled || /\bdisabled\b/.test(classname ?? '')}
                {...(dataTestId ? { dataTestId } : {})}
            />

            {dropdown}
        </ConditionalWrapper>
    );

    return (
        // Position, the title's size and the actions' flex: Header.module.sass, per screen width
        <header className={styles.header}>
            <h1>{title}</h1>

            {(search || buttons.length > 0) && (
                <div className={styles.actions}>
                    {search && <Search value={search.value} onChange={search.onChange} />}
                    {buttons.map(renderButton)}
                </div>
            )}
        </header>
    );
};

export default Header;
