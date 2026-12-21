import { ICONS } from './icons'

export type IconName = keyof typeof ICONS
export type Tone = 'blue' | 'amber' | 'green' | 'coral' | 'plain'

/** Icons take the text colour. Only running, stopping and problems have a colour of their own. */
export function Icon({ name, tone = 'plain', size = 20 }: { name: IconName; tone?: Tone; size?: number }) {
  return <svg className={`ic ic-${tone}`} width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><path d={ICONS[name]} /></svg>
}

/** File badge: the language in its usual colour, readable at 16px. */
export function FileIcon({ path }: { path: string }) {
  const ext = /\.([^./\\]+)$/.exec(path)?.[1]?.toLowerCase() ?? ''
  if (ext === 'cbp' || ext === 'workspace') return <span className="file-ic file-prj" aria-hidden="true"><Icon name="project" size={16} /></span>
  const kind = /^(cpp|cc|cxx)$/.test(ext) ? ['cpp', 'C++'] : ext === 'c' ? ['c', 'C'] : /^(h|hpp|hh|hxx)$/.test(ext) ? ['h', 'H'] : ['txt', 'TXT']
  return <span className={`file-ic file-${kind[0]}`} aria-hidden="true">{kind[1]}</span>
}

export function Logo({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 1024 1024" aria-hidden="true">
      <rect x="64" y="64" width="896" height="896" rx="200" fill="#1f5fbf" />
      <path d="M572 346a214 214 0 1 0 0 332" fill="none" stroke="#fff" strokeWidth="98" />
      <path d="M562 424v176M474 512h176M762 424v176M674 512h176" stroke="#ffc83d" strokeWidth="60" />
    </svg>
  )
}
