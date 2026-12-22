import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { api, basename, dirname, isMac, isWin, joinPath, validName } from '../api'
import { currentProject } from '../commands'
import { modelOf } from '../editor'
import { useT, type Key } from '../i18n'
import { docOf, get, set, useApp, type SaveTarget } from '../store'
import { Modal } from './Dialogs'
import { Icon } from './Icon'

const TYPES: [string, Key][] = [['cpp', 'typeCpp'], ['c', 'typeC'], ['h', 'typeH'], ['txt', 'typeTxt']]
const split = (n: string): [string, string] => { const m = /^(.*)\.([A-Za-z0-9+]+)$/.exec(n.trim()); return m ? [m[1], m[2]] : [n.trim(), ''] }

/** Name, type and folder of a file: for a program saved for the first time, and for "Save as". */
export function SaveDialog({ from, why, done }: { from: string; why?: 'run' | 'copy'; done: (r: SaveTarget | null) => void }) {
  const t = useT()
  const work = useApp((s) => s.settings.workFolder)
  const draft = !!docOf(from)?.draft
  const project = draft ? currentProject() : null
  // A second main() would only break the project, so a whole program is not added by itself.
  const [join, setJoin] = useState(() => !!project && !/\bmain\s*\(/.test(modelOf(from)?.getValue() ?? ''))
  const [picked, setPicked] = useState<string | null>(null)
  const dir = picked ?? (!draft ? dirname(from) : join && project ? project.dir : (get().folder ?? work))
  const [name, setName] = useState(draft ? '' : split(basename(from))[0])
  const [typed, setTyped] = useState(!draft)
  const [ext, setExt] = useState(split(basename(from))[1] || 'cpp')
  const [taken, setTaken] = useState<string[] | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const answer = useRef<SaveTarget | null>(null)
  const same = (x: string) => (isWin || isMac ? x.toLowerCase() : x)
  useEffect(() => {
    let on = true
    api.listDir(dir).then((l) => l.map((e) => e.name), () => []).then((l) => on && setTaken(l))
    return () => { on = false }
  }, [dir])
  useEffect(() => {
    if (typed || !taken) return
    let n = 1
    while (taken.some((x) => split(same(x))[0] === `program${n}`)) n++
    setName(`program${n}`)
  }, [taken, typed])
  // Selected together with its arrival: a letter typed at that very moment replaces the suggestion.
  useLayoutEffect(() => { if (!typed && name && document.activeElement === input.current) input.current?.select() }, [name, typed])
  // However the window is closed, whoever asked gets an answer.
  useEffect(() => () => done(answer.current), [])
  const [base, own] = split(name)
  const file = own && base ? name.trim() : `${name.trim()}.${ext}`
  const ok = !!base && validName(file)
  const path = joinPath(dir, file)
  const exists = ok && !!taken?.some((x) => same(x) === same(file)) && same(path) !== same(from)
  const submit = () => {
    if (!ok || !taken) return
    answer.current = { path, project: draft && join && project ? project.file : null }
    set({ dialog: null })
  }
  const title = t(why === 'copy' ? 'saveCopyTitle' : 'saveTitle')
  return (
    <Modal onClose={() => set({ dialog: null })} className="save" label={title}>
      <form onSubmit={(e) => { e.preventDefault(); submit() }}>
        <h2>{title}</h2>
        {why === 'run' && <p className="hint">{t('saveRun')}</p>}
        <div className="form">
          <div className="name-type">
            <label>{t('fileName')}<input ref={input} data-first value={name} spellCheck={false} onChange={(e) => { setName(e.target.value); setTyped(true) }} data-save="name" /></label>
            <label>{t('fileType')}<select value={own && base ? own : ext} onChange={(e) => { setExt(e.target.value); if (own && base) setName(base) }} data-save="type">
              {!TYPES.some(([x]) => x === (own && base ? own : ext)) && <option value={own || ext}>.{own || ext}</option>}
              {TYPES.map(([x, l]) => <option key={x} value={x}>{t(l)}</option>)}
            </select></label>
          </div>
          <label>{t('where')}<span className="field"><input readOnly value={dir} title={dir} tabIndex={-1} data-save="dir" /><button type="button" className="btn" onClick={async () => { const [d] = await api.openDialog('folder', dir); if (d) setPicked(d) }}>{t('change')}</button></span></label>
          {project && <label className="tick"><input type="checkbox" checked={join} onChange={(e) => { setJoin(e.target.checked); setPicked(null) }} data-save="join" /><i><Icon name="checked" size={12} /></i>{t('joinProject', project.title)}</label>}
          {name.trim() && !ok ? <p className="bad">{t('badName')}</p> : exists && <p className="bad">{t('willReplace', file)}</p>}
        </div>
        <div className="actions"><button type="button" className="btn" onClick={() => set({ dialog: null })}>{t('cancel')}</button><button className={`btn ${exists ? 'danger' : 'primary'}`} disabled={!ok || !taken} data-save="ok">{t(exists ? 'replaceFile' : why === 'run' ? 'saveRunBtn' : 'save')}</button></div>
      </form>
    </Modal>
  )
}
