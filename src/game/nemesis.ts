import { BOSS_POWERS, bossName, bossPower, type ModKey, type PowerId } from './content.ts'
import type { Save } from './state.ts'

/*
 * The boss that brings the wall down is remembered: it keeps a scar, learns a power of another boss, and comes back
 * in the next run, stronger. Beaten, it leaves a trophy that stays. Only one at a time holds a grudge.
 */
export interface Nemesis {
  /** Where it won. It says who it is, and from which wave it comes back. */
  wave: number
  /** Index in SCARS. */
  scar: number
  wins: number
  /** Learned from the others, besides its own. */
  powers: PowerId[]
  /** Runs finished when it last won: it waits for the next one. */
  born: number
}
export type Trophy = Pick<Nemesis, 'wave' | 'scar'>
export const SCARS: { name: string; trophy: string; mod: ModKey; per: number; desc: string }[] = [
  { name: 'Ojo Partido', trophy: 'Ojo', mod: 'crit', per: 0.03, desc: '+3% de crítico' },
  { name: 'Cara Quemada', trophy: 'Máscara', mod: 'dmg', per: 0.06, desc: '+6% de daño' },
  { name: 'Brazo de Hierro', trophy: 'Puño', mod: 'rate', per: 0.05, desc: '+5% de cadencia' },
  { name: 'Media Corona', trophy: 'Corona', mod: 'gold', per: 0.08, desc: '+8% de oro' },
]
const MOST_POWERS = 3

const shortName = (wave: number) => bossName(wave).split(',')[0]
export const nemesisName = ({ wave, scar }: Trophy) => `${shortName(wave)}, ${SCARS[scar].name}`
export const trophyName = ({ wave, scar }: Trophy) => `${SCARS[scar].trophy} de ${shortName(wave)}`.replace('de El ', 'del ').replace('de La ', 'de la ')
export const nemesisLife = ({ wins }: Nemesis) => 1.4 + 0.2 * wins
/** Its own power first, then the learned ones. */
export const powersOf = ({ wave, powers }: Nemesis) => [bossPower(wave), ...powers.map((id) => BOSS_POWERS.find((p) => p.id === id)!)]
export const isDue = ({ nemesis, daily, rebirths }: Save, wave: number) => !!nemesis && !daily && wave % 10 === 0 && wave >= nemesis.wave && rebirths > nemesis.born

/** After it wins, against a rng. `again` is the same one winning once more. */
export function grudge(s: Save, wave: number, rng: () => number, again: Nemesis | undefined): Nemesis {
  const pick = <T>(list: T[]) => list[Math.floor(rng() * list.length)]
  const who = again?.wave ?? wave
  const scars = SCARS.map((_, i) => i)
  // One not on the shelf yet, while there is any.
  const fresh = scars.filter((i) => !s.trophies.some((t) => trophyName(t) === trophyName({ wave: who, scar: i })))
  const known = [bossPower(who).id, ...(again?.powers ?? [])]
  const learned = pick(BOSS_POWERS.map((p) => p.id).filter((id) => !known.includes(id)))
  return { wave: who, scar: again?.scar ?? pick(fresh.length ? fresh : scars), wins: (again?.wins ?? 0) + 1, powers: [...(again?.powers ?? []), learned].slice(0, MOST_POWERS), born: s.rebirths }
}
/** Each different one counts once. */
export const shelf = ({ trophies }: Save) => trophies.filter((t, i) => trophies.findIndex((x) => trophyName(x) === trophyName(t)) === i)
