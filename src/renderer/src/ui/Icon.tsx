import type { ReactNode } from 'react'

/*
 * One icon family for the whole app: 24px grid, 1.8px rounded lines, and a solid block in the
 * colour of the job. Blue = files and navigation, amber = building, green = running, coral =
 * debugging and stopping.
 */
const S = (d: string) => <path d={d} />
const B = (x: number, y: number, w: number, h: number, r = 1.6) => <rect x={x} y={y} width={w} height={h} rx={r} className="ic-block" />

const ICONS = {
  newFile: <>{S('M13 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4')}{S('M13 3l6 6v2M13 3v6h6')}{B(13.5, 13.5, 8, 8, 2.4)}<path d="M17.5 15.6v3.8M15.6 17.5h3.8" className="ic-on" /></>,
  open: <>{S('M3.5 18V6.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V10')}<path d="M3.5 18.6 6 11.4a2 2 0 0 1 1.9-1.4h12a1.4 1.4 0 0 1 1.3 1.9l-2.3 6.3a2 2 0 0 1-1.9 1.3H4.2a.7.7 0 0 1-.7-.9z" className="ic-block" /></>,
  save: <>{S('M5 4h11l4 4v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a1 1 0 0 1 1-1z')}{S('M8 4v4.5h7V4')}{B(7.5, 13, 9, 7, 1.2)}</>,
  build: <>{B(3.5, 13, 8, 7.5)}{B(12.8, 13, 8, 7.5)}<rect x="8" y="3.8" width="8" height="7.4" rx="1.6" /></>,
  play: <path d="M7 4.9v14.2a1.2 1.2 0 0 0 1.8 1l11.6-7.1a1.2 1.2 0 0 0 0-2L8.8 3.9a1.2 1.2 0 0 0-1.8 1z" className="ic-block" />,
  stop: B(5.5, 5.5, 13, 13, 3),
  bug: <><rect x="7.5" y="8" width="9" height="12" rx="4.5" className="ic-block" />{S('M9 7.5a3 3 0 0 1 6 0')}{S('M7.5 12H3.5M20.5 12h-4M7.8 16.5l-3.3 2.3M16.2 16.5l3.3 2.3M7.8 9.5 5 7M16.2 9.5 19 7')}</>,
  resume: <>{B(4, 5, 3, 14, 1.2)}<path d="M10.5 6.2v11.6a1 1 0 0 0 1.5.9l8.6-5.8a1 1 0 0 0 0-1.7L12 5.3a1 1 0 0 0-1.5.9z" className="ic-block" /></>,
  pause: <>{B(6, 5, 4, 14, 1.5)}{B(14, 5, 4, 14, 1.5)}</>,
  next: <>{S('M4 11a8 8 0 0 1 15-2.5')}{S('M19.6 4v5h-5')}{B(9, 15, 6, 5)}</>,
  stepIn: <>{S('M12 3v9M8 8.5l4 4 4-4')}{B(8, 16, 8, 5)}</>,
  stepOut: <>{S('M12 12.5v-9M8 7l4-4 4 4')}{B(8, 16, 8, 5)}</>,
  runTo: <>{S('M3 12h9M8.5 8l4 4-4 4')}{B(16, 4, 4, 16, 1.6)}</>,
  tidy: <>{S('M4 6h16M4 18h16')}{B(8, 10, 12, 4, 1.6)}</>,
  exam: <>{S('M12 4 2.5 8.5 12 13l9.5-4.5z')}<path d="M6.5 11.5V16c0 1.5 2.5 3 5.5 3s5.5-1.5 5.5-3v-4.5L12 14.2z" className="ic-block" />{S('M21.5 8.5V14')}</>,
  sun: <><circle cx="12" cy="12" r="4.2" className="ic-block" />{S('M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M5.3 18.7l1.5-1.5M17.2 6.8l1.5-1.5')}</>,
  moon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" className="ic-block" />,
  settings: <>{S('M4 7h8M18 7h2M4 17h2M12 17h8')}<circle cx="15" cy="7" r="2.7" className="ic-block" /><circle cx="9" cy="17" r="2.7" className="ic-block" /></>,
  files: <>{S('M8 3.5h6l5 5V17a2 2 0 0 1-2 2')}<path d="M5 8.5a2 2 0 0 1 2-2h4.5L16 11v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z" className="ic-block" /></>,
  symbols: <>{S('M8 6h12M12 12h8M12 18h8M5 9v7a2 2 0 0 0 2 2h1M5 12h3')}{B(3, 4, 4, 4, 1.2)}</>,
  search: <><circle cx="10.5" cy="10.5" r="6.5" />{S('M15.5 15.5 21 21')}<circle cx="10.5" cy="10.5" r="2.8" className="ic-block" /></>,
  console: <><rect x="3" y="4.5" width="18" height="15" rx="2.5" />{S('M7 9.5l3 2.5-3 2.5')}{B(12.5, 13.5, 5, 2.2, 1)}</>,
  problems: <><path d="M10.3 4.3 2.8 17.5A2 2 0 0 0 4.5 20.5h15a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0z" className="ic-block" /><path d="M12 9v4.5M12 16.8v.1" className="ic-on" /></>,
  log: <>{S('M8 6h12M8 12h12M8 18h8')}{B(3, 4.7, 2.6, 2.6, .8)}{B(3, 10.7, 2.6, 2.6, .8)}{B(3, 16.7, 2.6, 2.6, .8)}</>,
  tests: <><rect x="3.5" y="3.5" width="17" height="17" rx="4" className="ic-block" /><path d="M8 12.3l2.8 2.8L16.2 9.5" className="ic-on" /></>,
  project: <>{B(3.5, 3.5, 7.6, 7.6)}<rect x="12.9" y="3.5" width="7.6" height="7.6" rx="1.6" /><rect x="3.5" y="12.9" width="7.6" height="7.6" rx="1.6" />{B(12.9, 12.9, 7.6, 7.6)}</>,
  folder: <path d="M3.5 17.5v-11a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" className="ic-block" />,
  learn: <>{S('M12 6.5C10 5 7 4.5 3.5 4.8v13.4c3.500-.3 6.500.2 8.500 1.700 2-1.500 5-2 8.500-1.700V4.800C17 4.500 14 5 12 6.500z')}<path d="M12 6.500v13.400c2-1.500 5-2 8.500-1.700V4.800C17 4.500 14 5 12 6.500z" className="ic-block" /></>,
  close: S('M6.5 6.5l11 11M17.5 6.5l-11 11'),
  chevron: S('M9 6l6 6-6 6'),
  down: S('M6 9l6 6 6-6'),
  plus: S('M12 5v14M5 12h14'),
  more: <><circle cx="5.5" cy="12" r="1.3" className="ic-fill" /><circle cx="12" cy="12" r="1.3" className="ic-fill" /><circle cx="18.5" cy="12" r="1.3" className="ic-fill" /></>,
  check: S('M5 12.5l4.5 4.5L19 7.5'),
  bookmark: <path d="M6.5 4.5a1.5 1.5 0 0 1 1.5-1.5h8a1.5 1.5 0 0 1 1.5 1.5V20l-5.5-3.5L6.5 20z" className="ic-block" />,
  trash: <>{S('M4.5 7h15M9.5 7V4.5h5V7')}<path d="M6.5 9.5h11l-.8 9.2a2 2 0 0 1-2 1.8H9.3a2 2 0 0 1-2-1.8z" className="ic-block" /></>,
  keyboard: <><rect x="2.5" y="6" width="19" height="12.5" rx="2.5" />{B(7.5, 13.5, 9, 2.2, 1)}{S('M6.5 10v.1M10.2 10v.1M13.8 10v.1M17.5 10v.1')}</>
} satisfies Record<string, ReactNode>
export type IconName = keyof typeof ICONS
export type Tone = 'blue' | 'amber' | 'green' | 'coral' | 'plain'

