import type { Save } from './state.ts'

/*
 * What heroes wear: one weapon and one charm, shared by all of them. Bosses drop the pieces, for good, and a
 * repeated piece levels up. What each one does is in sim.ts, next to the hero.
 */
export type GearSlot = 'weapon' | 'charm'
export type GearRarity = 'common' | 'rare' | 'legend'
interface GearDef {
  name: string
  slot: GearSlot
  rarity: GearRarity
  icon: 'damage' | 'up' | 'drop' | 'build' | 'skull' | 'rate' | 'wings' | 'clover' | 'coin' | 'clock' | 'music' | 'crown'
  /** `p` is 1 at level 1. */
  desc: (p: number) => string
}
const pct = (v: number) => `${Math.round(v * 100)}%`
export const GEAR_MAX = 5
export const gearPower = (level: number) => (level ? 1 + 0.25 * (level - 1) : 0)
const WEIGHT: Record<GearRarity, number> = { common: 55, rare: 35, legend: 10 }

export const EMBER_RADIUS = 34
export const BELL_EVERY = 30
const DEFS = {
  blade: { name: 'Hoja templada', slot: 'weapon', rarity: 'common', icon: 'damage', desc: (p) => `El héroe pega ${pct(0.4 * p)} más fuerte` },
  pike: { name: 'Pica larga', slot: 'weapon', rarity: 'common', icon: 'up', desc: (p) => `El héroe alcanza ${pct(0.35 * p)} más lejos` },
  torch: { name: 'Antorcha del desertor', slot: 'weapon', rarity: 'rare', icon: 'drop', desc: () => 'El héroe deja fuego donde pisa. Crece con el nivel' },
  hammer: { name: 'Martillo de Vorgath', slot: 'weapon', rarity: 'rare', icon: 'build', desc: () => 'Cada golpe del héroe empuja hacia atrás. Crece con el nivel' },
  dagger: { name: 'Daga de Nyx', slot: 'weapon', rarity: 'rare', icon: 'skull', desc: (p) => `El héroe remata a los que quedan con menos del ${pct(0.12 * p)} de vida. No a los jefes` },
  thunder: { name: 'Rayo embotellado', slot: 'weapon', rarity: 'legend', icon: 'rate', desc: (p) => `Cada golpe del héroe salta a 4 enemigos más, con ${pct(0.5 * p)} del daño` },
  boots: { name: 'Botas de correo', slot: 'charm', rarity: 'common', icon: 'wings', desc: (p) => `El héroe corre ${pct(0.7 * p)} más rápido` },
  tin: { name: 'Trébol de hojalata', slot: 'charm', rarity: 'common', icon: 'clover', desc: (p) => `+${pct(0.2 * p)} de crítico para el héroe` },
  purse: { name: 'Bolsa sin fondo', slot: 'charm', rarity: 'rare', icon: 'coin', desc: (p) => `Los que derrota el héroe dan ${pct(p)} más de oro` },
  sand: { name: 'Arena de Aldren', slot: 'charm', rarity: 'rare', icon: 'clock', desc: (p) => `Cada enemigo que derrota el héroe adelanta los hechizos ${+(0.4 * p).toFixed(1)} s` },
  bell: { name: 'Campana rota', slot: 'charm', rarity: 'rare', icon: 'music', desc: (p) => `Si un jefe prepara su poder cerca del héroe, lo interrumpe. Una vez cada ${Math.round(BELL_EVERY / p)} s` },
  crown: { name: 'Corona del Guardián', slot: 'charm', rarity: 'legend', icon: 'crown', desc: (p) => `Las torres cerca del héroe pegan ${pct(0.3 * p)} más fuerte` },
} satisfies Record<string, GearDef>
export type GearId = keyof typeof DEFS
export const GEAR: Record<GearId, GearDef> = DEFS
export const GEAR_IDS = Object.keys(DEFS) as GearId[]

/** Power of a piece while someone wears it, or 0. */
export const worn = (s: Save, id: GearId) => (s.wearing[GEAR[id].slot] === id ? gearPower(s.gear[id] ?? 0) : 0)
export const wear = (s: Save, id: GearId) => {
  const { slot } = GEAR[id]
  if (s.gear[id]) s.wearing[slot] = s.wearing[slot] === id ? null : id
}
/** Adds a piece, or a level to one already owned. Returns it, or null once everything is at its best. */
export function gainGear(s: Save, rng: () => number): GearId | null {
  const pool = GEAR_IDS.filter((id) => (s.gear[id] ?? 0) < GEAR_MAX)
  if (!pool.length) return null
  let roll = rng() * pool.reduce((n, id) => n + WEIGHT[GEAR[id].rarity], 0)
  const id = pool.find((x) => (roll -= WEIGHT[GEAR[x].rarity]) < 0) ?? pool[0]
  s.gear[id] = (s.gear[id] ?? 0) + 1
  s.wearing[GEAR[id].slot] ??= id
  return id
}
