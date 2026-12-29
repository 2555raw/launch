// Line icons for the app shell, 16px grid, stroke follows currentColor.
const P = {
  dashboard: 'M2.5 2.5h4.5v4.5H2.5zM9 2.5h4.5v4.5H9zM2.5 9h4.5v4.5H2.5zM9 9h4.5v4.5H9z',
  markets: 'M8 1.8a6.2 6.2 0 1 0 0 12.4A6.2 6.2 0 0 0 8 1.8zM5.4 8h5.2',
  terminal: 'M2.5 3h11v10h-11zM5 6.5l2 1.5-2 1.5M8.5 10h2.5',
  positions: 'M2.5 4.5h11M2.5 8h11M2.5 11.5h7',
  map: 'M3 13V8M6 13V4M9 13V6.5M12 13V2.5',
  stats: 'M2.5 13.5h11M4 11V8M7 11V4.5M10 11V6.5M13 11V3',
  stocks: 'M2.5 11.5l3.5-3.5 2.5 2.5 5-5M10 5.5h3.5V9',
  circles: 'M5.5 7a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4zM1.8 13.2c.4-2.2 1.9-3.4 3.7-3.4s3.3 1.2 3.7 3.4M11 7.2a1.8 1.8 0 1 0 0-3.6M11.8 9.9c1.3.3 2.2 1.4 2.4 3.1',
  community: 'M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2zM5 6.5h6M5 8.5h4',
  cnstocks: 'M8 1.9l1.6 3.9 4.2.3-3.2 2.7 1 4.1L8 10.7 4.4 12.9l1-4.1-3.2-2.7 4.2-.3z',
  launch: 'M8 13.5V3M4 7l4-4 4 4',
  how: 'M8 14.2A6.2 6.2 0 1 0 8 1.8a6.2 6.2 0 0 0 0 12.4zM6.3 6.2a1.8 1.8 0 1 1 2.4 1.7c-.5.2-.7.6-.7 1.1v.4M8 11.3v.1',
  docs: 'M4 1.8h5.5L12.5 5v9.2H4zM9.3 1.8V5h3.2',
  network: 'M8 14.2A6.2 6.2 0 1 0 8 1.8a6.2 6.2 0 0 0 0 12.4zM1.8 8h12.4M8 1.8c1.7 1.8 2.5 3.8 2.5 6.2S9.7 12.4 8 14.2C6.3 12.4 5.5 10.4 5.5 8S6.3 3.6 8 1.8z',
  putaway: 'M10 4L6 8l4 4M3 2.5v11',
  expand: 'M6 4l4 4-4 4M13 2.5v11',
  search: 'M7 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM10.7 10.7l3 3',
  bell: 'M4 6.5a4 4 0 0 1 8 0v3l1.2 2H2.8L4 9.5zM6.5 13.5a1.6 1.6 0 0 0 3 0',
  wallet: 'M2.5 4.5h10.5v8.5H2.5zM2.5 4.5l8-2v2M10.5 8.8h.1',
  globe: 'M8 14.2A6.2 6.2 0 1 0 8 1.8a6.2 6.2 0 0 0 0 12.4zM1.8 8h12.4M8 1.8c1.7 1.8 2.5 3.8 2.5 6.2S9.7 12.4 8 14.2C6.3 12.4 5.5 10.4 5.5 8S6.3 3.6 8 1.8z',
  palette: 'M8 1.8a6.2 6.2 0 0 0 0 12.4c1 0 1.4-.6 1.4-1.3 0-1-.9-1.2-.9-2 0-.7.6-1.2 1.4-1.2h1.5a2.8 2.8 0 0 0 2.8-2.8C14.2 4.1 11.4 1.8 8 1.8zM4.8 7.4h.1M6.4 4.9h.1M9.6 4.9h.1',
  explorer: 'M3 2.5h10v11H3zM5.5 5.5h5M5.5 8h5M5.5 10.5h3',
  chart: 'M2.5 13.5h11M3.5 10l3-3 2 2 4-4.5',
  menu: 'M2.5 4.5h11M2.5 8h11M2.5 11.5h11',
  close: 'M3.5 3.5l9 9M12.5 3.5l-9 9',
  link: 'M6.5 9.5l3-3M5.5 7L4 8.5a2.5 2.5 0 0 0 3.5 3.5L9 10.5M10.5 9L12 7.5A2.5 2.5 0 0 0 8.5 4L7 5.5',
  copy: 'M5.5 5.5h7.5v8H5.5zM3 10.5V2.5h7.5',
} as const

export type IconName = keyof typeof P

export function Icon({ name, size = 16, className = '' }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d={P[name]} />
    </svg>
  )
}
