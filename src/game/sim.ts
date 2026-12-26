import {
  FLOOD_SLOW, LEARN, NIGHT, ROCK, brokenBridge, isFlooded, isNight, ASTRAL, AUTO_NODES, AUTO_WAVE_AT, BRAM_MEND, BRANCH_LEVEL, CHALLENGES, ENEMIES, FUSE_LEVEL, FUSION_IDS, GRAFT_LEVEL, GUILD, H, HEROES, HERO_AURA, HERO_IDS, HERO_SPEED, MARA_RATE, METEOR_RADIUS, METEOR_SHARE, MASTERS, MASTERY_DMG, RISEN, ROOTS, SALVO, POWER_EVERY, POWER_WINDUP, RELICS, SEAL, SHARD_PRICE, SLOTS, SPELLS, SPELL_IDS, TOMAS_GOLD, TOWERS, TOWER_IDS, W, bossPower, enemyHp, fieldOf, fragmentsFor, masteryLevel, spentOn,
  lengthOf, nodeCost, pointAt, roadOf, seals, wayOn, waveGold, waveGroups, type Attack, type AstralId, type Block, type ChallengeId, type Element, type EnemyId, type Field, type GuildId, type HeroId, type MapId, type MasterId,
  type ModKey, type PowerId, type Road, type SealId, type SpellId, type TowerId,
} from './content.ts'
import {
  CARD_EVERY, FORMATIONS, GEMS, MAX_HAND, activeCards, deckSize, evolutionOf, CARDS, drawGem, drawManuals, drawOffer, gemsOn, passGem, playedCards, formation, formations, playHand, rowOf, rowSize, rowTypes, type CardId, type Formation, type GemId, type HandId, type Rule,
} from './cards.ts'
import { endingReady, narrative, type Decision, type DoctrineKey, type Effects, type Line } from '../data/narrative.ts'
import { FEATS, MISSION_SLOTS, dealMission, isReady, missionOf, newFeats, type MissionId } from './goals.ts'
import { DAILY_RAMP, DAILY_START, seeded } from './daily.ts'
import { EVENT_EVERY, EVENT_WAIT, dealsOf, drawEvent, eventOf, type Visit } from './events.ts'
import { SKINS, SKIN_IDS } from './skins.ts'
import { HORN_EVERY, PARTS, PART_GOLD, PART_HP, PART_IDS, PHASE_STEP, SHIELDED, TITAN_GOLD, isSiege, phaseOf, powerWave, siegeRules, titanHp, type PartId } from './siege.ts'
import { BEASTS, WEAK_DMG, beastOf, lookOf, lore, partsOf, type BeastId } from './bestiary.ts'
import { ELITE, STARTS, STOPS, stopOf, tripHp, waysOn } from './trip.ts'
import { debuts } from './guide.ts'
import { TOWN, rescued, work, type Shift, type TownId } from './town.ts'
import { explain, type Fall, type Leak } from './fall.ts'
import { wield } from './forge.ts'
import { RELAY_RAMP, LEG } from './relay.ts'
import { RAID_BOSS_HP, endRound } from './raid.ts'
import { BELL_EVERY, EMBER_RADIUS, GEAR, gainGear, worn } from './gear.ts'
import { SCARS, grudge, isDue, nemesisLife, nemesisName, powersOf, shelf, trophyName, type Nemesis } from './nemesis.ts'
import { CROWN, RANK, canBorrow, payment, reserved, type Loan } from './crown.ts'
import { WALL, dealPiece, footing, noWalls, pieceOf, spotFor, wallCost, wallSpent, type WallId } from './walls.ts'
export { spotFor }
import { TIDE, WORTH, type Haul } from './tide.ts'
import { SORTIE } from './sortie.ts'
import { EDICT, edictOf, nextEdict, ruling } from './edict.ts'
import { BASE_LIVES, START_GOLD, newCards, newRun, newSave, type Planned, type Run, type Save, type Tower } from './state.ts'

export interface Enemy {
  type: EnemyId
  wave: number
  hp: number
  maxHp: number
  armor: number
  gold: number
  /** Counted along its road; every road of a map ends at the same distance. */
  dist: number
  /** Index in the field, or a road of its own after the open field changed under its feet. */
  road: number | Road
  lane: number
  x: number
  y: number
  slow: number
  slowT: number
  bleed: number
  bleedT: number
  burn: number
  burnT: number
  /** Whose bleeding and burning they are. */
  bleedBy?: TowerId
  burnBy?: TowerId
  flash: number
  shield: number
  /** Seconds to the next jump. */
  blinkIn: number
  pushed: number
  /** Seconds left of the frost spell. */
  frozen: number
  /** Bosses only, in seconds: until the next power, winding it up (0 = not), and stopped, dashing or shielded after it. */
  powerIn: number
  windup: number
  stun: number
  dash: number
  ward: number
  /** Row a boss is about to switch off. */
  row: number
  /** Titans only: life left in each part, and seconds until the horn sounds again. */
  parts?: Record<PartId, number>
  hornIn?: number
  /** The one that beat this player before. */
  nemesis?: Nemesis
  /** Powers used so far. */
  turns?: number
  /** Element its armor is made against. */
  scale?: Element
  /** Seconds it spent slowed down. */
  held?: number
}
export interface Projectile {
  from: TowerId
  atk: Attack
  /** A spell: takes this fraction of max life instead of the attack's damage. */
  strike?: number
  target: Enemy | null
  x: number
  y: number
  sx: number
  sy: number
  tx: number
  ty: number
  t: number
  dur: number
}
export interface Golden {
  kind: 'meteor' | 'chest'
  x: number
  y: number
  vx: number
  vy: number
  ttl: number
}
export interface Hero {
  x: number
  y: number
  tx: number
  ty: number
  face: 1 | -1
  walking: boolean
  cool: number
  mendIn: number
  emberIn: number
  bellIn: number
}
export type BuffId = 'dmg' | 'gold' | 'haste'
export type Fx =
  | { k: 'hit'; x: number; y: number; dmg: number; crit: boolean; el: Element }
  | { k: 'boom'; x: number; y: number; r: number; el: Element }
  | { k: 'beam' | 'chain'; pts: [number, number][]; el: Element }
  | { k: 'aura'; x: number; y: number; r: number; el: Element }
  | { k: 'shot'; type: TowerId; slot: number }
  | { k: 'die'; x: number; y: number; color: string; boss: boolean; gold: number }
  | { k: 'text'; x: number; y: number; text: string; color: string }
  | { k: 'build' | 'blink'; x: number; y: number }
  | { k: 'cast'; id: SpellId; row: number }
  | { k: 'power'; id: PowerId; x: number; y: number; row: number }
  | { k: 'fuse'; from: number; slot: number; name: string }
  | { k: 'combo'; row: number; name: string; power: number }
  | { k: 'windup' | 'leak' | 'breach' | 'wave' | 'bossWave' | 'golden' | 'prestige' }

/** The run that just ended. */
/** What a postcard shows of a run. */
export type Shot = Pick<Save, 'map' | 'sketch' | 'astral' | 'towers' | 'skins' | 'storyFlags' | 'wave' | 'walls'> & { deck: CardId[] }
export const shotOf = ({ map, sketch, astral, towers, skins, storyFlags, wave, walls, cards }: Save): Shot => ({ map, sketch, astral, towers, skins, storyFlags, wave, walls, deck: cards.deck })
export interface Summary extends Run {
  shot: Shot
  master: MasterId | null
  map: MapId
  challenge: ChallengeId | null
  wave: number
  gain: number
  skin: string | null
}
export interface Game {
  save: Save
  enemies: Enemy[]
  shots: Projectile[]
  queue: { type: EnemyId; at: number; road: number }[]
  goldPerHp: number
  clock: number
  fighting: boolean
  /** The wall lost points since the last clear. */
  hurt: boolean
  /** Seconds until the next wave starts by itself; frozen until the first tower exists. */
  timer: number
  cooldown: number[]
  aim: number[]
  buffs: Record<BuffId, number>
  /** Seconds until each spell is ready. */
  spellIn: Record<SpellId, number>
  /** The row under the fury spell. */
  fury: { row: number; left: number }
  /** Seconds until the cliffs drop another rock. */
  rockIn: number
  /** The row a boss switched off. */
  hushed: { row: number; left: number }
  golden: Golden[]
  goldenIn: number
  autoIn: number
  rateIn: number
  rateAcc: number
  fx: Fx[]
  dialogue: Line[]
  decision: Decision | null
  ending: string | null
  summary: Summary | null
  /** Who got through lately, and what brought the wall down the last time. */
  leaks: Leak[]
  fall: Fall | null
  /** Plots already looked at for a better shape against this armor. */
  weighed: Set<number>
  /** The daily run ended. */
  over: boolean
  /** Where each member of the squad stands, in its order. */
  heroes: Hero[]
  /** Spells about to repeat themselves. */
  echoes: { id: SpellId; x: number; y: number; in: number }[]
  /** The part of the titan everyone aims at; null is the body. */
  focus: PartId | null
  /** Fire left on the ground by a hero with a torch. */
  embers: { x: number; y: number; left: number; burn: number }[]
  /** Shells of a salvo still to fall. */
  salvo: { left: number; in: number; power: number }
  roots: { x: number; y: number; left: number } | null
  /** The last ones to fall, for whoever can raise them. */
  fallen: { type: EnemyId; hp: number }[]
  /** Raised: they walk the road backwards and trade blows with whoever they meet. */
  allies: Enemy[]
  /** The field the enemies are walking on. */
  field: Field
  toasts: { id: number; text: string; until: number }[]
  rng: () => number
}

export const WAVE_PAUSE = 12
const SPEED = 62
const STATUS_TIME = 3

/** A hero waits by the castle until sent somewhere. */
const atGate = (s: Save): Hero[] => [80, 130].map((back) => standing(s, back))
function standing(s: Save, back: number): Hero {
  const field = fieldOf(s)
  const [x, y] = pointAt(field, field.len - back)
  return { x, y, tx: x, ty: y, face: -1, walking: false, cool: 0, mendIn: BRAM_MEND, emberIn: 0, bellIn: 0 }
}
export function createGame(save: Save = newSave(), rng: () => number = Math.random): Game {
  wield(save.forge.design)
  const g: Game = {
    save, enemies: [], shots: [], queue: [], goldPerHp: 0, clock: 0, fighting: false, hurt: false, timer: WAVE_PAUSE,
    cooldown: SLOTS.map(() => 0), aim: SLOTS.map(() => 0), buffs: { dmg: 0, gold: 0, haste: 0 }, golden: [],
    spellIn: { meteor: 0, frost: 0, fury: 0, salvo: 0, roots: 0, raise: 0 }, fury: { row: -1, left: 0 }, rockIn: ROCK.every, hushed: { row: -1, left: 0 },
    goldenIn: 50, autoIn: 0, rateIn: 5, rateAcc: 0, fx: [], dialogue: [], decision: null, ending: null, summary: null, leaks: [], fall: null, weighed: new Set(), over: false, toasts: [], rng, heroes: atGate(save), echoes: [], focus: null, embers: [], salvo: { left: 0, in: 0, power: 1 }, roots: null, fallen: [], allies: [], field: fieldOf(save),
  }
  checkDecisions(g)
  return g
}

// --- Modifiers ---
export type Mods = Record<ModKey, number> & {
  save: Save
  /** Active deck, mirrors resolved. */
  cards: CardId[]
  rows: Formation[]
  rules: Partial<Record<Rule, number>>
  /** Attack speed bonus per row, from banners. The best one counts. */
  rally: Record<number, number>
}
const MULT_KEYS: ModKey[] = ['dmg', 'rate', 'range', 'gold', 'boss', 'fragments', 'status']

export function getMods(g: Pick<Game, 'save' | 'buffs'> & Partial<Pick<Game, 'fury'>>): Mods {
  const s = g.save
  const geometry = 1 + astral(s, 'geometry')
  const m: Mods = {
    dmg: 1, rate: 1, range: 1, gold: 1, boss: 1, fragments: 1, status: 1, crit: 0, critDmg: 0, lives: 0, offline: 0, startGold: 0, discount: 0,
    save: s, cards: activeCards(s.cards.deck), rows: formations(s).map((r) => ({ ...r, power: 1 + (r.power - 1) * geometry + studied(s, r.id) })), rules: {}, rally: {},
  }
  const edict = ruling(s)
  if (edict === 'low') m.rows = m.rows.map((r) => (r.id === 'pair' || r.id === 'twoPair' || r.id === 'three' ? { id: null, name: '', power: 1 } : r))
  if (edict === 'top') {
    const top = Math.max(...m.rows.map((r) => r.power))
    const at = m.rows.findIndex((r) => r.power === top)
    m.rows = m.rows.map((r, i) => (i === at ? { id: null, name: '', power: 1 } : r))
  }
  if (edict === 'fog') m.range *= EDICT.range
  const add = (mod: ModKey, v: number) => {
    if (MULT_KEYS.includes(mod)) m[mod] *= 1 + v
    else m[mod] += v
  }
  for (const n of GUILD) if (n.mod) add(n.mod, n.per * (s.guild[n.id] ?? 0))
  for (const n of ASTRAL) if (n.mod) add(n.mod, n.per * (s.astral[n.id] ?? 0))
  for (const n of SEAL) if (n.mod) add(n.mod, n.per * (s.seal[n.id] ?? 0))
  for (const n of TOWN) if (n.mod) add(n.mod, n.per * (s.town[n.id] ?? 0))
  for (const r of RELICS) add(r.mod, r.per * (s.relics[r.id] ?? 0))
  for (const t of shelf(s)) add(SCARS[t.scar].mod, SCARS[t.scar].per)
  for (const fx of chosenEffects(s)) {
    m.dmg *= fx.damageMult ?? 1
    m.gold *= fx.goldMult ?? 1
    m.rate *= fx.rateMult ?? 1
    m.fragments *= fx.astralBonus ?? 1
    m.lives += fx.livesBonus ?? 0
  }
  m.dmg *= 1 + s.ngPlus * 0.5
  m.gold *= 1 + s.ngPlus * 0.5
  if (isNight(s)) {
    m.range *= NIGHT.range
    m.gold *= NIGHT.gold
  }
  if (s.master === 'druid') m.status *= 1.3
  if (g.buffs.dmg > 0) m.dmg *= 2
  if (g.buffs.gold > 0) m.gold *= 2
  if (g.buffs.haste > 0) m.rate *= 1.5
  m.gold *= 1.25 ** gemsOn(s, 'amber')
  for (const id of playedCards(s)) CARDS[id].mods?.(m)
  m.lives += 6 * gemsOn(s, 'emerald')
  for (const t of s.towers) {
    const { rally } = baseAttack(t, s)
    if (rally) m.rally[rowOf(t.slot)] = Math.max(m.rally[rowOf(t.slot)] ?? 0, rally + 0.25 * (m.rules.bard ?? 0))
  }
  if (g.fury && g.fury.left > 0) m.rally[g.fury.row] = 2 * (1 + (m.rally[g.fury.row] ?? 0)) - 1
  return m
}
/** What the manuals of this run add to a formation. */
export const studied = (s: Save, id: HandId | null) => (id ? (s.cards.hands[id] ?? 0) * FORMATIONS[id].up : 0)
/** Total an astral upgrade gives, for those that don't act through a modifier. */
const astral = (s: Save, id: AstralId) => (s.astral[id] ?? 0) * ASTRAL.find((n) => n.id === id)!.per
const sealOf = (s: Save, id: SealId) => (s.seal[id] ?? 0) * SEAL.find((n) => n.id === id)!.per
const chosenEffects = (s: Save): Effects[] =>
  narrative.decisions.flatMap((d) => d.options.filter((o) => s.decisions[d.id] === o.id).map((o) => o.effects))

