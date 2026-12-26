import { CARD_EVERY, drawOffer } from './cards.ts'
import { CHALLENGE_IDS, FIXED_MAPS, waveGold, type ChallengeId, type MapId } from './content.ts'
import { narrative } from '../data/narrative.ts'
import { sketchId } from './sketch.ts'
import { START_GOLD, newSave, type Save } from './state.ts'

/*
 * One run a day, the same for everybody: map, rule, opening cards and every card and visitor after them come
 * from the date. Nothing from the career helps, and it ends when the wall falls.
 */
export const DAILY_START = 10
/** Extra enemy life per wave, compounding: keeps it a matter of minutes. */
export const DAILY_RAMP = 1.09
const OPENING_CARDS = 3

/** The date on the player's calendar, as 2026-12-25. */
export const today = () => new Date().toLocaleDateString('sv')
/** Numbers in 0..1 that only depend on the text. */
export function seeded(text: string): () => number {
  let h = 2166136261
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return () => {
    h = (h + 0x6d2b79f5) | 0
    let t = Math.imul(h ^ (h >>> 15), 1 | h)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}
const pick = <T>(list: T[], rng: () => number) => list[Math.floor(rng() * list.length)]

export function dailyRules(date: string) {
  const rng = seeded(date)
  // "No cards" would throw away the opening hand.
  return { map: pick(FIXED_MAPS, rng), challenge: pick(CHALLENGE_IDS.filter((id) => id !== 'bare'), rng) }
}
/** A fresh run of that day. Only looks and preferences come along from the career. */
export function newDaily(date: string, { audioPrefs, skins, rebirths, speed }: Save, rules: { map: MapId; challenge: ChallengeId | null; sketch?: string } = dailyRules(date)): Save {
  const s: Save = {
    ...newSave(), ...rules, daily: date, audioPrefs: { ...audioPrefs }, skins: { ...skins }, rebirths, speed,
    wave: DAILY_START, runMaxWave: DAILY_START - 1, eventAt: DAILY_START + 2,
    // Every tower and spell is on the table from the start, and nobody tells the story.
    maxWaveEver: 60, seenDialogues: Object.keys(narrative.dialogues),
    gold: START_GOLD,
  }
  for (let w = 1; w < DAILY_START; w++) s.gold += waveGold(w)
  const rng = seeded(`${date} hand`)
  while (s.cards.deck.length < OPENING_CARDS) s.cards.deck.push(drawOffer(s, rng)[0])
  s.cards.pending = Math.floor((DAILY_START - 1) / CARD_EVERY)
  if (s.challenge === 'paper') s.lives = 5
  return s
}
export const isMapSeed = (v: unknown): v is string => typeof v === 'string' && /^mapa-[a-z0-9]{1,8}$/.test(v)
/** A run on a map drawn by a player, under the rules of the daily one: each map deals the same cards to everybody. */
export const newDrawn = (code: string, s: Save) =>
  newDaily(`mapa-${seeded(sketchId(code))().toString(36).slice(2, 9)}`, s, { map: 'custom', challenge: null, sketch: code })
/** Fragments for the best run of the day. */
export const dailyPrize = (wave: number) => Math.max(0, Math.floor((wave - DAILY_START) / 4))
