// The avatar cropper's geometry (AvatarCrop.tsx), in the frame's pixels: the photo is drawn at
// `scale` frame pixels per photo pixel, its top-left corner at (x, y) from the frame's, and always
// covers the whole square frame. Pure, so it is unit tested without a browser.

export interface Photo {
    width: number;
    height: number;
}

export interface Placement {
    x: number;
    y: number;
    scale: number;
}

export const maxZoom = 4;

/** The smallest scale at which the photo covers the frame: zoom 1 */
export const coverScale = (photo: Photo, frame: number) =>
    frame / Math.min(photo.width, photo.height);

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** The placement moved back so that no edge of the frame shows past the photo */
export const keepCovered = (placement: Placement, photo: Photo, frame: number): Placement => ({
    ...placement,
    x: clamp(placement.x, frame - photo.width * placement.scale, 0),
    y: clamp(placement.y, frame - photo.height * placement.scale, 0),
});

/** The photo centred, at zoom 1: what the dialog opens with */
export const centred = (photo: Photo, frame: number): Placement => {
    const scale = coverScale(photo, frame);

    return {
        scale,
        x: (frame - photo.width * scale) / 2,
        y: (frame - photo.height * scale) / 2,
    };
};

/** Moved by (dx, dy) frame pixels, a drag or an arrow key */
export const moved = (placement: Placement, dx: number, dy: number, photo: Photo, frame: number) =>
    keepCovered({ ...placement, x: placement.x + dx, y: placement.y + dy }, photo, frame);

/** At another zoom (1 to maxZoom), keeping the point in the frame's middle where it is */
export const zoomed = (placement: Placement, zoom: number, photo: Photo, frame: number) => {
    const scale = coverScale(photo, frame) * clamp(zoom, 1, maxZoom);
    const middleX = (frame / 2 - placement.x) / placement.scale;
    const middleY = (frame / 2 - placement.y) / placement.scale;

    return keepCovered(
        { scale, x: frame / 2 - middleX * scale, y: frame / 2 - middleY * scale },
        photo,
        frame
    );
};

/** The part of the photo inside the frame, in photo pixels: what is drawn into the avatar */
export const sourceSquare = (placement: Placement, frame: number) => ({
    // 0 - …: a photo at the frame's edge starts at 0, not -0
    x: 0 - placement.x / placement.scale,
    y: 0 - placement.y / placement.scale,
    size: frame / placement.scale,
});
