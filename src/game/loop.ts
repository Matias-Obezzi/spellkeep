import { useSyncExternalStore } from 'react'
import { playFx, setAudioPrefs, setMood, stopVoice } from './audio.ts'
import { actOf, fieldOf } from './content.ts'
import { dailyPrize, newDaily, newDrawn, today } from './daily.ts'
import { currentLesson, lessonOf, type LessonId } from './guide.ts'
import { gainGear, type GearId } from './gear.ts'
import { duelCode, markOf, newDuel, parseDuel, type Duel } from './duel.ts'
import { newRaid, parseRaid } from './raid.ts'
import { cleanName, firstRelay, newRelay, parseRelay, relayCode } from './relay.ts'
import { MAX_SKETCHES, parseSketch, sketchId } from './sketch.ts'
import { newSortie, sortiePrize, wavesOut } from './sortie.ts'
import { townOf } from './town.ts'
import { MAX_LEVEL, newTrip, tripPrize, tripSeed } from './trip.ts'
import { GEAR_PHASE, TRIES, isSiege, newSiege, siegePrize, weekOf } from './siege.ts'
import { record, takeReplay, type FallShown } from './replay.ts'
import type { Renderer, View } from './render.ts'
import { applyOffline, createGame, heroOf, openOffer, say, step, toast, type Game } from './sim.ts'
import { SAVE_KEY, newSave, parseSave, type Save } from './state.ts'

// One mutable game outside React. The UI re-reads it at most every UI_MS.
const UI_MS = 100
const SAVE_MS = 7000
const MAX_FRAME = 0.1
const MAX_STEP = 1 / 30
const OFFLINE_MIN = 60
/** How long the career offers to look at the last fall. */
const FALL_MS = 30_000

export const noView = (): View => ({ selected: null, placing: null, hover: null, casting: null, who: 0, aim: null, wall: null })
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
  /** At the moat, with the tide low: the battle waits. */
  fishing: false,
  /** When the tide went down: a while later the button leaves the battlefield for the menu. */
  tideAt: 0,
  /** Looking at the field instead of at the map of the expedition. */
  scouting: false,
  /** How the side run that just ended went. */
  result: null as null | { fragments: number; best: number; before: number; gear?: GearId | null; people?: number },
  /** What the guide is teaching right now. */
  lesson: null as LessonId | null,
  /** What just arrived by link: a challenge, or a defense to invade. */
  dared: null as null | 'duel' | 'raid' | 'relay' | 'map',
  /** The relay or the map that came by link, until it is taken. */
  handed: '',
  /** The last time the wall fell. In the career it stays at hand for a while. */
  fall: null as FallShown | null,
  fallAt: 0,
  /** Looking at it: the battle waits. */
  reviewing: false,
  /** The map being drawn: a new one, or changes to this one. */
  drawing: null as null | { code: string | null },
  /** The road the next squad of a raid takes. */
  gate: 0,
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
/** The career, set aside while a daily run or a siege is on. */
let aside: Save | null = null
export const career = () => aside
export type Side = 'daily' | 'siege' | 'trip' | 'duel' | 'raid' | 'relay' | 'map' | 'sortie'
export const sideOf = (s: Save): Side => (s.sortie ? 'sortie' : s.sketch ? 'map' : s.raid ? 'raid' : s.relay ? 'relay' : s.rival !== null ? 'duel' : s.trip ? 'trip' : isSiege(s) ? 'siege' : 'daily')
const sideKey = (side: Side) => `${SAVE_KEY}-${side}`
const loaded = load()
export const game: Game = createGame(loaded.save)
if (loaded.broken) toast(game, `No se pudo leer tu partida. Quedó una copia en "${BACKUP_KEY}".`)
export const hasProgress = () => game.save.towers.length > 0 || game.save.prestige > 0 || game.save.maxWaveEver > 0
setAudioPrefs(game.save.audioPrefs)
if (typeof location !== 'undefined') {
  const url = new URL(location.href)
  const dare = parseDuel(url.searchParams.get('reto'))
  if (dare) {
    game.save.duel = duelCode(dare)
    ui.dared = 'duel'
  }
  const foe = url.searchParams.get('invadir')
  if (parseRaid(foe)) {
    game.save.foe = foe
    ui.dared = 'raid'
  }
  const handed = url.searchParams.get('posta')
  if (parseRelay(handed)) Object.assign(ui, { dared: 'relay', handed })
  const map = url.searchParams.get('mapa')
  if (parseSketch(map)) Object.assign(ui, { dared: 'map', handed: map })
  // Reloading shouldn't bring it again.
  for (const k of ['reto', 'invadir', 'posta', 'mapa']) url.searchParams.delete(k)
  if (url.href !== location.href) history.replaceState(null, '', url)
}

