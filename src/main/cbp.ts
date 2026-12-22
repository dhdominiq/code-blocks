import { DOMParser, XMLSerializer, type Document, type Element } from '@xmldom/xmldom'
import path from 'node:path'
import { isC, isSource, type FlagSet, type Project, type ProjectChange, type Target, type Unit } from '../shared/types'

/*
 * Code::Blocks project files (.cbp) are edited in place: the XML document is loaded, only the
 * parts we understand are changed, and everything else is written back untouched. A project saved
 * here therefore still opens in Code::Blocks, plugin settings included.
 */

const slash = (p: string) => p.replace(/\\/g, '/')

function kids(el: Element, tag?: string): Element[] {
  const out: Element[] = []
  for (let n = el.firstChild; n; n = n.nextSibling) {
    if (n.nodeType === 1 && (!tag || n.nodeName === tag)) out.push(n as unknown as Element)
  }
  return out
}
const kid = (el: Element, tag: string) => kids(el, tag)[0]

function options(el: Element): Record<string, string> {
  const o: Record<string, string> = {}
  for (const c of kids(el, 'Option'))
    for (let i = 0; i < c.attributes.length; i++) o[c.attributes[i].name] = c.attributes[i].value
  return o
}

function flags(el: Element): FlagSet {
  const get = (tag: string, attr: string) => {
    const box = kid(el, tag)
    return box ? kids(box, 'Add').map((a) => a.getAttribute(attr)).filter((v): v is string => !!v) : []
  }
  return {
    compiler: get('Compiler', 'option'),
    includeDirs: get('Compiler', 'directory').map(slash),
    linker: get('Linker', 'option'),
    libs: get('Linker', 'library').map(slash),
    libDirs: get('Linker', 'directory').map(slash)
  }
}

function commands(el: Element, when: 'before' | 'after'): string[] {
  return kids(el, 'ExtraCommands').flatMap((x) =>
    kids(x, 'Add').map((a) => a.getAttribute(when)).filter((v): v is string => !!v)
  )
}

export function parseXml(xml: string): Document {
  const doc = new DOMParser({
    onError: (level, msg) => {
      if (level !== 'warning') throw new Error(msg)
    }
  }).parseFromString(xml.replace(/^\uFEFF/, ''), 'text/xml')
  return doc
}

function projectEl(doc: Document): Element {
  const root = doc.documentElement as Element | null
  const p = root && /^(CodeBlocks|Code::Blocks)_project_file$/.test(root.nodeName) ? kid(root, 'Project') : undefined
  if (!p) throw new Error('not-a-project')
  return p
}

export function readProject(xml: string, file: string): Project {
  const p = projectEl(parseXml(xml))
  const dir = path.dirname(file)
  const opt = options(p)
  const title = opt.title || path.basename(file, path.extname(file))
  const build = kid(p, 'Build')
  const targets: Target[] = (build ? kids(build, 'Target') : []).map((t) => {
    const o = options(t)
    const name = t.getAttribute('title') || 'default'
    return {
      ...flags(t),
      name,
      output: slash(o.output || `bin/${name}/${title}`),
      objDir: slash(o.object_output || '.objs'),
      type: o.type === undefined ? 1 : Number(o.type),
      workingDir: slash(o.working_dir || '.'),
      args: o.parameters || '',
      before: commands(t, 'before'),
      after: commands(t, 'after')
    }
  })
  if (!targets.length)
    targets.push({
      name: 'default', output: title, objDir: '.objs', type: 1, workingDir: '.', args: '',
      compiler: [], includeDirs: [], linker: [], libs: [], libDirs: [], before: [], after: []
    })
  const units: Unit[] = kids(p, 'Unit').map((u) => {
    const name = slash(u.getAttribute('filename') || '')
    const o = options(u)
    const src = isSource(name)
    return {
      name,
      path: path.resolve(dir, name),
      targets: kids(u, 'Option').map((c) => c.getAttribute('target')).filter((v): v is string => !!v && v !== '<{~None~}>'),
      compile: o.compile === undefined ? src : o.compile === '1',
      link: o.link === undefined ? src : o.link === '1'
    }
  })
  const def = opt.default_target
  return {
    ...flags(p),
    file, dir, title, targets, units,
    defaultTarget: targets.some((t) => t.name === def) ? def : targets[0].name,
    before: commands(p, 'before'),
    after: commands(p, 'after')
  }
}

