import { sketchField } from './sketch.ts'
import { GATE, flow, type Flow } from './maze.ts'
import type { SpeakerId } from '../data/narrative.ts'
export const ELEMENTS = ['phys', 'fire', 'ice', 'bolt', 'arcane', 'acid'] as const
export type Element = (typeof ELEMENTS)[number]
export type AttackKind = 'shot' | 'lob' | 'beam' | 'chain' | 'aura'

export interface Attack {
  kind: AttackKind
  element: Element
  dmg: number
  /** Attacks per second. */
  rate: number
  range: number
  splash: number
  targets: number
  jumps: number
  /** Fraction of enemy armor ignored, 0..1. Arcane always ignores all of it. */
  pierce: number
  /** Movement speed removed, 0..0.8. */
  slow: number
  /** Extra damage over 3s, as a fraction of the hit. */
  bleed: number
  burn: number
  crit: number
  /** Armor removed for good by each hit. */
  corrode: number
  /** Distance the target is thrown back along the road. */
  push: number
  /** Attack speed shared with every tower in the same row. */
  rally: number
  /** Extra gold from enemies that die within range. */
  bounty: number
}
export interface Branch {
  id: string
  name: string
  desc: string
  mult?: Partial<Record<'dmg' | 'rate' | 'range', number>>
  set?: Partial<Attack>
}
export interface TowerDef {
  name: string
  desc: string
  tier: number
  unlockWave: number
  cost: number
  attack: Attack
  /** Fused towers have none: the fusion was the choice. */
  branches: [Branch, Branch] | []
  /** The two towers that make it. Fused towers can't be bought. */
  fusion?: [TowerId, TowerId]
  /** Arcane form this tower can mutate into during Act III. */
  mutatesTo?: TowerId
}

export type TowerId =
  | 'archer' | 'palisade' | 'ballista' | 'catapult' | 'cannon' | 'greekfire'
  | 'mortar' | 'mage' | 'obelisk' | 'storm' | 'meteor' | 'prism'
  | 'banner' | 'mint' | 'alembic' | 'bellows'
  | 'watch' | 'mines' | 'flame' | 'caustic' | 'colossus' | 'glacier' | 'typhoon' | 'beacon' | 'custom'

const atk = (a: Partial<Attack> & Pick<Attack, 'kind' | 'element' | 'dmg' | 'rate' | 'range'>): Attack => ({
  splash: 0, targets: 1, jumps: 0, pierce: 0, slow: 0, bleed: 0, burn: 0, crit: 0.05, corrode: 0, push: 0, rally: 0, bounty: 0, ...a,
})

