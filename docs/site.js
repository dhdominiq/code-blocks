const root = document.documentElement, $ = (s, e = document) => [...e.querySelectorAll(s)]
document.querySelector('[data-year]').textContent = new Date().getFullYear()

// Language: the page stays where it was, although the texts have different lengths.
const TITLE = { pl: root.dataset.title, en: document.querySelector('meta[property="og:title"]').content }
const ABOUT = { pl: root.dataset.about, en: document.querySelector('meta[name=description]').content }
function language(l) {
  const at = $('main section').findLast((s) => s.getBoundingClientRect().top <= 80), before = at?.getBoundingClientRect()
  root.lang = l
  document.title = TITLE[l]
  document.querySelector('meta[name=description]').content = ABOUT[l]
  for (const b of $('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === l))
  for (const v of $('video')) v.pause()
  if (before) { const now = at.getBoundingClientRect(); scrollBy({ top: now.top - before.top * (now.height / before.height), behavior: 'instant' }) }
}
const calm = matchMedia('(prefers-reduced-motion: reduce)')
for (const b of $('[data-lang]')) b.onclick = () => { const go = () => { language(b.dataset.lang); root.classList.remove('swap') }; if (calm.matches) go(); else { root.classList.add('swap'); setTimeout(go, 110) } try { localStorage.setItem('lang', b.dataset.lang) } catch {} }
language(root.lang)

// The mark of a row of buttons: where the chosen one is and how wide. Follows changes of size and language.
function mark(list) {
  const move = () => { const b = list.querySelector('[aria-selected=true], [aria-pressed=true]'); if (!b) return; list.style.setProperty('--x', b.offsetLeft + 'px'); list.style.setProperty('--w', b.offsetWidth + 'px') }
  const watch = new ResizeObserver(move); for (const b of list.children) watch.observe(b)
  return move
}

// Tabs: the years and the systems. Arrow keys move between them.
function tabs(list, first) {
  if (!list) return
  const all = $('[role=tab]', list), move = mark(list)
  const pick = (t) => { for (const x of all) { const on = x === t; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; document.getElementById(x.getAttribute('aria-controls')).classList.toggle('on', on) } move() }
  for (const [i, t] of all.entries()) {
    t.onclick = () => pick(t)
    t.onkeydown = (e) => { const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key]; if (to === undefined) return; e.preventDefault(); const n = all[(to + all.length) % all.length]; pick(n); n.focus() }
  }
  pick(all.find((t) => t.id === first) ?? all[0])
}
// The map of the window: a frame moves to the chosen part of the picture.
const map = document.querySelector('.map-parts')
if (map) {
  const frame = document.querySelector('.map-window i')
  const show = () => { const box = map.querySelector('[aria-selected=true]').dataset.box.split(','); ['--l', '--t', '--w', '--h'].forEach((v, i) => frame.style.setProperty(v, box[i] + '%')) }
  tabs(map, 'part0'); new MutationObserver(show).observe(map, { subtree: true, attributeFilter: ['aria-selected'] }); show()
}
tabs(document.querySelector('.years'), 't1985')
tabs(document.querySelector('.systems'), 't' + root.dataset.os)

// Colours of the code. The text comes from this page only.
const TOKENS = /(#include)|(<[a-z.]+>(?=\n)|"(?:[^"\\]|\\.)*")|\b(int|for|auto)\b|\b(\d+)\b/g
for (const c of $('.era code')) {
  const text = c.textContent, out = []; let at = 0
  for (const m of text.matchAll(TOKENS)) { out.push(text.slice(at, m.index)); const s = document.createElement('span'); s.className = m[1] ? 'p' : m[2] ? 's' : m[3] ? 'k' : 'n'; s.textContent = m[0]; out.push(s); at = m.index + m[0].length }
  c.replaceChildren(...out, text.slice(at))
}

// What happens when a program reads past the end of a list.
const memory = document.querySelector('[data-memory]')
if (memory) {
  let cell = 7, way = 'plain'; const move = mark(memory.querySelector('.ways'))
  function read() {
    const value = $('[data-cell]', memory)[cell].dataset.value, result = value ? 'fine' : way
    for (const b of $('[data-cell]', memory)) b.setAttribute('aria-pressed', String(Number(b.dataset.cell) === cell))
    for (const b of $('[data-way]', memory)) b.setAttribute('aria-pressed', String(b.dataset.way === way))
    memory.querySelector('[data-call]').textContent = way === 'at' ? `.at(${cell})` : `[${cell}]`
    memory.querySelector('[data-number]').textContent = value ?? ''
    for (const p of $('[data-result]', memory)) p.hidden = p.dataset.result !== result
    move()
  }
  for (const b of $('[data-cell]', memory)) b.onclick = () => { cell = Number(b.dataset.cell); read() }
  for (const b of $('[data-way]', memory)) b.onclick = () => { way = b.dataset.way; read() }
  read()
}

// Trying out the installation: the icon can be dragged, or moved with Enter.
const box = document.querySelector('[data-dmg]')
if (box) {
  const icon = box.querySelector('[data-drag]'), drop = box.querySelector('[data-drop]')
  let from = null, moved = false
  const over = (e) => { const r = drop.getBoundingClientRect(); return e.clientX > r.left - 24 && e.clientX < r.right + 24 && e.clientY > r.top - 24 && e.clientY < r.bottom + 24 }
  const done = (yes) => { icon.classList.toggle('in', yes); box.querySelector('[data-say]').hidden = yes; box.querySelector('[data-done]').hidden = !yes }
  const install = () => { done(true); setTimeout(() => { icon.style.transform = ''; icon.classList.remove('dragging'); icon.classList.remove('in') }, 1600) }
  icon.onpointerdown = (e) => { from = [e.clientX, e.clientY]; moved = false; icon.classList.remove('back'); icon.setPointerCapture(e.pointerId) }
  icon.onpointermove = (e) => { if (!from) return; const [x, y] = [e.clientX - from[0], e.clientY - from[1]]; moved ||= Math.hypot(x, y) > 6; icon.classList.toggle('dragging', moved); icon.style.transform = `translate(${x}px, ${y}px)`; drop.classList.toggle('over', over(e)) }
  icon.onpointerup = (e) => { if (!from) return; from = null; drop.classList.remove('over'); if (over(e)) install(); else { icon.classList.remove('dragging'); icon.classList.add('back'); icon.style.transform = '' } }
  icon.onpointercancel = () => { from = null; icon.classList.remove('dragging'); drop.classList.remove('over'); icon.style.transform = '' }
  icon.onclick = () => { if (moved) return; const a = icon.getBoundingClientRect(), b = drop.getBoundingClientRect(); icon.classList.add('back', 'dragging'); icon.style.transform = `translate(${b.left + b.width / 2 - a.left - a.width / 2}px, 0)`; drop.classList.add('over'); setTimeout(() => { drop.classList.remove('over'); install() }, 260) }
}