/** Serialises with the two-line header and the tab indentation Code::Blocks itself writes. */
export function writeXml(doc: Document): string {
  const body = new XMLSerializer().serializeToString(doc).replace(/^<\?xml[^>]*\?>\s*/, '')
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>\n${body.replace(/([^\s"])\/>/g, '$1 />').replace(/"\/>/g, '" />').trim()}\n`
}

/** Inserts a child on its own line, indented to match its parent. */
function insert(parent: Element, child: Element, before: Element | null = null) {
  const doc = parent.ownerDocument!
  let depth = 0
  for (let n = parent.parentNode; n && n.nodeType === 1; n = n.parentNode) depth++
  const pad = '\n' + '\t'.repeat(depth + 1)
  if (before) {
    parent.insertBefore(child, before)
    parent.insertBefore(doc.createTextNode(pad), before)
    return
  }
  const last = parent.lastChild
  if (last && last.nodeType === 3 && !last.nodeValue!.trim()) parent.removeChild(last)
  parent.appendChild(doc.createTextNode(pad))
  parent.appendChild(child)
  parent.appendChild(doc.createTextNode('\n' + '\t'.repeat(depth)))
}

function remove(el: Element) {
  const prev = el.previousSibling
  if (prev && prev.nodeType === 3 && !prev.nodeValue!.trim()) prev.parentNode!.removeChild(prev)
  el.parentNode!.removeChild(el)
}

const findUnit = (p: Element, name: string) =>
  kids(p, 'Unit').find((u) => slash(u.getAttribute('filename') || '') === slash(name))

function setCompilerVar(doc: Document, u: Element, name: string) {
  const existing = kids(u, 'Option').find((o) => o.hasAttribute('compilerVar'))
  if (isC(name) && !existing) {
    const o = doc.createElement('Option')
    o.setAttribute('compilerVar', 'CC')
    insert(u, o)
  } else if (!isC(name) && existing) remove(existing)
}

export function addUnit(xml: string, name: string): string {
  const doc = parseXml(xml)
  const p = projectEl(doc)
  name = slash(name)
  if (findUnit(p, name)) return xml
  const u = doc.createElement('Unit')
  u.setAttribute('filename', name)
  const units = kids(p, 'Unit')
  const next = units.find((x) => slash(x.getAttribute('filename') || '').localeCompare(name) > 0)
  insert(p, u, next ?? kid(p, 'Extensions') ?? null)
  setCompilerVar(doc, u, name)
  return writeXml(doc)
}

export function removeUnit(xml: string, name: string): string {
  const doc = parseXml(xml)
  const u = findUnit(projectEl(doc), name)
  if (u) remove(u)
  return writeXml(doc)
}

export function renameUnit(xml: string, name: string, newName: string): string {
  const doc = parseXml(xml)
  const u = findUnit(projectEl(doc), name)
  if (u) {
    u.setAttribute('filename', slash(newName))
    setCompilerVar(doc, u, newName)
  }
  return writeXml(doc)
}

function box(doc: Document, el: Element, tag: string): Element {
  const found = kid(el, tag)
  if (found) return found
  const made = doc.createElement(tag)
  const before = el.nodeName === 'Project' ? (kid(el, 'Unit') ?? kid(el, 'Extensions') ?? null) : null
  insert(el, made, before)
  return made
}

/** Replaces every <Add attr="..."> for which `match` holds with the given values. */
function setAdds(doc: Document, el: Element, tag: string, attr: string, match: (v: string) => boolean, values: string[]) {
  const b = kid(el, tag)
  if (b) for (const a of kids(b, 'Add')) if (a.hasAttribute(attr) && match(a.getAttribute(attr)!)) remove(a)
  for (const v of values) {
    const a = doc.createElement('Add')
    a.setAttribute(attr, v)
    insert(box(doc, el, tag), a)
  }
  const after = kid(el, tag)
  if (after && !kids(after).length) remove(after)
}

function setOption(doc: Document, el: Element, name: string, value: string, empty: string) {
  const found = kids(el, 'Option').find((o) => o.hasAttribute(name))
  if (value === empty) {
    if (!found) return
    if (found.attributes.length === 1) remove(found)
    else found.removeAttribute(name)
    return
  }
  if (found) return void found.setAttribute(name, value)
  const o = doc.createElement('Option')
  o.setAttribute(name, value)
  insert(el, o, kids(el).find((c) => c.nodeName !== 'Option') ?? null)
}

export const isStd = (v: string) => /^-(std=|ansi$)/.test(v)
export const isCppStd = (v: string) => /^-std=(c|gnu)\+\+/.test(v)
export const isWarn = (v: string) => /^-(Wall|Wextra|w|pedantic|Wpedantic)$/.test(v)
export const isOpt = (v: string) => /^-O(\d|s|g|fast)?$/.test(v)
export const isPlainExtra = (v: string) =>
  !isStd(v) && !isWarn(v) && !isOpt(v) && v !== '-g' && v !== '-fexceptions'

export function changeProject(xml: string, target: string, c: ProjectChange): string {
  const doc = parseXml(xml)
  const p = projectEl(doc)
  const build = kid(p, 'Build')
  const t = build && kids(build, 'Target').find((x) => x.getAttribute('title') === target)
  const both = [p, ...(t ? [t] : [])]
  const set = (tag: string, attr: string, match: (v: string) => boolean, values: string[]) => {
    for (const el of both) setAdds(doc, el, tag, attr, match, el === p ? values : [])
  }
  if (c.standard !== undefined) set('Compiler', 'option', isCppStd, c.standard ? [`-std=${c.standard}`] : [])
  if (c.cStandard !== undefined)
    set('Compiler', 'option', (v) => isStd(v) && !isCppStd(v), c.cStandard ? [`-std=${c.cStandard}`] : [])
  if (c.warnings) set('Compiler', 'option', isWarn, { off: ['-w'], normal: ['-Wall'], strict: ['-Wall', '-Wextra'] }[c.warnings])
  if (c.extra) set('Compiler', 'option', isPlainExtra, c.extra)
  if (c.includeDirs) set('Compiler', 'directory', () => true, c.includeDirs)
  if (c.libs) set('Linker', 'library', () => true, c.libs)
  if (t) {
    if (c.optimize !== undefined) setAdds(doc, t, 'Compiler', 'option', isOpt, c.optimize ? [c.optimize] : [])
    if (c.args !== undefined) setOption(doc, t, 'parameters', c.args, '')
    if (c.workingDir !== undefined) setOption(doc, t, 'working_dir', c.workingDir || '.', '.')
  }
  return writeXml(doc)
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** The same XML the Code::Blocks console wizard produces. */
export function newProjectXml(title: string, unitNames: string[]): string {
  const t = esc(title)
  const target = (name: string, body: string) => `			<Target title="${name}">
				<Option output="bin/${name}/${t}" prefix_auto="1" extension_auto="1" />
				<Option object_output="obj/${name}/" />
				<Option type="1" />
				<Option compiler="gcc" />
${body}
			</Target>`
  const units = [...unitNames].sort().map((n) =>
    isC(n) ? `		<Unit filename="${esc(n)}">\n			<Option compilerVar="CC" />\n		</Unit>` : `		<Unit filename="${esc(n)}" />`
  )
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>
<CodeBlocks_project_file>
	<FileVersion major="1" minor="6" />
	<Project>
		<Option title="${t}" />
		<Option pch_mode="2" />
		<Option compiler="gcc" />
		<Build>
${target('Debug', '				<Compiler>\n					<Add option="-g" />\n				</Compiler>')}
${target('Release', '				<Compiler>\n					<Add option="-O2" />\n				</Compiler>\n				<Linker>\n					<Add option="-s" />\n				</Linker>')}
		</Build>
		<Compiler>
			<Add option="-Wall" />
			<Add option="-fexceptions" />
		</Compiler>
${units.join('\n')}${units.length ? '\n' : ''}		<Extensions />
	</Project>
</CodeBlocks_project_file>
`
}

/** Returns project paths listed in a .workspace file. */
export function newWorkspaceXml(title: string, file: string, projects: string[], active: string | null): string {
  const attr = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
  const rows = projects.map((p) => `\t\t<Project filename="${attr(path.relative(path.dirname(file), p).replace(/\\/g, '/'))}"${p === active ? ' active="1"' : ''} />\n`)
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>\n<CodeBlocks_workspace_file>\n\t<Workspace title="${attr(title)}">\n${rows.join('')}\t</Workspace>\n</CodeBlocks_workspace_file>\n`
}
export function readWorkspace(xml: string, file: string): string[] {
  const root = parseXml(xml).documentElement as Element | null
  const ws = root && /_workspace_file$/.test(root.nodeName) ? kid(root, 'Workspace') : undefined
  if (!ws) throw new Error('not-a-workspace')
  return kids(ws, 'Project').map((p) => path.resolve(path.dirname(file), slash(p.getAttribute('filename') || '')))
}