export const TOWERS: Record<TowerId, TowerDef> = {
  archer: {
    name: 'Arquero', desc: 'Rápido y barato. Provoca sangrado.', tier: 1, unlockWave: 1, cost: 40, mutatesTo: 'prism',
    attack: atk({ kind: 'shot', element: 'phys', dmg: 9, rate: 1.4, range: 135, bleed: 0.3 }),
    branches: [
      { id: 'sniper', name: 'Francotirador', desc: 'Más alcance, daño y crítico; dispara más lento.', mult: { dmg: 2.9, rate: 0.6, range: 1.6 }, set: { crit: 0.3, pierce: 0.6 } },
      { id: 'volley', name: 'Lluvia de flechas', desc: 'Cada andanada cubre un área.', mult: { dmg: 0.95, range: 1.1 }, set: { kind: 'lob', splash: 48 } },
    ],
  },
  palisade: {
    name: 'Empalizada', desc: 'Frena y pincha a todo lo que pasa cerca.', tier: 1, unlockWave: 3, cost: 60, mutatesTo: 'storm',
    attack: atk({ kind: 'aura', element: 'phys', dmg: 4, rate: 1.5, range: 92, slow: 0.3 }),
    branches: [
      { id: 'spikes', name: 'Foso de picas', desc: 'Triplica el daño y desangra.', mult: { dmg: 3 }, set: { bleed: 1 } },
      { id: 'bulwark', name: 'Murallón', desc: 'Frena mucho más, en mayor radio.', mult: { dmg: 1.4, range: 1.3 }, set: { slow: 0.5 } },
    ],
  },
  ballista: {
    name: 'Ballesta', desc: 'Virotes que perforan armadura.', tier: 2, unlockWave: 6, cost: 120, mutatesTo: 'obelisk',
    attack: atk({ kind: 'shot', element: 'phys', dmg: 38, rate: 0.75, range: 165, pierce: 0.7 }),
    branches: [
      { id: 'scorpion', name: 'Escorpión', desc: 'Apunta a tres enemigos a la vez.', mult: { dmg: 0.75, rate: 1.1 }, set: { targets: 3 } },
      { id: 'harpoon', name: 'Arpones', desc: 'Sangrado profundo y freno.', mult: { dmg: 1.4 }, set: { bleed: 0.8, slow: 0.35 } },
    ],
  },
  catapult: {
    name: 'Catapulta', desc: 'Piedra pesada, daño en área.', tier: 2, unlockWave: 10, cost: 250, mutatesTo: 'meteor',
    attack: atk({ kind: 'lob', element: 'phys', dmg: 50, rate: 0.5, range: 190, splash: 50 }),
    branches: [
      { id: 'trebuchet', name: 'Trabuquete', desc: 'Alcance enorme y golpe demoledor.', mult: { dmg: 2.4, rate: 0.75, range: 1.45 } },
      { id: 'grapeshot', name: 'Metralla', desc: 'Más área y sangrado, cadencia alta.', mult: { rate: 1.45 }, set: { splash: 72, bleed: 0.5 } },
    ],
  },
  cannon: {
    name: 'Cañón', desc: 'Pólvora negra. Explota y aturde un poco.', tier: 3, unlockWave: 15, cost: 650, mutatesTo: 'meteor',
    attack: atk({ kind: 'lob', element: 'fire', dmg: 120, rate: 0.7, range: 160, splash: 45, pierce: 0.4, slow: 0.2 }),
    branches: [
      { id: 'bombard', name: 'Bombarda', desc: 'Una sola explosión descomunal.', mult: { dmg: 3, rate: 0.55 }, set: { splash: 75 } },
      { id: 'organ', name: 'Órgano de fuego', desc: 'Ráfaga constante de balas.', mult: { dmg: 0.7, rate: 2.6 }, set: { splash: 28 } },
    ],
  },
  greekfire: {
    name: 'Fuego griego', desc: 'Lengua corta de llamas que sigue ardiendo.', tier: 3, unlockWave: 18, cost: 900, mutatesTo: 'storm',
    attack: atk({ kind: 'aura', element: 'fire', dmg: 42, rate: 2, range: 100, burn: 0.9 }),
    branches: [
      { id: 'inferno', name: 'Infierno', desc: 'Quemadura brutal.', mult: { dmg: 1.5 }, set: { burn: 2 } },
      { id: 'tar', name: 'Brea ardiente', desc: 'Más radio y suelo pegajoso.', mult: { dmg: 1.15, range: 1.3 }, set: { slow: 0.35 } },
    ],
  },
  mortar: {
    name: 'Mortero', desc: 'Alcanza casi todo el mapa desde cualquier rincón.', tier: 4, unlockWave: 22, cost: 1800, mutatesTo: 'meteor',
    attack: atk({ kind: 'lob', element: 'fire', dmg: 420, rate: 0.4, range: 290, splash: 62, burn: 0.3 }),
    branches: [
      { id: 'siege', name: 'Obús de asedio', desc: 'Atraviesa armadura y rompe jefes.', mult: { dmg: 2.2 }, set: { pierce: 0.9, crit: 0.2 } },
      { id: 'cluster', name: 'Racimo', desc: 'Tres proyectiles por disparo.', mult: { dmg: 0.75 }, set: { targets: 3 } },
    ],
  },
  mage: {
    name: 'Mago aprendiz', desc: 'Hielo que ralentiza y prepara sinergias.', tier: 4, unlockWave: 26, cost: 2600, mutatesTo: 'storm',
    attack: atk({ kind: 'shot', element: 'ice', dmg: 260, rate: 1.1, range: 165, slow: 0.45 }),
    branches: [
      { id: 'cryo', name: 'Criomante', desc: 'Nova helada en área.', mult: { dmg: 1.1 }, set: { kind: 'lob', splash: 58, slow: 0.6 } },
      { id: 'spark', name: 'Evocador', desc: 'Cambia el hielo por rayos que saltan.', mult: { dmg: 1.2 }, set: { kind: 'chain', element: 'bolt', jumps: 3, slow: 0 } },
    ],
  },
  obelisk: {
    name: 'Obelisco', desc: 'Rayo arcano que ignora toda armadura.', tier: 5, unlockWave: 35, cost: 9000,
    attack: atk({ kind: 'beam', element: 'arcane', dmg: 520, rate: 3, range: 185 }),
    branches: [
      { id: 'focus', name: 'Foco absoluto', desc: 'Concentra el haz: más daño y crítico.', mult: { dmg: 1.9 }, set: { crit: 0.25 } },
      { id: 'twin', name: 'Haces gemelos', desc: 'Dos haces con más alcance.', mult: { range: 1.2, dmg: 1.1 }, set: { targets: 2 } },
    ],
  },
  storm: {
    name: 'Aguja de tormenta', desc: 'Rayo en cadena. Devasta enemigos helados.', tier: 5, unlockWave: 38, cost: 13000,
    attack: atk({ kind: 'chain', element: 'bolt', dmg: 1500, rate: 1.1, range: 180, jumps: 5 }),
    branches: [
      { id: 'tempest', name: 'Tempestad', desc: 'Salta entre doce enemigos.', mult: { dmg: 1.15 }, set: { jumps: 12 } },
      { id: 'overload', name: 'Sobrecarga', desc: 'Menos saltos, descarga letal.', mult: { dmg: 3 }, set: { jumps: 2, crit: 0.25 } },
    ],
  },
  meteor: {
    name: 'Portal de meteoritos', desc: 'Abre el cielo sobre el camino.', tier: 6, unlockWave: 43, cost: 26000,
    attack: atk({ kind: 'lob', element: 'fire', dmg: 5500, rate: 0.35, range: 280, splash: 85, burn: 0.5, pierce: 0.5 }),
    branches: [
      { id: 'cataclysm', name: 'Cataclismo', desc: 'Impacto gigantesco.', mult: { dmg: 2.6, rate: 0.75 }, set: { splash: 125 } },
      { id: 'shower', name: 'Lluvia de estrellas', desc: 'Cuatro meteoros por apertura.', mult: { dmg: 0.6 }, set: { targets: 4 } },
    ],
  },
  prism: {
    name: 'Torreta prismática', desc: 'Divide la luz en cuatro haces.', tier: 6, unlockWave: 48, cost: 48000,
    attack: atk({ kind: 'beam', element: 'arcane', dmg: 1500, rate: 3, range: 205, targets: 4 }),
    branches: [
      { id: 'spectrum', name: 'Espectro total', desc: 'Ocho haces simultáneos.', mult: { dmg: 0.95 }, set: { targets: 8 } },
      { id: 'lance', name: 'Lanza solar', desc: 'Un solo haz que lo quema todo.', mult: { dmg: 5 }, set: { targets: 1, burn: 0.6, crit: 0.25 } },
    ],
  },
  banner: {
    name: 'Estandarte', desc: 'Toda su fila dispara 25% más rápido.', tier: 1, unlockWave: 8, cost: 160,
    attack: atk({ kind: 'shot', element: 'phys', dmg: 16, rate: 1, range: 130, rally: 0.25 }),
    branches: [
      { id: 'anthem', name: 'Himno real', desc: 'La fila dispara 50% más rápido.', set: { rally: 0.5 } },
      { id: 'warcry', name: 'Grito de guerra', desc: 'El abanderado también pelea: daño ×6.', mult: { dmg: 6 }, set: { targets: 2 } },
    ],
  },
  mint: {
    name: 'Recaudador', desc: 'Los enemigos que caen cerca dan 50% más oro.', tier: 2, unlockWave: 13, cost: 420,
    attack: atk({ kind: 'shot', element: 'phys', dmg: 70, rate: 1, range: 145, bounty: 0.5 }),
    branches: [
      { id: 'usurer', name: 'Usurero', desc: 'Dan el doble de oro.', set: { bounty: 1 } },
      { id: 'treasury', name: 'Guardia del tesoro', desc: 'Daño ×3 y más alcance.', mult: { dmg: 3, range: 1.2 } },
    ],
  },
  alembic: {
    name: 'Alambique', desc: 'El ácido disuelve la armadura para siempre.', tier: 3, unlockWave: 20, cost: 1300,
    attack: atk({ kind: 'lob', element: 'acid', dmg: 230, rate: 0.6, range: 175, splash: 55, corrode: 0.12 }),
    branches: [
      { id: 'regia', name: 'Agua regia', desc: 'Disuelve más del doble y pega fuerte.', mult: { dmg: 1.9 }, set: { corrode: 0.3 } },
      { id: 'cloud', name: 'Nube tóxica', desc: 'Área enorme que además frena.', mult: { dmg: 1.2 }, set: { splash: 95, slow: 0.25 } },
    ],
  },
  bellows: {
    name: 'Fuelle de viento', desc: 'Empuja a los enemigos hacia atrás.', tier: 4, unlockWave: 30, cost: 5200,
    attack: atk({ kind: 'aura', element: 'phys', dmg: 700, rate: 0.5, range: 125, push: 26 }),
    branches: [
      { id: 'gale', name: 'Vendaval', desc: 'Empuja casi el doble de lejos.', mult: { dmg: 1.4 }, set: { push: 48 } },
      { id: 'blizzard', name: 'Ventisca', desc: 'El viento se vuelve hielo y congela.', mult: { dmg: 1.8 }, set: { element: 'ice', slow: 0.55 } },
    ],
  },

  watch: {
    name: 'Torre vigía', desc: 'Tres arqueros sobre la empalizada: frenan y desangran.', tier: 2, unlockWave: 1, cost: 130, fusion: ['archer', 'palisade'], branches: [],
    attack: atk({ kind: 'shot', element: 'phys', dmg: 24, rate: 1.4, range: 165, targets: 3, slow: 0.25, bleed: 0.4 }),
  },
  mines: {
    name: 'Campo minado', desc: 'El suelo estalla bajo cada pisada.', tier: 3, unlockWave: 1, cost: 850, fusion: ['palisade', 'cannon'], branches: [],
    attack: atk({ kind: 'aura', element: 'fire', dmg: 230, rate: 0.9, range: 130, slow: 0.35, burn: 0.4 }),
  },
  flame: {
    name: 'Arqueros ígneos', desc: 'Una lluvia de flechas encendidas.', tier: 3, unlockWave: 1, cost: 1000, fusion: ['archer', 'greekfire'], branches: [],
    attack: atk({ kind: 'lob', element: 'fire', dmg: 150, rate: 1.6, range: 185, splash: 46, burn: 0.9 }),
  },
  caustic: {
    name: 'Dragón cáustico', desc: 'Llamas verdes que queman y disuelven armadura.', tier: 4, unlockWave: 1, cost: 2300, fusion: ['greekfire', 'alembic'], branches: [],
    attack: atk({ kind: 'aura', element: 'acid', dmg: 240, rate: 2, range: 130, burn: 1, corrode: 0.05 }),
  },
  colossus: {
    name: 'Coloso', desc: 'Rocas que hacen temblar el mapa entero.', tier: 4, unlockWave: 1, cost: 2300, fusion: ['catapult', 'mortar'], branches: [],
    attack: atk({ kind: 'lob', element: 'phys', dmg: 1500, rate: 0.36, range: 330, splash: 95, pierce: 0.6, push: 12 }),
  },
  glacier: {
    name: 'Ballesta glacial', desc: 'Lanzas de hielo que atraviesan cualquier armadura.', tier: 4, unlockWave: 1, cost: 3000, fusion: ['ballista', 'mage'], branches: [],
    attack: atk({ kind: 'shot', element: 'ice', dmg: 900, rate: 0.85, range: 205, pierce: 1, slow: 0.6, targets: 2 }),
  },
  typhoon: {
    name: 'Tifón', desc: 'Congela y electrocuta: se potencia a sí mismo.', tier: 6, unlockWave: 1, cost: 17000, fusion: ['mage', 'storm'], branches: [],
    attack: atk({ kind: 'chain', element: 'bolt', dmg: 2700, rate: 1.2, range: 195, jumps: 8, slow: 0.4 }),
  },
  beacon: {
    name: 'Faro del Sello', desc: 'La luz que mantenía cerrada la fractura.', tier: 7, unlockWave: 1, cost: 60000, fusion: ['obelisk', 'prism'], branches: [],
    attack: atk({ kind: 'beam', element: 'arcane', dmg: 3400, rate: 3, range: 260, targets: 5, crit: 0.2 }),
  },
  // The player's own: forge.ts writes its name, its description and its attack.
  custom: { name: 'Mi torre', desc: '', tier: 4, unlockWave: 18, cost: 1500, branches: [], attack: atk({ kind: 'shot', element: 'phys', dmg: 480, rate: 0.9, range: 180 }) },
}
export const TOWER_IDS = Object.keys(TOWERS) as TowerId[]
/** What the shop sells, in the order it unlocks. */
export const SHOP_IDS = TOWER_IDS.filter((id) => !TOWERS[id].fusion && id !== 'custom').sort((a, b) => TOWERS[a].unlockWave - TOWERS[b].unlockWave)
export const FUSION_IDS = TOWER_IDS.filter((id) => TOWERS[id].fusion)
/** Mastery: each kind of tower gets better for good the more it is used. */
export const MASTERY_MAX = 10
export const MASTERY_DMG = 0.05
export const masteryXp = (level: number) => Math.ceil(50 * level ** 2.4)
export const masteryLevel = (xp = 0) => Math.min(MASTERY_MAX, Math.floor((xp / 50) ** (1 / 2.4) + 1e-9))
export const FUSE_LEVEL = 5
export const BRANCH_LEVEL = 10
export const PRESTIGE_WAVE = 50
export const AUTO_WAVE_AT = 20
export const PLAN_SLOTS = 3
const ESTATES = 3
export const actOf = (wave: number) => (wave < 15 ? 1 : wave < 35 ? 2 : 3)

