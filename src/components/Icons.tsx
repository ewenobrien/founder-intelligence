import type { ReactNode } from 'react';

function Svg({ children, size = 18 }: { children: ReactNode; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export const IconDashboard = () => (
  <Svg>
    <rect x="3" y="3" width="7" height="9" rx="1.5" />
    <rect x="14" y="3" width="7" height="5" rx="1.5" />
    <rect x="14" y="12" width="7" height="9" rx="1.5" />
    <rect x="3" y="16" width="7" height="5" rx="1.5" />
  </Svg>
);
export const IconLibrary = () => (
  <Svg>
    <path d="M4 4v16" />
    <path d="M9 4v16" />
    <path d="M14.5 5.5l4-1 3 14.5-4 1z" />
  </Svg>
);
export const IconJournal = () => (
  <Svg>
    <path d="M6 3h11a2 2 0 0 1 2 2v16H8a2 2 0 0 1-2-2z" />
    <path d="M6 19a2 2 0 0 1 2-2h11" />
    <path d="M10 8h5M10 12h5" />
  </Svg>
);
export const IconPlus = () => (
  <Svg>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);
export const IconEdit = () => (
  <Svg size={16}>
    <path d="M4 20h4L19 9l-4-4L4 16z" />
    <path d="M13.5 6.5l4 4" />
  </Svg>
);
export const IconTrash = () => (
  <Svg size={16}>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
  </Svg>
);
export const IconSearch = () => (
  <Svg size={16}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M20 20l-4-4" />
  </Svg>
);
export const IconData = () => (
  <Svg size={16}>
    <ellipse cx="12" cy="6" rx="7" ry="3" />
    <path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6" />
  </Svg>
);
export const IconSpark = () => (
  <Svg size={16}>
    <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" />
  </Svg>
);

/** Status glyphs: shape + label so status never relies on colour alone. */
export function StatusGlyph({ status }: { status: string }) {
  switch (status) {
    case 'Reading':
    case 'In progress':
      return (
        <Svg size={12}>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" />
        </Svg>
      );
    case 'Completed':
    case 'Read':
      return (
        <Svg size={12}>
          <circle cx="12" cy="12" r="8" fill="currentColor" />
          <path d="M8.5 12.5l2.5 2.5 4.5-5" stroke="var(--glyph-ink, #fff)" />
        </Svg>
      );
    case 'Paused':
      return (
        <Svg size={12}>
          <path d="M9 6v12M15 6v12" strokeWidth="3" />
        </Svg>
      );
    default:
      return (
        <Svg size={12}>
          <circle cx="12" cy="12" r="8" />
        </Svg>
      );
  }
}