export const maxLives = (m: Mods) => (m.save.raid ? BASE_LIVES : m.save.challenge === 'paper' ? 5 : Math.max(5, BASE_LIVES + m.lives))

// --- Towers ---
export const unlockedWave = (s: Save) => Math.max(s.wave, s.maxWaveEver + 1)
export const isUnlocked = (s: Save, type: TowerId) => !TOWERS[type].fusion && (type !== 'custom' || !!s.forge.design) && unlockedWave(s) >= TOWERS[type].unlockWave
export const towerAt = (s: Save, slot: number) => s.towers.find((t) => t.slot === slot)

export const buildCost = (s: Save, type: TowerId, m: Mods) =>
  Math.ceil(TOWERS[type].cost * Math.pow(1.32, s.towers.filter((t) => t.type === type).length) * (1 - m.discount))
const stepCost = (type: TowerId, level: number, m: Mods) => Math.ceil(TOWERS[type].cost * 0.3 * Math.pow(1.12, level - 1) * (1 - m.discount))

/** Cost of `count` levels; count = Infinity buys as many as `budget` allows. */
export function upgradePlan(t: Tower, m: Mods, count: number, budget: number) {
  let cost = 0
  let levels = 0
  while (levels < count && levels < 1000) {
    const next = stepCost(t.type, t.level + levels, m)
    if (count === Infinity && cost + next > budget) break
    cost += next
    levels++
  }
  return levels ? { cost, levels } : { cost: stepCost(t.type, t.level, m), levels: 1 }
}
export const levelFactor = (level: number) => (1 + 0.12 * (level - 1)) * Math.pow(1.6, Math.floor(level / 10))

/** The specialization a tower didn't take, once it can use it too. */
const graftOf = (t: Tower, s: Save) => (s.seal.graft && t.branch !== null && t.level >= GRAFT_LEVEL ? TOWERS[t.type].branches[1 - t.branch] : undefined)
const branchOf = (t: Tower) => (t.branch === null ? undefined : TOWERS[t.type].branches[t.branch])
const baseAttack = (t: Tower, s: Save): Attack => ({ ...TOWERS[t.type].attack, ...graftOf(t, s)?.set, ...branchOf(t)?.set })
export function towerStats(t: Tower, m: Mods): Attack {
  const b = branchOf(t)
  const a = baseAttack(t, m.save)
  const graft = graftOf(t, m.save)?.mult
  if (graft) for (const k of ['dmg', 'rate', 'range'] as const) a[k] *= Math.max(1, graft[k] ?? 1)
  a.dmg *= (b?.mult?.dmg ?? 1) * levelFactor(t.level) * m.dmg * (1 + MASTERY_DMG * masteryLevel(m.save.mastery[t.type]))
  a.rate *= (b?.mult?.rate ?? 1) * m.rate * (1 + (m.rally[rowOf(t.slot)] ?? 0))
  a.range *= (b?.mult?.range ?? 1) * m.range
  a.crit = ruling(m.save) === 'dull' ? 0 : Math.min(1, a.crit + m.crit)
  if (m.save.master === 'gunner') a.splash *= 1.3
  if (m.save.walls.built.length) a.dmg *= 1 + footing(m.save, t.slot)
  a.dmg *= playHand(a, t, m) * (m.save.challenge === 'fire' && a.element !== 'fire' ? 0.5 : 1)
  return a
}

function pay(g: Game, cost: number) {
  if (g.save.gold < cost) return false
  g.save.gold -= cost
  return true
}
/** Runs a change on a plot and celebrates if its row got a better formation. */
function reforming(g: Game, slot: number, change: () => void) {
  const row = rowOf(slot)
  const now = () => formation(rowTypes(g.save, row), rowSize(g.save, row))
  const before = now().power
  change()
  if (now().power <= before) return
  const { name } = now()
  const { power } = getMods(g).rows[row]
  if (power > 1) emit(g, { k: 'combo', row, name, power })
  say(g, 'first_formation')
}
export const startLevel = (s: Save) => 1 + astral(s, 'foundations')
function place(g: Game, slot: number, type: TowerId, cost: number, standIn = false) {
  g.save.towers.push({ type, slot, level: startLevel(g.save), branch: null, spent: cost, ...(standIn && { standIn }) })
  g.cooldown[slot] = 0
  buildFx(g, slot)
}
const buildFx = (g: Game, slot: number) => emit(g, { k: 'build', x: SLOTS[slot][0], y: SLOTS[slot][1] })

export const SEALED = 'Ahí taparías el único paso: deja un hueco en otro lado.'
export function build(g: Game, slot: number, type: TowerId) {
  const cost = buildCost(g.save, type, getMods(g))
  if (!fieldOf(g.save).slots.includes(slot) || towerAt(g.save, slot) || !isUnlocked(g.save, type)) return false
  if (seals(g.save, slot)) return toast(g, SEALED), false
  if (!pay(g, cost)) return false
  reforming(g, slot, () => place(g, slot, type, cost))
  return true
}
// --- Walls of the open field ---
export function placeWall(g: Game, piece: WallId, turns: number, slot: number) {
  const { hand, built } = g.save.walls
  if (g.save.map !== 'maze' || !hand.includes(piece)) return false
  const { cells, no } = spotFor(g.save, piece, turns, slot)
  if (no) return false
  hand.splice(hand.indexOf(piece), 1)
  built.push({ cells, level: 1 })
  for (const i of cells) buildFx(g, i)
  return true
}
export function raiseWall(g: Game, b: Block) {
  if (b.level >= WALL.max || !pay(g, wallCost(b.level))) return false
  b.level++
  for (const i of b.cells) buildFx(g, i)
  return true
}
/** Back to the hand, for the way to go elsewhere. The towers on it stay, as walls of their own. */
export function takeWall(g: Game, b: Block) {
  const { walls } = g.save
  if (walls.hand.length >= WALL.hand || g.save.challenge === 'keep') return false
  walls.built = walls.built.filter((x) => x !== b)
  walls.hand.push(pieceOf(b.cells))
  g.save.gold += Math.floor(wallSpent(b.level) * 0.7)
  return true
}
export function upgrade(g: Game, slot: number, count: number) {
  const t = towerAt(g.save, slot)
  if (!t) return false
  const plan = upgradePlan(t, getMods(g), count, g.save.gold)
  if (!pay(g, plan.cost)) return false
  t.level += plan.levels
  g.save.stats.upgrades += plan.levels
  t.spent += plan.cost
  buildFx(g, slot)
  return true
}
export function chooseBranch(g: Game, slot: number, branch: 0 | 1) {
  const t = towerAt(g.save, slot)
  if (!t || t.branch !== null || t.level < BRANCH_LEVEL || !TOWERS[t.type].branches[branch]) return false
  t.branch = branch
  buildFx(g, slot)
  return true
}
export const sellValue = (t: Tower) => Math.floor(t.spent * 0.7)
export function sell(g: Game, slot: number) {
  const t = towerAt(g.save, slot)
  if (!t || g.save.challenge === 'keep') return false
  g.save.gold += sellValue(t)
  g.save.towers = g.save.towers.filter((x) => x !== t)
  // Otherwise the plan would buy it back on the spot.
  if (g.save.auto.build && activePlan(g.save).some((p) => p.slot === slot)) {
    g.save.auto.build = false
    toast(g, 'Vendiste una torre del plano: la construcción automática queda en pausa.')
  }
  return true
}

// --- Plans ---
export const planSlots = (s: Save) => astral(s, 'blueprint')
/** What a plan says about the map of this run. */
export const planHere = (s: Save, plan: Planned[]) => plan.filter((p) => fieldOf(s).slots.includes(p.slot))
const activePlan = (s: Save): Planned[] => (s.plan < planSlots(s) ? planHere(s, s.plans[s.plan]) : [])
const boardOf = (s: Save): Planned[] => s.towers.filter((t) => !isStandIn(t)).map((t) => ({ type: (t.was ?? t).type, slot: t.slot, branch: (t.was ?? t).branch }))
/** Stores the current defense, or the one from the last ascension, as plan `i`. */
export function savePlan(g: Game, i: number, last = false) {
  const plan = last ? planHere(g.save, g.save.lastBoard) : boardOf(g.save)
  if (i >= planSlots(g.save) || !plan.length) return false
  const old = g.save.plans[i]
  const here = planHere(g.save, old)
  // What it knows about the other maps stays.
  g.save.plans[i] = [...old.filter((p) => !here.includes(p)), ...plan]
  return true
}
const STAND_IN = 'archer'
export const isStandIn = (t: Tower) => !!t.standIn && t.type === STAND_IN
/** The real tower a stand-in is keeping the place for. */
export const standsFor = (s: Save, t: Tower) => (isStandIn(t) ? activePlan(s).find((p) => p.slot === t.slot)?.type : undefined)
/** Plots of the active plan still without their tower, cheapest first. Plots where the player built something else are theirs. */
export function planMissing(s: Save, m: Mods) {
  return activePlan(s)
    .filter((p) => {
      const t = towerAt(s, p.slot)
      return (isUnlocked(s, p.type) || s.fused.includes(p.type)) && !seals(s, p.slot) && (!t || (isStandIn(t) && p.type !== STAND_IN))
    })
    .map((p) => ({ ...p, old: towerAt(s, p.slot), cost: buildCost(s, p.type, m) }))
    .sort((a, b) => a.cost - b.cost)
}
/** One step of the active plan. Returns true while it saves up for a tower that is almost affordable. */
function autoBuild(g: Game, m: Mods) {
  const s = g.save
  for (const p of activePlan(s)) if (p.branch !== null && towerAt(s, p.slot)?.type === p.type) chooseBranch(g, p.slot, p.branch)
  const missing = planMissing(s, m)
  const next = missing[0]
  if (!next) return false
  const refund = next.old ? sellValue(next.old) : 0
  const spare = s.gold - reserved(s, m)
  if (spare + refund >= next.cost) {
    s.towers = s.towers.filter((t) => t !== next.old)
    s.gold += refund - next.cost
    place(g, next.slot, next.type, next.cost)
    return false
  }
  // Archers hold the empty plots while they are cheap next to what is coming.
  const free = missing.find((p) => !p.old)
  const cost = buildCost(s, STAND_IN, m)
  if (free && cost * 3 < next.cost && cost <= spare && pay(g, cost)) place(g, free.slot, STAND_IN, cost, true)
  return next.cost - refund <= spare + s.goldRate * 45
}
/** Rough damage per second against a crowd: how the game compares towers. */
export const punch = (a: Attack) =>
  a.dmg * a.rate * (1 + a.crit) * (1 + a.bleed + a.burn) * (a.range / 150) *
  (a.kind === 'aura' ? 3 : a.splash ? 1 + a.splash / 30 : Math.min(a.targets, 4) + a.jumps * 0.6)

// --- Adapting: the plan answers the armor the horde learned ---
/** Gold that a tower of that level is worth, free levels included, and the level that gold buys in another kind. */
const worthOf = (type: TowerId, level: number) => TOWERS[type].cost * (1 + (0.3 * (1.12 ** (level - 1) - 1)) / 0.12)
const levelFor = (type: TowerId, worth: number) => 1 + Math.floor(Math.log(1 + ((worth / TOWERS[type].cost - 1) * 0.12) / 0.3) / Math.log(1.12) + 1e-6)
/** Towers there for their row or for the gold keep their shape: damage is not what they are for. The ones that melt armor stay too. */
const helps = (type: TowerId) => TOWERS[type].attack.rally > 0 || TOWERS[type].attack.bounty > 0
const hitsMany = (a: Attack) => a.kind === 'aura' || a.splash > 0 || a.jumps > 0
/** What the horde wears on average from wave 20 on. */
const COMMON_ARMOR = 0.35
/** Towers of the plan that use the element the horde resists become, for as long as it wears that armor, the kind
 *  that does the most with the same gold. Afterwards they go back, with whatever was spent on them meanwhile. */
