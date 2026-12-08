import { describe, expect, it } from 'vitest';
import { centred, coverScale, keepCovered, moved, sourceSquare, zoomed } from './cropMath';

const frame = 240;
const landscape = { width: 1200, height: 800 };
const portrait = { width: 600, height: 900 };

describe('the avatar cropper', () => {
    it('opens with the photo centred, its short side filling the frame', () => {
        const placement = centred(landscape, frame);

        expect(placement.scale).toBe(0.3);
        expect(placement).toEqual({ scale: 0.3, x: -60, y: 0 });
        expect(sourceSquare(placement, frame)).toEqual({ x: 200, y: 0, size: 800 });
    });

    it('moves with a drag, but never past the photo’s edges', () => {
        const start = centred(portrait, frame);

        expect(start).toEqual({ scale: 0.4, x: 0, y: -60 });
        expect(moved(start, 0, 30, portrait, frame).y).toBe(-30);
        // Not further than the top edge, nor sideways where the photo is as wide as the frame
        expect(moved(start, 50, 500, portrait, frame)).toEqual({ scale: 0.4, x: 0, y: 0 });
        expect(moved(start, -50, -500, portrait, frame)).toEqual({ scale: 0.4, x: 0, y: -120 });
    });

    it('zooms around the middle of the frame and back without drifting', () => {
        const start = centred(landscape, frame);
        const near = zoomed(start, 2, landscape, frame);

        expect(near.scale).toBe(coverScale(landscape, frame) * 2);
        // The same photo point stays in the middle
        expect(sourceSquare(near, frame)).toEqual({ x: 400, y: 200, size: 400 });
        expect(zoomed(near, 1, landscape, frame)).toEqual(start);
    });

    it('keeps the zoom between 1 and 4', () => {
        const start = centred(landscape, frame);

        expect(zoomed(start, 0.2, landscape, frame).scale).toBe(0.3);
        expect(zoomed(start, 9, landscape, frame).scale).toBe(1.2);
    });

    it('cuts out the dragged-to corner at a zoom', () => {
        const near = zoomed(centred(landscape, frame), 2, landscape, frame);
        const corner = keepCovered({ ...near, x: 0, y: 0 }, landscape, frame);

        expect(sourceSquare(corner, frame)).toEqual({ x: 0, y: 0, size: 400 });
    });
});
