import { useCallback, useRef, useState, type FocusEvent } from 'react';
import useMediaQuery from '@mui/material/useMediaQuery';
import Button from '../_shared/Form/Button';
import { useOutsideAlerter } from '../../hooks/clickOutside';
import { useEscape } from '../../hooks/useEscape';
import { useFocusOnLayoutChange } from '../../hooks/useFocusOnLayoutChange';
import { useSafeTranslation } from '../../hooks/useSafeTranslation';
import { PATHS, wideScreen } from '../../variables';
import { useNavigate } from 'react-router';
import styles from './Tabs.module.sass';

export const tabs = {
    general: 'general',
    pdf: 'pdf',
    invoice: 'invoice',
    forgot: 'forgot',
    server: 'server',
    export: 'export',
} as const;
type TabKey = keyof typeof tabs;

interface TabsIF {
    doSave: () => void;
    activeTab: TabKey | null;
    setActiveTab: (tab: TabKey) => void;
}

/**
 * The settings' sections. Mobile first: below tablet landscape one button shows the section open
 * and opens the list of them (six tabs in rows looked cramped on a phone); from there a tab each.
 */
export const Tabs = ({ doSave, activeTab, setActiveTab }: TabsIF) => {
    const navigate = useNavigate();
    const { t } = useSafeTranslation();
    const wide = useMediaQuery(wideScreen, { noSsr: true });
    const [open, setOpen] = useState(false);
    const pickerRef = useRef<HTMLDivElement>(null);
    const currentRef = useRef<HTMLButtonElement>(null);
    const tabsRef = useRef<HTMLDivElement>(null);
    const label = (tab: TabKey) => t(`settings.titles.${tab}Settings`);

    // A wide screen shows the tabs: turned back, the list is not found open again
    if (open && wide) {
        setOpen(false);
    }

    // The open list floats over the form: a tap outside it closes it; Escape or a section picked
    // with the keyboard closes it too, and the focus goes back to the button that opened it (the
    // focused section's button is gone with the list)
    const close = useCallback(() => setOpen(false), []);
    const closeToCurrent = useCallback(() => {
        setOpen(false);
        currentRef.current?.focus();
    }, []);

    // Turned past the breakpoint with the focus on a section: on the open section's tab, or on the
    // button that shows it
    useFocusOnLayoutChange({
        matches: wide,
        inside: (focused) =>
            !!pickerRef.current?.contains(focused) || !!tabsRef.current?.contains(focused),
        target: () =>
            wide
                ? tabsRef.current?.querySelectorAll('button')[
                      Object.values(tabs).indexOf(activeTab ?? tabs.general)
                  ]
                : currentRef.current,
    });

    useOutsideAlerter({ ref: pickerRef, callback: close });
    useEscape(open, closeToCurrent);

    // Tab past the last section closes it: it would float over the field that gets the focus. A
    // blur to nowhere does not: Safari takes the focus off the section button when a section is
    // pressed (it focuses no button on a click), and closing then dropped the list before the
    // click, so every second pick was lost; a tap outside is useOutsideAlerter's
    const closeOnFocusOut = (event: FocusEvent<HTMLDivElement>) => {
        const next = event.relatedTarget as Node | null;

        if (next && !pickerRef.current?.contains(next)) {
            close();
        }
    };

    const onClick = (tab: TabKey) => {
        closeToCurrent();
        doSave();
        setActiveTab(tab);

        navigate(`${PATHS.SETTINGS}${tab}/`);
    };

    if (!wide) {
        return (
            <div className={styles.picker} ref={pickerRef} onBlur={closeOnFocusOut}>
                <button
                    type="button"
                    className={styles.current}
                    ref={currentRef}
                    aria-expanded={open}
                    // Only while it is there
                    aria-controls={open ? 'settings-sections' : undefined}
                    data-testid="settings-sections"
                    onClick={() => setOpen(!open)}
                >
                    {label(activeTab ?? tabs.general)}
                    <span className={styles.chevron} aria-hidden="true" />
                </button>

                {open && (
                    <ul id="settings-sections" className={styles.sections}>
                        {Object.values(tabs).map((tab) => (
                            <li key={tab}>
                                <button
                                    type="button"
                                    aria-current={activeTab === tab ? 'page' : undefined}
                                    onClick={() => onClick(tab)}
                                >
                                    {label(tab)}
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        );
    }

    return (
        <div className={styles.tabButtons} ref={tabsRef}>
            {Object.values(tabs).map((tab) => (
                <Button
                    key={tab}
                    additionalClassName={activeTab === tab ? 'disabled' : 'secondary'}
                    text={label(tab)}
                    onClick={() => onClick(tab)}
                ></Button>
            ))}
        </div>
    );
};