export type EnemyId = 'raider' | 'runner' | 'wolf' | 'brute' | 'knight' | 'wraith' | 'golem' | 'riftling' | 'boss'
  | 'shaman' | 'ram' | 'pod' | 'mite' | 'bat' | 'aegis' | 'stalker'
export interface EnemyDef {
  name: string
  hp: number
  speed: number
  armor: number
  radius: number
  color: string
  fromWave: number
  /** Relative group size. */
  count: number
  /** Shown the first time it appears. */
  note?: string
  /** Fraction of max life per second given to everyone near. */
  heal?: number
  /** Chance to ignore a hit. */
  evade?: number
  /** Hits that only do a tenth of their damage. */
  shield?: number
  /** Seconds between jumps forward. */
  blink?: number
  spawns?: { type: EnemyId; count: number }
  /** Wall damage; 1 by default. */
  leak?: number
}
export const ENEMIES: Record<EnemyId, EnemyDef> = {
  raider: { name: 'Saqueador', hp: 1, speed: 1, armor: 0, radius: 10, color: '#e8623a', fromWave: 1, count: 1 },
  runner: { name: 'Explorador', hp: 0.6, speed: 1.6, armor: 0, radius: 8, color: '#ffb52e', fromWave: 3, count: 0.9 },
  brute: { name: 'Bruto', hp: 2.6, speed: 0.7, armor: 0.3, radius: 14, color: '#b03a4a', fromWave: 6, count: 0.4 },
  wolf: { name: 'Huargo', hp: 0.4, speed: 1.45, armor: 0, radius: 8, color: '#7587ad', fromWave: 9, count: 1.8 },
  knight: { name: 'Caballero hueco', hp: 1.8, speed: 0.85, armor: 0.6, radius: 12, color: '#94a3b8', fromWave: 16, count: 0.6 },
  wraith: { name: 'Espectro', hp: 1.2, speed: 1.2, armor: 0.45, radius: 11, color: '#7dd3c0', fromWave: 24, count: 0.8 },
  golem: { name: 'Gólem de fractura', hp: 5, speed: 0.55, armor: 0.75, radius: 17, color: '#57534e', fromWave: 32, count: 0.25 },
  riftling: { name: 'Engendro', hp: 0.9, speed: 1.35, armor: 0.2, radius: 9, color: '#c026d3', fromWave: 38, count: 1.4 },
  boss: { name: 'Jefe', hp: 16, speed: 0.5, armor: 0.3, radius: 26, color: '#991b1b', fromWave: 10, count: 0, leak: 10 },
  shaman: { name: 'Chamán', hp: 1.5, speed: 0.9, armor: 0, radius: 11, color: '#2f9e77', fromWave: 12, count: 0.35, heal: 0.05, note: 'cura a los que caminan cerca' },
  ram: { name: 'Ariete', hp: 3.4, speed: 0.6, armor: 0.5, radius: 16, color: '#8a5a34', fromWave: 14, count: 0.25, leak: 4, note: 'si llega, quita 4 de muralla' },
  pod: { name: 'Vaina', hp: 1.8, speed: 0.75, armor: 0.1, radius: 14, color: '#d0557f', fromWave: 19, count: 0.35, spawns: { type: 'mite', count: 3 }, note: 'al morir suelta tres crías' },
  mite: { name: 'Cría', hp: 0.25, speed: 1.6, armor: 0, radius: 6, color: '#ff8fb0', fromWave: Infinity, count: 0 },
  bat: { name: 'Murciélago', hp: 0.5, speed: 1.75, armor: 0, radius: 8, color: '#6d5bd0', fromWave: 22, count: 1.5, evade: 0.33, note: 'esquiva uno de cada tres golpes' },
  aegis: { name: 'Portaescudo', hp: 1.6, speed: 0.85, armor: 0.2, radius: 13, color: '#e0a92e', fromWave: 27, count: 0.5, shield: 6, note: 'su escudo frena los primeros 6 golpes' },
  stalker: { name: 'Acechador', hp: 1.2, speed: 0.9, armor: 0.2, radius: 11, color: '#4338ca', fromWave: 36, count: 0.7, blink: 3, note: 'salta hacia adelante cada 3 segundos' },
}
const BOSS_NAMES = ['Vorgath, el Rompemuros', 'La Madre de Ceniza', 'Sir Aldren, el Hueco', 'El Guardián Caído', 'Nyx, Boca de la Fractura']
export const bossIndex = (wave: number) => Math.max(0, Math.floor(wave / 10 - 1)) % BOSS_NAMES.length
export const bossName = (wave: number) => BOSS_NAMES[bossIndex(wave)]
/** The horde learns: whoever leans on one element meets armor against it for a while after each boss. */
export const LEARN = { from: 20, share: 0.55, wait: 3, waves: 5, dmg: 0.6, gold: 1.3 }
export type PowerId = 'charge' | 'brood' | 'ward' | 'hush' | 'rift'
/** One per boss, in the order of BOSS_NAMES. `warn` completes "Prepara …" while it winds up. */
export const BOSS_POWERS: { id: PowerId; warn: string }[] = [
  { id: 'charge', warn: 'una embestida' },
  { id: 'brood', warn: 'una nidada' },
  { id: 'ward', warn: 'un escudo' },
  { id: 'hush', warn: 'un apagón' },
  { id: 'rift', warn: 'un salto' },
]
export const bossPower = (wave: number) => BOSS_POWERS[bossIndex(wave)]
/** Seconds standing still before a power, the time to answer with a spell, and between one power and the next. */
export const POWER_WINDUP = 2.8
export const POWER_EVERY = 11