let saveFailed = false
export function persist() {
  try {
    // A run that ended has nothing left to resume, and a raid is too short to.
    if (!game.over && !game.save.raid) localStorage.setItem(aside ? sideKey(sideOf(game.save)) : SAVE_KEY, JSON.stringify(game.save))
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
  Object.assign(ui, { fall: null, reviewing: false, offline: null, result: null, picking: false, putOff: 0, visiting: false, snubbed: false, scouting: false, fishing: false, tideAt: 0 })
  setAudioPrefs(save.audioPrefs)
  persist()
  refresh()
}

// --- Side runs: the daily one, the siege and expeditions ---
const saveCareer = (s: Save) => {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)) } catch { /* it saves again when the player goes back */ }
}
/** Tries left this week. One left halfway doesn't cost another. */
export const triesLeft = (s = aside ?? game.save) => (s.sieges.week === weekOf() ? TRIES - s.sieges.used : TRIES)
export const siegeOpen = (s = aside ?? game.save) => s.sieges.open && s.sieges.week === weekOf()
export const duelIn = (s: Save): Duel | null => parseDuel(s.duel)
/** The defense being invaded: a friend's, or the player's own. */
let foe = ''
/** The drawn map being played. */
let drawn = ''
function newSide(side: Side, level = aside!.trips.level) {
  const s = aside!
  if (side === 'raid') return newRaid(foe)
  if (side === 'sortie') return newSortie(s)
  if (side === 'map') return newDrawn(drawn, s)
  if (side === 'relay') return newRelay(s.baton.in!, s)
  if (side === 'duel') return newDuel(duelIn(s)!, s)
  if (side === 'daily') return newDaily(today(), s)
  if (side === 'trip') {
    s.trips.open = true
    saveCareer(s)
    return newTrip(tripSeed(), Math.min(level, s.trips.level), s)
  }
  const week = weekOf()
  const same = s.sieges.week === week
  s.sieges = { week, used: (same ? s.sieges.used : 0) + 1, best: same ? s.sieges.best : 0, open: true }
  saveCareer(s)
  return newSiege(week, s)
}
/** The recipes the player knows come along: they are knowledge, not power. */
const freshSide = (side: Side, level?: number): Save => ({ ...newSide(side, level), recipes: [...aside!.recipes] })
function enterSide(side: Side, level?: number) {
  persist()
  aside ??= game.save
  let save: Save | null = null
  try {
    save = parseSave(JSON.parse(localStorage.getItem(sideKey(side)) ?? 'null'))
  } catch { /* none left halfway, or unreadable: start over */ }
  const goesOn = save && side !== 'raid' && (side === 'sortie' ? save.sortie : side === 'map' ? save.sketch === drawn : side === 'relay' ? save.relay?.code === aside.baton.in : side === 'duel' ? save.rival !== null && duelCode({ seed: save.daily!, level: save.trip?.level ?? 1, mark: save.rival }) === aside.duel : side === 'trip' ? !level && save.trip && aside.trips.open : save.daily === (side === 'siege' ? weekOf() : today()) && (side === 'daily' || siegeOpen()))
  replaceSave(goesOn ? save! : freshSide(side, level))
  ui.playing = true
}
export const enterDaily = () => enterSide('daily')
export const enterSortie = () => enterSide('sortie')
export const sortieOpen = () => {
  try { return localStorage.getItem(sideKey('sortie')) !== null } catch { return false }
}
/** Goes on with the expedition left halfway, or starts one of this level. */
export const enterTrip = (level?: number) => enterSide('trip', level)
/** Takes up the last challenge received, where it was left. */
export const enterDuel = () => void ((aside ?? game.save).duel && enterSide('duel'))
export function enterRaid(code: string) {
  foe = code
  enterSide('raid')
}
/** Plays on a drawn map, where it was left if it was the last one. */
export function enterDrawn(code: string) {
  drawn = code
  enterSide('map')
}
/** Keeps a map, in the place of `old` when it is a change to that one. The record goes with the road and the plots, not with the name. */
export function keepDrawn(code: string, old: string | null = null) {
  const s = aside ?? game.save
  const same = (id: string) => s.sketches.findIndex((x) => sketchId(x.code) === sketchId(id))
  const [there, before] = [same(code), old === null ? -1 : same(old)]
  if (there >= 0) s.sketches[there].code = code
  else if (before >= 0) s.sketches[before] = { code, best: 0 }
  else if (s.sketches.length < MAX_SKETCHES) s.sketches.unshift({ code, best: 0 })
  else return false
  return true
}
export const dropDrawn = (code: string) => void (game.save.sketches = game.save.sketches.filter((x) => x.code !== code))
/** Plays a leg of this relay, goes on with the one left halfway, or starts a new one. */
export function enterRelay(code = (aside ?? game.save).baton.in ?? firstRelay()) {
  ;(aside ?? game.save).baton = { in: code, out: null }
  enterSide('relay')
  toast(game, `Aguanta hasta superar la oleada ${game.save.relay!.until} y pasa la posta.`)
}
export const dropRelay = () => void (game.save.baton = { in: null, out: null })
/** Keeps a relay for later, unless there is one waiting already. */
export const keepRelay = () => void (game.save.baton.in ??= ui.handed)
/** Puts a name on the leg just played. */
export function signRelay(name: string) {
  const s = aside!
  s.nick = cleanName(name)
  s.baton.out = relayCode(game.save, s.nick)
  saveCareer(s)
}
export const dropFoe = () => void (game.save.foe = null)
export const dropDuel = () => void (game.save.duel = null)
export const enterSiege = () => void ((siegeOpen() || triesLeft() > 0) && enterSide('siege'))
export const restartSide = (level?: number) => {
  drawn = game.save.sketch ?? drawn
  replaceSave(freshSide(sideOf(game.save), level))
}
/** Recipes found in a side run count for the career. */
const learnRecipes = (s: Save) => void (s.recipes = [...new Set([...s.recipes, ...game.save.recipes])])
/** Back to the career, which earned its absence. A run still standing can be resumed the same day, or week. */
export function leaveSide() {
  persist()
  learnRecipes(aside!)
  const back = { ...aside!, audioPrefs: game.save.audioPrefs }
  aside = null
  replaceSave(back)
  play()
}
/** Writes the result down in the career at once, whatever the player does next. */
function closeSide() {
  const s = aside!
  const side = sideOf(game.save)
  learnRecipes(s)
  ;({ daily: closeDaily, siege: closeSiege, trip: closeTrip, duel: closeDuel, raid: closeRaid, relay: closeRelay, map: closeDrawn, sortie: closeSortie })[side](s)
  try { localStorage.removeItem(sideKey(side)) } catch { /* storage unavailable */ }
  saveCareer(s)
}
function closeSiege(s: Save) {
  const { score } = game.save.run
  const before = s.sieges.best
  const best = Math.max(before, score)
  const fragments = siegePrize(best) - siegePrize(before)
  s.fragments += fragments
  Object.assign(s.sieges, { best, open: false })
  const earned = heroOf(s) && before < GEAR_PHASE * 100 && best >= GEAR_PHASE * 100
  ui.result = { fragments, best, before, gear: earned ? gainGear(s, Math.random) : null }
}
/** For the honour: it stays on the table until it is beaten. */
function closeDuel() {
  ui.result = { fragments: 0, best: markOf(game.save), before: game.save.rival! }
}
function closeRelay(s: Save) {
  s.baton = { in: null, out: game.save.lives > 0 ? relayCode(game.save, s.nick) : null }
  ui.result = { fragments: 0, best: 0, before: 0 }
}
function closeSortie(s: Save) {
  const waves = wavesOut(game.save)
  const before = s.sorties.best
  const people = Math.round(sortiePrize(waves, game.save.lives > 0) * (1 + townOf(s, 'homes')))
  s.folk += people
  s.sorties = { best: Math.max(before, waves), done: s.sorties.done + 1 }
  ui.result = { fragments: 0, best: s.sorties.best, before, people }
}
function closeDrawn(s: Save) {
  const { sketch, runMaxWave } = game.save
  const mine = s.sketches.find((x) => sketchId(x.code) === sketchId(sketch!))
  const before = mine?.best ?? 0
  const best = Math.max(before, runMaxWave)
  if (mine) mine.best = best
  ui.result = { fragments: 0, best, before }
}
/** A friend's defense stays at hand until it falls. */
function closeRaid(s: Save) {
  const won = game.save.lives <= 0
  if (won && s.foe === foe) s.foe = null
  ui.result = { fragments: 0, best: 0, before: 0 }
}
function closeTrip(s: Save) {
  const trip = game.save.trip!
  const fragments = tripPrize(trip)
  const before = s.trips.level
  s.fragments += fragments
  s.trips = { level: trip.won ? Math.min(MAX_LEVEL, Math.max(before, trip.level + 1)) : before, wins: s.trips.wins + (trip.won ? 1 : 0), open: false }
  ui.result = { fragments, best: s.trips.level, before }
}
function closeDaily(s: Save) {
  const { daily, runMaxWave: wave } = game.save
  const same = s.dailies.date === daily
  const before = same ? s.dailies.best : 0
  const best = Math.max(before, wave)
  const fragments = dailyPrize(best) - dailyPrize(before)
  s.fragments += fragments
  s.dailies = { date: daily!, best, days: s.dailies.days + (same ? 0 : 1) }
  ui.result = { fragments, best, before }
}

