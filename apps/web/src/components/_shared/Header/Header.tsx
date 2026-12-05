import { useEffect } from 'react';
import { ConditionalWrapper } from '../../../utils/_helpers';
import { useOptionalAuth } from '../../../contexts/Auth';
import { useSafeTranslation } from '../../../hooks/useSafeTranslation';
import { Search } from './Search';
import Button from '../Form/Button';
import type { HeaderButtonIF, HeaderIF } from '../../../types/header';
import styles from './Header.module.sass';
import { pageTitle, productName } from '../../../shared/pageTitle';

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
        <header
            className={`flex justify-between items-center bg-midnightBlue top-0 z-20 ${styles.header}`}
        >
            <h1 className="text-logo no-underline">{title}</h1>

            {(search || buttons.length > 0) && (
                <div className={`flex gap-12 flex-wrap justify-end ${styles.actions}`}>
                    {search && <Search value={search.value} onChange={search.onChange} />}
                    {buttons.map(renderButton)}
                </div>
            )}
        </header>
    );
};

export default Header;
