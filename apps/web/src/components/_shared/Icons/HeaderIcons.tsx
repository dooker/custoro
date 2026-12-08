// Line icons for the header's buttons on a phone (Header.tsx): drawn with the text's colour,
// 24 by 24, their name is the button's own label
const Line = ({ d }: { d: string }) => (
    <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
    >
        <path d={d} />
    </svg>
);

export const Plus = () => <Line d="M12 5v14M5 12h14" />;

export const Back = () => <Line d="M19 12H5M11 18l-6-6 6-6" />;

export const List = () => <Line d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />;

export const Trash = () => (
    <Line d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
);

export const ToInvoice = () => (
    <Line d="M7 3h10a1 1 0 0 1 1 1v16l-3-2-3 2-3-2-3 2V4a1 1 0 0 1 1-1zM9 8h6M9 12h6" />
);

export const Worksheets = () => (
    <Line d="M9 4h6v3H9zM9 5H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-3M8 12h8M8 16h5" />
);

// A company switched off or on: the power sign
export const Power = () => <Line d="M12 3v8M7.05 6.05a7 7 0 1 0 9.9 0" />;
