import {
  ASTRAL, AUTO_WAVE_AT, BRANCH_LEVEL, ENEMIES, GUILD, H, PATH_LEN, RELICS, SLOTS, TOWERS, W, enemyHp, fragmentsFor,
  nodeCost, pointAt, waveGold, waveGroups, type Attack, type AstralId, type Element, type EnemyId, type GuildId,
  type ModKey, type TowerId,
} from './content.ts'
import { endingReady, narrative, type Decision, type DoctrineKey, type Effects, type Line } from '../data/narrative.ts'
import { BASE_LIVES, START_GOLD, newSave, type Save, type Tower } from './state.ts'

export interface Enemy {
  type: EnemyId
  wave: number
  hp: number
  maxHp: number
  armor: number
  gold: number
  dist: number
  lane: number
  x: number
  y: number
  slow: number
  slowT: number
  bleed: number
  bleedT: number
  burn: number
  burnT: number
  flash: number
}
export interface Projectile {
  from: TowerId
  atk: Attack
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
export type BuffId = 'dmg' | 'gold' | 'haste'
export type Fx =
  | { k: 'hit'; x: number; y: number; dmg: number; crit: boolean; el: Element }
  | { k: 'boom'; x: number; y: number; r: number; el: Element }
  | { k: 'beam' | 'chain'; pts: [number, number][]; el: Element }
  | { k: 'aura'; x: number; y: number; r: number; el: Element }
  | { k: 'shot'; type: TowerId; slot: number }
  | { k: 'die'; x: number; y: number; color: string; boss: boolean; gold: number }
  | { k: 'text'; x: number; y: number; text: string; color: string }
  | { k: 'build'; x: number; y: number }
  | { k: 'leak' | 'breach' | 'wave' | 'bossWave' | 'golden' | 'prestige' }

export interface Game {
  save: Save
  enemies: Enemy[]
  shots: Projectile[]
  queue: { type: EnemyId; at: number }[]
  goldPerHp: number
  clock: number
  fighting: boolean
  /** Seconds until the next wave starts by itself; frozen until the first tower exists. */
  timer: number
  cooldown: number[]
  aim: number[]
  buffs: Record<BuffId, number>
  golden: Golden[]
  goldenIn: number
  autoIn: number
  rateIn: number
  rateAcc: number
  fx: Fx[]
  dialogue: Line[]
  decision: Decision | null
  ending: string | null
  toasts: { id: number; text: string; until: number }[]
  rng: () => number
}

export const WAVE_PAUSE = 12
const SPEED = 62
const STATUS_TIME = 3

export function createGame(save: Save = newSave(), rng: () => number = Math.random): Game {
  const g: Game = {
    save, enemies: [], shots: [], queue: [], goldPerHp: 0, clock: 0, fighting: false, timer: WAVE_PAUSE,
    cooldown: SLOTS.map(() => 0), aim: SLOTS.map(() => 0), buffs: { dmg: 0, gold: 0, haste: 0 }, golden: [],
    goldenIn: 50, autoIn: 0, rateIn: 5, rateAcc: 0, fx: [], dialogue: [], decision: null, ending: null, toasts: [], rng,
  }
  checkDecisions(g)
  return g
}

// --- Modifiers ---
export type Mods = Record<ModKey, number>
const MULT_KEYS: ModKey[] = ['dmg', 'rate', 'range', 'gold', 'boss', 'fragments', 'status']

export function getMods(g: Pick<Game, 'save' | 'buffs'>): Mods {
  const s = g.save
  const m: Mods = { dmg: 1, rate: 1, range: 1, gold: 1, boss: 1, fragments: 1, status: 1, crit: 0, critDmg: 0, lives: 0, offline: 0, startGold: 0, discount: 0 }
  const add = (mod: ModKey, v: number) => {
    if (MULT_KEYS.includes(mod)) m[mod] *= 1 + v
    else m[mod] += v
  }
  for (const n of GUILD) if (n.mod) add(n.mod, n.per * (s.guild[n.id] ?? 0))
  for (const n of ASTRAL) if (n.mod) add(n.mod, n.per * (s.astral[n.id] ?? 0))
  for (const r of RELICS) add(r.mod, r.per * (s.relics[r.id] ?? 0))
  for (const fx of chosenEffects(s)) {
    m.dmg *= fx.damageMult ?? 1
    m.gold *= fx.goldMult ?? 1
    m.rate *= fx.rateMult ?? 1
    m.fragments *= fx.astralBonus ?? 1
    m.lives += fx.livesBonus ?? 0
  }
  m.dmg *= 1 + s.ngPlus * 0.5
  m.gold *= 1 + s.ngPlus * 0.5
  if (g.buffs.dmg > 0) m.dmg *= 2
  if (g.buffs.gold > 0) m.gold *= 2
  if (g.buffs.haste > 0) m.rate *= 1.5
  return m
}
const chosenEffects = (s: Save): Effects[] =>
  narrative.decisions.flatMap((d) => d.options.filter((o) => s.decisions[d.id] === o.id).map((o) => o.effects))

export const maxLives = (m: Mods) => Math.max(5, BASE_LIVES + m.lives)

// --- Towers ---
export const unlockedWave = (s: Save) => Math.max(s.wave, s.maxWaveEver + 1)
export const isUnlocked = (s: Save, type: TowerId) => unlockedWave(s) >= TOWERS[type].unlockWave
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

export function towerStats(t: Tower, m: Mods): Attack {
  const def = TOWERS[t.type]
  const b = t.branch === null ? undefined : def.branches[t.branch]
  const a = { ...def.attack, ...b?.set }
  a.dmg *= (b?.mult?.dmg ?? 1) * levelFactor(t.level) * m.dmg
  a.rate *= (b?.mult?.rate ?? 1) * m.rate
  a.range *= (b?.mult?.range ?? 1) * m.range
  a.crit = Math.min(1, a.crit + m.crit)
  return a
}

function pay(g: Game, cost: number) {
  if (g.save.gold < cost) return false
  g.save.gold -= cost
  return true
}
const buildFx = (g: Game, slot: number) => emit(g, { k: 'build', x: SLOTS[slot][0], y: SLOTS[slot][1] })

export function build(g: Game, slot: number, type: TowerId) {
  const cost = buildCost(g.save, type, getMods(g))
  if (!SLOTS[slot] || towerAt(g.save, slot) || !isUnlocked(g.save, type) || !pay(g, cost)) return false
  g.save.towers.push({ type, slot, level: 1, branch: null, spent: cost })
  g.cooldown[slot] = 0
  buildFx(g, slot)
  return true
}
export function upgrade(g: Game, slot: number, count: number) {
  const t = towerAt(g.save, slot)
  if (!t) return false
  const plan = upgradePlan(t, getMods(g), count, g.save.gold)
  if (!pay(g, plan.cost)) return false
  t.level += plan.levels
  t.spent += plan.cost
  buildFx(g, slot)
  return true
}
export function chooseBranch(g: Game, slot: number, branch: 0 | 1) {
  const t = towerAt(g.save, slot)
  if (!t || t.branch !== null || t.level < BRANCH_LEVEL) return false
  t.branch = branch
  buildFx(g, slot)
  return true
}
export const sellValue = (t: Tower) => Math.floor(t.spent * 0.7)
export function sell(g: Game, slot: number) {
  const t = towerAt(g.save, slot)
  if (!t) return false
  g.save.gold += sellValue(t)
  g.save.towers = g.save.towers.filter((x) => x !== t)
  return true
}

/** Mutation reinvests 125% of what was spent: it covers the new tower first, the rest becomes levels. */
export function mutationPlan(s: Save, t: Tower, m: Mods) {
  const to = TOWERS[t.type].mutatesTo
  if (!to || !isUnlocked(s, to)) return null
  let credit = t.spent * 1.25 - buildCost(s, to, m)
  const pays = Math.max(0, Math.ceil(-credit))
  let level = 1
  while (credit >= stepCost(to, level, m)) credit -= stepCost(to, level++, m)
  return { to, pays, level }
}
export function mutate(g: Game, slot: number) {
  const t = towerAt(g.save, slot)
  const plan = t && mutationPlan(g.save, t, getMods(g))
  if (!t || !plan || !pay(g, plan.pays)) return false
  Object.assign(t, { type: plan.to, level: plan.level, branch: null, spent: t.spent + plan.pays })
  emit(g, { k: 'boom', x: SLOTS[slot][0], y: SLOTS[slot][1], r: 60, el: 'arcane' })
  buildFx(g, slot)
  return true
}

// --- Trees ---
export function buyGuild(g: Game, id: GuildId) {
  const n = GUILD.find((n) => n.id === id)!
  const level = g.save.guild[id] ?? 0
  if (level >= n.max || (n.needs && (g.save.guild[n.needs[0]] ?? 0) < n.needs[1]) || !pay(g, nodeCost(n, level))) return false
  g.save.guild[id] = level + 1
  if (n.mod === 'lives') g.save.lives += n.per
  return true
}
export function buyAstral(g: Game, id: AstralId) {
  const n = ASTRAL.find((n) => n.id === id)!
  const level = g.save.astral[id] ?? 0
  const cost = nodeCost(n, level)
  if (level >= n.max || (n.needs && (g.save.astral[n.needs[0]] ?? 0) < n.needs[1]) || g.save.fragments < cost) return false
  g.save.fragments -= cost
  g.save.astral[id] = level + 1
  return true
}

// --- Story ---
let toastId = 0
export function toast(g: Game, text: string) {
  g.toasts = [...g.toasts.slice(-3), { id: ++toastId, text, until: Date.now() + 5000 }]
}
export function say(g: Game, key: string, repeat = false) {
  const s = g.save
  const lines = narrative.dialogues[key]
  if (!lines || (!repeat && s.seenDialogues.includes(key))) return
  if (!s.seenDialogues.includes(key)) s.seenDialogues.push(key)
  const vars: Record<string, number> = { wave: s.wave, kills: s.stats.kills, breaches: s.breaches }
  for (const l of lines)
    if (!l.requiresFlag || s.storyFlags.includes(l.requiresFlag))
      g.dialogue.push({ ...l, text: l.text.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? '')) })
}
function checkDecisions(g: Game) {
  const s = g.save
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
  if (readyEndings(g.save).some((id) => !before.includes(id))) toast(g, 'Un final está a tu alcance. Míralo en Crónica.')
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

// --- Run lifecycle ---
function clearField(g: Game) {
  g.enemies = []
  g.shots = []
  g.queue = []
  g.fighting = false
  g.timer = WAVE_PAUSE
}
function resetRun(g: Game) {
  const s = g.save
  // An unopened boss chest holds a permanent relic: open it instead of losing it.
  for (const c of [...g.golden]) if (c.kind === 'chest') collectGolden(g, c, false)
  g.golden = []
  clearField(g)
  Object.assign(s, { wave: 1, runMaxWave: 0, runBossMax: 0, towers: [], guild: {}, goldRate: 0 })
  g.rateAcc = 0
  const m = getMods(g)
  s.gold = START_GOLD + m.startGold
  s.lives = maxLives(m)
}
export const prestigeGain = (g: Game) => Math.floor(fragmentsFor(g.save.runMaxWave) * getMods(g).fragments)
export function prestige(g: Game) {
  const gain = prestigeGain(g)
  if (!gain) return false
  g.save.fragments += gain
  announcingEndings(g, () => g.save.prestige++)
  resetRun(g)
  emit(g, { k: 'prestige' })
  say(g, ({ 1: 'first_prestige', 2: 'second_prestige', 4: 'fourth_prestige' } as Record<number, string>)[g.save.prestige] ?? '')
  checkDecisions(g)
  return true
}
/** New career: story restarts, permanent power and discovered endings stay. */
export function newGamePlus(g: Game) {
  const s = g.save
  Object.assign(s, {
    ngPlus: s.ngPlus + 1, prestige: 0, breaches: 0, storyFlags: [], decisions: {}, seenDialogues: [], doctrineScore: newSave().doctrineScore,
  })
  g.ending = null
  g.decision = null
  g.dialogue = []
  resetRun(g)
  say(g, 'intro')
}

// --- Waves ---
export function startWave(g: Game) {
  const s = g.save
  const groups = waveGroups(s.wave)
  let at = 0.2
  let weight = 0
  for (const grp of groups) {
    const def = ENEMIES[grp.type]
    const gap = Math.max(0.25, (0.95 / Math.sqrt(grp.count / 6)) * (def.radius / 11))
    for (let i = 0; i < grp.count; i++) {
      g.queue.push({ type: grp.type, at })
      at += gap
    }
    if (grp.type !== 'boss') weight += def.hp * grp.count
    at += 1
  }
  g.goldPerHp = waveGold(s.wave) / weight
  g.clock = 0
  g.fighting = true
  emit(g, { k: s.wave % 10 === 0 ? 'bossWave' : 'wave' })
  say(g, `wave_${s.wave}`)
  say(g, `wave_${s.wave}_boss`)
  if (s.wave === 35) say(g, 'act_3')
}
export const canCallWave = (g: Game) =>
  !g.decision && !g.queue.length && !g.enemies.some((e) => e.type === 'boss') && g.enemies.length < 60 && g.save.towers.length > 0
export const callBonus = (g: Game) =>
  Math.ceil(waveGold(g.save.wave) * 0.25 * (g.fighting ? 1 : g.timer / WAVE_PAUSE) * getMods(g).gold)
/** Player-requested wave: pays for the time skipped. */
export function callWave(g: Game) {
  if (!canCallWave(g)) return false
  earn(g, callBonus(g))
  if (g.fighting) advanceWave(g)
  if (!g.decision) startWave(g)
  return true
}
function advanceWave(g: Game) {
  g.save.wave++
  g.fighting = false
  g.timer = WAVE_PAUSE
  checkDecisions(g)
}
function waveCleared(g: Game) {
  const s = g.save
  s.runMaxWave = Math.max(s.runMaxWave, s.wave)
  s.maxWaveEver = Math.max(s.maxWaveEver, s.wave)
  s.lives = Math.min(maxLives(getMods(g)), s.lives + 1)
  if (s.runMaxWave >= 50) say(g, 'prestige_ready')
  advanceWave(g)
}
function breach(g: Game) {
  const s = g.save
  announcingEndings(g, () => s.breaches++)
  say(g, 'first_breach')
  if (s.breaches >= 10) say(g, 'tenth_breach')
  clearField(g)
  s.wave = Math.max(1, s.wave - 3)
  s.lives = maxLives(getMods(g))
  emit(g, { k: 'breach' })
  toast(g, `La muralla cedió. La defensa se repliega a la oleada ${s.wave}.`)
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
    const r = RELICS[Math.floor(g.rng() * RELICS.length)]
    const level = (g.save.relics[r.id] ?? 0) + 1
    g.save.relics[r.id] = level
    label(r.name)
    toast(g, `Reliquia: ${r.name}, nivel ${level} (${r.desc})`)
    say(g, 'first_relic')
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
export const OFFLINE_CAP = 8 * 3600
export function offlineGain(s: Save, seconds: number) {
  const eff = Math.min(1, 0.3 + getMods({ save: s, buffs: { dmg: 0, gold: 0, haste: 0 } }).offline)
  const counted = Math.min(OFFLINE_CAP, Math.max(0, seconds))
  return { gold: Math.floor(s.goldRate * counted * eff), counted, eff }
}
export function applyOffline(g: Game, seconds: number) {
  const r = offlineGain(g.save, seconds)
  earn(g, r.gold)
  return r
}

// --- Combat ---
function emit(g: Game, fx: Fx) {
  if (g.fx.length < 400) g.fx.push(fx)
}
function kill(g: Game, e: Enemy, m: Mods) {
  const s = g.save
  const gold = e.gold * m.gold
  earn(g, gold)
  g.rateAcc += gold / (g.buffs.gold > 0 ? 2 : 1)
  s.stats.kills++
  const boss = e.type === 'boss'
  emit(g, { k: 'die', x: e.x, y: e.y, color: ENEMIES[e.type].color, boss, gold })
  if (!boss) return
  s.stats.bosses++
  if (e.wave > s.runBossMax) {
    s.runBossMax = e.wave
    g.golden.push({ kind: 'chest', x: Math.min(W - 40, Math.max(40, e.x)), y: e.y, vx: 0, vy: 0, ttl: 20 })
  }
}
export function hit(g: Game, e: Enemy, a: Attack, m: Mods, quiet = false) {
  if (e.hp <= 0) return
  let dmg = a.dmg * (e.type === 'boss' ? m.boss : 1)
  if (a.element !== 'arcane') dmg *= 1 - e.armor * (1 - a.pierce)
  const crit = g.rng() < a.crit + (e.bleedT > 0 ? 0.1 : 0)
  if (crit) {
    dmg *= 2 + m.critDmg
    g.save.stats.crits++
  }
  const synergy = (text: string, color: string) => {
    g.save.stats.synergies++
    if (g.rng() < 0.3) emit(g, { k: 'text', x: e.x, y: e.y - 24, text, color })
  }
  if (a.element === 'bolt' && e.slowT > 0) {
    dmg *= 1 + 0.5 * m.status
    synergy('Superconductor', '#a5d8ff')
  }
  if (a.element === 'ice' && e.burnT > 0) {
    dmg += e.burn * e.burnT * 2 * m.status
    e.burnT = 0
    synergy('Choque térmico', '#ffb38a')
  }
  e.hp -= dmg
  e.flash = 0.1
  if (a.slow) {
    e.slow = Math.max(e.slowT > 0 ? e.slow : 0, a.slow * (e.type === 'boss' ? 0.5 : 1))
    e.slowT = 1.5
  }
  if (a.bleed) {
    e.bleed = Math.max(e.bleedT > 0 ? e.bleed : 0, (a.dmg * a.bleed * m.status) / STATUS_TIME)
    e.bleedT = STATUS_TIME
  }
  if (a.burn) {
    e.burn = Math.max(e.burnT > 0 ? e.burn : 0, (a.dmg * a.burn * m.status) / STATUS_TIME)
    e.burnT = STATUS_TIME
  }
  if (!quiet || crit) emit(g, { k: 'hit', x: e.x, y: e.y - 12, dmg, crit, el: a.element })
  if (e.hp <= 0) kill(g, e, m)
}
const inRange = (e: Enemy, x: number, y: number, r: number) => e.hp > 0 && e.dist > 0 && (e.x - x) ** 2 + (e.y - y) ** 2 <= r * r
const enemySpeed = (e: Enemy) =>
  SPEED * ENEMIES[e.type].speed * (e.slowT > 0 ? 1 - e.slow : 1) * (e.type === 'boss' && e.hp < e.maxHp * 0.3 ? 1.5 : 1)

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
    for (const e of targets) hit(g, e, a, m, true)
  } else if (a.kind === 'beam') {
    for (const e of targets) {
      emit(g, { k: 'beam', pts: [[x, y - 26], [e.x, e.y]], el: a.element })
      hit(g, e, a, m, true)
    }
  } else if (a.kind === 'chain') {
    const pts: [number, number][] = [[x, y - 26]]
    const done = new Set<Enemy>()
    let e: Enemy | undefined = first
    while (e && done.size <= a.jumps) {
      done.add(e)
      pts.push([e.x, e.y])
      const { x: ex, y: ey }: Enemy = e
      hit(g, e, a, m)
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
      const [px, py] = a.kind === 'lob' ? pointAt(e.dist + enemySpeed(e) * dur) : [e.x, e.y]
      g.shots.push({
        from: t.type, atk: a, target: a.kind === 'shot' ? e : null, x, y: y - 14, sx: x, sy: y - 14,
        tx: px + (g.rng() - 0.5) * spread, ty: py + (g.rng() - 0.5) * spread, t: 0, dur,
      })
    }
  }
  return true
}

