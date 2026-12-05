import { useState } from 'react';
import NoProfile from '../components/fallbacks/NoProfile';

interface UseImageIF {
    src: string | undefined | null;
    alt?: string;
}

// A picture, or the grey silhouette when there is none or it does not load. The silhouette is a
// small inline image, so it is there at once: it used to be loaded on its own, with "Loading
// fallback…" in its place meanwhile (issue 54)
export const useImage = ({ src, alt }: UseImageIF) => {
    // The picture that did not load: a new one (an avatar uploaded again) is tried
    const [failed, setFailed] = useState<string | null>(null);

    if (!src || failed === src) {
        return <NoProfile />;
    }

    return <img src={src} alt={alt} onError={() => setFailed(src)} />;
};
