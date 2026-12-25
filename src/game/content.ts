export type Element = 'phys' | 'fire' | 'ice' | 'bolt' | 'arcane'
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
  branches: [Branch, Branch]
  /** Arcane form this tower can mutate into during Act III. */
  mutatesTo?: TowerId
}

export type TowerId =
  | 'archer' | 'palisade' | 'ballista' | 'catapult' | 'cannon' | 'greekfire'
  | 'mortar' | 'mage' | 'obelisk' | 'storm' | 'meteor' | 'prism'

const atk = (a: Partial<Attack> & Pick<Attack, 'kind' | 'element' | 'dmg' | 'rate' | 'range'>): Attack => ({
  splash: 0, targets: 1, jumps: 0, pierce: 0, slow: 0, bleed: 0, burn: 0, crit: 0.05, ...a,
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
}
export const TOWER_IDS = Object.keys(TOWERS) as TowerId[]
export const BRANCH_LEVEL = 10
export const PRESTIGE_WAVE = 50
export const AUTO_WAVE_AT = 20
export const actOf = (wave: number) => (wave < 15 ? 1 : wave < 35 ? 2 : 3)

export type EnemyId = 'raider' | 'runner' | 'wolf' | 'brute' | 'knight' | 'wraith' | 'golem' | 'riftling' | 'boss'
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
}
export const ENEMIES: Record<EnemyId, EnemyDef> = {
  raider: { name: 'Saqueador', hp: 1, speed: 1, armor: 0, radius: 10, color: '#b4552d', fromWave: 1, count: 1 },
  runner: { name: 'Explorador', hp: 0.6, speed: 1.6, armor: 0, radius: 8, color: '#d9a441', fromWave: 3, count: 0.9 },
  brute: { name: 'Bruto', hp: 2.6, speed: 0.7, armor: 0.3, radius: 14, color: '#7a3b2e', fromWave: 6, count: 0.4 },
  wolf: { name: 'Huargo', hp: 0.4, speed: 1.45, armor: 0, radius: 8, color: '#6b7280', fromWave: 9, count: 1.8 },
  knight: { name: 'Caballero hueco', hp: 1.8, speed: 0.85, armor: 0.6, radius: 12, color: '#94a3b8', fromWave: 16, count: 0.6 },
  wraith: { name: 'Espectro', hp: 1.2, speed: 1.2, armor: 0.45, radius: 11, color: '#7dd3c0', fromWave: 24, count: 0.8 },
  golem: { name: 'Gólem de fractura', hp: 5, speed: 0.55, armor: 0.75, radius: 17, color: '#57534e', fromWave: 32, count: 0.25 },
  riftling: { name: 'Engendro', hp: 0.9, speed: 1.35, armor: 0.2, radius: 9, color: '#c026d3', fromWave: 38, count: 1.4 },
  boss: { name: 'Jefe', hp: 16, speed: 0.5, armor: 0.3, radius: 26, color: '#991b1b', fromWave: 10, count: 0 },
}
const BOSS_NAMES = ['Vorgath, el Rompemuros', 'La Madre de Ceniza', 'Sir Aldren, el Hueco', 'El Guardián Caído', 'Nyx, Boca de la Fractura']
export const bossName = (wave: number) => BOSS_NAMES[(wave / 10 - 1) % BOSS_NAMES.length]

/** Deterministic composition, so the UI can preview it. */
export function waveGroups(wave: number): { type: EnemyId; count: number }[] {
  const pool = (Object.keys(ENEMIES) as EnemyId[]).filter((id) => id !== 'boss' && ENEMIES[id].fromWave <= wave)
  const size = Math.min(8 + wave * 0.35, 26)
  const picks = new Set([pool[wave % pool.length], pool[(wave * 3 + 1) % pool.length]])
  const groups = [...picks].map((type) => ({ type, count: Math.max(2, Math.round((size / picks.size) * ENEMIES[type].count)) }))
  return wave % 10 === 0 ? [...groups, { type: 'boss' as const, count: 1 }] : groups
}
/** Past the Ascension threshold the rift opens and growth steepens: that wall is what makes prestige worth it. */
export const enemyHp = (wave: number) =>
  16 * Math.pow(1.17, wave - 1) * (1 + wave * 0.08) * Math.pow(1.08, Math.max(0, wave - PRESTIGE_WAVE))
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
/** Paid in Astral Fragments, permanent. */
export const ASTRAL: Node<AstralId>[] = [
  { id: 'might', name: 'Furia estelar', desc: '+40% de daño', mod: 'dmg', per: 0.4, cost: 1, growth: 1.45, max: 50 },
  { id: 'fortune', name: 'Vena dorada', desc: '+30% de oro', mod: 'gold', per: 0.3, cost: 1, growth: 1.45, max: 50 },
  { id: 'gleaner', name: 'Espigador', desc: 'Recoge solo cofres y meteoritos', per: 0, cost: 2, growth: 1, max: 1 },
  { id: 'architect', name: 'Arquitecto espectral', desc: 'Mejora torres solo', per: 0, cost: 3, growth: 1, max: 1 },
  { id: 'legacy', name: 'Herencia', desc: '+400 de oro inicial', mod: 'startGold', per: 400, cost: 2, growth: 1.6, max: 20 },
  { id: 'haste', name: 'Tiempo plegado', desc: '+8% de cadencia', mod: 'rate', per: 0.08, cost: 3, growth: 1.7, max: 15, needs: ['might', 2] },
  { id: 'catalyst', name: 'Catalizador', desc: '+25% a estados y sinergias', mod: 'status', per: 0.25, cost: 3, growth: 1.7, max: 15, needs: ['might', 3] },
  { id: 'dream', name: 'Guardia onírica', desc: '+15% de progreso offline', mod: 'offline', per: 0.15, cost: 2, growth: 1.7, max: 5, needs: ['fortune', 2] },
  { id: 'echo', name: 'Eco del ciclo', desc: '+15% de fragmentos', mod: 'fragments', per: 0.15, cost: 5, growth: 1.8, max: 10, needs: ['fortune', 3] },
]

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

// --- Map: portrait, so a phone shows all of it with thumb-sized plots ---
export const W = 600
export const H = 760
export const PATH: [number, number][] = [
  [510, -80], [510, 110], [90, 110], [90, 270], [510, 270], [510, 430], [90, 430], [90, 640], [450, 640],
]
export const SLOTS: [number, number][] = [
  [355, 40], [430, 40],
  [170, 190], [245, 190], [320, 190], [395, 190], [470, 190], [545, 190],
  [55, 350], [130, 350], [205, 350], [280, 350], [355, 350], [430, 350],
  [170, 502], [245, 502], [320, 502], [395, 502], [207, 568], [282, 568], [357, 568],
  [55, 714], [130, 714], [205, 714], [280, 714], [355, 714],
]
const segs = PATH.slice(1).map((b, i) => {
  const a = PATH[i]
  return { a, b, len: Math.hypot(b[0] - a[0], b[1] - a[1]) }
})
export const PATH_LEN = segs.reduce((s, x) => s + x.len, 0)
export function pointAt(dist: number): [number, number] {
  for (const s of segs) {
    if (dist <= s.len) {
      const t = Math.max(0, dist) / s.len
      return [s.a[0] + (s.b[0] - s.a[0]) * t, s.a[1] + (s.b[1] - s.a[1]) * t]
    }
    dist -= s.len
  }
  return PATH[PATH.length - 1]
}
