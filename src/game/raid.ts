import { CARD_IDS, deckSize, type CardId } from './cards.ts'
import { ENEMIES, MAP_IDS, TOWERS, TOWER_IDS, fieldOf, inMaze, type EnemyId } from './content.ts'
import { seeded } from './daily.ts'
import { designCode, parseDesign } from './forge.ts'
import { createGame, rowNear, step, type Game } from './sim.ts'
import { BASE_LIVES, newSave, type Save, type Tower } from './state.ts'

/*
 * The other side of the wall. A link carries someone's defense and whoever opens it leads the horde: three
 * rounds, a purse of points for each, and three powers. There are no numbers from the career in the link:
 * the horde is measured against the defense, so what decides is where each tower stands and who is sent first.
 */
export const ROUNDS = 3
/** What each round adds to the purse. */
export const ROUND_POINTS = [60, 70, 80]
export const HUSH = 6
export const RAID_POWERS = {
  charge: { name: 'Embestida', desc: 'Todos corren por un instante' },
  ward: { name: 'Escudo', desc: 'Todos reciben 85% menos de daño durante 4 segundos' },
  hush: { name: 'Apagón', desc: `La fila más cercana a tu vanguardia se apaga ${HUSH} segundos` },
} as const
export type RaidPower = keyof typeof RAID_POWERS
export const RAID_POWER_IDS = Object.keys(RAID_POWERS) as RaidPower[]
export interface Squad {
  type: EnemyId
  /** Index of the road they take. */
  road: number
}
export interface Raid {
  code: string
  /** Life of the plainest enemy. */
  hp: number
  round: number
  points: number
  army: Squad[]
  used: RaidPower[]
  /** How far the last army got, from 0 to 1. */
  reach: number
}
const opening = (code: string, hp: number): Raid => ({ code, hp, round: 1, points: ROUND_POINTS[0], army: [], used: [], reach: 0 })

/** What each squad brings and costs, and how many a round takes: healers and bosses would win alone. One kind of each line is for hire in every raid. */
export const SQUADS: Partial<Record<EnemyId, { count: number; cost: number; max?: number }>> = {
  raider: { count: 6, cost: 10 }, wolf: { count: 9, cost: 10 }, riftling: { count: 6, cost: 10 },
  runner: { count: 6, cost: 10 }, bat: { count: 7, cost: 12 },
  brute: { count: 3, cost: 12 }, knight: { count: 3, cost: 12 }, golem: { count: 2, cost: 14 },
  aegis: { count: 3, cost: 12 }, stalker: { count: 3, cost: 12 }, wraith: { count: 4, cost: 12 }, pod: { count: 3, cost: 12 },
  shaman: { count: 1, cost: 10, max: 1 },
  ram: { count: 2, cost: 14 }, boss: { count: 1, cost: 30, max: 1 },
}
const LINES: EnemyId[][] = [['raider', 'wolf', 'riftling'], ['runner', 'bat'], ['brute', 'knight', 'golem'], ['aegis', 'stalker', 'wraith', 'pod'], ['shaman'], ['ram', 'boss']]
export function forHire(code: string): EnemyId[] {
  const rng = seeded(code)
  return LINES.map((line) => line[Math.floor(rng() * line.length)])
}
export const fits = (army: Squad[], type: EnemyId, points: number) =>
  costOf(army) + SQUADS[type]!.cost <= points && army.filter((x) => x.type === type).length < (SQUADS[type]!.max ?? Infinity)
export const costOf = (army: Squad[]) => army.reduce((n, { type }) => n + SQUADS[type]!.cost, 0)

// --- The link ---
// Everything goes by its place in these lists: new towers, cards and maps must be added at the end of theirs.
const b36 = (n: number, size: number) => n.toString(36).padStart(size, '0').slice(-size)
const MAX_LEVEL = 36 ** 2 - 1
/** Whether there is enough of a defense to send. */
export const canSend = (s: Save) => s.towers.length >= 5
export const raidCode = (s: Save) =>
  `1${MAP_IDS.indexOf(s.map)}${s.astral.estate ?? 0}.${s.cards.deck.filter((id) => id !== 'phoenix').map((id) => b36(CARD_IDS.indexOf(id), 2)).join('')}.` +
  s.towers.map((t) => b36(TOWER_IDS.indexOf(t.type), 1) + b36(t.slot, 2) + b36(Math.min(MAX_LEVEL, t.level), 2) + (t.branch ?? 2)).join('') +
  (s.forge.design && s.towers.some((t) => t.type === 'custom') ? `.${designCode(s.forge.design)}` : '') +
  (s.walls.built.length ? `.m${s.walls.built.map((b) => b.level + b.cells.map((i) => b36(i, 2)).join('')).join('')}` : '')
