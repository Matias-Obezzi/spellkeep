import { useSyncExternalStore } from 'react'
import { playFx, setAudioPrefs, setMood, stopVoice } from './audio.ts'
import { actOf, fieldOf } from './content.ts'
import { dailyPrize, newDaily, today } from './daily.ts'
import { currentLesson, lessonOf, type LessonId } from './guide.ts'
import type { Renderer, View } from './render.ts'
import { applyOffline, createGame, openOffer, say, step, toast, type Game } from './sim.ts'
import { SAVE_KEY, newSave, parseSave, type Save } from './state.ts'

// One mutable game outside React. The UI re-reads it at most every UI_MS.
const UI_MS = 100
const SAVE_MS = 7000
const MAX_FRAME = 0.1
const MAX_STEP = 1 / 30
const OFFLINE_MIN = 60

export const noView = (): View => ({ selected: null, placing: null, hover: null, casting: null, aim: null })
export const ui = {
  view: noView(),
  playing: false,
  paused: false,
  /** Choosing a card: the battle waits. */
  picking: false,
  /** Offers the player left for later; only a newer one opens by itself. */
  putOff: 0,
  /** Someone at the gate has the player's attention: the battle waits. */
  visiting: false,
  /** The player left them waiting. */
  snubbed: false,
  /** How the daily run that just ended went. */
  result: null as null | { fragments: number; best: number; before: number },
  /** What the guide is teaching right now. */
  lesson: null as LessonId | null,
  offline: null as null | (ReturnType<typeof applyOffline> & { away: number }),
}

const BACKUP_KEY = SAVE_KEY + '-corrupt'
function load(): { save: Save; broken: boolean } {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(SAVE_KEY)
    if (raw) return { save: parseSave(JSON.parse(raw)), broken: false }
  } catch {
    // Keep the unreadable save aside instead of letting the next autosave erase it.
    if (raw) try { localStorage.setItem(BACKUP_KEY, raw) } catch { /* storage unavailable */ }
  }
  return { save: newSave(), broken: raw !== null }
}
/** The career, set aside while a daily run is on. */
let aside: Save | null = null
export const career = () => aside
const DAILY_KEY = SAVE_KEY + '-daily'
const loaded = load()
export const game: Game = createGame(loaded.save)
if (loaded.broken) toast(game, `No se pudo leer tu partida. Quedó una copia en "${BACKUP_KEY}".`)
export const hasProgress = () => game.save.towers.length > 0 || game.save.prestige > 0 || game.save.maxWaveEver > 0
setAudioPrefs(game.save.audioPrefs)

let saveFailed = false
export function persist() {
  try {
    // A run that ended has nothing left to resume.
    if (!game.over) localStorage.setItem(aside ? DAILY_KEY : SAVE_KEY, JSON.stringify(game.save))
    saveFailed = false
  } catch {
    if (!saveFailed) toast(game, 'El navegador no deja guardar. Exporta tu partida para no perderla.')
    saveFailed = true
  }
}
/** Swaps the whole career (import, reset). Keeps the same `game` object everyone holds. */
export function replaceSave(save: Save) {
  stopVoice()
  Object.assign(game, createGame(save))
  ui.view = noView()
  Object.assign(ui, { offline: null, result: null, picking: false, putOff: 0, visiting: false, snubbed: false })
  setAudioPrefs(save.audioPrefs)
  persist()
  refresh()
}

// --- Daily run ---
export function enterDaily() {
  persist()
  aside ??= game.save
  let save: Save | null = null
  try {
    save = parseSave(JSON.parse(localStorage.getItem(DAILY_KEY) ?? 'null'))
  } catch { /* none left halfway, or unreadable: start over */ }
  replaceSave(save?.daily === today() ? save : newDaily(today(), aside))
  ui.playing = true
}
export function restartDaily() {
  replaceSave(newDaily(today(), aside!))
}
/** Back to the career, which earned its absence. A run still standing can be resumed the same day. */
export function leaveDaily() {
  persist()
  const back = { ...aside!, audioPrefs: game.save.audioPrefs }
  aside = null
  replaceSave(back)
  play()
}
/** Writes the result down in the career at once, whatever the player does next. */
function closeDaily() {
  const s = aside!
  const { daily, runMaxWave: wave } = game.save
  const same = s.dailies.date === daily
  const before = same ? s.dailies.best : 0
  const best = Math.max(before, wave)
  const fragments = dailyPrize(best) - dailyPrize(before)
  s.fragments += fragments
  s.dailies = { date: daily!, best, days: s.dailies.days + (same ? 0 : 1) }
  ui.result = { fragments, best, before }
  try {
    localStorage.removeItem(DAILY_KEY)
    localStorage.setItem(SAVE_KEY, JSON.stringify(s))
  } catch { /* the career saves again when the player goes back */ }
}

