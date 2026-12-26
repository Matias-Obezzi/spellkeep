import { newDaily } from './daily.ts'
import { MAX_LEVEL, isTripSeed, newTrip } from './trip.ts'
import type { Save } from './state.ts'

/*
 * Challenges by link: the same run a friend had, and their mark to beat. There is no server, so the mark travels
 * in the link and pays nothing. shortcut: anyone can write a fake mark, sign them on a server if they ever pay.
 */
export interface Duel {
  /** An expedition's, or the date of a daily run. */
  seed: string
  level: number
  mark: number
}
/** Marks of a won expedition start here and lose a point per second, so winning beats losing and faster beats slower. */
const WON = 100_000
export const markOf = (s: Save) => (s.trip?.won ? Math.max(1000, WON - Math.round(s.run.time)) : s.runMaxWave)
export const duelOf = (s: Save): Duel => ({ seed: s.daily!, level: s.trip?.level ?? 1, mark: markOf(s) })
export const duelCode = ({ seed, level, mark }: Duel) => `${seed}.${level}.${mark}`
export function parseDuel(v: unknown): Duel | null {
  const [, seed, level, mark] = (typeof v === 'string' && /^(exp-[a-z0-9]{1,12}|\d{4}-\d\d-\d\d)\.(\d{1,2})\.(\d{1,6})$/.exec(v)) || []
  if (!seed || +mark > WON) return null
  return { seed, level: Math.min(MAX_LEVEL, Math.max(1, +level)), mark: +mark }
}
export function markText(mark: number) {
  if (mark < 1000) return mark ? `superar la oleada ${mark}` : 'superar una oleada'
  const time = WON - mark
  return `ganar en menos de ${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}`
}
export const newDuel = ({ seed, level, mark }: Duel, career: Save): Save => ({ ...(isTripSeed(seed) ? newTrip(seed, level, career) : newDaily(seed, career)), rival: mark })