/** Deterministic composition, so the UI can preview it. */
export function waveGroups(wave: number, bosses = 1): { type: EnemyId; count: number }[] {
  const pool = (Object.keys(ENEMIES) as EnemyId[]).filter((id) => id !== 'boss' && ENEMIES[id].fromWave <= wave)
  const size = Math.min(8 + wave * 0.35, 26)
  // A new enemy always shows up on its own wave.
  const debut = pool.find((id) => ENEMIES[id].fromWave === wave)
  const picks = new Set([debut ?? pool[wave % pool.length], pool[(wave * 3 + 1) % pool.length]])
  const groups = [...picks].map((type) => ({ type, count: Math.max(2, Math.round((size / picks.size) * ENEMIES[type].count)) }))
  return wave % 10 === 0 ? [...groups, { type: 'boss' as const, count: bosses }] : groups
}
/** Past the Ascension threshold the rift opens and growth steepens: that wall is what makes prestige worth it. */
export const enemyHp = (wave: number, calm = 0) =>
  16 * Math.pow(1.23, wave - 1) * (1 + wave * 0.08) * Math.pow(1.05 - calm, Math.max(0, wave - PRESTIGE_WAVE))
export const waveGold = (wave: number) => 30 * Math.pow(1.14, wave - 1)
export const fragmentsFor = (wave: number) => (wave < PRESTIGE_WAVE ? 0 : Math.floor(1.6 * Math.pow((wave - 40) / 5, 1.7)))

export type ModKey = 'dmg' | 'rate' | 'range' | 'crit' | 'critDmg' | 'gold' | 'lives' | 'boss' | 'fragments' | 'offline' | 'startGold' | 'status' | 'discount'
export interface Node<Id extends string = string> {
  id: Id
  name: string
  desc: string
  mod?: ModKey
  /** Added per level; dmg/rate/gold/range stack as 1 + per*level. */
  per: number
  cost: number
  growth: number
  max: number
  needs?: [Id, number]
}

export const canBuy = <Id extends string>(nodes: Node<Id>[], levels: Partial<Record<Id, number>>, budget: number) =>
  nodes.some((n) => {
    const level = levels[n.id] ?? 0
    return level < n.max && nodeCost(n, level) <= budget && (!n.needs || (levels[n.needs[0]] ?? 0) >= n.needs[1])
  })

export type GuildId = 'forge' | 'eye' | 'execution' | 'drill' | 'watch' | 'tithe' | 'guilds' | 'masonry'
/** Paid in gold, reset by Ascension. */
export const GUILD: Node<GuildId>[] = [
  { id: 'forge', name: 'Forja común', desc: '+12% de daño', mod: 'dmg', per: 0.12, cost: 60, growth: 1.42, max: 100 },
  { id: 'eye', name: 'Ojo clínico', desc: '+2% de crítico', mod: 'crit', per: 0.02, cost: 200, growth: 1.7, max: 20, needs: ['forge', 3] },
  { id: 'execution', name: 'Golpe de gracia', desc: '+20% de daño crítico', mod: 'critDmg', per: 0.2, cost: 500, growth: 1.6, max: 40, needs: ['eye', 5] },
  { id: 'drill', name: 'Instrucción', desc: '+5% de cadencia', mod: 'rate', per: 0.05, cost: 120, growth: 1.6, max: 30 },
  { id: 'watch', name: 'Atalayas', desc: '+3% de rango', mod: 'range', per: 0.03, cost: 250, growth: 1.9, max: 12, needs: ['drill', 3] },
  { id: 'masonry', name: 'Cantería', desc: '+2 de muralla', mod: 'lives', per: 2, cost: 180, growth: 1.8, max: 20, needs: ['drill', 1] },
  { id: 'tithe', name: 'Diezmo', desc: '+8% de oro', mod: 'gold', per: 0.08, cost: 90, growth: 1.55, max: 50 },
  { id: 'guilds', name: 'Gremios unidos', desc: '−2% al costo de las torres', mod: 'discount', per: 0.02, cost: 400, growth: 1.8, max: 15, needs: ['tithe', 4] },
]

