import { useEffect, useRef } from 'react'
import { explain } from '../../../shared/explain'
import * as a from '../actions'
import { basename } from '../api'
import * as con from '../console'
import { useT } from '../i18n'
import { set, useApp, type BottomTab } from '../store'
import { Icon, type IconName, type Tone } from './Icon'

const TABS: [BottomTab, IconName, Tone][] = [['console', 'console', 'green'], ['problems', 'problems', 'coral'], ['log', 'log', 'amber'], ['tests', 'tests', 'green']]

export function Bottom() {
  const t = useT()
  const tab = useApp((s) => s.bottom)
  const count = useApp((s) => a.problems(s).length)
  const results = useApp((s) => s.results)
  const passed = results.filter((r) => r?.status === 'pass').length
  return (
    <section className="bottom">
      <div className="bottom-tabs" role="tablist">
        {TABS.map(([id, icon, tone]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => a.show(id)} data-tab={id}>
            <Icon name={icon} tone={tone} size={17} /><span>{t(id)}</span>
            {id === 'problems' && count > 0 && <b className="badge">{count}</b>}
            {id === 'tests' && results.some(Boolean) && <b className={`badge${passed === results.length ? ' ok' : ''}`}>{passed}/{results.length}</b>}
          </button>
        ))}
        <span className="grow" />
        <button className="mini" aria-label={t('close')} title={t('close')} onClick={() => set({ bottomOpen: false })}><Icon name="down" size={16} /></button>
      </div>
      <div className="bottom-body">
        <Console visible={tab === 'console'} />
        {tab === 'problems' && <Problems />}
        {tab === 'log' && <Log />}
        {tab === 'tests' && <Tests />}
      </div>
    </section>
  )
}

function Console({ visible }: { visible: boolean }) {
  const t = useT()
  const ref = useRef<HTMLDivElement>(null)
  const used = useApp((s) => !!s.lastBuild || s.running)
  useEffect(() => con.attach(ref.current!), [])
  return (
    <div className="console" style={{ display: visible ? undefined : 'none' }}>
      <div ref={ref} className="console-host" />
      {!used && <p className="empty over">{t('consoleIdle')}</p>}
    </div>
  )
}

function Problems() {
  const t = useT()
  const s = useApp()
  const list = a.problems(s)
  const lang = s.settings.lang
  if (!list.length) return <p className="empty">{t('noProblems')}</p>
  const order = { error: 0, warning: 1, note: 2 }
  return (
    <div className="problems">
      {[...list].sort((x, y) => order[x.severity] - order[y.severity]).map((d, i) => {
        const help = s.settings.examMode ? null : explain(d.message, lang)
        return (
          <button key={i} className={`problem ${d.severity}`} onClick={() => d.file && d.line && void a.goToFile(d.file, d.line, d.col)}>
            <Icon name="problems" tone={d.severity === 'error' ? 'coral' : 'amber'} size={18} />
            <span className="problem-text">{help && <strong>{help}</strong>}<code>{d.message}</code></span>
            {d.file && <span className="problem-at">{basename(d.file)}{d.line ? `:${d.line}` : ''}</span>}
          </button>
        )
      })}
    </div>
  )
}

function Log() {
  const t = useT()
  const log = useApp((s) => s.log)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { ref.current?.scrollTo(0, ref.current.scrollHeight) }, [log])
  if (!log.length) return <p className="empty">{t('logEmpty')}</p>
  return <div className="log" ref={ref}>{log.map((l, i) => <pre key={i} className={`log-${l.kind}`}>{l.text}</pre>)}</div>
}

function Tests() {
  const t = useT()
  const { tests, results, testing, testsOwner } = useApp()
  const edit = (i: number, patch: Partial<(typeof tests)[0]>) => a.setTests(tests.map((x, n) => (n === i ? { ...x, ...patch } : x)), results.map((r, n) => (n === i ? null : r)))
  if (!testsOwner) return <p className="empty">{t('nothingToRun')}</p>
  const addTest = () => a.setTests([...tests, { name: '', input: '', expected: '' }], [...results, null])
  if (!tests.length) return <div className="empty"><p>{t('testsNote')}</p><button className="btn" onClick={addTest}><Icon name="plus" size={16} />{t('addTest')}</button></div>
  return (
    <div className="tests">
      <div className="tests-bar">
        <button className="btn primary small" disabled={testing} onClick={() => void a.runTests()}><Icon name="play" size={15} />{t('runAll')}</button>
        <button className="btn small" onClick={addTest}><Icon name="plus" size={15} />{t('addTest')}</button>
      </div>
      {tests.map((x, i) => {
        const r = results[i]
        return (
          <div key={i} className={`test ${r?.status ?? ''}`}>
            <div className="test-head">
              <strong>{t('test')} {i + 1}</strong>
              {r && <span className={`verdict ${r.status}`}>{t(r.status)}{r.status !== 'timeout' && ` · ${(r.ms / 1000).toFixed(2)} s`}</span>}
              <span className="grow" />
              {r?.status === 'fail' && <button className="link" onClick={() => edit(i, { expected: r.output })}>{t('useActual')}</button>}
              <button className="mini" aria-label={t('remove')} title={t('remove')} onClick={() => a.setTests(tests.filter((_, n) => n !== i), results.filter((_, n) => n !== i))}><Icon name="trash" tone="coral" size={16} /></button>
            </div>
            <div className="test-io">
              <label>{t('input')}<textarea spellCheck={false} value={x.input} onChange={(e) => edit(i, { input: e.target.value })} /></label>
              <label>{t('expected')}<textarea spellCheck={false} value={x.expected} onChange={(e) => edit(i, { expected: e.target.value })} /></label>
              {r && r.status !== 'pass' && <label>{t('actual')}<textarea readOnly value={r.output} /></label>}
            </div>
          </div>
        )
      })}
    </div>
  )
}
