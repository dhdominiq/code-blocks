import { LESSONS } from '../../../shared/lessons'
import { TEMPLATES } from '../../../shared/templates'
import * as a from '../actions'
import { api, basename, dirname } from '../api'
import { keyLabel, run } from '../commands'
import { useT } from '../i18n'
import { set, useApp } from '../store'
import { COPYRIGHT, VERSION } from '../about'
import { InstallHelp, Modal } from './Dialogs'
import { FileIcon, Icon, Logo, type IconName } from './Icon'

const close = () => set({ dialog: null })
/** An action chosen in the start window closes it, unless it opens a dialog of its own or nothing was chosen. */
const pickFiles = async () => {
  const list = await api.openDialog('open')
  if (!list.length) return
  close()
  for (const p of list) await a.openPath(p)
}
const pickFolder = async () => {
  const [d] = await api.openDialog('folder')
  if (!d) return
  close()
  await a.openFolder(d)
}

function Actions() {
  const t = useT()
  const done = useApp((s) => LESSONS.filter((l) => s.settings.lessonsDone.includes(l.id)).length)
  const item = (id: string, icon: IconName, title: string, note: string, act: () => void, extra = '') => (
    <button key={id} onClick={act} data-start={id}><Icon name={icon} size={20} /><span><strong>{title}</strong><small>{note}</small></span>{extra && <kbd>{extra}</kbd>}</button>
  )
  return (
    <div className="start-actions">
      {item('project', 'project', t('newProject'), t('newProjectNote'), () => set({ dialog: { kind: 'new', tab: 'project' } }))}
      {item('program', 'newFile', t('newFile'), t('newFileNote'), () => { close(); void a.quickProgram() }, keyLabel('file.quick'))}
      {item('open', 'open', t('openShort'), t('openNote'), () => void pickFiles(), keyLabel('file.open'))}
      {item('folder', 'folder', t('openFolderShort'), t('openFolderNote'), () => void pickFolder())}
      {item('learn', 'learn', t('help.learn'), t('learnNote'), () => { close(); run('help.learn') }, done ? `${done}/${LESSONS.length}` : '')}
      {item('exam', 'exam', t('exam'), t('examNoteShort'), () => { close(); run('exam.open') })}
    </div>
  )
}

function Recent({ max }: { max: number }) {
  const t = useT()
  const recent = useApp((s) => s.recent)
  if (!recent.length) return <p className="empty">{t('noRecentYet')}</p>
  return <>{recent.slice(0, max).map((p) => <button key={p} className="row recent" title={p} onClick={() => { close(); void a.openPath(p) }}>{/\.[^.]+$/.test(basename(p)) ? <FileIcon path={p} /> : <Icon name="folder" />}<span>{basename(p)}</span><small>{dirname(p)}</small></button>)}</>
}

/** Opens with the program and asks what to work on, like the start pages of other IDEs. */
export function Launcher() {
  const t = useT()
  const last = useApp((s) => s.previous)
  const ask = useApp((s) => s.settings.startScreen === 'ask')
  const project = last && (last.activeProject ?? last.projects[0])
  const what = !last ? '' : project ? t('projectN', basename(project).replace(/\.cbp$/i, '')) : last.files.length === 1 ? basename(last.files[0]) : t('goOnFiles', last.files.length)
  return (
    <Modal onClose={close} className="launcher" label={t('welcome')}>
      <div className="launcher-side">
        <header><Logo size={36} /><div><strong>CePlus</strong><small>{t('startNote')}</small></div></header>
        <Actions />
      </div>
      <div className="launcher-main">
        <div className="modal-head"><h2>{t('welcome')}</h2><button className="mini" aria-label={t('close')} title={t('close')} onClick={close}><Icon name="close" /></button></div>
        <InstallHelp />
        {last && <button className="go-on" data-first onClick={() => void a.goOn()} data-start="continue"><Icon name="play" /><span><strong>{t('goOnLast')}</strong><small>{what}</small></span></button>}
        <h3>{t('recent')}</h3>
        <div className="launcher-list"><Recent max={12} /></div>
        <footer>
          <label className="tick"><input type="checkbox" checked={ask} onChange={(e) => void a.changeSettings({ startScreen: e.target.checked ? 'ask' : 'last' })} data-setting="startScreen" /><i><Icon name="checked" size={12} /></i>{t('showAtStart')}</label>
          <small>{VERSION}</small>
        </footer>
      </div>
    </Modal>
  )
}

/** What the window shows when no file is open. */
export function Start() {
  const t = useT()
  const pl = useApp((s) => (s.settings.lang === 'pl' ? 0 : 1))
  return (
    <main className="start">
      <div className="start-in">
        <header className="start-head"><Logo size={44} /><div><h1>CePlus</h1><small>{t('startNote')}</small></div></header>
        <InstallHelp />
        <Actions />
        <div className="cols">
          <section><h2>{t('recent')}</h2><Recent max={9} /></section>
          <section><h2>{t('examples')}</h2>
            {TEMPLATES.filter((x) => !/^(hello|empty)/.test(x.id)).map((x) => <button key={x.id} className="row recent" onClick={() => void a.quickProgram(x.id)} data-example={x.id}><Icon name="cpp" /><span>{x.title[pl]}</span><small>{x.note[pl]}</small></button>)}
          </section>
        </div>
        <footer className="start-foot">{VERSION} · {COPYRIGHT} · <button className="link" onClick={() => run('help.tour')}>{t('help.tour')}</button></footer>
      </div>
    </main>
  )
}