function adapt(g: Game) {
  const s = g.save
  const foe = scaled(s, s.wave) && s.auto.adapt && s.auto.build ? s.scales!.element : null
  if (!foe) {
    g.weighed.clear()
    for (const t of s.towers) {
      if (!t.was) continue
      const { type, branch, level, spent } = t.was
      Object.assign(t, { type, branch, level: Math.max(level, levelFor(type, worthOf(type, level) + t.spent - spent)), was: undefined })
      buildFx(g, t.slot)
    }
    return
  }
  const plan = activePlan(s)
  const weak = s.towers.filter((t) => !t.was && !g.weighed.has(t.slot) && !helps(t.type) && !TOWERS[t.type].attack.corrode && baseAttack(t, s).element === foe && plan.some((p) => p.slot === t.slot && p.type === t.type))
  if (!weak.length) return
  const walk = fieldOf(s).roads.flatMap((_, r) => Array.from({ length: Math.floor(fieldOf(s).len / 20) }, (_, i) => pointAt(fieldOf(s), i * 20, r)))
  /** What it does from its plot: how much of the road it covers and what common armor stops count, not only its numbers. */
  const effect = ({ slot }: Tower, a: Attack) => {
    const [x, y] = SLOTS[slot]
    return punch({ ...a, range: 150 }) * walk.filter((p) => Math.hypot(p[0] - x, p[1] - y) <= a.range).length * (a.element === 'arcane' ? 1 : 1 - COMMON_ARMOR * (1 - a.pierce))
  }
  // A few at a time: comparing every shape of every tower at once would freeze a phone.
  for (const t of weak.slice(0, 3)) {
    g.weighed.add(t.slot)
    const { type, branch, level, spent } = t
    const mates = s.towers.filter((x) => rowOf(x.slot) === rowOf(t.slot))
    /** What its row does to the horde. `loss` is what the armor lets through from this tower. */
    const strength = (loss = LEARN.dmg) => {
      const m = getMods(g)
      return mates.reduce((n, x) => {
        const a = towerStats(x, m)
        return n + effect(x, a) * (a.element !== foe ? 1 : x === t ? loss : LEARN.dmg)
      }, 0)
    }
    const whole = strength(1)
    const many = hitsMany(baseAttack(t, s))
    let best = { type, branch, level, v: strength() * 1.1 }
    const worth = worthOf(type, level)
    for (const to of TOWER_IDS) {
      if (to === type || helps(to) || worth < TOWERS[to].cost || !(isUnlocked(s, to) || s.fused.includes(to))) continue
      const at = levelFor(to, worth)
      const branches = at >= BRANCH_LEVEL && TOWERS[to].branches.length ? ([0, 1] as const) : ([null] as const)
      for (const b of branches) {
        Object.assign(t, { type: to, branch: b, level: at })
        // Whoever hits the crowd is not traded for one that hits them one by one.
        const v = baseAttack(t, s).element === foe || (many && !hitsMany(baseAttack(t, s))) ? 0 : strength()
        if (v > best.v) best = { type: to, branch: b, level: at, v }
      }
    }
    Object.assign(t, { type: best.type, branch: best.branch, level: best.level })
    if (best.type === type) continue
    // It dodges the armor, but never ends up stronger than it was before it.
    let [low, high] = [1, best.v > whole ? best.level : 1]
    while (low < high) {
      t.level = Math.ceil((low + high) / 2)
      if (strength() > whole) high = t.level - 1
      else low = t.level
    }
    if (best.v > whole) t.level = low
    if (!s.towers.some((x) => x.was)) toast(g, 'La horda trae armadura nueva: tu plano cambia de torres para esquivarla.')
    t.was = { type, branch, level, spent }
    g.cooldown[t.slot] = 0
    buildFx(g, t.slot)
  }
}
function autoGuild(g: Game, m: Mods) {
  const s = g.save
  const next = GUILD.filter((n) => (s.guild[n.id] ?? 0) < n.max && (!n.needs || (s.guild[n.needs[0]] ?? 0) >= n.needs[1]))
    .map((n) => ({ id: n.id, cost: nodeCost(n, s.guild[n.id] ?? 0) }))
    .sort((a, b) => a.cost - b.cost)[0]
  if (next && next.cost <= (s.gold - reserved(s, m)) * 0.4) buyGuild(g, next.id)
}

/** What fusing or mutating gives back of the gold already spent. */
export const reinvestRate = (s: Save) => 1.25 + astral(s, 'alloy')
/** Becoming another tower reinvests what was spent: it covers the new one first, the rest turns into levels. */
function reinvest(s: Save, to: TowerId, spent: number, m: Mods) {
  let credit = spent * reinvestRate(s) - buildCost(s, to, m)
  const pays = Math.max(0, Math.ceil(-credit))
  let level = 1
  while (credit >= stepCost(to, level, m)) credit -= stepCost(to, level++, m)
  return { to, pays, level }
}
export function mutationPlan(s: Save, t: Tower, m: Mods) {
  const to = TOWERS[t.type].mutatesTo
  return to && isUnlocked(s, to) ? reinvest(s, to, t.spent, m) : null
}
/** Every recipe that uses this tower. `partner` is the best match on the map, if there is one. */
export function fusionPlans(s: Save, t: Tower, m: Mods) {
  return FUSION_IDS.flatMap((to) => {
    const pair = TOWERS[to].fusion!
    if (!pair.includes(t.type)) return []
    const needs = pair[0] === t.type ? pair[1] : pair[0]
    const partner = s.towers.filter((x) => x.type === needs && x !== t && x.level >= FUSE_LEVEL).sort((a, b) => b.level - a.level)[0]
    const ready = partner && t.level >= FUSE_LEVEL
    return [{ needs, partner, ready: !!ready, ...reinvest(s, to, t.spent + (partner?.spent ?? 0), m) }]
  })
}
/** Merges the partner into this plot and frees the other one. */
export function fuse(g: Game, slot: number, to: TowerId) {
  const s = g.save
  const t = towerAt(s, slot)
  const plan = t && fusionPlans(s, t, getMods(g)).find((p) => p.to === to)
  if (!t || !plan?.ready || !pay(g, plan.pays)) return false
  const from = plan.partner.slot
  reforming(g, slot, () => {
    s.towers = s.towers.filter((x) => x !== plan.partner)
    Object.assign(t, { type: to, level: plan.level, branch: null, spent: t.spent + plan.partner.spent + plan.pays, was: undefined })
  })
  if (!s.fused.includes(to)) s.fused.push(to)
  s.stats.fusions++
  emit(g, { k: 'fuse', from, slot, name: TOWERS[to].name })
  buildFx(g, slot)
  return true
}
export function mutate(g: Game, slot: number) {
  const t = towerAt(g.save, slot)
  const plan = t && mutationPlan(g.save, t, getMods(g))
  if (!t || !plan || !pay(g, plan.pays)) return false
  reforming(g, slot, () => Object.assign(t, { type: plan.to, level: plan.level, branch: null, spent: t.spent + plan.pays, was: undefined }))
  emit(g, { k: 'boom', x: SLOTS[slot][0], y: SLOTS[slot][1], r: 60, el: 'arcane' })
  buildFx(g, slot)
  return true
}

// --- Deck ---
/** Draws the three cards of the next pending choice, if it isn't on the table yet. */
/** Luck that is the same for everybody in a daily run. */
const luck = (g: Game, what: string) => (g.save.daily ? seeded(`${g.save.daily} ${what}`) : g.rng)
const deal = (g: Game) => (g.save.cards.offer = drawOffer(g.save, luck(g, `cards ${g.save.run.draws++}`)))
export function openOffer(g: Game) {
  const c = g.save.cards
  if (c.pending && !c.offer.length) deal(g)
  if (c.offer.length && !c.manuals.length) c.manuals = drawManuals(luck(g, `manuals ${g.save.run.draws}`))
  if (c.offer.some((id) => CARDS[id].rarity === 'curse')) say(g, 'first_curse')
  return c.offer.length > 0
}
function closeOffer(g: Game) {
  Object.assign(g.save.cards, { offer: [], manuals: [], rerolls: 0, pending: Math.max(0, g.save.cards.pending - 1) })
}
/** Takes an offered card into a free space, or in place of `out` when the deck is full. */
export function takeCard(g: Game, id: CardId, out?: CardId) {
  const c = g.save.cards
  const at = out ? c.deck.indexOf(out) : c.deck.length
  if (!c.offer.includes(id) || at < 0 || at >= deckSize(g.save) || (out && g.save.challenge === 'keep')) return false
  mending(g, () => {
    c.deck[at] = id
    if (out) passGem(g.save, out, id)
  })
  g.save.stats.cards++
  closeOffer(g)
  emit(g, { k: 'golden' })
  return true
}
/** Whatever makes the wall taller fills the part it adds. */
function mending(g: Game, change: () => void) {
  const before = maxLives(getMods(g))
  change()
  const max = maxLives(getMods(g))
  g.save.lives = Math.min(g.save.lives + Math.max(0, max - before), max)
}
/** Studies a formation instead of taking a card. */
export function study(g: Game, id: HandId) {
  const c = g.save.cards
  if (!c.manuals.includes(id) || (c.hands[id] ?? 0) >= MAX_HAND) return false
  c.hands[id] = (c.hands[id] ?? 0) + 1
  closeOffer(g)
  emit(g, { k: 'golden' })
  return true
}
/** Whether that card can take that gem: without its onyx, the deck may not fit. */
export const canSet = (s: Save, id: CardId, gem: GemId) => s.cards.loose.includes(gem) && s.cards.gems[id] !== gem && (s.cards.gems[id] !== 'onyx' || s.cards.deck.length < deckSize(s))
/** Puts a loose gem on a card. The one it had is loose again. */
export function setGem(g: Game, id: CardId, gem: GemId) {
  const { deck, gems, loose } = g.save.cards
  if (!deck.includes(id) || !canSet(g.save, id, gem)) return false
  mending(g, () => {
    loose.splice(loose.indexOf(gem), 1)
    if (gems[id]) loose.push(gems[id])
    gems[id] = gem
  })
  emit(g, { k: 'golden' })
  return true
}
function foundGem(g: Game, what: string) {
  if (g.save.challenge === 'bare') return
  const gem = drawGem(luck(g, `gem ${what}`))
  g.save.cards.loose.push(gem)
  toast(g, `Engaste: ${GEMS[gem].name}. ${GEMS[gem].desc}. Ponlo en una carta de tu mazo`)
}
export const rerollCost = (s: Save) => Math.ceil(waveGold(s.wave) * 0.6 * 2 ** s.cards.rerolls)
export function rerollOffer(g: Game) {
  if (!g.save.cards.offer.length || !pay(g, rerollCost(g.save))) return false
  g.save.cards.rerolls++
  deal(g)
  return true
}
export const skipGold = (g: Game) => Math.ceil(waveGold(g.save.wave) * 2 * getMods(g).gold)
export function skipOffer(g: Game) {
  if (!g.save.cards.offer.length) return false
  earn(g, skipGold(g))
  closeOffer(g)
  return true
}
export function dropCard(g: Game, id: CardId) {
  if (g.save.challenge !== 'keep') removeCard(g, id)
}
/** Turns the cards that found their tower into something better, in the same place of the deck. */
function evolve(g: Game) {
  const { cards: { deck }, towers, recipes } = g.save
  for (const [i, id] of deck.entries()) {
    const to = evolutionOf(id)
    if (!to || deck.includes(to)) continue
    const { tower, level } = CARDS[to].from!
    const t = towers.find((x) => x.type === tower && x.level >= level)
    if (!t) continue
    mending(g, () => {
      deck[i] = to
      passGem(g.save, id, to)
    })
    if (!recipes.includes(to)) recipes.push(to)
    emit(g, { k: 'fuse', from: t.slot, slot: t.slot, name: CARDS[to].name })
    toast(g, `${CARDS[id].name} evolucionó: ${CARDS[to].name}. ${CARDS[to].desc}`)
    say(g, 'first_evolution')
  }
}
function removeCard(g: Game, id: CardId) {
  const { cards } = g.save
  cards.deck = cards.deck.filter((x) => x !== id)
  if (cards.gems[id]) cards.loose.push(cards.gems[id])
  delete cards.gems[id]
}
/** Swaps a card with its neighbour: the deck plays left to right. */
export function moveCard(g: Game, id: CardId, by: 1 | -1) {
  const { deck } = g.save.cards
  const i = deck.indexOf(id)
  if (i < 0 || !deck[i + by]) return false
  ;[deck[i], deck[i + by]] = [deck[i + by], deck[i]]
  return true
}

// --- Trees ---
export function buyGuild(g: Game, id: GuildId) {
  const n = GUILD.find((n) => n.id === id)!
  const level = g.save.guild[id] ?? 0
  if (level >= n.max || (n.needs && (g.save.guild[n.needs[0]] ?? 0) < n.needs[1]) || !pay(g, nodeCost(n, level))) return false
  g.save.guild[id] = level + 1
  if (n.mod === 'lives') g.save.lives = Math.min(g.save.lives + n.per, maxLives(getMods(g)))
  return true
}
export function buyTown(g: Game, id: TownId) {
  const s = g.save
  const n = TOWN.find((x) => x.id === id)!
  const level = s.town[id] ?? 0
  const cost = nodeCost(n, level)
  if (s.daily || level >= n.max || s.folk < cost) return false
  s.folk -= cost
  s.town[id] = level + 1
  if (n.mod === 'lives') s.lives = Math.min(s.lives + n.per, maxLives(getMods(g)))
  return true
}
export function buyAstral(g: Game, id: AstralId) {
  const n = ASTRAL.find((n) => n.id === id)!
  const level = g.save.astral[id] ?? 0
  const cost = nodeCost(n, level)
  if (level >= n.max || (n.needs && (g.save.astral[n.needs[0]] ?? 0) < n.needs[1]) || g.save.fragments < cost) return false
  g.save.fragments -= cost
  g.save.astral[id] = level + 1
  reroute(g, fieldOf(g.save))
  if (n.mod === 'lives') g.save.lives = Math.min(g.save.lives + n.per, maxLives(getMods(g)))
  // The first plan comes with the defense that earned it.
  if (id === 'blueprint' && !g.save.plans[0].length) g.save.plans[0] = g.save.lastBoard
  return true
}

