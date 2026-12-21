import { LESSONS } from '../../../shared/lessons'
import { TEMPLATES } from '../../../shared/templates'
import * as a from '../actions'
import { basename, dirname } from '../api'
import { keyLabel, run } from '../commands'
import { useT } from '../i18n'
import { set, useApp } from '../store'
import { COPYRIGHT, VERSION } from '../about'
import { InstallHelp } from './Dialogs'
import { FileIcon, Icon, Logo } from './Icon'

export function Start() {
  const t = useT()
  const recent = useApp((s) => s.recent)
  const done = useApp((s) => LESSONS.filter((l) => s.settings.lessonsDone.includes(l.id)).length)
  const pl = useApp((s) => (s.settings.lang === 'pl' ? 0 : 1))
  return (
    <main className="start">
      <div className="start-in">
        <header className="start-head"><Logo size={44} /><div><h1>CePlus</h1><small>{t('startNote')}</small></div></header>
        <InstallHelp />
        <div className="big">
          <button onClick={() => run('file.quick')} data-start="program"><Icon name="newFile" size={24} /><span><strong>{t('newProgram')}</strong><small>{t('programNote')}</small></span><kbd>{keyLabel('file.quick')}</kbd></button>
          <button onClick={() => set({ dialog: { kind: 'new', tab: 'project' } })} data-start="project"><Icon name="project" size={24} /><span><strong>{t('newProject')}</strong><small>{t('projectNote')}</small></span></button>
          <button onClick={() => run('file.open')} data-start="open"><Icon name="open" size={24} /><span><strong>{t('openFile')}</strong><small>.cpp, .c, .h, .cbp, .workspace</small></span><kbd>{keyLabel('file.open')}</kbd></button>
          <button onClick={() => run('help.learn')} data-start="learn"><Icon name="learn" size={24} /><span><strong>{t('help.learn')}</strong><small>{t('learnNote')}</small></span>{done > 0 && <kbd>{done}/{LESSONS.length}</kbd>}</button>
        </div>
        <div className="cols">
          <section><h2>{t('recent')}</h2>
            {recent.length ? recent.slice(0, 8).map((p) => <button key={p} className="row recent" title={p} onClick={() => void a.openPath(p)}><FileIcon path={p} /><span>{basename(p)}</span><small>{dirname(p)}</small></button>) : <p className="empty">{t('noRecent')}</p>}
          </section>
          <section><h2>{t('examples')}</h2>
            {TEMPLATES.filter((x) => !/^(hello|empty)/.test(x.id)).map((x) => <button key={x.id} className="row recent" onClick={() => void a.quickProgram(x.id)} data-example={x.id}><span>{x.title[pl]}</span><small>{x.note[pl]}</small></button>)}
          </section>
        </div>
        <footer className="start-foot">{VERSION} · {COPYRIGHT} · <button className="link" onClick={() => run('help.tour')}>{t('help.tour')}</button></footer>
      </div>
    </main>
  )
}
