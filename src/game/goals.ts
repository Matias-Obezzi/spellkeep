import { CARDS, EVOLVED, FORMATIONS, formations } from './cards.ts'
import { CHALLENGE_IDS, FUSION_IDS, FIXED_MAPS, MASTERY_MAX, PRESTIGE_WAVE, RELICS, SPELLS, fieldOf, masteryLevel } from './content.ts'
import { BEAST_IDS, partsOf } from './bestiary.ts'
import { GEAR_IDS } from './gear.ts'
import { narrative } from '../data/narrative.ts'
import type { Save } from './state.ts'

/*
 * Missions: three short goals at a time. Each one counts how much a stat grew since it was dealt.
 * Feats: once in a career, paid in fragments. Each one is a question about the save.
 */

// --- Missions ---
export interface Mission {
  text: string
  need: number
  /** Prize, in waves' worth of gold. */
  pay: number
  open?: (s: Save) => boolean
}
export const MISSIONS = {
  kills: { text: 'Derrota a 120 enemigos', need: 120, pay: 1.5 },
  upgrades: { text: 'Sube 25 niveles de torres', need: 25, pay: 1.5 },
  calls: { text: 'Llama 5 oleadas antes de tiempo', need: 5, pay: 2, open: (s) => !s.auto.wave },
  clean: { text: 'Despeja 5 oleadas sin perder muralla', need: 5, pay: 2 },
  crits: { text: 'Acierta 100 golpes críticos', need: 100, pay: 1.5, open: (s) => s.stats.crits > 0 },
  goldenClicks: { text: 'Atrapa 3 tesoros', need: 3, pay: 2.5, open: (s) => s.stats.goldenClicks > 0 },
  bosses: { text: 'Vence a un jefe', need: 1, pay: 2, open: (s) => s.maxWaveEver >= 8 },
  spells: { text: 'Lanza 5 hechizos', need: 5, pay: 2, open: (s) => s.maxWaveEver >= SPELLS.meteor.unlockWave && s.challenge !== 'mute' },
  synergies: { text: 'Provoca 30 sinergias de elementos', need: 30, pay: 2, open: (s) => s.stats.synergies > 0 },
  fusions: { text: 'Fusiona dos torres', need: 1, pay: 4, open: (s) => s.fused.length > 0 },
  cards: { text: 'Suma 2 cartas al mazo', need: 2, pay: 2.5, open: (s) => s.maxWaveEver >= 5 && s.challenge !== 'bare' },
} satisfies Partial<Record<keyof Save['stats'], Mission>>
export type MissionId = keyof typeof MISSIONS
export const MISSION_IDS = Object.keys(MISSIONS) as MissionId[]
export const missionOf = (id: MissionId): Mission => MISSIONS[id]
export const MISSION_SLOTS = 3

export const missionDone = (s: Save, m: Save['missions'][number]) => Math.min(missionOf(m.id).need, s.stats[m.id] - m.from)
export const isReady = (s: Save, m: Save['missions'][number]) => missionDone(s, m) >= missionOf(m.id).need
/** A mission that isn't on the table yet. `not` was just claimed. */
export function dealMission(s: Save, rng: () => number, not?: MissionId): Save['missions'][number] {
  const free = MISSION_IDS.filter((id) => id !== not && !s.missions.some((m) => m.id === id) && (missionOf(id).open?.(s) ?? true))
  const id = free[Math.floor(rng() * free.length)]
  return { id, from: s.stats[id] }
}

// --- Feats ---
export interface Feat {
  name: string
  desc: string
  prize: number
  done: (s: Save) => boolean
}
const wave = (n: number) => (s: Save) => s.maxWaveEver >= n
const rows = (s: Save, ...names: string[]) => formations(s).filter((r) => names.includes(r.name)).length
const rarity = (s: Save, r: string) => s.cards.deck.filter((id) => CARDS[id].rarity === r).length
const { prism, five } = FORMATIONS

