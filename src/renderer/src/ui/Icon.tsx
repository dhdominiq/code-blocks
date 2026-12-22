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
  return (
    <svg width={size} height={size} viewBox="0 0 1024 1024" aria-hidden="true">
      <rect x="64" y="64" width="896" height="896" rx="200" fill="#1f5fbf" />
      <path d="M572 346a214 214 0 1 0 0 332" fill="none" stroke="#fff" strokeWidth="98" />
      <path d="M562 424v176M474 512h176M762 424v176M674 512h176" stroke="#ffc83d" strokeWidth="60" />
    </svg>
  )
}