function autoUpgrade(g: Game, m: Mods) {
  let best: Tower | null = null
  let cost = g.save.gold * 0.5
  for (const t of g.save.towers) {
    const c = stepCost(t.type, t.level, m)
    if (c < cost) [best, cost] = [t, c]
  }
  if (best) upgrade(g, best.slot, 1)
}

/** Advances the world by dt seconds. Callers keep dt small (see loop.ts). */
export function step(g: Game, dt: number) {
  if (g.decision || g.ending) return
  const s = g.save
  const m = getMods(g)
  g.clock += dt
  s.stats.playTime += dt
  for (const k of Object.keys(g.buffs) as BuffId[]) g.buffs[k] = Math.max(0, g.buffs[k] - dt)

  while (g.queue.length && g.queue[0].at <= g.clock) {
    const { type } = g.queue.shift()!
    const def = ENEMIES[type]
    const hp = enemyHp(s.wave) * def.hp
    g.enemies.push({
      type, wave: s.wave, hp, maxHp: hp, armor: def.armor, gold: type === 'boss' ? waveGold(s.wave) * 2 : def.hp * g.goldPerHp,
      dist: 0, lane: type === 'boss' ? 0 : (g.rng() - 0.5) * 18, x: -30, y: 120,
      slow: 0, slowT: 0, bleed: 0, bleedT: 0, burn: 0, burnT: 0, flash: 0,
    })
  }

  for (const e of g.enemies) {
    e.dist += enemySpeed(e) * dt
    const [x, y] = pointAt(e.dist)
    e.x = x + e.lane
    e.y = y + e.lane
    e.flash -= dt
    e.slowT -= dt
    const dot = (e.bleedT > 0 ? e.bleed : 0) + (e.burnT > 0 ? e.burn : 0)
    e.bleedT -= dt
    e.burnT -= dt
    if (dot && e.hp > 0) {
      e.hp -= dot * dt
      if (e.hp <= 0) kill(g, e, m)
    }
    if (e.dist >= PATH_LEN && e.hp > 0) {
      e.hp = 0
      s.lives -= e.type === 'boss' ? 10 : 1
      emit(g, { k: 'leak' })
    }
  }
  if (s.lives <= 0) return breach(g)
  g.enemies = g.enemies.filter((e) => e.hp > 0).sort((a, b) => b.dist - a.dist)

  for (const t of s.towers) {
    g.cooldown[t.slot] -= dt
    if (g.cooldown[t.slot] > 0) continue
    const a = towerStats(t, m)
    // Carry the overshoot so fast towers aren't capped by the frame rate; idle towers stay ready.
    g.cooldown[t.slot] = fire(g, t, a, m) ? Math.max(-dt, g.cooldown[t.slot]) + 1 / a.rate : 0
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
      for (const e of g.enemies) if (inRange(e, p.tx, p.ty, p.atk.splash)) hit(g, e, p.atk, m)
    } else if (p.target) hit(g, p.target, p.atk, m)
    return false
  })
  g.enemies = g.enemies.filter((e) => e.hp > 0)

  if (g.fighting && !g.queue.length && !g.enemies.length) waveCleared(g)
  if (g.decision) return
  if (!g.fighting && s.towers.length) {
    g.timer -= dt
    if (g.timer <= 0 || (s.auto.wave && s.maxWaveEver >= AUTO_WAVE_AT && g.timer < WAVE_PAUSE - 1)) startWave(g)
  }

  if (s.towers.length) g.goldenIn -= dt
  if (g.goldenIn <= 0) {
    g.goldenIn = 55 + g.rng() * 60
    const left = g.rng() < 0.5
    g.golden.push({ kind: 'meteor', x: left ? 20 : W - 20, y: 60 + g.rng() * (H - 260), vx: (left ? 1 : -1) * 75, vy: 16, ttl: 12 })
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
    if (s.auto.upgrade && s.astral.architect) autoUpgrade(g, m)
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
