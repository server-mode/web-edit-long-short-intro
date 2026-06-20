import React from "react";

type P = { size?: number; className?: string; style?: React.CSSProperties };
const S = (size = 18) => ({ width: size, height: size, viewBox: "0 0 24 24", fill: "none" as const });
const stroke = {
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export const IconImport = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <path {...stroke} d="M12 3v11m0 0 4-4m-4 4-4-4" />
    <path {...stroke} d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
  </svg>
);

export const IconLibrary = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <rect {...stroke} x="3" y="3" width="7" height="7" rx="1.5" />
    <rect {...stroke} x="14" y="3" width="7" height="7" rx="1.5" />
    <rect {...stroke} x="3" y="14" width="7" height="7" rx="1.5" />
    <rect {...stroke} x="14" y="14" width="7" height="7" rx="1.5" />
  </svg>
);

export const IconSun = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <circle {...stroke} cx="12" cy="12" r="4" />
    <path {...stroke} d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19" />
  </svg>
);

export const IconMoon = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <path {...stroke} d="M20 14.5A8 8 0 0 1 9.5 4 7 7 0 1 0 20 14.5Z" />
  </svg>
);

export const IconCheck = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <path {...stroke} stroke="#fff" strokeWidth={2.4} d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);

export const IconPlay = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <path d="M8 5.5v13l11-6.5-11-6.5Z" fill="currentColor" />
  </svg>
);

export const IconDownload = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <path {...stroke} d="M12 3v12m0 0 4-4m-4 4-4-4M5 21h14" />
  </svg>
);

export const IconFilm = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <rect {...stroke} x="3" y="4" width="18" height="16" rx="2" />
    <path {...stroke} d="M7 4v16M17 4v16M3 9h4m10 0h4M3 15h4m10 0h4" />
  </svg>
);

export const IconClock = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <circle {...stroke} cx="12" cy="12" r="8.5" />
    <path {...stroke} d="M12 7.5V12l3 2" />
  </svg>
);

export const IconChip = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <rect {...stroke} x="6" y="6" width="12" height="12" rx="2" />
    <rect {...stroke} x="9.5" y="9.5" width="5" height="5" rx="1" />
    <path {...stroke} d="M9 3v3m6-3v3M9 18v3m6-3v3M3 9h3m-3 6h3m12-6h3m-3 6h3" />
  </svg>
);

export const IconGpu = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <rect {...stroke} x="2.5" y="6" width="19" height="12" rx="2" />
    <circle {...stroke} cx="9" cy="12" r="2.6" />
    <path {...stroke} d="M15 9.5h4M15 12h4M15 14.5h4" />
  </svg>
);

export const IconMemory = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <rect {...stroke} x="3" y="8" width="18" height="9" rx="1.5" />
    <path {...stroke} d="M6 17v2m4-2v2m4-2v2m4-2v2M7 11.5v2m3.5-2v2m3.5-2v2" />
  </svg>
);

export const IconSparkle = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <path {...stroke} d="M12 3.5c.4 3.6 1.9 5.1 5.5 5.5-3.6.4-5.1 1.9-5.5 5.5-.4-3.6-1.9-5.1-5.5-5.5 3.6-.4 5.1-1.9 5.5-5.5Z" />
    <path {...stroke} d="M18.5 14c.2 1.8.9 2.5 2.7 2.8-1.8.2-2.5.9-2.7 2.7-.2-1.8-.9-2.5-2.8-2.7 1.9-.3 2.6-1 2.8-2.8Z" />
  </svg>
);

export const IconX = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <path {...stroke} d="m6 6 12 12M18 6 6 18" />
  </svg>
);

export const IconBolt = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <path {...stroke} d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />
  </svg>
);

export const IconFolder = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <path {...stroke} d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
  </svg>
);

export const IconSettings = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <circle {...stroke} cx="12" cy="12" r="3" />
    <path {...stroke} d="M19.4 13.5a1 1 0 0 0 .2 1.1l.1.1a1.6 1.6 0 1 1-2.3 2.3l-.1-.1a1 1 0 0 0-1.1-.2 1 1 0 0 0-.6.9V18a1.6 1.6 0 0 1-3.2 0v-.1a1 1 0 0 0-.7-.9 1 1 0 0 0-1.1.2l-.1.1a1.6 1.6 0 1 1-2.3-2.3l.1-.1a1 1 0 0 0 .2-1.1 1 1 0 0 0-.9-.6H6a1.6 1.6 0 0 1 0-3.2h.1a1 1 0 0 0 .9-.7 1 1 0 0 0-.2-1.1l-.1-.1A1.6 1.6 0 1 1 8.9 4.6l.1.1a1 1 0 0 0 1.1.2H10a1 1 0 0 0 .6-.9V4a1.6 1.6 0 0 1 3.2 0v.1a1 1 0 0 0 .6.9 1 1 0 0 0 1.1-.2l.1-.1a1.6 1.6 0 1 1 2.3 2.3l-.1.1a1 1 0 0 0-.2 1.1V8a1 1 0 0 0 .9.6h.1a1.6 1.6 0 0 1 0 3.2h-.1a1 1 0 0 0-.9.6Z" />
  </svg>
);

export const IconTrash = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <path {...stroke} d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m2 0v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V7m4 4v6m4-6v6" />
  </svg>
);

export const IconCopy = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <rect {...stroke} x="9" y="9" width="11" height="11" rx="2" />
    <path {...stroke} d="M5 15H4a1 1 0 0 1-1-1V5a2 2 0 0 1 2-2h9a1 1 0 0 1 1 1v1" />
  </svg>
);

export const IconMove = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <path {...stroke} d="M12 3v18M3 12h18M12 3l-3 3m3-3 3 3M12 21l-3-3m3 3 3-3M3 12l3-3m-3 3 3 3M21 12l-3-3m3 3-3 3" />
  </svg>
);

export const IconPaste = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <path {...stroke} d="M9 4h6a1 1 0 0 1 1 1v1H8V5a1 1 0 0 1 1-1Z" />
    <path {...stroke} d="M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2" />
  </svg>
);

export const IconMore = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <circle cx="5" cy="12" r="1.6" fill="currentColor" />
    <circle cx="12" cy="12" r="1.6" fill="currentColor" />
    <circle cx="19" cy="12" r="1.6" fill="currentColor" />
  </svg>
);

export const IconBack = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <path {...stroke} d="M15 6l-6 6 6 6" />
  </svg>
);

export const IconPlus = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <path {...stroke} d="M12 5v14M5 12h14" />
  </svg>
);

export const IconBrush = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <path {...stroke} d="M4 20s1-3 3-4c1.5-.8 3 .5 3 2 0 1.6-1.6 3-3 3-2 0-3-1-3-1Z" />
    <path {...stroke} d="M9.5 14.5 18 6a2 2 0 0 1 3 3l-8.5 8.5" />
  </svg>
);

export const IconPlayCircle = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <circle {...stroke} cx="12" cy="12" r="9" />
    <path d="M10 8.5v7l5.5-3.5L10 8.5Z" fill="currentColor" />
  </svg>
);

export const IconSave = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <path {...stroke} d="M5 4h11l3 3v13a0 0 0 0 1 0 0H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z" />
    <path {...stroke} d="M8 4v5h7V4M8 20v-6h8v6" />
  </svg>
);

export const IconCaption = ({ size, className, style }: P) => (
  <svg {...S(size)} className={className} style={style}>
    <rect {...stroke} x="3" y="5" width="18" height="14" rx="2" />
    <path {...stroke} d="M7 11.5h3M7 14.5h5m2-3h3m-3 3h3" />
  </svg>
);
