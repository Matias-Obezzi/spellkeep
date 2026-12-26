import { drawOffer } from './cards.ts'
import { FIXED_MAPS } from './content.ts'
import { narrative } from '../data/narrative.ts'
import { seeded } from './daily.ts'
import { START_GOLD, newSave, type Save } from './state.ts'

/*
 * Expeditions: a short run on a map of stops. The player picks the way, floor by floor, up to the boss. Towers and
 * cards stay along the way; nothing from the career comes along. Everything on the road comes from the seed.
 */
export type StopId = 'fight' | 'elite' | 'shop' | 'visit' | 'boss'
export const STOPS: Record<StopId, { name: string; desc: string; icon: 'damage' | 'skull' | 'coin' | 'eye' | 'crown'; waves: number }> = {
  fight: { name: 'Combate', desc: '3 oleadas. Da una carta', icon: 'damage', waves: 3 },
  elite: { name: 'Élite', desc: '2 oleadas duras. Da un engaste y una carta rara o mejor', icon: 'skull', waves: 2 },
  shop: { name: 'Tienda', desc: 'Cartas, ladrillos y un buen herrero', icon: 'coin', waves: 0 },
  visit: { name: 'Encuentro', desc: 'Alguien en el camino, con un trato', icon: 'eye', waves: 0 },
  boss: { name: 'Jefe', desc: 'La última puerta', icon: 'crown', waves: 1 },
}
/** First wave of each floor. They skip the tens, which bring bosses, except for the last one. */
export const STARTS = [1, 5, 11, 15, 21, 25, 31, 40]
export const FLOORS = STARTS.length
export const LANES = 3
export const MAX_LEVEL = 20
export const ELITE = { hp: 1.5, gold: 1.8 }
const OPENING_CARDS = 2

export interface Trip {
  level: number
  /** Lane taken on each floor so far. */
  path: number[]
  /** Waves until this stop is over; with none the player is on the map. */
  left: number
  /** Things bought at this shop: each one makes the next dearer. */
  bought: number
  won: boolean
}
export const isTripSeed = (v: unknown): v is string => typeof v === 'string' && /^exp-[a-z0-9]{1,12}$/.test(v)
export const tripSeed = () => `exp-${Math.random().toString(36).slice(2, 9) || '0'}`

/** What waits on each lane of each floor. Every lane touches at least one of the next floor. */
export function tripMap(seed: string): (StopId | null)[][] {
  const rng = seeded(`${seed} map`)
  return STARTS.map((_, floor) => {
    if (!floor) return [null, 'fight', null]
    if (floor === FLOORS - 1) return [null, 'boss', null]
    // There is always a fight, for whoever needs the gold, and no two stops alike.
    const others: StopId[] = ['elite', 'shop', 'visit']
    const stops: (StopId | null)[] = ['fight', others.splice(Math.floor(rng() * 3), 1)[0], rng() < 0.6 ? others[Math.floor(rng() * 2)] : null]
    for (let i = LANES - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      ;[stops[i], stops[j]] = [stops[j], stops[i]]
    }
    return stops
  })
}
export const touches = (from: number, to: number) => Math.abs(from - to) <= 1
/** Lanes open from here, or none in the middle of a stop. */
export function waysOn(s: Save): number[] {
  const { path, left } = s.trip!
  const next = tripMap(s.daily!)[path.length]
  if (left || s.event || !next) return []
  return [0, 1, 2].filter((lane) => next[lane] && (!path.length || touches(path.at(-1)!, lane)))
}
export const stopOf = (s: Save) => tripMap(s.daily!)[s.trip!.path.length - 1]?.[s.trip!.path.at(-1)!] ?? null
/** Rebuilds a trip from untrusted data: the way walked must exist on its map. */
export function parseTrip(seed: string, level: number, raw: number[], left: number, bought: number): Trip {
  const map = tripMap(seed)
  const wrong = raw.findIndex((lane, i) => !map[i]?.[lane] || (i > 0 && !touches(raw[i - 1], lane)))
  const path = wrong < 0 ? raw : raw.slice(0, wrong)
  const stop = path.length ? map[path.length - 1][path.at(-1)!] : null
  return { level, path, left: Math.min(left, stop ? STOPS[stop].waves : 0), bought, won: false }
}

/** Life of the enemies, next to those of the same wave of a career. */
export const tripHp = (level: number, wave: number) => 1.25 ** (level - 1) * (wave === STARTS[FLOORS - 1] ? 0.4 : 1)
export const tripPrize = ({ path, won, level }: Trip) => (won ? FLOORS + 4 + 2 * level : Math.max(0, path.length - 1))

export function newTrip(seed: string, level: number, { audioPrefs, skins, rebirths, speed }: Save): Save {
  const rng = seeded(seed)
  const s: Save = {
    ...newSave(), daily: seed, trip: { level, path: [], left: 0, bought: 0, won: false }, map: FIXED_MAPS[Math.floor(rng() * FIXED_MAPS.length)],
    audioPrefs: { ...audioPrefs }, skins: { ...skins }, rebirths, speed,
    // Two more spaces than a new career: the deck is the point here.
    astral: { deck: 2 }, maxWaveEver: 60, seenDialogues: Object.keys(narrative.dialogues), gold: START_GOLD * 1.5,
  }
  while (s.cards.deck.length < OPENING_CARDS) s.cards.deck.push(drawOffer(s, rng, ['common'])[0])
  return s
}
