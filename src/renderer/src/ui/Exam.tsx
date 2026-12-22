import { useEffect, useRef, useState } from 'react'
import { EXAM, examText, maxPoints, type ExamTask } from '../../../shared/exam'
import * as a from '../actions'
import { joinPath } from '../api'
import { keyLabel, run } from '../commands'
import { useT, type Key } from '../i18n'
import { set, useApp, type ExamResult, type TaskScore } from '../store'
import { Modal } from './Dialogs'
import { FileIcon, Icon } from './Icon'

const sum = (l: number[]) => l.reduce((x, y) => x + y, 0)
const usePl = () => useApp((s) => (s.settings.lang === 'pl' ? 0 : 1))

/** Time left as 1:29:05, refreshed every second. */
export function useClock(): string | null {
  const x = useApp((s) => s.settings.exam)
  const [, tick] = useState(0)
  useEffect(() => {
    if (!x) return
    const id = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(id)
  }, [x])
  if (!x) return null
  const s = Math.max(0, Math.ceil((x.start + x.minutes * 60000 - Date.now()) / 1000))
  const two = (n: number) => String(n).padStart(2, '0')
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${two(Math.floor(s / 60))}:${two(s % 60)}`
}

export function Exam() {
  const id = useApp((s) => s.examTask)
  const task = EXAM.find((x) => x.id === id)
  return task ? <Task key={task.id} task={task} /> : <Tasks />
}

function Running() {
  const t = useT()
  const clock = useClock()
  const checking = useApp((s) => s.checking)
  if (!clock) return null
  return (
    <div className="exam-now">
      <strong><Icon name="timer" />{t('examLeft', clock)}</strong>
      <button className="btn primary" disabled={checking} onClick={() => run('exam.finish')} data-exam="finish">{t(checking ? 'examChecking' : 'examEnd')}</button>
    </div>
  )
}

function Tasks() {
  const t = useT()
  const pl = usePl()
  const exam = useApp((s) => s.settings.exam)
  const best = useApp((s) => s.settings.examBest)
  const hints = useApp((s) => s.settings.examMode)
  const list = exam ? exam.tasks.map((id) => EXAM.find((x) => x.id === id)!).filter(Boolean) : EXAM
  return (
    <div className="exam-list">
      <Running />
      {!exam && <div className="card">
        <h3>{t('examMock')}</h3>
        <p>{t('examMockNote')}</p>
        <button className="btn primary" onClick={() => run('exam.start')} data-exam="setup"><Icon name="timer" />{t('exam.start')}</button>
      </div>}
      <h3>{t('examTasks')}</h3>
      {list.map((x) => {
        const p = best[x.id]
        return (
          <button key={x.id} className="row task" onClick={() => void a.openExamTask(x.id)} data-task={x.id}>
            <span className="task-name"><strong>{x.title[pl]}</strong><small>{x.topic[pl]}</small></span>
            {!exam && <span className={`score${p && sum(p) === maxPoints(x) ? ' full' : ''}`}>{t('points', p ? sum(p) : 0, maxPoints(x))}</span>}
          </button>
        )
      })}
      {!exam && <>
        <p className="empty">{t('examIntro')}</p>
        <label className="switch inset"><span>{t('view.exam')}<small>{t('examNote')}</small></span><input type="checkbox" role="switch" checked={hints} onChange={() => run('view.exam')} data-exam="hints" /><i /></label>
      </>}
    </div>
  )
}

const PROBLEM: Record<NonNullable<TaskScore['problem']>, Key> = { build: 'examBuild', crash: 'examCrash', timeout: 'examTimeout', nofile: 'examNofile' }

function Task({ task }: { task: ExamTask }) {
  const t = useT()
  const pl = usePl()
  const lang = useApp((s) => s.settings.lang)
  const exam = useApp((s) => s.settings.exam)
  const score = useApp((s) => (s.examScore?.id === task.id ? s.examScore : null))
  const busy = useApp((s) => s.checking || s.building || s.debug !== 'off')
  const x = examText(task, lang)
  const { root } = a.examFile(task)
  const top = useRef<HTMLDivElement>(null)
  // A task is read from its beginning, wherever the list was scrolled to.
  useEffect(() => { if (top.current?.parentElement) top.current.parentElement.scrollTop = 0 }, [])
  const file = (name: string, note: string) => <button className="row file" onClick={() => void a.openPath(joinPath(root, name))} title={joinPath(root, name)}><FileIcon path={name} /><span>{name}</span><small>{note}</small></button>
  return (
    <div className="learn" ref={top}>
      <Running />
      <button className="learn-back" onClick={() => set({ examTask: null })}><Icon name="back" />{t('examAll')}</button>
      <h2>{task.title[pl]}</h2>
      <p>{task.about[pl]}</p>
      <section className="exam-files"><h3>{t('examFiles')}</h3>{file(x.dataFile, t('examData'))}{file(x.sampleFile, t('examSample'))}</section>
      <section>
        <h3>{t('examQuestions')}</h3>
        <ol className="parts">
          {task.parts.map((p, i) => {
            const ok = score && score.points[i] > 0
            return (
              <li key={i} className={score ? (ok ? 'ok' : 'no') : ''}>
                <p>{p.text[pl]}</p>
                <small>{score && <Icon name={ok ? 'success' : 'error'} />}{score ? t('points', score.points[i], p.points) : t('pointsN', p.points)}{score && !ok && !score.problem && ` · ${score.got[i] ? t('examYours', score.got[i].slice(0, 40)) : t('examNoAnswer')}`}</small>
              </li>
            )
          })}
        </ol>
      </section>
      <p>{t('examAnswers', x.result)}</p>
      <div><p>{t('examSampleGives')}</p><pre>{x.sampleAnswers.map((v, i) => `${i + 1}. ${v}`).join('\n')}</pre></div>
      <div className="learn-buttons">
        <button className="btn" disabled={busy} onClick={() => void a.openExamTask(task.id).then((ok) => ok && run('run.buildRun'))} title={keyLabel('run.buildRun')} data-exam="run"><Icon name="play" />{t('buildMenu')}</button>
        {!exam && <button className="btn primary" disabled={busy} onClick={() => void a.checkExamTask(task.id)} data-exam="check">{t('lessonCheck')}</button>}
      </div>
      <div role="status">{score && (score.problem ? <p className="learn-no">{t(PROBLEM[score.problem])}</p> : <p className={sum(score.points) === maxPoints(task) ? 'learn-ok' : 'learn-no'}>{t('points', sum(score.points), maxPoints(task))}</p>)}</div>
      {!exam && <>
        <details><summary>{t('lessonHint')}</summary><p>{task.hint[pl]}</p></details>
        <details><summary>{t('examShowAnswers')}</summary><pre>{x.answers.map((v, i) => `${i + 1}. ${v}`).join('\n')}</pre></details>
        <details><summary>{t('lessonSolution')}</summary><pre>{x.solution}</pre></details>
        <div className="learn-end"><button onClick={() => void a.resetExamTask(task.id)} data-exam="reset">{t('lessonReset')}</button></div>
      </>}
    </div>
  )
}

const close = () => set({ dialog: null })

export function ExamSetup() {
  const t = useT()
  const best = useApp((s) => s.settings.examBest)
  const [count, setCount] = useState(3)
  const [minutes, setMinutes] = useState(90)
  const [busy, setBusy] = useState(false)
  const begin = async () => {
    setBusy(true)
    // Tasks not solved yet come first; within each group the order is random.
    const order = [...EXAM].map((x) => ({ id: x.id, k: (best[x.id] ? 1 : 0) + Math.random() })).sort((x, y) => x.k - y.k)
    await a.startExam(order.slice(0, count).map((x) => x.id), minutes)
    setBusy(false)
  }
  const choice = (label: string, value: number, all: number[], pick: (n: number) => void, show: (n: number) => string, name: string) => (
    <fieldset><legend>{label}</legend><div className="segments" role="radiogroup" aria-label={label}>{all.map((n) => <button type="button" key={n} role="radio" aria-checked={value === n} onClick={() => pick(n)} data-pick={`${name}-${n}`}>{show(n)}</button>)}</div></fieldset>
  )
  return (
    <Modal onClose={close} className="ask exam-setup" label={t('examMock')}>
      <h2>{t('examMock')}</h2>
      <p>{t('examSetup')}</p>
      {choice(t('examCount'), count, [1, 2, 3, 4], (n) => { setCount(n); setMinutes(n * 30) }, String, 'tasks')}
      {choice(t('examTime'), minutes, [30, 60, 90, 120, 210], setMinutes, (n) => t('minutesN', n), 'time')}
      <p className="hint">{t('examTimeNote')} {t('examKeeps')}</p>
      <div className="actions"><button className="btn" onClick={close}>{t('cancel')}</button><button className="btn primary" data-first disabled={busy} onClick={() => void begin()} data-exam="begin">{t('begin')}</button></div>
    </Modal>
  )
}

export function ExamResultDialog({ result }: { result: ExamResult }) {
  const t = useT()
  const pl = usePl()
  const rows = result.tasks.map((x) => ({ x, task: EXAM.find((y) => y.id === x.id)! }))
  const [got, all] = [sum(rows.map((r) => sum(r.x.points))), sum(rows.map((r) => maxPoints(r.task)))]
  return (
    <Modal onClose={close} className="ask exam-result" label={t('examResult')}>
      <h2>{t('examResult')}</h2>
      <div className="exam-total"><strong>{Math.round((got / all) * 100)}%</strong><span>{t('points', got, all)}<small>{result.timeUp ? t('examTimeUp') : t('examTook', result.minutes)}</small></span></div>
      <progress value={got} max={all} aria-label={t('points', got, all)} />
      {rows.map(({ x, task }) => (
        <div key={x.id} className="exam-row">
          <span><strong>{task.title[pl]}</strong><small>{x.problem ? t(PROBLEM[x.problem]) : task.parts.map((p, i) => `${i + 1}. ${x.points[i]}/${p.points}`).join('   ')}</small></span>
          <span className={`score${sum(x.points) === maxPoints(task) ? ' full' : ''}`}>{t('points', sum(x.points), maxPoints(task))}</span>
          <button className="btn small" onClick={() => { close(); set({ examScore: x }); void a.openExamTask(x.id).then(() => set({ examScore: x })) }}>{t('examReview')}</button>
        </div>
      ))}
      <div className="actions"><button className="btn primary" data-first onClick={close}>{t('close')}</button></div>
    </Modal>
  )
}
