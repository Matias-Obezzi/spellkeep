import { FIXED_MAPS } from './content.ts'
import { DAILY_START, newDaily } from './daily.ts'
import type { Save } from './state.ts'

/*
 * Sorties: five minutes by the clock, one wave on the heels of the last, and the player's finger hits too. They end
 * when time is up or the wall falls, and either way the people taken out go to live in the town.
 */
export const SORTIE = {
  seconds: 300,
  /** The next wave comes when this many are left. */
  refill: 4,
  /** Share of the life a tap takes, from the horde and from a boss. */
  tap: 0.15,
  boss: 0.01,
  /** Seconds each kill by hand takes off the spells. */
  recharge: 1.2,
}
export interface Sortie {
  left: number
  /** Killed by hand. */
  taps: number
}
export const isSortieSeed = (v: unknown): v is string => typeof v === 'string' && /^sal-[a-z0-9]{1,12}$/.test(v)
export function newSortie(career: Save, rng: () => number = Math.random): Save {
  const map = FIXED_MAPS[Math.floor(rng() * FIXED_MAPS.length)]
  const seed = `sal-${Math.floor(rng() * 36 ** 6).toString(36)}`
  // Nobody at the gate: there is no time to talk.
  return { ...newDaily(seed, career, { map, challenge: null }), speed: 1, eventAt: 1e6, sortie: { left: SORTIE.seconds, taps: 0 } }
}
export const wavesOut = (s: Save) => Math.max(0, s.runMaxWave - DAILY_START + 1)
/** People saved: there is always something for having gone out. */
export const sortiePrize = (waves: number, held: boolean) => 3 + Math.floor(waves * 0.6) + (held ? 3 : 0)