export function buySeal(g: Game, id: SealId) {
  const s = g.save
  const n = SEAL.find((n) => n.id === id)!
  const level = s.seal[id] ?? 0
  const cost = nodeCost(n, level)
  if (level >= n.max || s.shards < cost) return false
  s.shards -= cost
  s.seal[id] = level + 1
  if (id === 'memory') remember(s)
  if (id === 'duet') s.second ??= HERO_IDS.find((h) => h !== s.hero && heroOpen(s, h)) ?? null
  return true
}
const remember = (s: Save) => { for (const id of AUTO_NODES) s.astral[id] ??= 1 }
/** Fastest the clock goes. */
export const topSpeed = (s: Save) => s.sortie ? 1 : 3 + sealOf(s, 'tempo')

// --- Story ---
let toastId = 0
export function toast(g: Game, text: string) {
  g.toasts = [...g.toasts.slice(-3), { id: ++toastId, text, until: Date.now() + 5000 }]
}
export function say(g: Game, key: string, repeat = false) {
  const s = g.save
  const lines = narrative.dialogues[key]
  if (!lines || s.daily || (!repeat && s.seenDialogues.includes(key))) return
  if (!s.seenDialogues.includes(key)) s.seenDialogues.push(key)
  g.dialogue.push(...lines.filter((l) => !l.requiresFlag || s.storyFlags.includes(l.requiresFlag)))
}
function checkDecisions(g: Game) {
  const s = g.save
  if (s.daily) return
  g.decision ??=
    narrative.decisions.find(
      (d) => !s.decisions[d.id] && (d.triggerWave ? s.wave >= d.triggerWave : s.prestige >= (d.triggerPrestige ?? Infinity)),
    ) ?? null
}
const readyEndings = (s: Save) => narrative.endings.filter((e) => !s.endingsUnlocked.includes(e.id) && endingReady(e, s)).map((e) => e.id)
/** Runs `fn` and announces endings that became available because of it. */
function announcingEndings(g: Game, fn: () => void) {
  const before = readyEndings(g.save)
  fn()
  if (readyEndings(g.save).some((id) => !before.includes(id))) toast(g, 'Un final está a tu alcance. Míralo en Menú, Historia.')
}
export function decide(g: Game, optionId: string) {
  const d = g.decision
  const o = d?.options.find((o) => o.id === optionId)
  if (!d || !o) return
  const s = g.save
  announcingEndings(g, () => {
    s.decisions[d.id] = o.id
    s.storyFlags.push(o.flag)
    for (const k of Object.keys(s.doctrineScore) as DoctrineKey[]) s.doctrineScore[k] += o.effects[k] ?? 0
  })
  s.gold += o.effects.goldBonus ?? 0
  s.lives = Math.min(maxLives(getMods(g)), s.lives + Math.max(0, o.effects.livesBonus ?? 0))
  g.decision = null
  say(g, `after_${o.id}`)
  checkDecisions(g)
}
export function conclude(g: Game, endingId: string) {
  const e = narrative.endings.find((e) => e.id === endingId)
  if (!e || !(g.save.endingsUnlocked.includes(e.id) || endingReady(e, g.save))) return false
  if (!g.save.endingsUnlocked.includes(e.id)) g.save.endingsUnlocked.push(e.id)
  g.ending = e.id
  g.dialogue = []
  say(g, e.id, true)
  return true
}

// --- Spells ---
export const spellPower = (s: Save) => 1 + astral(s, 'runes')
export const spellOpen = (s: Save, id: SpellId) => { const { master, unlockWave } = SPELLS[id]; return master ? s.master === master : unlockedWave(s) >= unlockWave }
export const spellCooldown = (s: Save, id: SpellId) => SPELLS[id].cooldown * (1 - astral(s, 'channel')) * 0.6 ** playedCards(s).filter((x) => x === 'runes').length * 0.85 ** gemsOn(s, 'sapphire')
export const canCast = (g: Game, id: SpellId) => !g.save.raid && ruling(g.save) !== 'silence' && spellOpen(g.save, id) && g.save.challenge !== 'mute' && !g.spellIn[id] && g.enemies.length > 0 && (id !== 'raise' || g.fallen.length > 0) && !g.decision && !g.ending
/** Row of the tower closest to a point, or -1 without towers. */
export function rowNear(s: Save, x: number, y: number) {
  const far = (t: Tower) => Math.hypot(SLOTS[t.slot][0] - x, SLOTS[t.slot][1] - y)
  return s.towers.length ? rowOf(s.towers.reduce((a, b) => (far(b) < far(a) ? b : a)).slot) : -1
}
export function cast(g: Game, id: SpellId, x = 0, y = 0) {
  if (!canCast(g, id) || (id === 'fury' && !g.save.towers.length)) return false
  unleash(g, id, x, y)
  if (g.save.seal.double) g.echoes.push({ id, x, y, in: 3 })
  g.spellIn[id] = spellCooldown(g.save, id)
  g.save.stats.spells++
  const { surge } = getMods(g).rules
  if (surge) g.buffs.haste = Math.max(g.buffs.haste, 6 * surge)
  return true
}
function unleash(g: Game, id: SpellId, x: number, y: number) {
  const row = id === 'fury' ? rowNear(g.save, x, y) : -1
  const power = spellPower(g.save)
  if (id === 'meteor')
    g.shots.push({
      from: 'meteor', atk: { ...TOWERS.meteor.attack, splash: METEOR_RADIUS }, strike: METEOR_SHARE * power, target: null,
      x, y, sx: x, sy: y, tx: x, ty: y, t: 0, dur: 0.45,
    })
  else if (id === 'fury') g.fury = { row, left: 8 * power }
  else if (id === 'salvo') g.salvo = { left: SALVO.shells, in: 0, power }
  else if (id === 'raise') raise(g, power)
  else if (id === 'roots') {
    g.roots = { x, y, left: ROOTS.time * power }
    for (const e of g.enemies) if (inRange(e, x, y, ROOTS.radius)) interrupt(g, e)
  }
  else
    for (const e of g.enemies) {
      e.frozen = 2.5 * power
      // Counts as chilled, so bolts punish it.
      e.slowT = Math.max(e.slowT, e.frozen)
      interrupt(g, e)
    }
  emit(g, { k: 'cast', id, row })
}
/** The strongest of the last to fall come out of the castle against their own. */
function raise(g: Game, power: number) {
  const [lead] = g.enemies
  for (const [i, f] of g.fallen.sort((a, b) => b.hp - a.hp).splice(0, RISEN.count).entries()) {
    spawn(g, f.type, g.save.wave, 0, g.field.len - 30 - i * 26, lead?.road ?? 0)
    const a = g.enemies.pop()!
    a.hp = a.maxHp = f.hp * RISEN.life * power
    g.allies.push(a)
  }
}
/** What the spells of the masters do while they last. */
function lessons(g: Game, dt: number, m: Mods) {
  const { salvo, roots } = g
  if (salvo.left > 0 && g.enemies.length && (salvo.in -= dt) <= 0) {
    salvo.left--
    salvo.in = SALVO.gap
    const e = g.enemies[Math.floor(g.rng() * g.enemies.length)]
    const [x, y] = pointAt(g.field, e.dist + enemySpeed(e, m) * 0.5, e.road)
    g.shots.push({ from: 'mortar', atk: { ...TOWERS.mortar.attack, splash: SALVO.radius * 1.3 }, strike: SALVO.share * salvo.power, target: null, x: 480, y: 560, sx: 480, sy: 560, tx: x, ty: y, t: 0, dur: 0.5 })
  }
  if (roots && (roots.left -= dt) <= 0) g.roots = null
  else if (roots)
    for (const e of g.enemies) {
      if (e.hp <= 0 || !inRange(e, roots.x, roots.y, ROOTS.radius)) continue
      e.slow = Math.max(e.slow, e.type === 'boss' ? ROOTS.slow / 2 : ROOTS.slow)
      e.slowT = Math.max(e.slowT, 0.2)
      e.hp -= e.maxHp * ROOTS.share * (e.type === 'boss' ? 0.2 : 1) * dt
      if (e.hp <= 0) kill(g, e, m)
    }
  for (const a of g.allies) {
    a.flash -= dt
    const foe = g.enemies.find((e) => e.hp > 0 && inRange(e, a.x, a.y, 26))
    if (foe) {
      const blow = Math.min(a.hp, foe.hp)
      a.hp -= blow
      foe.hp -= blow
      foe.flash = 0.1
      emit(g, { k: 'hit', x: foe.x, y: foe.y - 12, dmg: blow, crit: false, el: 'arcane' })
      if (foe.hp <= 0) kill(g, foe, m)
      if (a.hp <= 0) emit(g, { k: 'die', x: a.x, y: a.y, color: '#7dffb0', boss: false, gold: 0 })
    } else a.dist -= SPEED * 0.9 * dt
    const [x, y] = pointAt(g.field, a.dist, a.road)
    a.x = x + a.lane
    a.y = y + a.lane
  }
  g.allies = g.allies.filter((a) => a.hp > 0 && a.dist > roadOf(g.field, a.road).from)
}
/** A spell that lands on a boss while it winds up spoils its power. */
function interrupt(g: Game, e: Enemy) {
  if (e.windup <= 0) return
  Object.assign(e, { windup: 0, powerIn: POWER_EVERY, stun: 2 })
  g.save.stats.interrupts++
  emit(g, { k: 'text', x: e.x, y: e.y - 60, text: '¡Interrumpido!', color: '#ffe45c' })
}
/** A tap on the field during a sortie: hits the nearest one within reach. */
export function poke(g: Game, x: number, y: number, reach: number) {
  const { sortie } = g.save
  if (!sortie || g.over) return false
  const away = (e: Enemy) => Math.hypot(e.x - x, e.y - y)
  const e = g.enemies.filter((e) => e.hp > 0 && away(e) <= reach).sort((a, b) => away(a) - away(b))[0]
  if (!e) return false
  emit(g, { k: 'boom', x: e.x, y: e.y, r: 26, el: 'phys' })
  if (e.shield > 0) return e.shield--, true
  e.hp -= e.maxHp * (e.type === 'boss' ? SORTIE.boss : SORTIE.tap)
  if (e.hp > 0) return true
  kill(g, e, getMods(g))
  sortie.taps++
  for (const id of SPELL_IDS) g.spellIn[id] = Math.max(0, g.spellIn[id] - SORTIE.recharge)
  return true
}
function strike(g: Game, e: Enemy, share: number, m: Mods) {
  const dmg = e.maxHp * share * (e.parts ? 0.04 : e.type === 'boss' ? 0.2 : 1)
  e.shield = 0
  e.ward = 0
  interrupt(g, e)
  const part = aimed(g, e)
  // On a part it is worth much more: four rocks break one.
  if (part) hurtPart(g, e, part, e.maxHp * PART_HP * share, m)
  else e.hp -= dmg
  e.flash = 0.1
  emit(g, { k: 'hit', x: e.x, y: e.y - 12, dmg, crit: true, el: 'fire' })
  if (e.hp <= 0) kill(g, e, m)
}

// --- Titans ---
/** The part that takes the blows, if it still stands. */
const aimed = (g: Game, e: Enemy) => (e.parts && g.focus && e.parts[g.focus] > 0 ? g.focus : null)
const guard = (e: Enemy) => (e.parts && e.parts.shield > 0 ? SHIELDED : 1)
function hurtPart(g: Game, e: Enemy, part: PartId, dmg: number, m: Mods) {
  e.parts![part] -= dmg
  if (e.parts![part] > 0) return
  e.parts![part] = 0
  e.stun = 3
  g.focus = null
  earn(g, waveGold(e.wave) * PART_GOLD * m.gold)
  emit(g, { k: 'boom', x: e.x, y: e.y - 20, r: 80, el: 'phys' })
  toast(g, `${PARTS[part].name}: roto`)
}
export const aimAt = (g: Game, part: PartId) => void (g.focus = g.focus === part ? null : part)
/** Calls for help, and writes down how far this try got. */
function titanTurn(g: Game, e: Enemy, dt: number) {
  const { run } = g.save
  run.score = Math.max(run.score, (phaseOf(e.wave) - 1) * 100 + Math.min(99, Math.floor(100 * (1 - e.hp / e.maxHp))))
  if (e.parts!.horn <= 0 || (e.hornIn! -= dt) > 0) return
  e.hornIn = HORN_EVERY
  for (let i = 0; i < 4; i++) spawn(g, i % 2 ? 'brute' : 'runner', e.wave, 0, e.dist - 20 - i * 16, e.road)
}

