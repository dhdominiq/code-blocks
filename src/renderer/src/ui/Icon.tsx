import { ICONS } from './icons'

export type IconName = keyof typeof ICONS

/** Drawn at its own size (16 or 20 pixels) unless asked otherwise, so that its lines stay sharp. Both themes are in the page; CSS shows one. */
export function Icon({ name, size }: { name: IconName; size?: number }) {
  const [box, light, dark] = ICONS[name]
  const px = size ?? (name === 'sun' || name === 'moon' || name === 'console' ? 18 : box)
  return <svg className="ic" width={px} height={px} viewBox={`0 0 ${box} ${box}`} fill="none" aria-hidden="true" dangerouslySetInnerHTML={{ __html: `<g class="on-light">${light}</g><g class="on-dark">${dark}</g>` }} />
}

export function fileIcon(path: string): IconName {
  const ext = /\.([^./\\]+)$/.exec(path)?.[1]?.toLowerCase() ?? ''
  if (ext === 'cbp' || ext === 'workspace') return 'project'
  return /^(cpp|cc|cxx)$/.test(ext) ? 'cpp' : ext === 'c' ? 'c' : /^(h|hpp|hh|hxx|inl)$/.test(ext) ? 'h' : 'text'
}
export const FileIcon = ({ path }: { path: string }) => <Icon name={fileIcon(path)} />

export function Logo({ size = 24 }: { size?: number }) {
  // The same numbers as in tools/icon/make.py.
  return (
    <svg width={size} height={size} viewBox="0 0 1024 1024" aria-hidden="true">
      <linearGradient id="logo-tile" x2="0" y2="1"><stop stopColor="#2f74e0" /><stop offset="1" stopColor="#174fa8" /></linearGradient>
      <rect x="64" y="64" width="896" height="896" rx="200" fill="url(#logo-tile)" />
      <g fill="none" strokeLinecap="round">
        <path d="M561.5 334.2a212 212 0 1 0 0 355.6" stroke="#fff" strokeWidth="104" />
        <path d="M569 459v106M516 512h106M764 459v106M711 512h106" stroke="#ffc83d" strokeWidth="52" />
      </g>
    </svg>
  )
}