function creditAbsence() {
  const s = game.save
  if (s.daily) return
  const away = (Date.now() - s.lastSeen) / 1000
  s.lastSeen = Date.now()
  // Just after ascending no tower makes gold yet, but the temple and the smithy may have worked.
  if (away < OFFLINE_MIN || !(s.goldRate || s.town.temple || s.town.smithy) || game.decision || game.ending) return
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
    if (game.over && !ui.result) closeSide()
    if (ui.playing) {
      game.save.lastSeen = Date.now()
      const { pending } = game.save.cards
      ui.putOff = Math.min(ui.putOff, pending)
      if (pending > ui.putOff && !ui.picking && !game.save.auto.wave && !game.decision && !game.ending && !game.summary && !game.over && !ui.offline) openCards()
      if (ui.fall && !aside && !ui.reviewing && now - ui.fallAt > FALL_MS) ui.fall = null
      if (!game.save.tide.ready) ui.tideAt = 0
      else ui.tideAt ||= now
      if (!game.save.event) Object.assign(ui, { visiting: false, snubbed: false })
      else if (!ui.snubbed && !ui.picking && !game.save.auto.wave && !game.decision && !game.ending && !game.summary && !ui.offline) ui.visiting = true
      if (!ui.paused && !ui.visiting && !ui.fishing && !ui.offline && !ui.picking && !ui.reviewing && !game.summary) {
        // Aiming a spell slows time down: at x3 nobody would hit anything.
        const total = dt * (ui.view.casting ? 0.3 : game.save.speed)
        const n = Math.ceil(total / MAX_STEP)
        for (let i = 0; i < n; i++) step(game, total / n)
        if (game.fall) {
          Object.assign(ui, { fall: { ...game.fall, replay: takeReplay(game, game.save.towers) }, fallAt: now })
          game.fall = null
        } else if (!game.over && !game.save.raid) record(game)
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