// --- Run lifecycle ---
/** Seconds without a new wave record that mean the run gave all it had. */
const STALL = 180
function clearField(g: Game) {
  g.enemies = []
  g.shots = []
  g.queue = []
  g.embers = []
  Object.assign(g, { roots: null, fallen: [], allies: [] })
  g.salvo.left = 0
  g.echoes = []
  g.hushed.left = 0
  g.fighting = false
  g.hurt = false
  g.timer = WAVE_PAUSE
}
/** `skip` waves count as cleared: their gold and cards come along. */
function resetRun(g: Game, skip = 0) {
  const s = g.save
  // An unopened boss chest holds a permanent relic: open it instead of losing it.
  for (const c of [...g.golden]) if (c.kind === 'chest') collectGolden(g, c, false)
  g.golden = []
  clearField(g)
  Object.assign(s, { wave: 1 + skip, runMaxWave: skip, runBossMax: 0, towers: [], walls: noWalls(), guild: {}, missions: [], goldRate: 0, cards: newCards(), event: null, omen: null, scales: null, edict: null, debt: null, tide: { ready: false, next: Math.max(TIDE.from, skip + TIDE.every) }, eventAt: skip + EVENT_EVERY[0], run: newRun(s.mapBest[s.map]) })
  g.rateAcc = 0
  if (s.map === 'maze') s.walls.hand = Array.from({ length: WALL.start }, () => dealPiece(g.rng))
  const m = getMods(g)
  s.gold = START_GOLD + m.startGold
  for (let w = 1; w <= skip; w++) s.gold += waveGold(w)
  s.cards.pending = s.challenge === 'bare' ? 0 : Math.floor(skip / CARD_EVERY)
  s.lives = maxLives(m)
  g.heroes = atGate(s)
  if (!s.master) return
  // The towers of the master go where the plan wants them, or else out of its way.
  const plan = activePlan(s)
  for (const type of MASTERS[s.master].starts) {
    const free = fieldOf(s).slots.filter((i) => !towerAt(s, i) && !seals(s, i))
    const spare = free.filter((i) => !plan.some((p) => p.slot === i))
    const slot = plan.find((p) => p.type === type && free.includes(p.slot))?.slot ?? spare.find((i) => rowOf(i) === (s.map === 'maze' ? 2 : 1)) ?? spare[0]
    if (slot !== undefined) place(g, slot, type, 0)
  }
}
function rebirth(g: Game) {
  const id = SKIN_IDS[++g.save.rebirths]
  if (id) toast(g, `Nueva apariencia: ${SKINS[id].name}. Pruébala en Menú, Aspecto.`)
}
export const prestigeGain = (g: Game) => g.save.daily ? 0 : Math.floor(fragmentsFor(g.save.runMaxWave) * getMods(g).fragments * (1 + challengeBonus(g.save)))
const challengeBonus = ({ challenge }: Save) => (challenge ? CHALLENGES[challenge].bonus : 0)
/** Drops the rule, and its prize with it. */
export const abandonChallenge = (g: Game) => void (g.save.challenge = null)
/** `next` is the rule for the run that starts, on `map`. */
export function prestige(g: Game, next: ChallengeId | null = null, map: MapId = g.save.map, master: MasterId | null = g.save.master) {
  const gain = prestigeGain(g)
  if (!gain) return false
  g.summary = { ...g.save.run, shot: shotOf(g.save), master: g.save.master, map: g.save.map, challenge: g.save.challenge, wave: g.save.runMaxWave, gain, skin: SKIN_IDS[g.save.rebirths + 1] ?? null }
  g.save.fragments += gain
  g.save.lastBoard = boardOf(g.save)
  const { challenge, trials, runMaxWave } = g.save
  if (challenge) trials[challenge] = Math.max(trials[challenge] ?? 0, runMaxWave)
  g.save.challenge = next
  g.save.map = map
  g.save.master = master
  announcingEndings(g, () => g.save.prestige++)
  if (g.save.rebirths === 0) toast(g, 'Se abrió el Taller: arma tu propia torre desde el Menú.')
  rebirth(g)
  resetRun(g, astral(g.save, 'vanguard'))
  emit(g, { k: 'prestige' })
  say(g, ({ 1: 'first_prestige', 2: 'second_prestige', 4: 'fourth_prestige' } as Record<number, string>)[g.save.prestige] ?? '')
  if (next) say(g, 'first_challenge')
  checkDecisions(g)
  return true
}
export const sealReady = (s: Save) => !s.daily && s.endingsUnlocked.length > 0
/** Shards for everything astral that would be lost. */
export function sealGain(s: Save) {
  const lost = s.seal.memory ? ASTRAL.filter((n) => !AUTO_NODES.includes(n.id)) : ASTRAL
  return sealReady(s) ? Math.floor(Math.sqrt((s.fragments + spentOn(lost, s.astral)) / SHARD_PRICE)) : 0
}
/** The second prestige: gives up fragments and the astral tree, on top of the run. */
export function breakSeal(g: Game) {
  const s = g.save
  const gain = sealGain(s)
  if (!gain) return false
  s.lastBoard = boardOf(s)
  Object.assign(s, {
    shards: s.shards + gain, breaks: s.breaks + 1, fragments: 0, challenge: null,
    astral: s.seal.memory ? Object.fromEntries(AUTO_NODES.map((id) => [id, s.astral[id] ?? 1])) : {},
  })
  rebirth(g)
  resetRun(g)
  emit(g, { k: 'prestige' })
  say(g, 'first_seal')
  return true
}
/** New career: story restarts, permanent power and discovered endings stay. */
export function newGamePlus(g: Game) {
  const s = g.save
  Object.assign(s, {
    ngPlus: s.ngPlus + 1, prestige: 0, challenge: null, breaches: 0, storyFlags: [], decisions: {}, seenDialogues: [], doctrineScore: newSave().doctrineScore,
  })
  g.ending = null
  g.decision = null
  g.dialogue = []
  rebirth(g)
  resetRun(g)
  say(g, 'intro')
}

// --- Waves ---
export const groupsOf = (s: Save, wave = s.wave) => {
  const groups = waveGroups(wave, s.challenge === 'duo' ? 2 : 1)
  return isSiege(s) ? [...groups.filter((x) => x.type !== 'boss'), { type: 'boss' as const, count: 1 }] : groups
}
export function startWave(g: Game) {
  const s = g.save
  const groups = groupsOf(s)
  let at = 0.2
  let weight = 0
  const down = brokenBridge(s)
  const roads = fieldOf(s).roads.map((_, i) => i).filter((i) => i !== down)
  for (const grp of groups) {
    const def = ENEMIES[grp.type]
    const gap = Math.max(0.25, (0.95 / Math.sqrt(grp.count / 6)) * (def.radius / 11))
    for (let i = 0; i < grp.count; i++) {
      g.queue.push({ type: grp.type, at, road: roads[i % roads.length] })
      at += gap
    }
    if (grp.type !== 'boss') weight += def.hp * grp.count
    at += 1
  }
  g.goldPerHp = waveGold(s.wave) / weight
  g.focus = isSiege(s) ? 'shield' : null
  s.lives = Math.max(1, s.lives - 2 * (getMods(g).rules.blood ?? 0))
  g.clock = 0
  g.fighting = true
  emit(g, { k: s.wave % 10 === 0 || isSiege(s) ? 'bossWave' : 'wave' })
  if (isDue(s, s.wave)) toast(g, `Volvió ${nemesisName(s.nemesis!)}. Aprendió ${s.nemesis!.powers.length > 1 ? 'poderes nuevos' : 'un poder nuevo'}.`)
  say(g, `wave_${s.wave}`)
  say(g, `wave_${s.wave}_boss`)
  if (s.wave === 35) say(g, 'act_3')
  if (s.wave > s.maxWaveEver) for (const text of debuts(s.wave)) toast(g, text)
  for (const id of SPELL_IDS) if (s.wave > s.maxWaveEver && SPELLS[id].unlockWave === s.wave) toast(g, `Hechizo nuevo: ${SPELLS[id].name}. ${SPELLS[id].desc(spellPower(s))}`)
  if (spellOpen(s, 'meteor')) say(g, 'first_spell')
}
export const canCallWave = (g: Game) =>
  !g.decision && !g.save.raid && (!g.save.trip || g.save.trip.left > (g.fighting ? 1 : 0)) && (!g.save.relay || !g.fighting || g.save.wave < g.save.relay.until) && !g.queue.length && !g.enemies.some((e) => e.type === 'boss') && g.enemies.length < 60 && g.save.towers.length > 0
export const callBonus = (g: Game) =>
  Math.ceil(waveGold(g.save.wave) * 0.25 * (g.fighting ? 1 : g.timer / WAVE_PAUSE) * getMods(g).gold)
/** Player-requested wave: pays for the time skipped. */
export function callWave(g: Game) {
  if (!canCallWave(g)) return false
  earn(g, callBonus(g))
  g.save.stats.calls++
  if (g.fighting) advanceWave(g)
  if (!g.decision) startWave(g)
  return true
}
function advanceWave(g: Game) {
  const { omen } = g.save
  if (omen && --omen.left <= 0) g.save.omen = null
  const s = g.save
  const [night, down] = [isNight(s), brokenBridge(s)]
  s.wave += isSiege(s) ? PHASE_STEP : 1
  const { edict } = s
  s.edict = nextEdict(s, g.rng)
  if (s.edict && s.edict !== edict) {
    s.lastEdict = s.edict.id
    toast(g, `El jefe de la oleada ${s.edict.at} trae una regla: ${edictOf(s.edict.id).text.toLowerCase()}. Tienes ${EDICT.warn} oleadas para prepararte`)
  }
  if (isNight(s) && !night) toast(g, 'Cae la noche: las torres ven menos y el oro vale más')
  if (brokenBridge(s) >= 0 && down < 0) toast(g, 'Se cayó un puente: todos entran por el otro lado')
  g.fighting = false
  g.timer = WAVE_PAUSE
  if (g.save.trip && !--g.save.trip.left) stopCleared(g)
  if (s.relay && s.wave > s.relay.until) g.over = true
  checkDecisions(g)
}
// --- Expeditions ---
/** Goes on to a stop of the next floor. */
export function goTo(g: Game, lane: number) {
  const s = g.save
  if (!s.trip || !waysOn(s).includes(lane)) return false
  s.wave = STARTS[s.trip.path.length]
  s.trip.path.push(lane)
  const stop = stopOf(s)!
  Object.assign(s.trip, { left: STOPS[stop].waves, bought: 0 })
  g.timer = WAVE_PAUSE
  if (stop === 'elite') s.omen = { ...ELITE, left: STOPS.elite.waves }
  const guest = stop === 'shop' ? 'bazaar' : stop === 'visit' ? drawEvent(s, luck(g, `visit ${s.wave}`), s.lastEvent ?? undefined) : null
  if (guest) Object.assign(s, { event: { id: guest, left: EVENT_WAIT }, lastEvent: guest })
  return true
}
function stopCleared(g: Game) {
  const s = g.save
  const stop = stopOf(s)
  if (stop === 'boss') s.trip!.won = g.over = true
  else s.cards.pending++
  if (stop === 'elite') s.cards.offer = drawOffer(s, luck(g, `elite ${s.wave}`), ['rare', 'legend', 'curse'])
  if (stop === 'elite') foundGem(g, `elite ${s.wave}`)
}
function waveCleared(g: Game) {
  const s = g.save
  const cleared = s.runMaxWave
  // Waves called early are cleared together, so one clear can cross more than one mark.
  if (s.challenge !== 'bare' && !s.trip) s.cards.pending += Math.max(0, Math.floor(s.wave / CARD_EVERY) - Math.floor(s.runMaxWave / CARD_EVERY))
  if (s.cards.pending) say(g, 'first_card')
  if (!g.hurt && !s.daily) s.folk += rescued(s, Math.max(1, s.wave - s.runMaxWave), Math.max(0, Math.floor(s.wave / 10) - Math.floor(s.runMaxWave / 10)))
  if (s.wave > s.runMaxWave) Object.assign(s, { runMaxWave: s.wave }), (s.run.bestAt = s.run.time)
  if (!s.daily && !s.tide.ready && s.wave >= s.tide.next && s.wave % 10) {
    s.tide = { ready: true, next: s.wave + TIDE.every }
    toast(g, 'Bajó la marea: ve a ver qué dejó el foso')
  }
  if (s.map === 'maze' && !s.daily && Math.floor(s.wave / WALL.every) > Math.floor(cleared / WALL.every) && s.walls.hand.length < WALL.hand) {
    s.walls.hand.push(dealPiece(g.rng))
    toast(g, 'Llegó una pieza de muro: ponla desde Construir')
  }
  // The first one introduces herself.
  for (const id of HERO_IDS.slice(1)) if (s.maxWaveEver < HEROES[id].unlockWave && s.wave >= HEROES[id].unlockWave) toast(g, `${HEROES[id].name} puede bajar a pelear. Elige quién va en Menú, Héroe.`)
  s.maxWaveEver = Math.max(s.maxWaveEver, s.wave)
  s.mapBest[s.map] = Math.max(s.mapBest[s.map] ?? 0, s.runMaxWave)
  s.stats.streak = g.hurt ? 0 : s.stats.streak + 1
  if (!g.hurt) {
    s.stats.clean++
    if (s.wave % 10 === 0) s.stats.cleanBosses++
  }
  g.hurt = false
  const m = getMods(g)
  s.lives = Math.min(maxLives(m), s.lives + 1)
  if (m.rules.interest) earn(g, Math.min(s.gold * 0.05, waveGold(s.wave) * 2 * m.gold) * m.rules.interest)
  if (s.runMaxWave >= 50) say(g, 'prestige_ready')
  for (const type of new Set(s.towers.map((t) => t.type))) practice(g, type, 3)
  if (heroOf(s)) say(g, 'first_hero')
  visits(g)
  horde(g)
  collect(g)
  advanceWave(g)
}
// --- Low tide ---
/** What a haul is worth on this wave. */
export function tideHaul(g: Game, haul: Haul) {
  const s = g.save
  return {
    gold: Math.floor(waveGold(s.wave) * haul.coin * WORTH.coin * getMods(g).gold), wall: Math.floor(haul.wall * WORTH.wall),
    dmg: Math.round(haul.steel * WORTH.steel), haste: Math.round(haul.spark * WORTH.spark), folk: Math.floor(haul.folk * WORTH.folk),
  }
}
export function haulIn(g: Game, haul: Haul) {
  const s = g.save
  if (!s.tide.ready) return false
  const { gold, wall, dmg, haste, folk } = tideHaul(g, haul)
  s.tide = { ready: false, next: Math.max(s.tide.next, s.wave + TIDE.every) }
  earn(g, gold)
  s.lives = Math.max(s.lives, Math.min(maxLives(getMods(g)), s.lives + wall))
  s.folk += folk
  g.buffs.dmg += dmg
  g.buffs.haste += haste
  return true
}
// --- The Crown ---
/** Lends gold, or lets the player pick a legendary card, right away. */
export function borrow(g: Game, what: Loan) {
  const s = g.save
  if (!canBorrow(s) || (what === 'card' && s.challenge === 'bare')) return false
  if (what === 'gold') earn(g, waveGold(s.wave) * CROWN.gold * getMods(g).gold)
  else {
    const offer = drawOffer(s, g.rng, ['legend'])
    if (!offer.length) return false
    Object.assign(s.cards, { pending: s.cards.pending + 1, offer, manuals: [] })
  }
  s.debt = { at: s.wave + CROWN.every, paid: 0 }
  return true
}
export function payCrown(g: Game) {
  const s = g.save
  if (!s.debt || !pay(g, payment(s, getMods(g)))) return false
  const paid = s.debt.paid + 1
  s.debt = paid < CROWN.payments.length ? { at: s.debt.at + CROWN.every, paid } : null
  toast(g, s.debt ? `Pagaste la cuota ${paid} de ${CROWN.payments.length} a la Corona. La próxima vence en la oleada ${s.debt.at}` : 'Deuda saldada: la Corona ya no te reclama nada.')
  return true
}
/** When a payment falls due: takes the gold, or else the best card. */
function collect(g: Game) {
  const s = g.save
  if (!s.debt || s.wave < s.debt.at || payCrown(g)) return
  s.debt = null
  s.run.barred = true
  const { deck } = s.cards
  const best = RANK.flatMap((r) => deck.filter((id) => CARDS[id].rarity === r))[0]
  if (best) removeCard(g, best)
  else s.lives = Math.max(1, s.lives - CROWN.wall)
  s.lives = Math.min(s.lives, maxLives(getMods(g)))
  toast(g, `No alcanzó el oro para la cuota. La Corona se llevó ${best ? CARDS[best].name : `${CROWN.wall} de muralla`} y no te presta más hasta que asciendas`)
}
/** Whether the horde wears its armor on this wave. */
export const scaled = ({ scales }: Save, wave: number) => !!scales && wave >= scales.at && wave < scales.at + LEARN.waves
/** Share of the damage each element did since the last boss, the largest first. */
export function habits(s: Save): [Element, number][] {
  const all = Object.entries(s.run.el) as [Element, number][]
  const total = all.reduce((n, [, v]) => n + v, 0)
  return all.map(([el, v]): [Element, number] => [el, v / total]).sort((a, b) => b[1] - a[1])
}
/** After each boss the horde looks at what killed it. Only in the career, and not when the rule is to use one element. */
function horde(g: Game) {
  const s = g.save
  if (s.scales && s.wave >= s.scales.at + LEARN.waves - 1) s.scales = null
  if (s.daily || s.challenge === 'fire' || s.wave < LEARN.from || s.wave % 10) return
  const [top] = habits(s)
  s.run.el = {}
  if (!top || top[1] < LEARN.share) return
  s.scales = { element: top[0], at: s.wave + LEARN.wait }
  say(g, 'first_scales')
}
/** Brings a visitor to the gate, or takes away the one who got tired of waiting. */
function visits(g: Game) {
  const s = g.save
  if (s.trip) return
  if (s.event) {
    if (--s.event.left <= 0) s.event = null
  } else if (s.wave >= s.eventAt && s.wave % CARD_EVERY) {
    // Card waves already interrupt enough.
    const id = drawEvent(s, luck(g, `visit ${s.wave}`), s.lastEvent ?? undefined)
    s.event = { id, left: EVENT_WAIT }
    s.lastEvent = id
    s.eventAt = s.wave + EVENT_EVERY[0] + Math.floor(luck(g, `wait ${s.wave}`)() * (EVENT_EVERY[1] - EVENT_EVERY[0] + 1))
    toast(g, `${eventOf(id).name} espera en la puerta. ${s.auto.wave ? 'Atiéndelo en Menú.' : ''}`.trim())
    say(g, 'first_event')
  }
}
const visit = (g: Game): Visit => {
  const m = getMods(g)
  return { g, m, maxLives: maxLives(m), earn: (n) => earn(g, n), rng: luck(g, `deal ${g.save.wave} ${g.save.trip?.bought}`) }
}
export const deals = (g: Game) => (g.save.event ? dealsOf(g.save.event.id, visit(g)) : [])
export function takeDeal(g: Game, i: number) {
  const deal = deals(g)[i]
  if (!deal?.ok || !pay(g, deal.cost)) return false
  const news = deal.go(visit(g))
  if (deal.stay && g.save.trip) g.save.trip.bought++
  else g.save.event = null
  g.save.stats.deals++
  if (news) toast(g, news)
  emit(g, { k: 'golden' })
  return true
}
function breach(g: Game) {
  const s = g.save
  if (s.cards.deck.includes('phoenix')) {
    removeCard(g, 'phoenix')
    const m = getMods(g)
    s.lives = maxLives(m)
    for (const e of [...g.enemies]) if (e.hp > 0) strike(g, e, 1, m)
    emit(g, { k: 'breach' })
    return toast(g, 'El Fénix ardió y la muralla volvió a levantarse.')
  }
  fell(g)
  if (s.daily) {
    g.over = true
    return emit(g, { k: 'breach' })
  }
  announcingEndings(g, () => s.breaches++)
  s.run.breaches++
  s.stats.streak = 0
  // The boss that got in, or the one still standing when the wall fell.
  const boss = g.enemies.find((e) => e.type === 'boss' && (e.hp > 0 || e.dist >= g.field.len))
  if (boss && (boss.nemesis || !s.nemesis)) {
    s.nemesis = grudge(s, boss.wave, g.rng, boss.nemesis)
    toast(g, `${nemesisName(s.nemesis)}, te recordará. Míralo en Menú, Bestiario.`)
    say(g, 'first_nemesis')
  }
  say(g, 'first_breach')
  if (s.breaches >= 10) say(g, 'tenth_breach')
  clearField(g)
  s.wave = Math.max(1, s.wave - 3)
  s.lives = maxLives(getMods(g))
  emit(g, { k: 'breach' })
  toast(g, `La muralla cedió. La defensa se repliega a la oleada ${s.wave}.`)
}