function creditAbsence() {
  const s = game.save
  if (s.daily) return
  const away = (Date.now() - s.lastSeen) / 1000
  s.lastSeen = Date.now()
  if (away < OFFLINE_MIN || !s.goldRate || game.decision || game.ending) return
  ui.offline = { ...applyOffline(game, away), away }
  say(game, 'offline_return')
  persist()
}
export function play() {
  ui.playing = true
  say(game, 'intro')
  creditAbsence()
  refresh()
}

/** Shows the next pending offer, or closes when none is left. */
export function openCards() {
  ui.picking = openOffer(game)
  ui.putOff = 0
}
export function closeCards() {
  ui.picking = false
  ui.putOff = game.save.cards.pending
}

// --- React bridge ---
let version = 0
const listeners = new Set<() => void>()
export function refresh() {
  version++
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}
/** Re-renders the caller on every UI tick. */
export const useGame = () => useSyncExternalStore(subscribe, () => version)
/** Wraps a player action so the UI answers at once instead of on the next tick. */
export const act = (fn: () => unknown) => () => {
  fn()
  refresh()
}

// --- Frame loop ---
export function startLoop(renderer: Renderer): () => void {
  let raf = 0
  let prev = performance.now()
  let uiAt = 0
  let saveAt = prev + SAVE_MS
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(MAX_FRAME, (now - prev) / 1000)
    // A frozen tab (laptop asleep) resumes here without a visibility event.
    if (ui.playing && now - prev > OFFLINE_MIN * 1000) creditAbsence()
    prev = now
    if (game.over && !ui.result) closeDaily()
    if (ui.playing) {
      game.save.lastSeen = Date.now()
      const { pending } = game.save.cards
      ui.putOff = Math.min(ui.putOff, pending)
      if (pending > ui.putOff && !ui.picking && !game.save.auto.wave && !game.decision && !game.ending && !game.summary && !game.over && !ui.offline) openCards()
      if (!game.save.event) Object.assign(ui, { visiting: false, snubbed: false })
      else if (!ui.snubbed && !ui.picking && !game.save.auto.wave && !game.decision && !game.ending && !game.summary && !ui.offline) ui.visiting = true
      if (!ui.paused && !ui.visiting && !ui.offline && !ui.picking && !game.summary) {
        // Aiming a spell slows time down: at x3 nobody would hit anything.
        const total = dt * (ui.view.casting ? 0.3 : game.save.speed)
        const n = Math.ceil(total / MAX_STEP)
        for (let i = 0; i < n; i++) step(game, total / n)
      }
    }
    renderer.resize(dt, ui.view.selected, fieldOf(game.save))
    renderer.consume(game)
    playFx(game.fx)
    game.fx.length = 0
    renderer.draw(game, dt, ui.view, ui.lesson ? lessonOf(ui.lesson).slot?.(game.save) : undefined)
    if (now >= uiAt) {
      uiAt = now + UI_MS
      const calm = !ui.playing || ui.paused || !game.fighting || game.summary
      setMood({ act: actOf(game.save.wave), level: calm ? 0 : game.enemies.some((e) => e.type === 'boss') ? 2 : 1 })
      const live = game.toasts.filter((t) => t.until > Date.now())
      if (live.length !== game.toasts.length) game.toasts = live
      ui.lesson = ui.playing && !game.dialogue.length ? currentLesson(game) : null
      refresh()
    }
    if (now >= saveAt) {
      saveAt = now + SAVE_MS
      if (ui.playing) persist()
    }
  }
  raf = requestAnimationFrame(frame)
  const onHide = () => {
    if (!ui.playing) return
    if (document.visibilityState === 'hidden') persist()
    else {
      creditAbsence()
      prev = performance.now()
    }
  }
  const onUnload = () => ui.playing && persist()
  document.addEventListener('visibilitychange', onHide)
  addEventListener('beforeunload', onUnload)
  addEventListener('pagehide', onUnload)
  return () => {
    cancelAnimationFrame(raf)
    document.removeEventListener('visibilitychange', onHide)
    removeEventListener('beforeunload', onUnload)
    removeEventListener('pagehide', onUnload)
  }
}
