import { lazy, RefObject, Suspense, useRef, useState } from 'react';
import { useImage } from '../../../hooks/useImage';
import { endpoint } from '../../../variables';
import { useSafeTranslation } from '../../../hooks/useSafeTranslation';
import { useDeleteItem } from '../../../hooks/useDeleteItem';
import Button from './Button';
import type { FieldIF } from '../../../types/form';
import { useNotificationHandler } from '../../../hooks/useNotificationHandler';

// Only the avatar is placed before it is uploaded (issue 63); loaded when a photo is picked
const AvatarCrop = lazy(() => import('./AvatarCrop/AvatarCrop'));

const Image = ({
    name,
    value,
    onChange,
    resource: rawResource,
    callback,
    callbackParam,
    invalidators,
    crop,
    ref,
}: FieldIF) => {
    const { t } = useSafeTranslation();
    const resource = rawResource || '';
    const [preview, setPreview] = useState<string | null>(null);
    // A picked photo waiting to be placed in the avatar's circle
    const [picked, setPicked] = useState<File | null>(null);
    const notification = useNotificationHandler();
    const { promptDelete } = useDeleteItem([resource]);
    const imageRef = useRef<HTMLInputElement>(null);
    const inputRef = ref ? (ref as RefObject<HTMLInputElement>) : imageRef;

    const localCallback = () => {
        setPreview(null);

        if (callback) {
            callback();
        }
    };

    // The same photo picked again after Cancel must change the input again
    const resetInput = () => {
        if (inputRef?.current) {
            inputRef.current.value = '';
        }
    };

    const pick = (file?: File) => {
        if (crop && file) {
            setPicked(file);
            return;
        }

        handleChange(file);
    };

    const handleChange = (value?: File) => {
        setPreview(value ? URL.createObjectURL(value) : null);

        if (onChange) {
            onChange({ name, value: value || null });
        }
    };

    return (
        <div className="image-container">
            {useImage({
                src: preview ? preview : value ? `${endpoint}/uploads/${value}` : undefined,
                alt: 'Logo',
            })}

            {value ? (
                <Button
                    text={t('button.delete')}
                    additionalClassName="small tertiary"
                    onClick={() =>
                        promptDelete({
                            id: callbackParam,
                            resource,
                            callback: localCallback,
                            invalidators,
                        })
                    }
                />
            ) : (
                <>
                    <Button
                        additionalClassName="primary small"
                        text={t('button.upload')}
                        onClick={() => inputRef?.current?.click()}
                    ></Button>

                    <input
                        type="file"
                        accept="image/*"
                        id={name}
                        onChange={(event) => pick(event.target.files?.[0])}
                        className="image-upload"
                        ref={inputRef}
                    />
                </>
            )}

            {picked && (
                <Suspense fallback={null}>
                    <AvatarCrop
                        file={picked}
                        onCancel={() => {
                            setPicked(null);
                            resetInput();
                        }}
                        onDone={(avatar) => {
                            setPicked(null);
                            handleChange(avatar);
                        }}
                        onUnreadable={() => {
                            setPicked(null);
                            resetInput();
                            void notification({
                                success: false,
                                message: 'uploadType',
                                show: true,
                            });
                        }}
                    />
                </Suspense>
            )}
        </div>
    );
};

export default Image;