/** In an invasion the wall is not the player's. */
function fell(g: Game) {
  if (!g.save.raid) g.fall = explain(g.leaks, g.save)
  g.leaks = []
}

// --- Rewards ---
function earn(g: Game, amount: number) {
  g.save.gold += amount
  g.save.stats.goldEarned += amount
}
export function collectGolden(g: Game, item: Golden, manual = true) {
  if (!g.golden.includes(item)) return
  g.golden = g.golden.filter((x) => x !== item)
  if (manual) g.save.stats.goldenClicks++
  emit(g, { k: 'golden' })
  const label = (text: string) => emit(g, { k: 'text', x: item.x, y: item.y - 20, text, color: '#ffd76a' })
  if (item.kind === 'chest') {
    const r = RELICS[Math.floor(luck(g, `relic ${g.save.runMaxWave}`)() * RELICS.length)]
    const level = (g.save.relics[r.id] ?? 0) + 1
    g.save.relics[r.id] = level
    label(r.name)
    toast(g, `Reliquia: ${r.name}, nivel ${level} (${r.desc})`)
    say(g, 'first_relic')
    if (heroOf(g.save) && !g.save.daily && (!Object.keys(g.save.gear).length || g.rng() < 0.5)) foundGear(g)
    return
  }
  const roll = Math.floor(g.rng() * 4)
  if (roll === 0) {
    earn(g, Math.ceil(waveGold(g.save.wave) * 2.5 * getMods(g).gold))
    label('¡Lluvia de oro!')
  } else {
    const [id, text] = ([['dmg', '¡Daño ×2!'], ['gold', '¡Oro ×2!'], ['haste', '¡Frenesí!']] as const)[roll - 1]
    g.buffs[id] = 25
    label(text)
  }
}
export function foundGear(g: Game) {
  const id = gainGear(g.save, g.rng)
  if (!id) return
  const level = g.save.gear[id]!
  toast(g, `Equipo para el héroe: ${GEAR[id].name}${level > 1 ? `, nivel ${level}` : '. Míralo en Menú, Héroe'}`)
  say(g, 'first_gear')
}
export const missionGold = (g: Game, id: MissionId) => Math.ceil(waveGold(g.save.wave) * missionOf(id).pay * getMods(g).gold)
/** Pays a finished mission and deals another in its place. */
export function claimMission(g: Game, id: MissionId) {
  const { missions, stats } = g.save
  const i = missions.findIndex((m) => m.id === id)
  if (i < 0 || !isReady(g.save, missions[i])) return false
  earn(g, missionGold(g, id))
  stats.missions++
  missions[i] = dealMission(g.save, g.rng, id)
  emit(g, { k: 'golden' })
  return true
}
function checkGoals(g: Game) {
  const s = g.save
  if (s.daily) return
  while (s.missions.length < MISSION_SLOTS) s.missions.push(dealMission(s, g.rng))
  const feats = newFeats(s)
  if (!feats.length) return
  const prize = feats.reduce((n, id) => n + FEATS[id].prize, 0)
  s.feats.push(...feats)
  s.fragments += prize
  emit(g, { k: 'golden' })
  // Old saves collect many at once.
  toast(g, `${feats.length > 1 ? `${feats.length} logros` : `Logro: ${FEATS[feats[0]].name}`}. +${prize} ${prize > 1 ? 'fragmentos' : 'fragmento'}`)
}
export const OFFLINE_CAP = 8 * 3600
export function offlineGain(s: Save, seconds: number) {
  const eff = Math.min(1, 0.3 + getMods({ save: s, buffs: { dmg: 0, gold: 0, haste: 0 } }).offline)
  const counted = Math.min(OFFLINE_CAP, Math.max(0, seconds))
  return { gold: Math.floor(s.goldRate * counted * eff), counted, eff }
}
export function applyOffline(g: Game, seconds: number) {
  const r = offlineGain(g.save, seconds)
  const town: Shift = work(g.save, r.counted, r.gold)
  earn(g, r.gold + town.tavern)
  return { ...r, town }
}

