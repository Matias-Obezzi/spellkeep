import { CARD_EVERY, drawOffer } from './cards.ts'
import { FIXED_MAPS, waveGold, type Element } from './content.ts'
import { narrative } from '../data/narrative.ts'
import { seeded } from './daily.ts'
import { START_GOLD, newSave, type Save } from './state.ts'

/*
 * One titan a week, the same for everybody, with three tries. It is a side run like the daily one, but every
 * wave is a phase of the titan: beat it and it comes back stronger. Parts can be broken in the order the player wants.
 */
export type PartId = 'shield' | 'horn' | 'legs'
export const PARTS: Record<PartId, { name: string; desc: string; icon: 'guild' | 'music' | 'wings' }> = {
  shield: { name: 'Escudo', desc: 'Mientras aguanta, el cuerpo recibe 60% menos de daño', icon: 'guild' },
  horn: { name: 'Cuerno', desc: 'Llama refuerzos cada 9 segundos', icon: 'music' },
  legs: { name: 'Grebas', desc: 'Sin ellas camina casi a la mitad', icon: 'wings' },
}
export const PART_IDS = Object.keys(PARTS) as PartId[]
export const TRIES = 3
export const HORN_EVERY = 9
export const SHIELDED = 0.4
/** Life of the body, next to a boss of its wave: phases harden faster than waves do. */
export const titanHp = (wave: number) => 0.35 * 1.42 ** (phaseOf(wave) - 1)
/** Life of each part, as a share of the body. */
export const PART_HP = 0.15
/** Prizes, in waves' worth of gold: with them each phase pays about what the waves it skips would. */
export const PART_GOLD = 1.5
export const TITAN_GOLD = 5
export const FIRST_PHASE = 20
export const PHASE_STEP = 5
/** Completed phases that earn a piece of gear, once a week. */
export const GEAR_PHASE = 2

const TITANS: { name: string; weak: Element; resist: Element }[] = [
  { name: 'Gorm, la Torre que Camina', weak: 'acid', resist: 'bolt' },
  { name: 'Ustrina, la Fragua Hambrienta', weak: 'ice', resist: 'fire' },
  { name: 'Kaldur, el Invierno Erguido', weak: 'fire', resist: 'ice' },
  { name: 'Morgal, el Hambre de Piedra', weak: 'bolt', resist: 'acid' },
  { name: 'Ithra, la Puerta con Dientes', weak: 'phys', resist: 'arcane' },
]

/** ISO week of the player's calendar, as 2026-W52. */
export function weekOf(date = new Date()) {
  const thursday = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 4 - (date.getDay() || 7))
  const day = Math.round((thursday.getTime() - new Date(thursday.getFullYear(), 0, 1).getTime()) / 864e5)
  return `${thursday.getFullYear()}-W${String(Math.floor(day / 7) + 1).padStart(2, '0')}`
}
/** A side run dated by week instead of by day. */
export const isSiege = (s: Pick<Save, 'daily'>) => !!s.daily?.includes('W')
export function siegeRules(week: string) {
  const rng = seeded(week)
  return { map: FIXED_MAPS[Math.floor(rng() * FIXED_MAPS.length)], titan: TITANS[Math.floor(rng() * TITANS.length)] }
}
export const phaseOf = (wave: number) => (wave - FIRST_PHASE) / PHASE_STEP + 1
/** The boss wave whose power each phase borrows. */
export const powerWave = (wave: number) => phaseOf(wave) * 10

const OPENING_CARDS = 3
export function newSiege(week: string, { audioPrefs, skins, rebirths, speed }: Save): Save {
  const s: Save = {
    ...newSave(), daily: week, map: siegeRules(week).map, audioPrefs: { ...audioPrefs }, skins: { ...skins }, rebirths, speed,
    wave: FIRST_PHASE, runMaxWave: FIRST_PHASE - 1, maxWaveEver: 60, seenDialogues: Object.keys(narrative.dialogues), gold: START_GOLD,
  }
  for (let w = 1; w < FIRST_PHASE; w++) s.gold += 1.5 * waveGold(w)
  const rng = seeded(`${week} hand`)
  while (s.cards.deck.length < OPENING_CARDS) s.cards.deck.push(drawOffer(s, rng)[0])
  s.cards.pending = Math.floor(10 / CARD_EVERY)
  return s
}
/** Fragments for the best try of the week. `score` is 100 per phase, plus the share of the last one. */
export const siegePrize = (score: number) => Math.floor(((score / 100) * (score / 100 + 5)) / 2)
export const scoreText = (score: number) => `fase ${Math.floor(score / 100) + 1}, ${score % 100}%`
