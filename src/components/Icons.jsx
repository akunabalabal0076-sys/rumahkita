const PATHS = {
  home: (
    <>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5.5 9.5V20a1 1 0 0 0 1 1H10v-5.5a2 2 0 0 1 4 0V21h3.5a1 1 0 0 0 1-1V9.5" />
    </>
  ),
  bell: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </>
  ),
  car: (
    <>
      <path d="M5 17h14M6 17l-1-5 2.2-4.6A2 2 0 0 1 9 6.3h6a2 2 0 0 1 1.8 1.1L19 12l-1 5" />
      <circle cx="7.5" cy="17" r="1.8" />
      <circle cx="16.5" cy="17" r="1.8" />
    </>
  ),
  cart: (
    <>
      <circle cx="9" cy="20" r="1.5" />
      <circle cx="18" cy="20" r="1.5" />
      <path d="M2.5 3.5h2.7l2.2 11.2a1.5 1.5 0 0 0 1.5 1.2h8.8a1.5 1.5 0 0 0 1.45-1.15L21 7.5H6.2" />
    </>
  ),
  piggy: (
    <>
      <path d="M19 10c0-3.2-2.9-5.5-6.8-5.5S5.5 6.8 5.5 10c0 2.1 1.1 3.8 2.8 4.8L8 18h2.5l.6-1.5c.35.05.72.08 1.1.08.45 0 .88-.03 1.3-.1l.6 1.52h2.5l-.3-3.1c1.7-1 2.7-2.8 2.7-4.9Z" />
      <path d="M19 10h2.2a.8.8 0 0 1 .8.8v1.4a.8.8 0 0 1-.8.8H19" />
      <circle cx="15" cy="9.2" r="0.9" fill="currentColor" stroke="none" />
      <path d="M10.5 7.5h3" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="4.5" width="18" height="16.5" rx="2.5" />
      <path d="M16 2.5v4M8 2.5v4M3 9.5h18" />
    </>
  ),
  chart: (
    <>
      <path d="M4 20V10m6 10V4m6 16v-7m4 7H2" />
    </>
  ),
  grid: (
    <>
      <rect x="3" y="3" width="7.5" height="7.5" rx="2" />
      <rect x="13.5" y="3" width="7.5" height="7.5" rx="2" />
      <rect x="3" y="13.5" width="7.5" height="7.5" rx="2" />
      <path d="M17.25 13.5v7.5M13.5 17.25h7.5" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="M4.5 12.5 9.5 17.5 19.5 6.5" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  trash: (
    <>
      <path d="M4 7h16M10 11v6M14 11v6" />
      <path d="M6 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h7a1.5 1.5 0 0 0 1.5-1.5L18 7" />
      <path d="M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7" />
    </>
  ),
  pin: (
    <>
      <path d="M12 17v5" />
      <path d="M8 4h8l-1 5 3 3v2H6v-2l3-3-1-5Z" />
    </>
  ),
  receipt: (
    <>
      <path d="M5 3.5h14v17l-2.3-1.6-2.4 1.6-2.3-1.6-2.3 1.6-2.4-1.6L5 20.5v-17Z" />
      <path d="M8.5 8.5h7M8.5 12.5h5" />
    </>
  ),
  heart: (
    <path d="M12 20s-7.5-4.7-7.5-10.2A4.3 4.3 0 0 1 12 6.7a4.3 4.3 0 0 1 7.5 3.1C19.5 15.3 12 20 12 20Z" />
  ),
  sparkles: (
    <>
      <path d="m12 3 1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3Z" />
      <path d="m19 14 .8 2.2L22 17l-2.2.8L19 20l-.8-2.2L16 17l2.2-.8L19 14Z" />
    </>
  ),
  book: (
    <>
      <path d="M4.5 5A2.5 2.5 0 0 1 7 2.5h12.5v17H7A2.5 2.5 0 0 0 4.5 22V5Z" />
      <path d="M4.5 19.5A2.5 2.5 0 0 1 7 17h12.5" />
    </>
  ),
  folder: (
    <path d="M3 6.5A2 2 0 0 1 5 4.5h4.2l2 2.5H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-11.5Z" />
  ),
  download: (
    <>
      <path d="M12 4v11m0 0-4-4m4 4 4-4" />
      <path d="M4 17v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2" />
    </>
  ),
  upload: (
    <>
      <path d="M12 15V4m0 0-4 4m4-4 4 4" />
      <path d="M4 17v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2" />
    </>
  ),
  wrench: (
    <path d="M14.7 6.3a4.5 4.5 0 0 0-6 6L3.6 17.4a1.8 1.8 0 0 0 2.6 2.6l5.1-5.1a4.5 4.5 0 0 0 6-6l-2.5 2.5-2.6-2.6 2.5-2.5Z" />
  ),
  utensils: (
    <>
      <path d="M5 3v7a3 3 0 0 0 6 0V3M8 3v18" />
      <path d="M16 3v18M16 3c2.2 0 4 2.2 4 5.5S18.2 14 16 14" />
    </>
  ),
  lock: (
    <>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </>
  ),
  cloud: (
    <path d="M7 18.5h10.2a3.8 3.8 0 0 0 .6-7.55A5.5 5.5 0 0 0 7.1 9.6 4.2 4.2 0 0 0 7 18.5Z" />
  ),
  logout: (
    <>
      <path d="M10 17l5-5-5-5M15 12H3" />
      <path d="M14 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5" />
    </>
  ),
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 11a8 8 0 1 0 2 5.3" />
      <path d="M20 4v7h-7" />
    </>
  ),
  shield: (
    <path d="M12 3l7 3v5.5c0 4.6-3 8.1-7 9.5-4-1.4-7-4.9-7-9.5V6l7-3Z" />
  ),
  fuel: (
    <>
      <path d="M4 20V5.5A2 2 0 0 1 6 3.5h6a2 2 0 0 1 2 2V20" />
      <path d="M3 20h12M7 8.5h4" />
      <path d="M14 9h2a2 2 0 0 1 2 2v4.5a1.5 1.5 0 0 0 3 0V9.5l-2.5-2.5" />
    </>
  ),
  arrowRight: <path d="M5 12h14m-6-6 6 6-6 6" />,
};

export function Icon({ name = 'folder', size = 18, strokeWidth = 1.9, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {PATHS[name] || PATHS.folder}
    </svg>
  );
}