export const FEATS = {
  wave10: { name: 'Primer jefe', desc: 'Supera la oleada 10', prize: 1, done: wave(10) },
  wave25: { name: 'Pólvora seca', desc: 'Supera la oleada 25', prize: 1, done: wave(25) },
  wave75: { name: 'Más allá de la fractura', desc: 'Supera la oleada 75', prize: 3, done: wave(75) },
  wave100: { name: 'Cien noches', desc: 'Supera la oleada 100', prize: 6, done: wave(100) },
  wave150: { name: 'Leyenda del camino', desc: 'Supera la oleada 150', prize: 20, done: wave(150) },
  untouched: { name: 'Intocable', desc: 'Vence a un jefe sin perder muralla en esa oleada', prize: 1, done: (s) => s.stats.cleanBosses > 0 },
  interrupts: { name: 'Ni lo intentes', desc: 'Interrumpe 10 poderes de jefes con hechizos', prize: 3, done: (s) => s.stats.interrupts >= 10 },
  streak: { name: 'Sin una grieta', desc: 'Despeja 30 oleadas seguidas sin perder muralla', prize: 4, done: (s) => s.stats.streak >= 30 },
  phalanx: { name: 'Orden cerrado', desc: 'Forma una Falange', prize: 2, done: (s) => rows(s, five.name) > 0 },
  prisms: { name: 'Luz blanca', desc: 'Ten tres filas con Prisma a la vez', prize: 4, done: (s) => rows(s, prism.name) >= 3 },
  packed: { name: 'Casa llena', desc: 'Ocupa todos los solares de la parcela', prize: 3, done: (s) => s.towers.length >= fieldOf(s).slots.length },
  tall: { name: 'Obra maestra', desc: 'Lleva una torre al nivel 100', prize: 4, done: (s) => s.towers.some((t) => t.level >= 100) },
  alchemy: { name: 'Recetario completo', desc: 'Descubre todas las fusiones', prize: 6, done: (s) => s.fused.length === FUSION_IDS.length },
  recipes: { name: 'Metamorfosis', desc: 'Descubre todas las evoluciones de cartas', prize: 15, done: (s) => s.recipes.length === EVOLVED.length },
  relics: { name: 'Vitrina', desc: 'Consigue todas las reliquias', prize: 5, done: (s) => RELICS.every((r) => s.relics[r.id]) },
  legends: { name: 'Mano de reyes', desc: 'Junta 3 cartas legendarias en el mazo', prize: 4, done: (s) => rarity(s, 'legend') >= 3 },
  cursed: { name: 'Mala compañía', desc: 'Junta 3 cartas malditas en el mazo', prize: 5, done: (s) => rarity(s, 'curse') >= 3 },
  spells: { name: 'Manos de tormenta', desc: 'Lanza 100 hechizos', prize: 3, done: (s) => s.stats.spells >= 100 },
  synergies: { name: 'Química', desc: 'Provoca 2000 sinergias de elementos', prize: 3, done: (s) => s.stats.synergies >= 2000 },
  kills: { name: 'Diez mil', desc: 'Derrota a 10 000 enemigos', prize: 5, done: (s) => s.stats.kills >= 10000 },
  missions: { name: 'Mandadero', desc: 'Cobra 25 misiones', prize: 4, done: (s) => s.stats.missions >= 25 },
  deals: { name: 'Puerta abierta', desc: 'Cierra 20 tratos con quienes llegan a la puerta', prize: 4, done: (s) => s.stats.deals >= 20 },
  daily: { name: 'Pan de cada día', desc: 'Juega el reto del día en 7 días distintos', prize: 7, done: (s) => s.dailies.days >= 7 },
  trip: { name: 'Ida y vuelta', desc: 'Gana una expedición', prize: 3, done: (s) => s.trips.wins > 0 },
  trips: { name: 'Camino difícil', desc: 'Gana una expedición de dificultad 5', prize: 12, done: (s) => s.trips.level > 5 },
  mastery: { name: 'De memoria', desc: `Lleva una torre a maestría ${MASTERY_MAX}`, prize: 8, done: (s) => Object.values(s.mastery).some((xp) => masteryLevel(xp) === MASTERY_MAX) },
  seal: { name: 'Sin Sello', desc: 'Rompe el Sello', prize: 15, done: (s) => s.breaks > 0 },
  bestiary: { name: 'Naturalista', desc: 'Completa la primera parte de todas las páginas del bestiario', prize: 10, done: (s) => BEAST_IDS.every((id) => partsOf(s, id)) },
  armory: { name: 'Armería', desc: 'Consigue todo el equipo del héroe', prize: 10, done: (s) => GEAR_IDS.every((id) => s.gear[id]) },
  trial: { name: 'A contramano', desc: 'Asciende con un desafío activo', prize: 3, done: (s) => CHALLENGE_IDS.some((id) => s.trials[id]) },
  trials: { name: 'Las siete reglas', desc: 'Asciende con cada uno de los desafíos', prize: 25, done: (s) => CHALLENGE_IDS.every((id) => s.trials[id]) },
  maps: { name: 'Cartógrafo', desc: `Supera la oleada ${PRESTIGE_WAVE} en los cuatro mapas de camino fijo`, prize: 8, done: (s) => FIXED_MAPS.every((id) => (s.mapBest[id] ?? 0) >= PRESTIGE_WAVE) },
  ending: { name: 'Punto final', desc: 'Llega a un final', prize: 5, done: (s) => s.endingsUnlocked.length > 0 },
  endings: { name: 'Todas las crónicas', desc: 'Descubre todos los finales', prize: 25, done: (s) => s.endingsUnlocked.length === narrative.endings.length },
} satisfies Record<string, Feat>
export type FeatId = keyof typeof FEATS
export const FEAT_IDS = Object.keys(FEATS) as FeatId[]
export const newFeats = (s: Save) => FEAT_IDS.filter((id) => !s.feats.includes(id) && FEATS[id].done(s))