export type AstralId = 'might' | 'haste' | 'fortune' | 'legacy' | 'gleaner' | 'architect' | 'dream' | 'echo' | 'catalyst'
  | 'edge' | 'hunter' | 'geometry' | 'stars' | 'blueprint' | 'steward' | 'foundations' | 'alloy' | 'vanguard' | 'bulwark' | 'deck' | 'estate' | 'runes' | 'channel'
/** Paid in Astral Fragments, permanent. */
export const ASTRAL: Node<AstralId>[] = [
  { id: 'might', name: 'Furia estelar', desc: '+40% de daño', mod: 'dmg', per: 0.4, cost: 1, growth: 1.45, max: 50 },
  { id: 'fortune', name: 'Vena dorada', desc: '+30% de oro', mod: 'gold', per: 0.3, cost: 1, growth: 1.45, max: 50 },
  { id: 'gleaner', name: 'Espigador', desc: 'Recoge solo cofres y meteoritos', per: 0, cost: 2, growth: 1, max: 1 },
  { id: 'architect', name: 'Arquitecto espectral', desc: 'Mejora torres solo', per: 0, cost: 3, growth: 1, max: 1 },
  { id: 'blueprint', name: 'Planos', desc: 'Compra solo las torres de una defensa guardada. +1 plano', per: 1, cost: 4, growth: 2, max: PLAN_SLOTS, needs: ['architect', 1] },
  { id: 'steward', name: 'Mayordomo', desc: 'Compra solo las mejoras del Gremio', per: 0, cost: 6, growth: 1, max: 1, needs: ['architect', 1] },
  { id: 'foundations', name: 'Cimientos vivos', desc: 'Las torres nuevas empiezan con +2 niveles', per: 2, cost: 4, growth: 1.9, max: 5, needs: ['architect', 1] },
  { id: 'alloy', name: 'Aleación', desc: '+15% de reinversión al fusionar o mutar', per: 0.15, cost: 4, growth: 1.8, max: 4, needs: ['foundations', 1] },
  { id: 'legacy', name: 'Herencia', desc: '+400 de oro inicial', mod: 'startGold', per: 400, cost: 2, growth: 1.6, max: 20 },
  { id: 'vanguard', name: 'Vanguardia', desc: 'Al ascender empiezas 5 oleadas más adelante, con su oro y su carta', per: 5, cost: 5, growth: 2, max: 4, needs: ['legacy', 1] },
  { id: 'bulwark', name: 'Muralla eterna', desc: '+4 de muralla', mod: 'lives', per: 4, cost: 2, growth: 1.6, max: 10, needs: ['legacy', 1] },
  { id: 'deck', name: 'Baraja ancha', desc: '+1 espacio en el mazo, hasta 15', per: 1, cost: 12, growth: 1.5, max: 10, needs: ['legacy', 2] },
  { id: 'estate', name: 'Tierras nuevas', desc: 'Agranda la parcela: 6 solares más y un tramo extra de camino', per: 1, cost: 15, growth: 3, max: ESTATES, needs: ['legacy', 1] },
  { id: 'runes', name: 'Runas mayores', desc: '+20% al efecto de los hechizos', per: 0.2, cost: 4, growth: 1.7, max: 5, needs: ['might', 1] },
  { id: 'channel', name: 'Canalización', desc: '−8% de recarga de los hechizos', per: 0.08, cost: 4, growth: 1.7, max: 5, needs: ['runes', 1] },
  { id: 'edge', name: 'Filo estelar', desc: '+4% de crítico', mod: 'crit', per: 0.04, cost: 3, growth: 1.7, max: 10, needs: ['might', 2] },
  { id: 'hunter', name: 'Cazajefes', desc: '+35% de daño a jefes', mod: 'boss', per: 0.35, cost: 2, growth: 1.6, max: 15, needs: ['might', 1] },
  { id: 'geometry', name: 'Geometría sagrada', desc: '+10% al bono de las formaciones', per: 0.1, cost: 5, growth: 1.7, max: 10, needs: ['might', 3] },
  { id: 'haste', name: 'Tiempo plegado', desc: '+8% de cadencia', mod: 'rate', per: 0.08, cost: 3, growth: 1.7, max: 15, needs: ['might', 2] },
  { id: 'catalyst', name: 'Catalizador', desc: '+25% a estados y sinergias', mod: 'status', per: 0.25, cost: 3, growth: 1.7, max: 15, needs: ['might', 3] },
  { id: 'dream', name: 'Guardia onírica', desc: '+15% de progreso offline', mod: 'offline', per: 0.15, cost: 2, growth: 1.7, max: 5, needs: ['fortune', 2] },
  { id: 'stars', name: 'Lluvia de estrellas', desc: '+25% de meteoritos', per: 0.25, cost: 3, growth: 1.8, max: 5, needs: ['fortune', 1] },
  { id: 'echo', name: 'Eco del ciclo', desc: '+15% de fragmentos', mod: 'fragments', per: 0.15, cost: 5, growth: 1.8, max: 10, needs: ['fortune', 3] },
]

export type SealId = 'echoes' | 'duet' | 'memory' | 'hand' | 'double' | 'tempo' | 'graft' | 'calm'
/** Paid in shards of the Seal: each one changes a rule, and nothing resets them. */
export const SEAL: Node<SealId>[] = [
  { id: 'echoes', name: 'Eco del Sello', desc: '+50% de fragmentos', mod: 'fragments', per: 0.5, cost: 1, growth: 1.6, max: 10 },
  { id: 'duet', name: 'Dos al frente', desc: 'Pelean dos héroes a la vez', per: 0, cost: 3, growth: 1, max: 1 },
  { id: 'memory', name: 'Memoria del constructor', desc: 'Espigador, Arquitecto, Planos y Mayordomo son tuyos para siempre', per: 0, cost: 2, growth: 1, max: 1 },
  { id: 'hand', name: 'Cuarta carta', desc: 'Eliges entre cuatro cartas', per: 1, cost: 3, growth: 1, max: 1 },
  { id: 'tempo', name: 'Reloj roto', desc: 'Un punto más de velocidad: hasta ×5', per: 1, cost: 2, growth: 2, max: 2 },
  { id: 'double', name: 'Hechizo doble', desc: 'Cada hechizo se repite solo a los 3 segundos', per: 0, cost: 5, growth: 1, max: 1 },
  { id: 'graft', name: 'Injerto', desc: 'Las torres de nivel 50 suman lo mejor de su otra especialización', per: 0, cost: 6, growth: 1, max: 1 },
  { id: 'calm', name: 'Grieta en calma', desc: 'Pasada la oleada 50, los enemigos se endurecen más despacio', per: 0.01, cost: 4, growth: 2, max: 3 },
]
/** Fragments behind the first shard; more shards cost the square of it. */
export const SHARD_PRICE = 25
/** What `memory` keeps. */
export const AUTO_NODES: AstralId[] = ['gleaner', 'architect', 'blueprint', 'steward']
export const GRAFT_LEVEL = 50

