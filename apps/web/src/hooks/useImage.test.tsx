import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useImage } from './useImage';

const Avatar = ({ src }: { src?: string | null }) => (
    <>{useImage({ src, alt: 'Captain Ledger' })}</>
);

describe('useImage', () => {
    it('shows the picture', () => {
        render(<Avatar src="/uploads/captain.png" />);

        expect(screen.getByRole('img', { name: 'Captain Ledger' })).toHaveAttribute(
            'src',
            '/uploads/captain.png'
        );
    });

    // Issue 54: "Loading fallback…" showed where the avatar goes until the placeholder loaded
    it('shows the placeholder at once without a picture, and no text', () => {
        const { container } = render(<Avatar src={null} />);

        expect(screen.getByRole('img', { name: 'no profile' })).toBeInTheDocument();
        expect(container).not.toHaveTextContent(/loading/i);
    });

    it('shows the placeholder when the picture does not load', () => {
        render(<Avatar src="/uploads/gone.png" />);

        fireEvent.error(screen.getByRole('img', { name: 'Captain Ledger' }));

        expect(screen.getByRole('img', { name: 'no profile' })).toBeInTheDocument();
    });

    it('tries a new picture after one that did not load', () => {
        const { rerender } = render(<Avatar src="/uploads/gone.png" />);

        fireEvent.error(screen.getByRole('img', { name: 'Captain Ledger' }));
        rerender(<Avatar src="/uploads/new.png" />);

        expect(screen.getByRole('img', { name: 'Captain Ledger' })).toHaveAttribute(
            'src',
            '/uploads/new.png'
        );
    });
});