// --- Combat ---
function emit(g: Game, fx: Fx) {
  if (g.fx.length < 400) g.fx.push(fx)
}
/** Best bounty among the towers that reach this enemy. */
function bountyAt(s: Save, e: Enemy, m: Mods) {
  let best = 0
  for (const t of s.towers) {
    if (!TOWERS[t.type].attack.bounty) continue
    const a = baseAttack(t, s)
    const [x, y] = SLOTS[t.slot]
    if (a.bounty > best && Math.hypot(e.x - x, e.y - y) <= a.range * m.range) best = a.bounty
  }
  return best
}
export function spawn(g: Game, type: EnemyId, wave: number, gold: number, dist = 0, road: number | Road = 0) {
  const def = ENEMIES[type]
  const { omen } = g.save
  let hp = enemyHp(wave, sealOf(g.save, 'calm')) * def.hp * (omen?.hp ?? 1) * (g.save.trip ? tripHp(g.save.trip.level, wave) : g.save.relay ? RELAY_RAMP ** Math.max(0, wave - LEG) : g.save.daily && !isSiege(g.save) ? DAILY_RAMP ** (wave - DAILY_START) : 1)
  if (g.save.raid) hp = g.save.raid.hp * def.hp * (type === 'boss' ? RAID_BOSS_HP : 1)
  gold *= omen?.gold ?? 1
  const armored = type !== 'boss' && scaled(g.save, wave)
  if (armored) gold *= LEARN.gold
  const field = fieldOf(g.save)
  dist = Math.max(roadOf(field, road).from, dist)
  const [x, y] = pointAt(field, dist, road)
  const titan = type === 'boss' && isSiege(g.save)
  if (titan) hp *= titanHp(wave)
  const back = type === 'boss' && isDue(g.save, wave) && !g.enemies.some((e) => e.nemesis) ? g.save.nemesis! : null
  if (back) hp *= nemesisLife(back)
  g.enemies.push({
    ...(back && { nemesis: back }),
    ...(armored && { scale: g.save.scales!.element }),
    ...(titan && { parts: Object.fromEntries(PART_IDS.map((id) => [id, hp * PART_HP])) as Record<PartId, number>, hornIn: HORN_EVERY }),
    type, wave, hp, maxHp: hp, armor: def.armor, gold, dist, road, lane: type === 'boss' ? 0 : (g.rng() - 0.5) * 18, x, y,
    slow: 0, slowT: 0, bleed: 0, bleedT: 0, burn: 0, burnT: 0, flash: 0, shield: def.shield ?? 0, blinkIn: def.blink ?? 0, pushed: 0, frozen: 0,
    powerIn: 5 + g.rng() * 2, windup: 0, stun: 0, dash: 0, ward: 0, row: -1,
  })
}
/** The next power of a boss. Whoever learned from the others takes turns. */
export function powerOf(e: Enemy) {
  if (!e.nemesis) return bossPower(e.parts ? powerWave(e.wave) : e.wave)
  const all = powersOf(e.nemesis)
  return all[(e.turns ?? 0) % all.length]
}
/** Bosses stop, warn, and then use the power their name carries. */
function bossTurn(g: Game, e: Enemy, dt: number) {
  const { id } = powerOf(e)
  if (e.windup <= 0) {
    if ((e.powerIn -= dt) > 0) return
    e.windup = POWER_WINDUP
    e.row = id === 'hush' ? rowNear(g.save, e.x, e.y) : -1
    emit(g, { k: 'windup' })
    if (g.save.challenge !== 'mute') say(g, 'first_power')
    return
  }
  if ((e.windup -= dt) > 0) return
  e.powerIn = POWER_EVERY
  e.turns = (e.turns ?? 0) + 1
  emit(g, { k: 'power', id, x: e.x, y: e.y, row: e.row })
  if (id === 'charge') e.dash = 1.6
  else if (id === 'ward') e.ward = 4
  else if (id === 'hush') g.hushed = { row: e.row, left: 5 }
  else if (id === 'brood') for (let i = 0; i < 5; i++) spawn(g, 'mite', e.wave, 0, e.dist + 14 + i * 12, e.road)
  else {
    for (let i = 0; i < 3; i++) spawn(g, 'riftling', e.wave, 0, e.dist - i * 14, e.road)
    e.dist = Math.max(e.dist, Math.min(fieldOf(g.save).len - 60, e.dist + 130))
  }
}
function record(g: Game, id: BeastId) {
  const s = g.save
  if (s.daily) return
  const before = partsOf(s, id)
  s.slain[id] = (s.slain[id] ?? 0) + 1
  const parts = partsOf(s, id)
  if (parts === before) return
  toast(g, `Bestiario: ${lookOf(id).name}, parte ${parts} de 3. Le pegas más fuerte`)
  say(g, 'first_page')
}
function kill(g: Game, e: Enemy, m: Mods) {
  const s = g.save
  const gold = e.gold * m.gold * (1 + bountyAt(s, e, m) + (besideHero(g, 'chronicler_tomas', e.x, e.y) ? TOMAS_GOLD : 0))
  earn(g, gold)
  g.rateAcc += gold / (g.buffs.gold > 0 ? 2 : 1)
  s.stats.kills++
  s.run.kills++
  record(g, beastOf(e.type, e.wave))
  const boss = e.type === 'boss'
  if (s.master === 'necro') {
    if (!boss) g.fallen = [...g.fallen, { type: e.type, hp: e.maxHp }].slice(-RISEN.recent)
    if (s.run.kills % 40 === 0 && s.lives < maxLives(m)) {
      s.lives++
      emit(g, { k: 'text', x: e.x, y: e.y - 30, text: '+1 muralla', color: '#6df0a0' })
    }
  }
  emit(g, { k: 'die', x: e.x, y: e.y, color: ENEMIES[e.type].color, boss, gold })
  if (m.rules.blast) {
    emit(g, { k: 'boom', x: e.x, y: e.y, r: 55, el: 'fire' })
    for (const n of g.enemies) {
      if (!inRange(n, e.x, e.y, 55)) continue
      n.hp -= n.maxHp * 0.15 * m.rules.blast * (n.type === 'boss' ? 0.1 : 1)
      if (n.hp <= 0) kill(g, n, m)
    }
  }
  const { spawns } = ENEMIES[e.type]
  if (spawns) for (let i = 0; i < spawns.count; i++) spawn(g, spawns.type, e.wave, 0, e.dist - 8 + i * 8, e.road)
  if (!boss) return
  if (e.nemesis) {
    const { wave, scar } = e.nemesis
    s.nemesis = null
    s.trophies.push({ wave, scar })
    emit(g, { k: 'text', x: e.x, y: e.y - 50, text: '¡Saldada!', color: '#ffd76a' })
    toast(g, `Trofeo: ${trophyName({ wave, scar })} (${SCARS[scar].desc} para siempre)`)
  }
  if (e.parts) s.run.score = phaseOf(e.wave) * 100
  s.stats.bosses++
  s.run.bosses++
  if (e.wave > s.runBossMax) {
    s.runBossMax = e.wave
    foundGem(g, `boss ${e.wave}`)
    // The rule was worth something.
    if (ruling(s) && s.edict!.at === e.wave) foundGem(g, `edict ${e.wave}`)
    g.golden.push({ kind: 'chest', x: Math.min(W - 40, Math.max(40, e.x)), y: e.y, vx: 0, vy: 0, ttl: 20 })
  }
}
/** Life really taken, not overkill. */
function credit(g: Game, by: TowerId | undefined, e: Enemy, dmg: number, el: Element) {
  if (!by) return
  const { run } = g.save
  const real = Math.min(dmg, Math.max(0, e.hp))
  run.dmg[by] = (run.dmg[by] ?? 0) + real
  // Overkill on the armored ones says nothing new.
  run.el[el] = (run.el[el] ?? 0) + real
  if (e.hp > 0 && dmg >= e.hp) practice(g, by, 1)
}
/** A kind of tower learns from its kills and from every wave it stands through. Daily runs start even and stay so. */
function practice(g: Game, type: TowerId, xp: number) {
  const { daily, mastery } = g.save
  if (daily) return
  const before = masteryLevel(mastery[type])
  mastery[type] = (mastery[type] ?? 0) + xp
  const level = masteryLevel(mastery[type])
  if (level > before) toast(g, `${TOWERS[type].name}: maestría ${level}`)
}
export function hit(g: Game, e: Enemy, a: Attack, m: Mods, quiet = false, by?: TowerId) {
  if (e.hp <= 0) return
  const { evade } = ENEMIES[e.type]
  if (evade && g.rng() < evade) {
    if (!quiet && g.rng() < 0.3) emit(g, { k: 'text', x: e.x, y: e.y - 16, text: 'Esquiva', color: '#c4b8ff' })
    return
  }
  const beast = beastOf(e.type, e.wave)
  // A titan has its own weakness.
  let dmg = a.dmg * (e.type === 'boss' ? m.boss : 1) * (1 + lore(g.save, beast)) * (!e.parts && a.element === BEASTS[beast].weak ? 1 + WEAK_DMG : 1)
  if (m.rules.execute && e.hp < e.maxHp * 0.3) dmg *= 1 + 1.5 * m.rules.execute
  if (m.rules.chill && (e.slowT > 0 || e.frozen > 0)) dmg *= 1 + 0.4 * m.rules.chill
  if (a.element !== 'arcane') dmg *= 1 - e.armor * (1 - a.pierce)
  const crit = g.rng() < a.crit + (e.bleedT > 0 ? 0.1 : 0) && ruling(g.save) !== 'dull'
  if (crit) {
    dmg *= 2 + m.critDmg
    g.save.stats.crits++
  }
  const combo = 1 + 2 * (m.rules.synergy ?? 0)
  const synergy = (text: string, color: string) => {
    g.save.stats.synergies++
    if (g.rng() < 0.3) emit(g, { k: 'text', x: e.x, y: e.y - 24, text, color })
  }
  if (a.element === 'bolt' && e.slowT > 0) {
    dmg *= 1 + 0.5 * m.status * combo
    synergy('Superconductor', '#a5d8ff')
  }
  if (a.element === 'ice' && e.burnT > 0) {
    dmg += e.burn * e.burnT * 2 * m.status * combo
    e.burnT = 0
    synergy('Choque térmico', '#ffb38a')
  }
  if (e.ward > 0) dmg *= 0.15
  if (e.shield > 0) {
    e.shield--
    dmg *= 0.1
  }
  const part = aimed(g, e)
  if (e.parts) {
    const { weak, resist } = siegeRules(g.save.daily!).titan
    dmg *= (a.element === weak ? 1.5 : a.element === resist ? 0.5 : 1) * (part ? 1 : guard(e))
  }
  if (e.scale === a.element) dmg *= LEARN.dmg
  credit(g, by, e, dmg, a.element)
  if (part) hurtPart(g, e, part, dmg, m)
  else e.hp -= dmg
  e.flash = 0.1
  if (a.corrode) e.armor = Math.max(0, e.armor - a.corrode)
  if (a.push) e.dist = Math.max(roadOf(fieldOf(g.save), e.road).from, e.dist - (a.push * (e.type === 'boss' ? 0.2 : 1)) / (1 + e.pushed++ * 0.6))
  if (a.slow) {
    e.slow = Math.max(e.slowT > 0 ? e.slow : 0, a.slow * (e.type === 'boss' ? 0.5 : 1))
    e.slowT = Math.max(e.slowT, 1.5)
  }
  if (a.bleed) {
    e.bleed = Math.max(e.bleedT > 0 ? e.bleed : 0, (a.dmg * a.bleed * m.status) / STATUS_TIME)
    e.bleedT = STATUS_TIME
    e.bleedBy = by
  }
  if (a.burn) {
    e.burn = Math.max(e.burnT > 0 ? e.burn : 0, (a.dmg * a.burn * m.status) / STATUS_TIME)
    e.burnT = STATUS_TIME
    e.burnBy = by
  }
  if (!quiet || crit) emit(g, { k: 'hit', x: e.x, y: e.y - 12, dmg, crit, el: a.element })
  if (e.hp <= 0) kill(g, e, m)
}
const inRange = (e: Enemy, x: number, y: number, r: number) => e.hp > 0 && e.dist > 0 && (e.x - x) ** 2 + (e.y - y) ** 2 <= r * r
const enemySpeed = (e: Enemy, m: Mods) =>
  SPEED * 1.25 ** (m.rules.rush ?? 0) * (ruling(m.save) === 'swift' ? EDICT.speed : 1) * (isFlooded(fieldOf(m.save), e.dist) ? FLOOD_SLOW : 1) * (m.save.challenge === 'march' ? 1.3 : 1) * (e.windup > 0 || e.stun > 0 ? 0 : e.dash > 0 ? 4 : 1) * (e.parts ? (e.parts.legs > 0 ? 0.75 : 0.42) : 1) * ENEMIES[e.type].speed * (e.frozen > 0 ? (e.type === 'boss' ? 0.3 : 0) : e.slowT > 0 ? 1 - e.slow : 1) * (e.type === 'boss' && e.hp < e.maxHp * 0.3 ? 1.5 : 1)

// --- Hero ---
export const heroOpen = (s: Save, id: HeroId) => s.maxWaveEver >= HEROES[id].unlockWave
export const heroOf = (s: Save) => (heroOpen(s, s.hero) ? s.hero : null)
export function chooseHero(g: Game, id: HeroId) {
  const s = g.save
  if (!heroOpen(s, id) || squad(s).includes(id)) return
  // With two on the field, the last two chosen go.
  if (s.seal.duet) s.second = s.hero
  s.hero = id
}
/** Everyone fighting on the field. */
export const squad = (s: Save): HeroId[] =>
  [heroOf(s), s.seal.duet && s.second !== s.hero && s.second && heroOpen(s, s.second) ? s.second : null].filter((id) => id !== null)
export function sendHero(g: Game, x: number, y: number, i = 0) {
  if (!squad(g.save)[i]) return
  g.heroes[i].tx = Math.min(W - 20, Math.max(20, x))
  g.heroes[i].ty = Math.min(H - 20, Math.max(fieldOf(g.save).top, y))
}
/** Whether that hero, or any of them, stands within reach of a point. */
const besideHero = (g: Game, id: HeroId | null, x: number, y: number) =>
  squad(g.save).some((who, i) => (!id || who === id) && Math.hypot(g.heroes[i].x - x, g.heroes[i].y - y) <= HERO_AURA)
/** Damage per second of the strongest tower. */
const bestTower = (s: Save, m: Mods) => Math.max(5, ...s.towers.map((t) => {
  const { dmg, rate } = towerStats(t, m)
  return dmg * rate
}))
function burnGround(g: Game, dt: number) {
  g.embers = g.embers.filter((f) => (f.left -= dt) > 0)
  for (const f of g.embers) for (const e of g.enemies) if (inRange(e, f.x, f.y, EMBER_RADIUS)) {
    e.burn = Math.max(e.burnT > 0 ? e.burn : 0, f.burn)
    e.burnT = Math.max(e.burnT, 1)
  }
}
/** One blow, with whatever the weapon and the charm add to it. */
function heroHit(g: Game, e: Enemy, a: Attack, m: Mods) {
  const s = g.save
  if (e.hp <= 0) return
  hit(g, e, a, m)
  if (e.hp > 0 && e.type !== 'boss' && e.hp < e.maxHp * 0.12 * worn(s, 'dagger')) {
    e.hp = 0
    kill(g, e, m)
  }
  if (e.hp > 0) return
  earn(g, e.gold * m.gold * worn(s, 'purse'))
  for (const id of SPELL_IDS) g.spellIn[id] = Math.max(0, g.spellIn[id] - 0.4 * worn(s, 'sand'))
}
function heroTurn(g: Game, h: Hero, id: HeroId, dt: number, m: Mods) {
  const s = g.save
  const [dx, dy] = [h.tx - h.x, h.ty - h.y]
  const left = Math.hypot(dx, dy)
  const speed = HERO_SPEED * (1 + 0.7 * worn(s, 'boots')) * dt
  h.walking = left > speed
  if (h.walking) {
    h.x += (dx / left) * speed
    h.y += (dy / left) * speed
    if (Math.abs(dx) > 2) h.face = dx < 0 ? -1 : 1
  } else [h.x, h.y] = [h.tx, h.ty]
  if (id === 'alchemist_bram' && g.fighting && (h.mendIn -= dt) <= 0) {
    h.mendIn = BRAM_MEND
    if (g.save.lives < maxLives(m)) {
      g.save.lives++
      emit(g, { k: 'text', x: h.x, y: h.y - 44, text: '+1 muralla', color: '#6df0a0' })
    }
  }
  if (worn(s, 'torch') && (h.emberIn -= dt) <= 0) {
    h.emberIn = h.walking ? 0.22 : 1.5
    g.embers.push({ x: h.x, y: h.y + 8, left: 5, burn: 0.5 * worn(s, 'torch') * bestTower(s, m) })
  }
  h.bellIn = Math.max(0, h.bellIn - dt)
  if (worn(s, 'bell') && !h.bellIn) {
    const boss = g.enemies.find((e) => e.windup > 0 && Math.hypot(e.x - h.x, e.y - h.y) <= HERO_AURA)
    if (boss) {
      h.bellIn = BELL_EVERY / worn(s, 'bell')
      interrupt(g, boss)
    }
  }
  h.cool = Math.max(0, h.cool - dt)
  if (h.cool > 0) return
  const attack = { ...HEROES[id].attack }
  attack.range *= 1 + 0.35 * worn(s, 'pike')
  const near = g.enemies.filter((e) => inRange(e, h.x, h.y, attack.range))
  if (!near.length) return
  const [first] = near
  h.cool = 1 / attack.rate
  if (Math.abs(first.x - h.x) > 2) h.face = first.x < h.x ? -1 : 1
  const a: Attack = {
    ...attack, dmg: (attack.dmg * bestTower(s, m) * (1 + 0.4 * worn(s, 'blade'))) / attack.rate, crit: attack.crit + m.crit + 0.2 * worn(s, 'tin'), push: 14 * worn(s, 'hammer'),
  }
  if (a.kind === 'aura') emit(g, { k: 'aura', x: h.x, y: h.y, r: a.range, el: a.element })
  if (a.splash) emit(g, { k: 'boom', x: first.x, y: first.y, r: a.splash, el: a.element })
  const hits = a.kind === 'aura' ? near : a.splash ? g.enemies.filter((e) => inRange(e, first.x, first.y, a.splash)) : near.slice(0, a.targets)
  for (const e of hits) {
    if (a.kind === 'beam') emit(g, { k: 'beam', pts: [[h.x, h.y - 26], [e.x, e.y - 6]], el: a.element })
    heroHit(g, e, a, m)
  }
  if (worn(s, 'thunder')) {
    const next = g.enemies.filter((e) => !hits.includes(e) && inRange(e, first.x, first.y, 130)).slice(0, 4)
    if (next.length) emit(g, { k: 'chain', pts: [[first.x, first.y - 6], ...next.map((e): [number, number] => [e.x, e.y - 6])], el: 'bolt' })
    for (const e of next) heroHit(g, e, { ...a, element: 'bolt', dmg: a.dmg * 0.5 * worn(s, 'thunder') }, m)
  }
  g.enemies = g.enemies.filter((e) => e.hp > 0)
}

