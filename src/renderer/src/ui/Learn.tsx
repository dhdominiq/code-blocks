import { useEffect, useRef, useState } from 'react'
import { CHAPTERS, LESSONS, lessonText } from '../../../shared/lessons'
import * as a from '../actions'
import { keyLabel, run } from '../commands'
import { useT } from '../i18n'
import { set, useApp } from '../store'
import { Icon } from './Icon'

export function Learn() {
  const lesson = useApp((s) => s.lesson)
  return lesson ? <LessonView key={lesson} id={lesson} /> : <Lessons />
}

function Lessons() {
  const t = useT()
  const pl = useApp((s) => (s.settings.lang === 'pl' ? 0 : 1))
  const done = useApp((s) => s.settings.lessonsDone)
  const count = LESSONS.filter((l) => done.includes(l.id)).length
  const next = LESSONS.find((l) => !done.includes(l.id))
  return (
    <div className="learn">
      <div className="learn-top">
        <progress value={count} max={LESSONS.length} aria-label={t('learnProgress', count, LESSONS.length)} />
        <p>{t('learnProgress', count, LESSONS.length)}</p>
        {next && <button className="btn primary" onClick={() => void a.openLesson(next.id)} data-learn="next">{t(count ? 'learnGoOn' : 'learnStart')}</button>}
      </div>
      {CHAPTERS.map((c, i) => (
        <section key={i}>
          <h3>{c[pl]}</h3>
          {LESSONS.map((l, n) => l.chapter === i && (
            <button key={l.id} className="row lesson" onClick={() => void a.openLesson(l.id)} data-lesson={l.id}>
              <span className={`lesson-mark${done.includes(l.id) ? ' done' : ''}`}>{done.includes(l.id) ? <Icon name="check" size={14} /> : n + 1}</span>
              <span>{l.title[pl]}</span>
            </button>
          ))}
        </section>
      ))}
    </div>
  )
}

function LessonView({ id }: { id: string }) {
  const t = useT()
  const lang = useApp((s) => s.settings.lang)
  const pl = lang === 'pl' ? 0 : 1
  const done = useApp((s) => s.settings.lessonsDone.includes(id))
  const all = useApp((s) => LESSONS.every((l) => s.settings.lessonsDone.includes(l.id)))
  const busy = useApp((s) => s.testing || s.building)
  const failed = useApp((s) => !s.testing && s.results.some((r) => r && r.status !== 'pass'))
  const [checked, setChecked] = useState(false)
  const top = useRef<HTMLHeadingElement>(null)
  useEffect(() => { void top.current?.scrollIntoView({ block: 'nearest' }) }, [])
  const n = LESSONS.findIndex((l) => l.id === id)
  const l = LESSONS[n]
  const next = LESSONS[n + 1]
  const check = async () => {
    await a.checkLesson(id)
    setChecked(true)
  }
  return (
    <div className="learn">
      <button className="learn-back" onClick={() => set({ lesson: null })}><Icon name="chevron" size={15} />{t('learnAll')}</button>
      <small>{t('lessonN', n + 1, LESSONS.length)}</small>
      <h2 ref={top}>{l.title[pl]}</h2>
      <p>{l.intro[pl]}</p>
      <button className="btn" onClick={() => void a.openLesson(id).then((ok) => ok && run('run.buildRun'))} disabled={busy} data-learn="run"><Icon name="play" tone="green" size={16} />{t('run.buildRun')}<kbd>{keyLabel('run.buildRun')}</kbd></button>
      <div className="learn-task">
        <h3>{t('lessonTask')}</h3>
        <p>{l.task[pl]}</p>
        <button className="btn primary" onClick={() => void check()} disabled={busy} data-learn="check"><Icon name="check" size={16} />{t('lessonCheck')}</button>
        <div role="status">
          {done ? <p className="learn-ok"><Icon name="check" size={16} />{t('lessonDone')}{all && ` ${t('lessonAllDone')}`}</p> : checked && failed && <p className="learn-no">{t('lessonNot')}</p>}
        </div>
        {done && next && <button className="btn primary" onClick={() => void a.openLesson(next.id)} data-learn="next">{t('lessonNext')}</button>}
      </div>
      <details><summary>{t('lessonHint')}</summary><p>{l.hint[pl]}</p></details>
      <details><summary>{t('lessonSolution')}</summary><pre>{lessonText(l, lang).solution}</pre></details>
      <div className="learn-end">
        <button onClick={() => void a.resetLesson(id)} data-learn="reset">{t('lessonReset')}</button>
        {!done && next && <button onClick={() => void a.openLesson(next.id)} data-learn="skip">{t('lessonNext')}</button>}
      </div>
    </div>
  )
}