export type SpellId = 'meteor' | 'frost' | 'fury' | 'salvo' | 'roots' | 'raise'
export interface SpellDef {
  name: string
  desc: (power: number) => string
  unlockWave: number
  cooldown: number
  /** What the player points at; without it, it works at once on the whole map. */
  aim?: string
  /** Only who learned it from this master has it. */
  master?: MasterId
}
export const METEOR_RADIUS = 85
/** Fraction of max life; a boss takes a fifth of it. */
export const METEOR_SHARE = 0.3
export const SALVO = { shells: 8, share: 0.1, radius: 62, gap: 0.16 }
export const ROOTS = { radius: 78, time: 8, slow: 0.75, share: 0.05 }
/** How many of the last fallen can rise, how many do, and the life they come back with. */
export const RISEN = { recent: 24, count: 6, life: 0.5 }
export const SPELLS: Record<SpellId, SpellDef> = {
  meteor: { name: 'Meteorito', desc: (p) => `Quita ${Math.round(100 * METEOR_SHARE * p)}% de vida donde cae, ${Math.round(20 * METEOR_SHARE * p)}% a los jefes. Rompe escudos`, unlockWave: 8, cooldown: 24, aim: 'dónde cae' },
  frost: { name: 'Invierno', desc: (p) => `Congela a todos por ${+(2.5 * p).toFixed(1)} s. A los jefes los frena`, unlockWave: 16, cooldown: 45 },
  fury: { name: 'Furia', desc: (p) => `Una fila dispara al doble por ${+(8 * p).toFixed(1)} s`, unlockWave: 24, cooldown: 34, aim: 'la fila' },
  salvo: { name: 'Andanada', desc: (p) => `Caen ${SALVO.shells} obuses sobre la horda. Cada uno quita ${Math.round(100 * SALVO.share * p)}% de vida, ${+(20 * SALVO.share * p).toFixed(1)}% a los jefes`, unlockWave: 0, cooldown: 32, master: 'gunner' },
  roots: { name: 'Zarzas', desc: (p) => `Crecen ${+(ROOTS.time * p).toFixed(1)} s sobre el camino. Quien las pisa va ${ROOTS.slow * 100}% más lento y pierde ${ROOTS.share * 100}% de vida por segundo`, unlockWave: 0, cooldown: 32, aim: 'dónde crecen', master: 'druid' },
  raise: { name: 'Levantar caídos', desc: (p) => `Los ${RISEN.count} más fuertes de los que cayeron hace poco pelean por ti, con ${Math.round(100 * RISEN.life * p)}% de su vida`, unlockWave: 0, cooldown: 36, master: 'necro' },
}
export const SPELL_IDS = Object.keys(SPELLS) as SpellId[]

export type MasterId = 'gunner' | 'druid' | 'necro'
/** Chosen on ascending: two towers already standing, something that is always on, and a spell of their own. */
export const MASTERS: Record<MasterId, { name: string; desc: string; starts: [TowerId, TowerId]; spell: SpellId }> = {
  gunner: { name: 'Artillero', desc: 'Todas las explosiones abarcan 30% más', starts: ['cannon', 'catapult'], spell: 'salvo' },
  druid: { name: 'Druida', desc: 'El sangrado, las quemaduras y las sinergias pegan 30% más', starts: ['palisade', 'alembic'], spell: 'roots' },
  necro: { name: 'Nigromante', desc: 'Cada 40 enemigos que caen, la muralla recupera 1', starts: ['mage', 'mint'], spell: 'raise' },
}
export const MASTER_IDS = Object.keys(MASTERS) as MasterId[]

/** One of the four fights on the field, where the player sends them. Nothing can hurt them. */
export interface HeroDef {
  name: string
  desc: string
  unlockWave: number
  /** Its `dmg` is damage per second, as a share of the player's strongest tower: a hero helps a board, never replaces it. */
  attack: Attack
}
export type HeroId = SpeakerId
export const HERO_SPEED = 150
/** How far a hero helps: towers with Mara, purses with Tomás. */
export const HERO_AURA = 130
export const MARA_RATE = 0.25
export const TOMAS_GOLD = 0.5
export const BRAM_MEND = 12
export const HEROES: Record<HeroId, HeroDef> = {
  captain_mara: {
    name: 'Mara', unlockWave: 12, desc: `Golpea a todos los que tiene cerca. Las torres a su lado disparan ${MARA_RATE * 100}% más rápido`,
    attack: atk({ kind: 'aura', element: 'phys', dmg: 1, rate: 1.2, range: 80, pierce: 1 }),
  },
  alchemist_bram: {
    name: 'Bram', unlockWave: 20, desc: `Lanza frascos que explotan. Repara 1 de muralla cada ${BRAM_MEND} s de combate`,
    attack: atk({ kind: 'lob', element: 'fire', dmg: 0.8, rate: 0.6, range: 160, splash: 60, burn: 0.5 }),
  },
  chronicler_tomas: {
    name: 'Tomás', unlockWave: 30, desc: `Pega poco. Los enemigos que caen cerca de él dan ${TOMAS_GOLD * 100}% más de oro`,
    attack: atk({ kind: 'beam', element: 'phys', dmg: 0.7, rate: 1.2, range: 130, pierce: 1 }),
  },
  archmage_lyra: {
    name: 'Lyra', unlockWave: 40, desc: 'Alcanza a tres enemigos lejanos a la vez y los frena',
    attack: atk({ kind: 'beam', element: 'arcane', dmg: 0.6, rate: 0.9, range: 200, targets: 3, slow: 0.35 }),
  },
}
export const HERO_IDS = Object.keys(HEROES) as HeroId[]

export type ChallengeId = 'keep' | 'mute' | 'paper' | 'duo' | 'march' | 'fire' | 'bare'
/** A rule taken on ascending. It lasts the whole run and pays when ascending again. */
export const CHALLENGES: Record<ChallengeId, { name: string; desc: string; bonus: number }> = {
  mute: { name: 'Silencio rúnico', desc: 'No puedes lanzar hechizos', bonus: 0.2 },
  keep: { name: 'Sin vuelta atrás', desc: 'No puedes vender torres ni cambiar cartas del mazo', bonus: 0.2 },
  paper: { name: 'Muralla de papel', desc: 'La muralla tiene 5 puntos y nada la agranda', bonus: 0.3 },
  duo: { name: 'Jefes dobles', desc: 'Los jefes vienen de a dos', bonus: 0.4 },
  march: { name: 'Marcha forzada', desc: 'Los enemigos caminan 30% más rápido', bonus: 0.5 },
  fire: { name: 'Solo fuego', desc: 'Las torres que no son de fuego hacen la mitad de daño', bonus: 0.5 },
  bare: { name: 'Mano vacía', desc: 'No recibes cartas', bonus: 0.8 },
}
export const CHALLENGE_IDS = Object.keys(CHALLENGES) as ChallengeId[]