/** `enemies` is sorted by progress, so the first in range is the most advanced. Returns false if nothing to shoot. */
function fire(g: Game, t: Tower, a: Attack, m: Mods) {
  const [x, y] = SLOTS[t.slot]
  const targets: Enemy[] = []
  for (const e of g.enemies) {
    if (!inRange(e, x, y, a.range)) continue
    targets.push(e)
    if (a.kind !== 'aura' && targets.length >= a.targets) break
  }
  if (!targets.length) return false
  const first = targets[0]
  g.aim[t.slot] = Math.atan2(first.y - y, first.x - x)
  emit(g, { k: 'shot', type: t.type, slot: t.slot })
  if (a.kind === 'aura') {
    emit(g, { k: 'aura', x, y, r: a.range, el: a.element })
    for (const e of targets) hit(g, e, a, m, true, t.type)
  } else if (a.kind === 'beam') {
    for (const e of targets) {
      emit(g, { k: 'beam', pts: [[x, y - 40], [e.x, e.y]], el: a.element })
      hit(g, e, a, m, true, t.type)
    }
  } else if (a.kind === 'chain') {
    const pts: [number, number][] = [[x, y - 50]]
    const done = new Set<Enemy>()
    let e: Enemy | undefined = first
    while (e && done.size <= a.jumps) {
      done.add(e)
      pts.push([e.x, e.y])
      const { x: ex, y: ey }: Enemy = e
      hit(g, e, a, m, false, t.type)
      e = g.enemies.find((n) => !done.has(n) && inRange(n, ex, ey, 95))
    }
    emit(g, { k: 'chain', pts, el: a.element })
  } else {
    // Salvos with fewer enemies than projectiles spread around the leader.
    for (let i = 0; i < a.targets; i++) {
      const e = targets[i] ?? (a.kind === 'lob' ? first : null)
      if (!e) break
      const spread = i >= targets.length ? 45 : 0
      const d = Math.hypot(e.x - x, e.y - y)
      const dur = a.kind === 'lob' ? 0.35 + d / 420 + i * 0.12 : d / 520
      const [px, py] = a.kind === 'lob' ? pointAt(fieldOf(g.save), e.dist + enemySpeed(e, m) * dur, e.road) : [e.x, e.y]
      g.shots.push({
        from: t.type, atk: a, target: a.kind === 'shot' ? e : null, x, y: y - 22, sx: x, sy: y - 22,
        tx: px + (g.rng() - 0.5) * spread, ty: py + (g.rng() - 0.5) * spread, t: 0, dur,
      })
    }
  }
  return true
}

function autoUpgrade(g: Game, m: Mods) {
  const s = g.save
  let best: Tower | null = null
  let cost = (s.gold - reserved(s, m)) * 0.5
  // Gold goes to the towers the horde isn't ready for, if there are any.
  const foe = scaled(s, s.wave) ? s.scales!.element : null
  const fit = s.towers.filter((t) => baseAttack(t, s).element !== foe)
  for (const t of fit.length ? fit : s.towers) {
    const c = stepCost(t.type, t.level, m)
    if (c < cost) [best, cost] = [t, c]
  }
  if (best) upgrade(g, best.slot, 1)
}

/** Advances the world by dt seconds. Callers keep dt small (see loop.ts). */
/** New land goes before the old entrance, so whoever is on the road keeps their place. On the open field, where a
 *  tower may have gone up or down, everybody looks for the way from where they are. */
function reroute(g: Game, field: Field) {
  const { flow } = field
  if (field.map !== 'maze') for (const e of g.enemies) e.dist += field.len - g.field.len
  else for (const e of [...g.enemies, ...g.allies]) {
    const { path, from } = roadOf(g.field, e.road)
    let i = 1
    for (let left = e.dist - from; i < path.length - 1; i++) if ((left -= lengthOf([path[i - 1], path[i]])) < 0) break
    const at = pointAt(g.field, e.dist, e.road)
    const [back, on] = [path[i - 1], path[i]]
    const turns = flow?.isWall(on) && flow.has(back) && !flow.isWall(back)
    const walked = path.slice(0, i)
    const road = turns ? [...walked, at, ...wayOn(field, back)] : [...walked, ...wayOn(field, on)]
    e.road = { path: road, from: field.len - lengthOf(road) }
    e.dist = e.road.from + lengthOf([...walked, at])
  }
  g.field = field
}
export function step(g: Game, dt: number) {
  if (g.decision || g.ending || g.over) return
  const s = g.save
  const m = getMods(g)
  const field = fieldOf(s)
  if (field !== g.field) reroute(g, field)
  g.clock += dt
  s.stats.playTime += dt
  // Choosing the way on an expedition isn't on the clock.
  if (!s.trip || s.trip.left) s.run.time += dt
  if (s.sortie && s.towers.length && (s.sortie.left = Math.max(0, s.sortie.left - dt)) === 0) return void (g.over = true)
  for (const k of Object.keys(g.buffs) as BuffId[]) g.buffs[k] = Math.max(0, g.buffs[k] - dt)
  for (const id of SPELL_IDS) g.spellIn[id] = Math.max(0, g.spellIn[id] - dt)
  g.fury.left -= dt
  g.hushed.left -= dt

  while (g.queue.length && g.queue[0].at <= g.clock) {
    const { type, road } = g.queue.shift()!
    spawn(g, type, s.wave, type === 'boss' ? waveGold(s.wave) * (isSiege(s) ? TITAN_GOLD : 2) : ENEMIES[type].hp * g.goldPerHp, 0, road)
  }

  for (const e of g.enemies) {
    e.dist += enemySpeed(e, m) * dt
    const def = ENEMIES[e.type]
    const awake = !(e.frozen > 0)
    e.frozen -= dt
    e.stun -= dt
    e.dash -= dt
    e.ward -= dt
    if (awake && e.type === 'boss' && e.hp > 0) bossTurn(g, e, dt)
    if (e.parts && e.hp > 0) titanTurn(g, e, dt)
    if (awake && def.blink && e.dist > roadOf(field, e.road).from + 40 && (e.blinkIn -= dt) <= 0) {
      e.blinkIn = def.blink
      emit(g, { k: 'blink', x: e.x, y: e.y })
      e.dist += 70
    }
    if (awake && def.heal) for (const n of g.enemies) if (n !== e && inRange(n, e.x, e.y, 75)) n.hp = Math.min(n.maxHp, n.hp + n.maxHp * def.heal * dt)
    const [x, y] = pointAt(field, e.dist, e.road)
    e.x = x + e.lane
    e.y = y + e.lane
    e.flash -= dt
    if (e.slowT > 0) e.held = (e.held ?? 0) + dt
    e.slowT -= dt
    const [bleed, burn] = [e.bleedT > 0 ? e.bleed * guard(e) * (e.scale === 'phys' ? LEARN.dmg : 1) : 0, e.burnT > 0 ? e.burn * guard(e) * (e.scale === 'fire' ? LEARN.dmg : 1) : 0]
    e.bleedT -= dt
    e.burnT -= dt
    if (bleed + burn && e.hp > 0) {
      credit(g, e.bleedBy, e, bleed * dt, 'phys')
      credit(g, e.burnBy, e, burn * dt, 'fire')
      e.hp -= (bleed + burn) * dt
      if (e.hp <= 0) kill(g, e, m)
    }
    if (e.dist >= field.len && e.hp > 0) {
      g.leaks.push({ type: e.type, wave: e.wave, left: e.hp / e.maxHp, held: (e.held ?? 0) > 1, titan: !!e.parts, at: s.stats.playTime })
      if (g.leaks.length > 60) g.leaks.shift()
      e.hp = 0
      s.lives -= def.leak ?? 1
      g.hurt = true
      emit(g, { k: 'leak' })
      // No card saves a wall from a titan.
      if (e.parts) {
        fell(g)
        g.over = true
        return emit(g, { k: 'breach' })
      }
    }
  }
  if (s.lives <= 0) return breach(g)
  lessons(g, dt, m)
  g.enemies = g.enemies.filter((e) => e.hp > 0).sort((a, b) => b.dist - a.dist)

  g.echoes = g.echoes.filter((x) => {
    x.in -= dt
    if (x.in <= 0) unleash(g, x.id, x.x, x.y)
    return x.in > 0
  })
  burnGround(g, dt)
  if (s.map === 'cliffs' && g.enemies.length && (g.rockIn -= dt) <= 0) {
    g.rockIn = ROCK.every
    // Where they will be when it lands.
    const [x, y] = pointAt(field, g.enemies[0].dist + enemySpeed(g.enemies[0], m) * 0.7, g.enemies[0].road)
    g.shots.push({ from: 'catapult', atk: { ...TOWERS.catapult.attack, splash: ROCK.radius }, strike: ROCK.share, target: null, x: x - 70, y: y - 230, sx: x - 70, sy: y - 230, tx: x, ty: y, t: 0, dur: 0.7 })
  }
  for (const [i, id] of squad(s).entries()) heroTurn(g, g.heroes[i], id, dt, m)
  for (const t of s.towers) {
    g.cooldown[t.slot] -= dt
    if (g.cooldown[t.slot] > 0 || (g.hushed.left > 0 && rowOf(t.slot) === g.hushed.row)) continue
    const a = towerStats(t, m)
    if (besideHero(g, 'captain_mara', ...SLOTS[t.slot])) a.rate *= 1 + MARA_RATE
    if (worn(s, 'crown') && besideHero(g, null, ...SLOTS[t.slot])) a.dmg *= 1 + 0.3 * worn(s, 'crown')
    // Carry the overshoot so fast towers aren't capped by the frame rate; idle towers stay ready.
    const again = m.rules.again && g.rng() < 0.25 * m.rules.again ? 0.12 : 1 / a.rate
    g.cooldown[t.slot] = fire(g, t, a, m) ? Math.max(-dt, g.cooldown[t.slot]) + Math.min(again, 1 / a.rate) : 0
  }

  g.shots = g.shots.filter((p) => {
    p.t += dt
    if (p.target && p.target.hp > 0) [p.tx, p.ty] = [p.target.x, p.target.y]
    const k = Math.min(1, p.t / p.dur)
    p.x = p.sx + (p.tx - p.sx) * k
    p.y = p.sy + (p.ty - p.sy) * k
    if (k < 1) return true
    if (p.atk.splash) {
      emit(g, { k: 'boom', x: p.tx, y: p.ty, r: p.atk.splash, el: p.atk.element })
      for (const e of g.enemies) if (inRange(e, p.tx, p.ty, p.atk.splash)) p.strike ? strike(g, e, p.strike, m) : hit(g, e, p.atk, m, false, p.from)
    } else if (p.target) hit(g, p.target, p.atk, m, false, p.from)
    return false
  })
  g.enemies = g.enemies.filter((e) => e.hp > 0)

  if (s.raid) s.raid.reach = Math.max(s.raid.reach, Math.min(1, (g.enemies[0]?.dist ?? 0) / field.len))
  const few = s.sortie && !g.enemies.some((e) => e.type === 'boss') ? SORTIE.refill : 0
  if (g.fighting && !g.queue.length && g.enemies.length <= few) s.raid ? endRound(g) : waveCleared(g)
  // The rest is what a defender does between waves.
  if (s.raid) return
  if (g.decision) return
  if (!g.fighting && s.towers.length && (!s.trip || s.trip.left)) {
    g.timer -= dt
    if (g.timer <= 0 || s.sortie || (s.auto.wave && s.maxWaveEver >= AUTO_WAVE_AT && g.timer < WAVE_PAUSE - 1)) startWave(g)
  }

  if (s.towers.length) g.goldenIn -= dt
  if (g.goldenIn <= 0) {
    g.goldenIn = (55 + g.rng() * 60) / (1 + astral(s, 'stars'))
    const left = g.rng() < 0.5
    g.golden.push({ kind: 'meteor', x: left ? 20 : W - 20, y: 60 + g.rng() * (H - 260), vx: (left ? 1 : -1) * 46, vy: 14, ttl: 12 })
    say(g, 'first_meteor')
  }
  for (const c of [...g.golden]) {
    c.ttl -= dt
    c.x += c.vx * dt
    c.y += c.vy * dt
    const auto = s.auto.collect && s.astral.gleaner
    // Chests are never lost: they open by themselves when time runs out.
    if ((auto && c.ttl < (c.kind === 'chest' ? 18 : 9)) || (c.kind === 'chest' && c.ttl <= 0)) collectGolden(g, c, false)
    else if (c.ttl <= 0) g.golden = g.golden.filter((x) => x !== c)
  }

  g.autoIn -= dt
  if (g.autoIn <= 0) {
    g.autoIn = 0.4
    evolve(g)
    checkGoals(g)
    if (!s.run.told && s.run.time - s.run.bestAt > STALL && prestigeGain(g)) {
      s.run.told = true
      toast(g, `Hace rato que no avanzas: buen momento para ascender. +${prestigeGain(g)} fragmentos`)
    }
    adapt(g)
    const saving = s.auto.build && autoBuild(g, m)
    if (!saving && s.auto.guild && s.astral.steward) autoGuild(g, m)
    if (!saving && s.auto.upgrade && s.astral.architect) autoUpgrade(g, m)
  }
  g.rateIn -= dt
  if (g.rateIn <= 0) {
    s.goldRate = s.goldRate ? s.goldRate * 0.88 + (g.rateAcc / 5) * 0.12 : g.rateAcc / 5
    g.rateAcc = 0
    g.rateIn = 5
  }
}

/** Debug helper: jump to any wave with its story gates open. */
export function debugJump(g: Game, wave: number) {
  clearField(g)
  const s = g.save
  s.wave = wave
  s.runMaxWave = Math.max(s.runMaxWave, wave - 1)
  s.maxWaveEver = Math.max(s.maxWaveEver, wave - 1)
  checkDecisions(g)
}
