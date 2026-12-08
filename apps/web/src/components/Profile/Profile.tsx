import { type FormEvent, useState } from 'react';
import { endpoint, PATHS, RESOURCE } from '../../variables';
import { Axios } from '../../Axios';
import { handleError } from '../../shared/helpers';
import { type ProfileIF, tokenName, useAuth } from '../../contexts/Auth';
import type { EntityOnChangeIF } from '../../types';
import { useSafeTranslation } from '../../hooks/useSafeTranslation';
import '@css/shared/Form.sass';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Loader from '../_shared/Loader/Loader';
// import { getGeneral } from '../../utils/Getters/getGeneral';
import Field from '../_shared/Form/Field';
import Header from '../_shared/Header/Header';
import type { AxiosResponse } from 'axios';
import { useNotificationHandler } from '../../hooks/useNotificationHandler';

const Profile = () => {
    const { t } = useSafeTranslation();
    // TODO should be config for sure
    // const themes = [
    //     { label: 'Flat (default)', value: 'flat' },
    //     { label: 'Color', value: 'color' },
    // ];
    const { user, setUser } = useAuth();
    const [draft, setDraft] = useState<ProfileIF | null>(user);
    // Changing it remounts the password fields, which empties them after a save
    const [passwordFieldsKey, setPasswordFieldsKey] = useState(0);
    // const currentTheme = themes.filter((item) => item.value === draft?.theme)[0] || themes[0];
    const queryClient = useQueryClient();
    const notification = useNotificationHandler();

    const invalidator = async () => {
        await queryClient.invalidateQueries({ queryKey: [RESOURCE.PROFILE] });
    };

    const { mutate: doSave } = useMutation<AxiosResponse, Error, ProfileIF>({
        mutationFn: (data: ProfileIF) =>
            // TODO use Formify
            Axios.put(`${endpoint}${PATHS.PROFILE}`, data, {
                headers: { 'Content-Type': 'multipart/form-data' },
            }),
        onSuccess: async (response, variables) => {
            const { success, message, filename, token } = response.data;

            // A new email or password ends every other session, this one gets a new token
            if (success && token) {
                localStorage.setItem(tokenName, token);
            }

            await notification({ success, message, invalidator, show: true });

            if (success) {
                setDraft((prev) =>
                    prev ? { ...prev, password: undefined, currentPassword: undefined } : prev
                );
                setPasswordFieldsKey((key) => key + 1);

                setUser({
                    ...user,
                    name: variables.name,
                    email: variables.email,
                    theme: variables.theme,
                    ...(filename ? { avatar: filename } : {}),
                });

                // if (localStorage.getItem(themeString) !== variables.theme) {
                //     localStorage.setItem(themeString, profile.theme);
                //     window.dispatchEvent(new Event(storageChange));
                // }
            }
        },
        onError: (err: Error) => handleError(err.message),
    });

    const onChange = ({ name, value }: EntityOnChangeIF) => {
        if (!draft) return;

        const updated: ProfileIF = {
            ...draft,
            [name]: value,
        };

        setDraft(updated);
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();

        if (!draft) return;

        doSave(draft);
    };

    const buttons = [
        {
            label: 'button.save',
            onClick: () => doSave(draft as ProfileIF),
            keepInView: true,
        },
    ];

    if (!draft) return <Loader />;

    return (
        <>
            <Header title={t('profile.singular')} buttons={buttons} />

            <section className="component customer">
                <form className="general-form profile" onSubmit={(e) => handleSubmit(e)}>
                    {/* Two side by side once there is room (issue 65), one under the other on a
                        phone: the name and email, then the new password and the current one */}
                    <div className="splitter">
                        <Field
                            parent="profile"
                            name="name"
                            value={draft.name}
                            onChange={onChange}
                        />

                        <Field
                            parent="profile"
                            name="email"
                            value={draft.email}
                            onChange={onChange}
                        />

                        <Field
                            key={`password-${passwordFieldsKey}`}
                            parent="profile"
                            name="password"
                            onChange={onChange}
                            type="password"
                        />

                        <Field
                            key={`currentPassword-${passwordFieldsKey}`}
                            parent="profile"
                            name="currentPassword"
                            onChange={onChange}
                            type="password"
                            autoComplete="current-password"
                        />
                    </div>

                    <Field
                        parent="profile"
                        name="avatar"
                        value={draft.avatar}
                        onChange={onChange}
                        type="image"
                        crop
                        callback={() => onChange({ name: 'avatar', value: null })}
                        callbackParam={draft?.id || 0}
                        resource={RESOURCE.PROFILE}
                    />

                    {/*<Field*/}
                    {/*    parent="profile"*/}
                    {/*    name="theme"*/}
                    {/*    value={*/}
                    {/*        themes.filter((item) => item.value === draft.theme)[0] || currentTheme*/}
                    {/*    }*/}
                    {/*    onChange={onChange}*/}
                    {/*    type="select"*/}
                    {/*    options={themes}*/}
                    {/*/>*/}

                    <input type="submit" className="hidden" />
                </form>
            </section>
        </>
    );
};

export default Profile;