export type RelicId = 'horn' | 'hourglass' | 'coin' | 'lens' | 'fang' | 'stone' | 'ember' | 'map'
/** Dropped by bosses; duplicates level them up. Permanent. */
export const RELICS: { id: RelicId; name: string; desc: string; mod: ModKey; per: number }[] = [
  { id: 'horn', name: 'Cuerno de Aldren', desc: '+10% de daño', mod: 'dmg', per: 0.1 },
  { id: 'hourglass', name: 'Reloj sin arena', desc: '+4% de cadencia', mod: 'rate', per: 0.04 },
  { id: 'coin', name: 'Moneda de dos caras', desc: '+10% de oro', mod: 'gold', per: 0.1 },
  { id: 'lens', name: 'Lente de Lyra', desc: '+2% de rango', mod: 'range', per: 0.02 },
  { id: 'fang', name: 'Colmillo de huargo', desc: '+15% de daño crítico', mod: 'critDmg', per: 0.15 },
  { id: 'stone', name: 'Piedra angular', desc: '+1 de muralla', mod: 'lives', per: 1 },
  { id: 'ember', name: 'Ascua eterna', desc: '+10% a estados', mod: 'status', per: 0.1 },
  { id: 'map', name: 'Mapa de asedio', desc: '+15% de daño a jefes', mod: 'boss', per: 0.15 },
]

export const nodeCost = (n: Node, level: number) => Math.ceil(n.cost * Math.pow(n.growth, level))
/** Everything paid to reach these levels. */
export const spentOn = <Id extends string>(nodes: Node<Id>[], levels: Partial<Record<Id, number>>) =>
  nodes.reduce((sum, n) => sum + Array.from({ length: levels[n.id] ?? 0 }, (_, l) => nodeCost(n, l)).reduce((a, b) => a + b, 0), 0)

// --- Maps: portrait, so a phone shows all of it with thumb-sized plots ---
export const W = 600
export const H = 760
export type Point = [number, number]
export type MapId = 'valley' | 'cliffs' | 'cross' | 'gates' | 'maze' | 'custom'
interface MapDef {
  name: string
  desc: string
  /** What only happens here. */
  rule: string
  /** Every road ends at the castle. The first one starts at [510, 110], where new land joins; the rest come in from the side. */
  roads: Point[][]
  /** Rows of plots, top to bottom, as [y, ...xs]. */
  rows: number[][]
}
export const MAPS: Record<MapId, MapDef> = {
  valley: {
    name: 'Valle del Sello', desc: 'Filas largas, un solo camino',
    rule: 'El río cruza el camino: en el vado todos caminan 40% más lento',
    roads: [[[510, 110], [90, 110], [90, 270], [510, 270], [510, 430], [90, 430], [90, 640], [450, 640]]],
    rows: [
      [40, 355, 430], [190, 170, 245, 320, 395, 470, 545], [350, 55, 130, 205, 280, 355, 430], [502, 170, 245, 320, 395], [568, 207, 282, 357],
      [714, 55, 130, 205, 280, 355],
    ],
  },
  cliffs: {
    name: 'Desfiladero', desc: 'Muchas filas cortas, de cuatro solares o menos',
    rule: 'Cada 15 segundos cae una roca sobre el enemigo más avanzado',
    roads: [[[510, 110], [60, 110], [60, 640], [210, 640], [210, 215], [360, 215], [360, 640], [450, 640]]],
    rows: [
      [40, 355, 430], [190, 135, 435, 510], [280, 135, 285, 435, 510], [360, 135, 285, 435, 510], [440, 135, 285, 435, 510], [520, 135, 285],
      [585, 135, 285], [714, 135, 210, 285, 360],
    ],
  },
  cross: {
    name: 'Encrucijada', desc: 'El camino pasa dos veces por el centro',
    rule: 'De noche, las torres ven 20% menos y el oro vale 25% más. Cae en las oleadas 7 a 10 de cada decena',
    roads: [[[510, 110], [510, 335], [90, 335], [90, 110], [300, 110], [300, 500], [90, 500], [90, 640], [450, 640]]],
    rows: [
      [40, 355, 430], [185, 160, 235, 370, 440], [260, 160, 235, 370, 440], [417, 85, 160, 235, 370, 445, 520], [498, 380], [575, 160, 235, 310],
      [714, 55, 130, 205, 280, 355],
    ],
  },
  gates: {
    name: 'Dos puertas', desc: 'Los enemigos entran por dos lados a la vez',
    rule: 'Después de cada jefe se cae un puente: por 4 oleadas, todos entran por el otro lado',
    roads: [
      [[510, 110], [360, 110], [360, 255], [510, 255], [510, 400], [300, 400], [300, 520], [90, 520], [90, 640], [450, 640]],
      [[-140, 110], [240, 110], [240, 255], [90, 255], [90, 400], [300, 400], [300, 520], [90, 520], [90, 640], [450, 640]],
    ],
    rows: [
      [40, 355, 430], [182, 90, 165, 300, 435, 510], [327, 160, 230, 300, 370, 440], [460, 160, 230, 370, 440, 512], [580, 160, 235, 310],
      [714, 55, 130, 205, 280, 355],
    ],
  },
  maze: {
    name: 'Campo abierto', desc: 'El camino lo trazas tú',
    rule: 'Las torres son los muros: los enemigos buscan el paso más corto entre ellas. Hay que dejarles uno',
    roads: [[[510, 110], [75, 110], [75, 560], [300, 560], [300, 640], [450, 640]]],
    rows: [
      [40, 355, 430], [185, 150, 225, 300, 375, 450, 525], [260, 75, 150, 225, 300, 375, 450, 525], [335, 75, 150, 225, 300, 375, 450, 525],
      [410, 75, 150, 225, 300, 375, 450, 525], [485, 75, 150, 225, 300, 375], [560, 75, 150, 225], [714, 55, 130, 205, 280, 355],
    ],
  },
  // The ones players draw. These are all the steps they have for roads and plots: sketch.ts takes the ones in use.
  custom: {
    name: 'Mapa propio', desc: 'Lo dibujó un jugador',
    rule: 'Sin reglas raras: solo tu camino y tus solares',
    roads: [[[510, 110], [360, 110], [360, 635], [450, 635]]],
    rows: [
      [35, 360, 435], ...[110, 185, 260, 335, 410, 485].map((y) => [y, 60, 135, 210, 285, 360, 435, 510]),
      ...[560, 635, 710].map((y) => [y, 60, 135, 210, 285, 360]),
    ],
  },
}
const ALL_MAPS = Object.keys(MAPS) as MapId[]
/** The ones of the game. */
export const MAP_IDS = ALL_MAPS.filter((id): boolean => id !== 'custom')
/** The dailies, sieges, trips and duels stay on these: a longer list would change every code already shared. */
export const FIXED_MAPS = MAP_IDS.filter((id) => id !== 'maze')
/** Each estate adds, on top of the map, one more stretch of road from side to side and a row of plots above it. */
const roadY = (estate: number) => 110 - 160 * estate
const estateRow = (estate: number) => [roadY(estate) - 80, ...[0, 1, 2, 3, 4, 5].map((i) => (estate % 2 ? 170 : 55) + i * 75)]

