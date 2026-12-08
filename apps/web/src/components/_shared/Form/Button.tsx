import { ComponentType, lazy, MouseEventHandler, type Ref } from 'react';
import styles from './Button.module.sass';

interface ButtonIF {
    ref?: Ref<HTMLButtonElement>;
    additionalClassName: string;
    text?: string;
    Element?: ComponentType;
    // On a phone this icon instead of the text (the text stays the button's name)
    phoneIcon?: ComponentType;
    // The name of a button that shows no text, such as an icon alone
    ariaLabel?: string;
    onClick?: MouseEventHandler<HTMLButtonElement>;
    loading?: true;
    disabled?: boolean;
    dataTestId?: string;
}

const Loader = lazy(() => import('../Loader/Loader'));

const Button = ({
    additionalClassName,
    text,
    Element,
    phoneIcon: PhoneIcon,
    ariaLabel,
    onClick,
    loading,
    disabled,
    dataTestId,
    ref,
}: ButtonIF) => {
    if (!text && !Element) {
        return null;
    }

    const extraClasses =
        additionalClassName
            ?.split(' ')
            .map((key) => styles[key])
            .filter(Boolean) ?? [];

    const className = [
        styles.button,
        loading ? styles.loading : '',
        Element ? styles.icon : '',
        PhoneIcon ? styles.iconOnPhone : '',
        ...extraClasses,
    ]
        .filter(Boolean)
        .join(' ');

    const params = {
        className,
        type: 'button' as const,
        ref,
        ...(onClick ? { onClick } : null),
        ...(disabled ? { disabled: true } : null),
        ...(dataTestId ? { 'data-testid': dataTestId } : null),
        ...(ariaLabel || (PhoneIcon && text) ? { 'aria-label': ariaLabel ?? text } : null),
    };

    return (
        <button {...params}>
            {text && <span className={PhoneIcon ? styles.text : undefined}>{text}</span>}
            {PhoneIcon && (
                <span className={styles.phoneIcon} aria-hidden="true">
                    <PhoneIcon />
                </span>
            )}
            {Element && <Element />}

            {loading && <Loader additionalClass="button" />}
        </button>
    );
};

export default Button;