/** The defense in a link, on a save of its own, or null if there is anything wrong with it. */
export function parseRaid(code: unknown): Save | null {
  const [, map, estate, cards, towers, made, walls] = (typeof code === 'string' && /^1(\d)([0-3])\.((?:[\da-z]{2}){0,20})\.((?:[\da-z]{5}[012]){1,60})(?:\.(\d{3}))?(?:\.m((?:[1-5][\da-z]{8}){1,12}))?$/.exec(code)) || []
  if (!towers || !MAP_IDS[+map]) return null
  const s: Save = { ...newSave(), map: MAP_IDS[+map], astral: { estate: +estate, deck: 20 }, gold: 0, daily: 'raid', wave: 25, lives: BASE_LIVES, runBossMax: 9999, eventAt: 9999 }
  s.forge.design = made ? parseDesign(made) : null
  const { slots } = fieldOf(s)
  const deck = new Set((cards.match(/../g) ?? []).map((c): CardId | undefined => CARD_IDS[parseInt(c, 36)]).filter((id) => id !== undefined))
  s.cards.deck = [...deck].slice(0, deckSize(s))
  for (const t of towers.match(/.{6}/g)!) {
    const tower: Tower = { type: TOWER_IDS[parseInt(t[0], 36)], slot: parseInt(t.slice(1, 3), 36), level: Math.max(1, parseInt(t.slice(3, 5), 36)), branch: t[5] === '2' ? null : (+t[5] as 0 | 1), spent: 0 }
    if (!tower.type || (tower.type === 'custom' && !s.forge.design) || !slots.includes(tower.slot) || s.towers.some((x) => x.slot === tower.slot)) return null
    if (tower.branch !== null && !TOWERS[tower.type].branches[tower.branch]) tower.branch = null
    s.towers.push(tower)
  }
  const { map: here } = s
  if (walls && here === 'maze') {
    s.walls.built = walls.match(/.{9}/g)!.map((b) => ({ level: +b[0], cells: b.slice(1).match(/../g)!.map((c) => parseInt(c, 36)) }))
    const cells = s.walls.built.flatMap((b) => b.cells)
    if (new Set(cells).size < cells.length || cells.some((i) => !slots.includes(i) || !inMaze(i))) return null
  }
  return s
}

// --- The attack ---
export function newRaid(code: string): Save {
  const s = parseRaid(code)!
  return { ...s, raid: opening(code, measure(s, code)) }
}
/** The horde a careless player would send: a bit of everything, in the order it is listed. */
export function plainArmy(kinds: EnemyId[], points: number, roads: number): Squad[] {
  const army: Squad[] = []
  for (let i = 0, tried = 0; tried < kinds.length; i++) {
    const type = kinds[i % kinds.length]
    if (!fits(army, type, points)) tried++
    else [army[army.length], tried] = [{ type, road: army.length % roads }, 0]
  }
  return army
}
/** Fights a whole raid without a player and tells how much of the wall fell. */
export function rehearse(s: Save, code: string, hp: number, army: (points: number, round: number) => Squad[], act?: (g: Game) => void, enough = BASE_LIVES, rounds = ROUNDS) {
  const g = createGame({ ...structuredClone(s), raid: opening(code, hp) }, seeded(code))
  for (let t = 0; !g.over && t < 600 && g.save.lives > BASE_LIVES - enough && g.save.raid!.round <= rounds; t += 1 / 15) {
    if (!g.fighting) {
      const r = g.save.raid!
      r.army = army(r.points, r.round)
      if (!attack(g)) break
    }
    act?.(g)
    step(g, 1 / 15)
    g.fx.length = 0
  }
  return BASE_LIVES - Math.max(0, g.save.lives)
}
/** What a careless horde takes from the wall each round. The rest is up to the player. */
const PLAIN_TOLL = 3
/** And how much weaker the real horde is: sent without a plan it falls short, about one in three plans gets through. */
const HANDICAP = 0.65
/** A single body with the life of a whole squad outlasts any tower. */
export const RAID_BOSS_HP = 0.5
/** Life that makes the careless horde fall short by just that much. */
function measure(s: Save, code: string) {
  const kinds = forHire(code)
  const roads = fieldOf(s).roads.length
  let [low, high] = [0, 40]
  // One round is enough to know, and stopping at the answer keeps it short on a phone.
  for (let i = 0; i < 9; i++) {
    const mid = (low + high) / 2
    if (rehearse(s, code, 2 ** mid, (points) => plainArmy(kinds, points, roads), undefined, PLAIN_TOLL, 1) >= PLAIN_TOLL) high = mid
    else low = mid
  }
  return 2 ** high * HANDICAP
}
/** Sends the army of this round. */
export function attack(g: Game) {
  const r = g.save.raid
  if (!r || g.fighting || g.over || !r.army.length || costOf(r.army) > r.points) return false
  r.points -= costOf(r.army)
  Object.assign(r, { used: [], reach: 0 })
  // Each road has its own line, so sending half of them the other way is a real choice.
  const at = fieldOf(g.save).roads.map(() => 0.2)
  for (const { type, road } of r.army) {
    const { count } = SQUADS[type]!
    for (let i = 0; i < count; i++) {
      g.queue.push({ type, at: at[road], road })
      at[road] += Math.max(0.28, ENEMIES[type].radius / 24)
    }
    at[road] += 0.6
  }
  g.queue.sort((a, b) => a.at - b.at)
  Object.assign(g, { clock: 0, fighting: true, goldPerHp: 0 })
  g.fx.push({ k: 'bossWave' })
  return true
}
export const canUse = (g: Game, id: RaidPower) => !!g.save.raid && g.fighting && g.enemies.length > 0 && !g.save.raid.used.includes(id)
export function usePower(g: Game, id: RaidPower) {
  if (!canUse(g, id)) return false
  g.save.raid!.used.push(id)
  const [first] = g.enemies
  if (id === 'hush') g.hushed = { row: rowNear(g.save, first.x, first.y), left: HUSH }
  else for (const e of g.enemies) id === 'charge' ? (e.dash = 0.7) : (e.ward = 4)
  g.fx.push({ k: 'power', id, x: first.x, y: first.y, row: g.hushed.row })
  return true
}
/** Everyone fell or got through, and the wall still stands. */
export function endRound(g: Game) {
  const r = g.save.raid!
  g.fighting = false
  if (r.round >= ROUNDS) g.over = true
  else Object.assign(r, { round: r.round + 1, points: r.points + ROUND_POINTS[r.round], army: [], used: [] })
}