/** Every plot of every map. Saves refer to them by index, so new maps go last. */
export const SLOTS: Point[] = []
/** The row of each plot, counted within its map. */
export const ROW_OF: number[] = []

export interface Road {
  path: Point[]
  /** Where it begins. Distances are counted so that every road of a map ends at `len`. */
  from: number
}
export interface Field {
  map: MapId
  roads: Road[]
  len: number
  /** Indexes in SLOTS. */
  slots: number[]
  /** Plots that make a full row. */
  rows: number[]
  /** Highest point worth showing. */
  top: number
  /** The three rows closest to the castle start at this height. */
  near: number
  /** Only on the open field: how to go on from any step of it. */
  flow?: Flow
  /** The walls on it. */
  blocks?: Block[]
}
/** A wall of the open field: the plots it covers. */
export interface Block {
  cells: number[]
  level: number
}
export const lengthOf = (path: Point[]) => path.slice(1).reduce((n, b, i) => n + Math.hypot(b[0] - path[i][0], b[1] - path[i][1]), 0)
/** One field per map and number of estates. */
export const FIELDS = Object.fromEntries(ALL_MAPS.map((map) => {
  const { roads, rows } = MAPS[map]
  const land = [...rows, ...Array.from({ length: ESTATES }, (_, i) => estateRow(i + 1))]
  const first = SLOTS.length
  for (const [row, [y, ...xs]] of land.entries()) for (const x of xs) (SLOTS.push([x, y]), ROW_OF.push(row))
  return [map, Array.from({ length: ESTATES + 1 }, (_, estates): Field => {
    const main = [...roads[0]]
    for (let i = 1; i <= estates; i++) main.unshift(...(i % 2 ? [90, 510] : [510, 90]).map((x): Point => [x, roadY(i)]))
    main.unshift([main[0][0], roadY(estates) - 190])
    const paths = [main, ...roads.slice(1)]
    const len = Math.max(...paths.map(lengthOf))
    const owned = land.slice(0, rows.length + estates).map(([, ...xs]) => xs.length)
    return {
      map, len,
      // Walls across the open field need a gap.
      rows: owned.map((n, i) => (map === 'maze' && i > 1 && i < 6 ? n - 1 : n)),
      roads: paths.map((path) => ({ path, from: len - lengthOf(path) })),
      slots: Array.from({ length: owned.reduce((a, b) => a + b, 0) }, (_, i) => first + i),
      top: estates ? roadY(estates) - 150 : -14,
      near: rows[rows.length - 3][0],
    }
  })]
})) as Record<MapId, Field[]>
type Ground = { map: MapId; sketch?: string | null; astral: Partial<Record<AstralId, number>>; towers?: { slot: number }[]; walls?: { built: Block[] } }
export const fieldOf = (s: Ground) => (s.map === 'custom' ? sketchField(s.sketch) : s.map === 'maze' && (s.towers?.length || s.walls?.built.length) ? mazeField(s.astral.estate ?? 0, (s.towers ?? []).map((t) => t.slot), s.walls?.built ?? []) : FIELDS[s.map][s.astral.estate ?? 0])

const mazes = new Map<string, Field>()
export const inMaze = (slot: number) => ROW_OF[slot] > 0 && ROW_OF[slot] < 7
function mazeField(estates: number, built: number[], blocks: Block[]): Field {
  const walls = [...built.filter(inMaze), ...blocks.flatMap((b) => b.cells)].sort((a, b) => a - b)
  const key = `${estates}|${walls}|${blocks.map((b) => `${b.level}:${b.cells}`).join('/')}`
  const known = mazes.get(key)
  if (known) return known
  const base = FIELDS.maze[estates]
  const run = flow(base.slots.filter(inMaze).map((i) => SLOTS[i]), walls.map((i) => SLOTS[i]))
  const main = base.roads[0].path
  const path = [...main.slice(0, -4), ...run.way(GATE), ...main.slice(-2)]
  const field: Field = { ...base, len: lengthOf(path), roads: [{ path, from: 0 }], flow: run, blocks: blocks.map((b) => ({ ...b })) }
  if (mazes.size > 300) mazes.clear()
  mazes.set(key, field)
  return field
}
/** The open field with these plots closed too. */
export const withWalls = (s: Ground, slots: number[]) => fieldOf({ ...s, towers: [...(s.towers ?? []), ...slots.map((slot) => ({ slot }))] })
export const withWall = (s: Ground, slot: number) => withWalls(s, [slot])
/** Whether a tower there would leave no way to the castle. */
export const seals = (s: Ground, slot: number) => s.map === 'maze' && inMaze(slot) && !s.towers?.some((t) => t.slot === slot) && !s.walls?.built.some((b) => b.cells.includes(slot)) && !!withWall(s, slot).flow?.shut
/** From a corner of the open field's road, or a step of the field, to the castle. */
export function wayOn({ roads: [{ path }], flow }: Field, from: Point): Point[] {
  if (flow?.has(from)) return [...flow.way(from), ...path.slice(-2)]
  return path.slice(path.findIndex((p) => p[0] === from[0] && p[1] === from[1]))
}

// --- What only happens on each map ---
type Place = { map: MapId; wave: number }
/** Stretch of the valley's road under water, as distance to the castle. */
export const FLOOD = [690, 850]
export const FLOOD_SLOW = 0.6
export const isFlooded = ({ map, len }: Field, dist: number) => map === 'valley' && len - dist > FLOOD[0] && len - dist < FLOOD[1]
export const NIGHT = { range: 0.8, gold: 1.25 }
export const isNight = ({ map, wave }: Place) => map === 'cross' && (wave - 1) % 10 >= 6
/** The road whose bridge is down, or -1. */
export const brokenBridge = ({ map, wave }: Place) => (map === 'gates' && wave > 10 && (wave - 1) % 10 < 4 ? Math.floor((wave - 1) / 10) % 2 : -1)
export const ROCK = { every: 15, share: 0.2, radius: 55 }

/** Whoever had to look for another way carries their own road. */
export const roadOf = ({ roads }: Field, road: number | Road) => (typeof road === 'number' ? roads[road] : road)
export function pointAt(field: Field, dist: number, road: number | Road = 0): Point {
  const { path, from } = roadOf(field, road)
  dist -= from
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (dist <= len) {
      const t = Math.max(0, dist) / len
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    }
    dist -= len
  }
  return path[path.length - 1]
}
