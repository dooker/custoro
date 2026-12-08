import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import MaterialDialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import { useSafeTranslation } from '../../../../hooks/useSafeTranslation';
import {
    centred,
    coverScale,
    maxZoom,
    moved,
    sourceSquare,
    zoomed,
    type Photo,
    type Placement,
} from './cropMath';
import styles from './AvatarCrop.module.sass';

// The frame on screen and the avatar it makes, in pixels: 256 is sharp at the 40 px of the menu
// and the list on a screen with 3x pixels, and about 20 KB as a JPEG
const frame = 240;
const output = 256;
const keyStep = 10;

interface AvatarCropIF {
    file: File;
    onCancel: () => void;
    onDone: (avatar: File) => void;
    onUnreadable: () => void;
}

/**
 * Issue 63: before an avatar is uploaded, the user places it in the circle it is shown in: drag
 * (or the arrow keys) to move it, the slider (or + and -) to zoom. Save cuts the square out in
 * the browser and hands on a 256 px JPEG; the photo itself is never uploaded.
 */
const AvatarCrop = ({ file, onCancel, onDone, onUnreadable }: AvatarCropIF) => {
    const { t } = useSafeTranslation();
    const [url] = useState(() => URL.createObjectURL(file));
    const [photo, setPhoto] = useState<Photo | null>(null);
    const [placement, setPlacement] = useState<Placement | null>(null);
    const [saving, setSaving] = useState(false);
    const image = useRef<HTMLImageElement>(null);
    const drag = useRef<{ x: number; y: number } | null>(null);

    useEffect(() => () => URL.revokeObjectURL(url), [url]);

    const zoom = photo && placement ? placement.scale / coverScale(photo, frame) : 1;

    const loaded = () => {
        const { naturalWidth: width, naturalHeight: height } = image.current!;

        if (!width || !height) {
            onUnreadable();
            return;
        }

        setPhoto({ width, height });
        setPlacement(centred({ width, height }, frame));
    };

    const moveBy = (dx: number, dy: number) =>
        photo && placement && setPlacement(moved(placement, dx, dy, photo, frame));

    const zoomTo = (next: number) =>
        photo && placement && setPlacement(zoomed(placement, next, photo, frame));

    const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, y: event.clientY };
    };

    const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
        if (!drag.current) {
            return;
        }

        moveBy(event.clientX - drag.current.x, event.clientY - drag.current.y);
        drag.current = { x: event.clientX, y: event.clientY };
    };

    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const steps: Record<string, () => void> = {
            ArrowLeft: () => moveBy(keyStep, 0),
            ArrowRight: () => moveBy(-keyStep, 0),
            ArrowUp: () => moveBy(0, keyStep),
            ArrowDown: () => moveBy(0, -keyStep),
            '+': () => zoomTo(zoom + 0.25),
            '=': () => zoomTo(zoom + 0.25),
            '-': () => zoomTo(zoom - 0.25),
        };

        if (steps[event.key]) {
            event.preventDefault();
            steps[event.key]();
        }
    };

    const save = () => {
        if (!placement || !image.current) {
            return;
        }

        setSaving(true);

        const canvas = document.createElement('canvas');
        const square = sourceSquare(placement, frame);

        canvas.width = output;
        canvas.height = output;

        const context = canvas.getContext('2d')!;

        // A transparent PNG gets a white background, as JPEG has none
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, output, output);
        context.imageSmoothingQuality = 'high';
        context.drawImage(
            image.current,
            square.x,
            square.y,
            square.size,
            square.size,
            0,
            0,
            output,
            output
        );
        canvas.toBlob(
            (blob) => {
                setSaving(false);

                if (!blob) {
                    onUnreadable();
                    return;
                }

                onDone(new File([blob], 'avatar.jpg', { type: 'image/jpeg' }));
            },
            'image/jpeg',
            0.9
        );
    };

    return (
        <MaterialDialog open onClose={onCancel} aria-labelledby="avatar-crop-title">
            <DialogTitle id="avatar-crop-title">{t('profile.crop.title')}</DialogTitle>
            <DialogContent className={styles.content}>
                <div
                    className={styles.frame}
                    style={{ width: frame, height: frame }}
                    tabIndex={0}
                    role="application"
                    aria-label={t('profile.crop.help')}
                    aria-roledescription={t('profile.crop.title')}
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={() => (drag.current = null)}
                    onPointerCancel={() => (drag.current = null)}
                    onKeyDown={onKeyDown}
                    data-testid="avatar-crop-frame"
                >
                    <img
                        ref={image}
                        src={url}
                        alt=""
                        draggable={false}
                        onLoad={loaded}
                        onError={onUnreadable}
                        style={
                            placement && photo
                                ? {
                                      width: photo.width * placement.scale,
                                      height: photo.height * placement.scale,
                                      transform: `translate(${placement.x}px, ${placement.y}px)`,
                                  }
                                : { visibility: 'hidden' }
                        }
                    />
                    <span className={styles.circle} aria-hidden="true" />
                </div>

                <label className={styles.zoom}>
                    <span>{t('profile.crop.zoom')}</span>
                    <input
                        type="range"
                        min={1}
                        max={maxZoom}
                        step={0.01}
                        value={zoom}
                        disabled={!placement}
                        onChange={(event) => zoomTo(Number(event.target.value))}
                        data-testid="avatar-crop-zoom"
                    />
                </label>
                <p className={styles.help}>{t('profile.crop.help')}</p>
            </DialogContent>
            <DialogActions className={styles.actions}>
                <button type="button" className={styles.cancel} onClick={onCancel}>
                    {t('button.cancel')}
                </button>
                <button
                    type="button"
                    className={styles.save}
                    onClick={save}
                    disabled={!placement || saving}
                    data-testid="avatar-crop-save"
                >
                    {t('profile.crop.save')}
                </button>
            </DialogActions>
        </MaterialDialog>
    );
};

export default AvatarCrop;
