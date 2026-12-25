import { ENEMIES, bossIndex, bossName, type Element, type EnemyId } from './content.ts'
import type { Save } from './state.ts'

/*
 * One page per enemy and per boss. Every kill counts, for good, and each part of a page completed makes the
 * player hit that enemy harder. Side runs don't know about it.
 */
const BOSSES = ['vorgath', 'ash', 'aldren', 'warden', 'nyx'] as const
export type BeastId = Exclude<EnemyId, 'boss'> | (typeof BOSSES)[number]
export const beastOf = (type: EnemyId, wave: number): BeastId => (type === 'boss' ? BOSSES[bossIndex(wave)] : type)

/** Extra damage from the element an enemy fears. */
export const WEAK_DMG = 0.25
const STEPS = [50, 400, 2000]
const BOSS_STEPS = [1, 5, 20]
const STEP_DMG = 0.05

interface Page {
  weak: Element
  text: string
}
export const BEASTS: Record<BeastId, Page> = {
  raider: { weak: 'fire', text: 'Vienen por el oro y se quedan por el barro. Casi todos eran granjeros.' },
  runner: { weak: 'ice', text: 'Corre delante para contar las torres. Nunca vuelve con la cuenta.' },
  wolf: { weak: 'fire', text: 'Cazan en manada y le temen al fuego, como cualquiera que tenga pelo.' },
  brute: { weak: 'acid', text: 'Lleva una puerta por armadura. Todavía se lee el número de la casa.' },
  shaman: { weak: 'arcane', text: 'Cura a los que caminan cerca. Hay que derribarlo primero, aunque sonría.' },
  ram: { weak: 'fire', text: 'Un tronco con ruedas y mucha determinación. Si llega, quita 4 de muralla.' },
  knight: { weak: 'bolt', text: 'La armadura camina sola. Adentro solo queda la última orden que recibió.' },
  pod: { weak: 'ice', text: 'Al romperse suelta tres crías. Mejor lejos de la muralla.' },
  mite: { weak: 'fire', text: 'Acaba de nacer y ya sabe el camino. Eso es lo que más me asusta.' },
  bat: { weak: 'bolt', text: 'Esquiva uno de cada tres golpes. Los rayos no piden permiso.' },
  wraith: { weak: 'arcane', text: 'No recuerda que murió. El acero lo atraviesa, la magia no.' },
  aegis: { weak: 'bolt', text: 'Su escudo frena los primeros 6 golpes. Muchos golpes chicos lo dejan desnudo.' },
  golem: { weak: 'acid', text: 'Piedra de la Fractura con un corazón de luz. Lento, y no hay quien lo convenza.' },
  stalker: { weak: 'phys', text: 'Salta hacia adelante cada 3 segundos. Si lo ves quieto, está contando.' },
  riftling: { weak: 'ice', text: 'Un trozo de Fractura con patas. Llegan muchos y ninguno tiene nombre.' },
  vorgath: { weak: 'ice', text: 'Prepara una embestida que no frena hasta la muralla. Un hechizo a tiempo lo sienta.' },
  ash: { weak: 'acid', text: 'Llama a sus crías en plena marcha. Dicen que antes cuidaba un orfanato.' },
  aldren: { weak: 'arcane', text: 'Fue el mejor escudo del reino. Todavía lo levanta, y detrás no pasa casi nada.' },
  warden: { weak: 'bolt', text: 'Custodiaba el Sello. Ahora apaga las torres de una fila entera con un gesto.' },
  nyx: { weak: 'fire', text: 'Salta por la grieta y aparece más cerca. Es la voz que se oye cuando no hay viento.' },
}
export const BEAST_IDS = Object.keys(BEASTS) as BeastId[]
/** What to draw and call each one, and the wave it first shows up in, if it has one. */
export function lookOf(id: BeastId) {
  const boss = BOSSES.findIndex((b) => b === id)
  if (boss >= 0) return { type: 'boss' as const, wave: (boss + 1) * 10, name: bossName((boss + 1) * 10) }
  const type = id as Exclude<EnemyId, 'boss'>
  return { type, wave: ENEMIES[type].fromWave, name: ENEMIES[type].name }
}
export const stepsOf = (id: BeastId) => (lookOf(id).type === 'boss' ? BOSS_STEPS : STEPS)
/** Parts of the page completed, from 0 to 3. */
export const partsOf = (s: Save, id: BeastId) => {
  const kills = s.slain[id] ?? 0
  return kills ? stepsOf(id).filter((n) => kills >= n).length : 0
}
export const lore = (s: Save, id: BeastId) => STEP_DMG * partsOf(s, id)
