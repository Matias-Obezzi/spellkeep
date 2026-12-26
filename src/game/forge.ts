import { TOWERS, type Attack } from './content.ts'
import type { Save } from './state.ts'

/*
 * The workshop: the player puts together a tower of their own out of three pieces. All of them share one kind of
 * tower, 'custom', whose entry in TOWERS is rewritten here, so shop, fights, drawings and icons need to know nothing.
 * shortcut: one design in use at a time, because TOWERS is shared; more would need a kind for each.
 */
type Mult = { dmg?: number; rate?: number; range?: number }
interface Piece {
  name: string
  desc: string
  mult?: Mult
  set?: Partial<Attack>
}
/** How it fires. The numbers are for a tower that costs what this one does. */
export const BASES = {
  lathe: { name: 'Torno', desc: 'Un disparo fuerte y preciso', set: { kind: 'shot', dmg: 480, rate: 0.9, range: 180 } },
  tube: { name: 'Tubo', desc: 'Tira por lo alto y explota', set: { kind: 'lob', dmg: 560, rate: 0.5, range: 230, splash: 55 } },
  fan: { name: 'Abanico', desc: 'Tres disparos a la vez', set: { kind: 'shot', dmg: 180, rate: 1, range: 160, targets: 3 } },
  coil: { name: 'Bobina', desc: 'Salta de un enemigo a otro', set: { kind: 'chain', dmg: 210, rate: 1, range: 170, jumps: 3 } },
  lens: { name: 'Lente', desc: 'Un haz que no se detiene', set: { kind: 'beam', dmg: 150, rate: 3, range: 175 } },
  bell: { name: 'Campana', desc: 'Golpea a todos los que tiene cerca', set: { kind: 'aura', dmg: 190, rate: 1, range: 120 } },
} satisfies Record<string, Piece>
/** What it throws. */
export const AMMOS = {
  iron: { name: 'Hierro', desc: 'Pega fuerte y desangra', mult: { dmg: 1.2 }, set: { element: 'phys', bleed: 0.4 } },
  coal: { name: 'Brasa', desc: 'Deja a los enemigos ardiendo', set: { element: 'fire', burn: 0.7 } },
  frost: { name: 'Escarcha', desc: 'Los frena', mult: { dmg: 0.9 }, set: { element: 'ice', slow: 0.4 } },
  spark: { name: 'Chispa', desc: 'Muchos golpes críticos', set: { element: 'bolt', crit: 0.3 } },
  ether: { name: 'Éter', desc: 'Ignora toda armadura', mult: { dmg: 0.95 }, set: { element: 'arcane' } },
  acid: { name: 'Vitriolo', desc: 'Disuelve la armadura', set: { element: 'acid', corrode: 0.06 } },
} satisfies Record<string, Piece>
/** What makes it special. `many` is for the core that hits more of them, which depends on the base. */
export const CORES = {
  anvil: { name: 'Yunque', desc: 'Daño +40%', mult: { dmg: 1.4 } },
  spring: { name: 'Resorte', desc: 'Cadencia +40%', mult: { rate: 1.4 } },
  eagle: { name: 'Ojo de águila', desc: 'Rango +35%', mult: { range: 1.35 } },
  mirror: { name: 'Espejo', desc: 'Alcanza a más enemigos por golpe', set: {} },
  ram: { name: 'Ariete', desc: 'Empuja hacia atrás', set: { push: 14 } },
  purse: { name: 'Bolsa', desc: 'Los que caen cerca dan 40% más oro', set: { bounty: 0.4 } },
  drum: { name: 'Tambor', desc: 'Su fila dispara 20% más rápido', set: { rally: 0.2 } },
} satisfies Record<string, Piece>
export type BaseId = keyof typeof BASES
export type AmmoId = keyof typeof AMMOS
export type CoreId = keyof typeof CORES
export type PieceId = BaseId | AmmoId | CoreId
export interface Design {
  name: string
  base: BaseId
  ammo: AmmoId
  core: CoreId
}
export const BASE_IDS = Object.keys(BASES) as BaseId[]
export const AMMO_IDS = Object.keys(AMMOS) as AmmoId[]
export const CORE_IDS = Object.keys(CORES) as CoreId[]
/** The ones every workshop opens with; the rest are bought, each dearer than the last. */
export const FREE: PieceId[] = ['lathe', 'tube', 'iron', 'frost', 'anvil', 'spring']
export const PIECE_IDS: PieceId[] = [...BASE_IDS, ...AMMO_IDS, ...CORE_IDS]
export const pieceOf = (id: PieceId): Piece => ({ ...BASES, ...AMMOS, ...CORES })[id]
export const DEFAULT: Design = { name: 'Mi torre', base: 'lathe', ammo: 'iron', core: 'anvil' }

export function attackOf({ base, ammo, core }: Design): Attack {
  const a: Attack = { ...TOWERS.archer.attack, bleed: 0 }
  const pieces: Piece[] = [BASES[base], AMMOS[ammo], CORES[core]]
  for (const { set } of pieces) Object.assign(a, set)
  for (const { mult } of pieces) for (const k of ['dmg', 'rate', 'range'] as const) a[k] *= mult?.[k] ?? 1
  if (core === 'mirror') {
    if (a.kind === 'chain') a.jumps += 3
    else if (a.kind === 'aura') a.range *= 1.3
    else if (a.kind === 'lob') a.splash *= 1.45
    else a.targets += a.targets
  }
  return a
}
/** The design in use, which is the only one that can be standing on the map. */
export let current = DEFAULT
export function wield(design: Design | null) {
  current = design ?? DEFAULT
  const lower = (id: PieceId) => pieceOf(id).name.toLowerCase()
  Object.assign(TOWERS.custom, { name: current.name, desc: `${pieceOf(current.base).name} de ${lower(current.ammo)} con ${lower(current.core)}. La armaste en el Taller.`, attack: attackOf(current) })
}

// --- The career's workshop ---
export interface Forge {
  owned: PieceId[]
  design: Design | null
}
/** Opens with the first ascension. */
export const forgeOpen = (s: Save) => !s.daily && s.prestige + s.ngPlus > 0
export const hasPiece = (s: Save, id: PieceId) => FREE.includes(id) || s.forge.owned.includes(id)
export const pieceCost = (s: Save) => 3 + s.forge.owned.length
export function buyPiece(s: Save, id: PieceId) {
  const cost = pieceCost(s)
  if (hasPiece(s, id) || s.fragments < cost) return false
  s.fragments -= cost
  s.forge.owned.push(id)
  return true
}
/** Towers already standing would turn into something else, so it waits until there are none. */
export const canRedesign = (s: Save) => !s.towers.some((t) => t.type === 'custom')
export function design(s: Save, d: Design) {
  if (!forgeOpen(s) || !canRedesign(s) || ![d.base, d.ammo, d.core].every((id) => hasPiece(s, id))) return false
  s.forge.design = { ...d, name: d.name.trim() || DEFAULT.name }
  wield(s.forge.design)
  return true
}
/** Three characters for a link; the name stays home. */
export const designCode = (d: Design) => [BASE_IDS.indexOf(d.base), AMMO_IDS.indexOf(d.ammo), CORE_IDS.indexOf(d.core)].join('')
export function parseDesign(code: string): Design | null {
  const [base, ammo, core] = [BASE_IDS[+code[0]], AMMO_IDS[+code[1]], CORE_IDS[+code[2]]]
  return base && ammo && core ? { ...DEFAULT, base, ammo, core } : null
}