export function Icon({ name, tone = 'plain', size = 20 }: { name: IconName; tone?: Tone; size?: number }) {
  return <svg className={`ic ic-${tone}`} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">{ICONS[name]}</svg>
}

/** File badge: a coloured block with the extension, readable at 16px. */
export function FileIcon({ path }: { path: string }) {
  const ext = /\.([^./\\]+)$/.exec(path)?.[1]?.toLowerCase() ?? ''
  const kind = /^(cpp|cc|cxx)$/.test(ext) ? ['cpp', 'C+'] : ext === 'c' ? ['c', 'C'] : /^(h|hpp|hh|hxx)$/.test(ext) ? ['h', 'H'] : ext === 'cbp' || ext === 'workspace' ? ['prj', '▦'] : ['txt', '≡']
  return <span className={`file-ic file-${kind[0]}`} aria-hidden="true">{kind[1]}</span>
}

export function Logo({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="2" y="2" width="9.3" height="9.3" rx="2.6" fill="#f5b83d" /><rect x="12.7" y="2" width="9.3" height="9.3" rx="2.6" fill="#f0625d" />
      <rect x="2" y="12.7" width="9.3" height="9.3" rx="2.6" fill="#3fbf7f" /><rect x="12.7" y="12.7" width="9.3" height="9.3" rx="2.6" fill="#4c8dff" />
      <g fill="none" stroke="#171a22" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M8.3 5.1a2.25 2.25 0 1 0 0 3.1M17.35 4.7v3.9M15.4 6.65h3.9M6.65 15.4v3.9M4.7 17.35h3.9" /></g><path d="M16 15.2v4.3l3.5-2.15z" fill="#171a22" />
    </svg>
  )
}
