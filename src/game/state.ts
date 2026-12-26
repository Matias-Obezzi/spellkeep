import { SCARS, type Nemesis, type Trophy } from './nemesis.ts'
import { ASTRAL, BOSS_POWERS, ELEMENTS, MASTER_IDS, SEAL, CHALLENGE_IDS, FIELDS, FUSION_IDS, GUILD, HERO_IDS, MAP_IDS, PLAN_SLOTS, RELICS, TOWERS, TOWER_IDS, fieldOf, inMaze, type AstralId, type ChallengeId, type GuildId, type Element, type HeroId, type MapId, type MasterId, type RelicId, type SealId, type TowerId } from './content.ts'
import { CARD_EVERY, CARD_IDS, EVOLVED, GEM_IDS, HAND_IDS, MAX_HAND, deckSize, type CardId, type GemId, type HandId } from './cards.ts'
import { FEAT_IDS, MISSION_IDS, MISSION_SLOTS, type FeatId, type MissionId } from './goals.ts'
import { EVENT_IDS, EVENT_WAIT, type EventId } from './events.ts'
import { SKIN_IDS, type SkinId } from './skins.ts'
import { BEAST_IDS, type BeastId } from './bestiary.ts'
import { GEAR, GEAR_IDS, GEAR_MAX, type GearId, type GearSlot } from './gear.ts'
import { LESSON_IDS, type LessonId } from './guide.ts'
import { MAX_LEVEL, isTripSeed, parseTrip, type Trip } from './trip.ts'
import { duelCode, parseDuel } from './duel.ts'
import { AMMO_IDS, BASE_IDS, CORE_IDS, FREE, PIECE_IDS, type Forge, type PieceId } from './forge.ts'
import { TOWN, type TownId } from './town.ts'
import { EDICT_IDS, type EdictId } from './edict.ts'
import { CROWN, type Debt } from './crown.ts'
import { SORTIE, isSortieSeed, type Sortie } from './sortie.ts'
import { WALL, WALL_IDS, noWalls, type Walls } from './walls.ts'
import { TIDE } from './tide.ts'
import { isMapSeed } from './daily.ts'
import { MAX_SKETCHES, parseSketch } from './sketch.ts'
import { parseRaid, type Raid } from './raid.ts'
import { cleanName, isRelaySeed, parseRelay, type Relay } from './relay.ts'
import { narrative, type Doctrine } from '../data/narrative.ts'

/** ?debug=1 uses its own slot, so testing never touches a real career. */
export const DEBUG = typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug')
export const SAVE_KEY = DEBUG ? 'spellkeep-debug' : 'spellkeep-save'
export const SAVE_VERSION = 1
export const BASE_LIVES = 20
export const START_GOLD = 90

export interface Tower {
  type: TowerId
  slot: number
  level: number
  branch: 0 | 1 | null
  spent: number
  /** Placed by the active plan until it can pay for the real tower. */
  standIn?: true
  /** What the plan put here, while the tower takes another shape against the armor of the horde. */
  was?: Pick<Tower, 'type' | 'level' | 'branch' | 'spent'>
}
export type Planned = Pick<Tower, 'type' | 'slot' | 'branch'>
export interface AudioPrefs {
  sfxVolume: number
  voVolume: number
  musicVolume: number
  voEnabled: boolean
  muted: boolean
}
/** What this run did so far, for the summary at the end. */
export interface Run {
  /** Damage dealt by each kind of tower. */
  dmg: Partial<Record<TowerId, number>>
  kills: number
  bosses: number
  breaches: number
  time: number
  /** Hands of cards dealt. */
  draws: number
  /** Record of the map when the run started. */
  best: number
  /** Time of the last wave record, and whether the player heard that this run is going nowhere. */
  bestAt: number
  told: boolean
  /** Sieges only: see siegePrize. */
  score: number
  /** Damage by element since the last boss: what the horde learns from. */
  el: Partial<Record<Element, number>>
  /** The Crown won't lend again. */
  barred: boolean
}
export const newRun = (best = 0): Run => ({ dmg: {}, kills: 0, bosses: 0, breaches: 0, time: 0, draws: 0, best, score: 0, bestAt: 0, told: false, el: {}, barred: false })
export interface Save {
  version: number
  /** Date of the daily run this is, or week of the siege, or seed of the expedition, or null for the career. */
  daily: string | null
  /** Where the expedition stands. */
  trip: Trip | null
  /** The career's expeditions: hardest level open, how many it won, and whether one was left halfway. */
  trips: { level: number; wins: number; open: boolean }
  /** The career's last daily run: its date, best wave, and how many days it has played. */
  dailies: { date: string; best: number; days: number }
  /** The career's last siege: tries used, best score, and whether one was left halfway. */
  sieges: { week: string; used: number; best: number; open: boolean }
  /** The mark to beat, when this run is a friend's challenge. */
  rival: number | null
  /** The career's last challenge received, as it came in the link. */
  duel: string | null
  /** The attack going on, when this is someone's defense. It is never written down. */
  raid: Raid | null
  /** The career's last defense received, as it came in the link. */
  foe: string | null
  /** The leg going on, when this run is played by many. */
  relay: Relay | null
  /** The career's relays: the one waiting to be played, or halfway, and the last one to pass on. */
  baton: { in: string | null; out: string | null }
  /** Pieces bought for the workshop, and the tower made with them. */
  forge: Forge
  /** People free to work, and the level of each building of the town. */
  folk: number
  town: Partial<Record<TownId, number>>
  /** Part of a fragment the temple has already earned. */
  prayer: number
  /** The drawn map this run is on. */
  sketch: string | null
  /** Maps the player drew or was sent, and the best wave on each. */
  sketches: { code: string; best: number }[]
  /** How the player signs what they send. */
  nick: string
  gold: number
  fragments: number
  wave: number
  /** Highest wave cleared this run / ever. */
  runMaxWave: number
  maxWaveEver: number
  runBossMax: number
  lives: number
  towers: Tower[]
  /** Only on the open field. */
  walls: Walls
  guild: Partial<Record<GuildId, number>>
  astral: Partial<Record<AstralId, number>>
  relics: Partial<Record<RelicId, number>>
  /** Experience of each kind of tower. Permanent. */
  mastery: Partial<Record<TowerId, number>>
  /** Lost on Ascension. `pending` choices wait until the player opens them; `offer` is the current one. */
  cards: {
    deck: CardId[]
    offer: CardId[]
    pending: number
    rerolls: number
    /** Gems by the card that wears them, and the ones waiting for a card. */
    gems: Partial<Record<CardId, GemId>>
    loose: GemId[]
    /** Manuals studied of each formation, and the ones on the table next to the offer. */
    hands: Partial<Record<HandId, number>>
    manuals: HandId[]
  }
  /** Who is at the gate and for how many more waves; the wave that brings the next one, and who came last. */
  event: { id: EventId; left: number } | null
  eventAt: number
  lastEvent: EventId | null
  /** A deal that makes enemies tougher, and richer, for a few waves. */
  omen: { hp: number; gold: number; left: number } | null
  nemesis: Nemesis | null
  trophies: Trophy[]
  /** Who teaches this run. */
  master: MasterId | null
  /** Armor the horde wears against one element, from a wave on. */
  scales: { element: Element; at: number } | null
  /** Five minutes by the clock, and how the career did in them. */
  sortie: Sortie | null
  sorties: { best: number; done: number }
  /** The rule of the next boss, and the wave it comes on; and the last one there was. */
  edict: { id: EdictId; at: number } | null
  lastEdict: EdictId | null
  /** Whether the tide is low now, and the wave it goes down again after. */
  tide: { ready: boolean; next: number }
  /** What is owed to the Crown. */
  debt: Debt | null
  /** Recipes made at least once. */
  fused: TowerId[]
  /** Cards seen evolving at least once. */
  recipes: CardId[]
  /** Boards the game can rebuild by itself, and which one is in use. Each holds a defense per map: plots are unique across maps. */
  plans: Planned[][]
  plan: number
  /** The board of the last ascension, to turn into a plan. */
  lastBoard: Planned[]
  prestige: number
  ngPlus: number
  /** The Seal: how many times it broke, the shards to spend and what they bought. */
  breaks: number
  shards: number
  seal: Partial<Record<SealId, number>>
  /** Ascensions and new careers ever: each one unlocks a skin. */
  rebirths: number
  skins: { towers: SkinId; map: SkinId }
  /** Who fights on the field. */
  hero: HeroId
  /** The other one, once two can fight. */
  second: HeroId | null
  /** Enemies defeated, by kind. */
  slain: Partial<Record<BeastId, number>>
  /** Level of each piece found, and the ones in use. */
  gear: Partial<Record<GearId, number>>
  wearing: Record<GearSlot, GearId | null>
  /** Where this run is fought, and the best wave reached on each map. */
  map: MapId
  mapBest: Partial<Record<MapId, number>>
  /** Rule of this run, and the best wave each one was carried to. */
  challenge: ChallengeId | null
  trials: Partial<Record<ChallengeId, number>>
  /** Current missions; `from` is what their stat was when dealt. */
  missions: { id: MissionId; from: number }[]
  feats: FeatId[]
  breaches: number
  storyFlags: string[]
  doctrineScore: Doctrine
  /** decision id -> chosen option id */
  decisions: Record<string, string>
  seenDialogues: string[]
  /** What the guide has nothing left to say about. */
  lessons: LessonId[]
  endingsUnlocked: string[]
  audioPrefs: AudioPrefs
  speed: number
  auto: { wave: boolean; upgrade: boolean; collect: boolean; build: boolean; guild: boolean; adapt: boolean }
  run: Run
  stats: { kills: number; bosses: number; crits: number; synergies: number; goldEarned: number; goldenClicks: number; spells: number; upgrades: number; calls: number; fusions: number; cards: number; clean: number; streak: number; cleanBosses: number; interrupts: number; missions: number; deals: number; playTime: number }
  goldRate: number
  lastSeen: number
}

export const newCards = (): Save['cards'] => ({ deck: [], offer: [], pending: 0, rerolls: 0, gems: {}, loose: [], hands: {}, manuals: [] })
export const newSave = (): Save => ({
  version: SAVE_VERSION,
  daily: null,
  trip: null,
  trips: { level: 1, wins: 0, open: false },
  rival: null,
  duel: null,
  raid: null,
  foe: null,
  relay: null,
  baton: { in: null, out: null },
  folk: 0,
  town: {},
  prayer: 0,
  sketch: null,
  sketches: [],
  nick: '',
  forge: { owned: [], design: null },
  dailies: { date: '', best: 0, days: 0 },
  sieges: { week: '', used: 0, best: 0, open: false },
  gold: START_GOLD,
  fragments: 0,
  wave: 1,
  runMaxWave: 0,
  maxWaveEver: 0,
  runBossMax: 0,
  lives: BASE_LIVES,
  towers: [],
  walls: noWalls(),
  guild: {},
  astral: {},
  relics: {},
  mastery: {},
  cards: newCards(),
  event: null,
  // The first visitor ever comes when the opening quiets down.
  eventAt: 11,
  lastEvent: null,
  omen: null,
  scales: null,
  sortie: null,
  sorties: { best: 0, done: 0 },
  edict: null,
  lastEdict: null,
  debt: null,
  tide: { ready: false, next: TIDE.from },
  master: null,
  nemesis: null,
  trophies: [],
  fused: [],
  recipes: [],
  plans: Array.from({ length: PLAN_SLOTS }, () => []),
  plan: 0,
  lastBoard: [],
  prestige: 0,
  ngPlus: 0,
  breaks: 0,
  shards: 0,
  seal: {},
  rebirths: 0,
  skins: { towers: 'classic', map: 'classic' },
  hero: 'captain_mara',
  second: null,
  slain: {},
  gear: {},
  wearing: { weapon: null, charm: null },
  map: 'valley',
  mapBest: {},
  challenge: null,
  trials: {},
  missions: [],
  feats: [],
  breaches: 0,
  storyFlags: [],
  doctrineScore: { orderVsAmbition: 0, peopleVsPower: 0, sealVsAscend: 0 },
  decisions: {},
  seenDialogues: [],
  lessons: [],
  endingsUnlocked: [],
  audioPrefs: { sfxVolume: 0.5, voVolume: 0.9, musicVolume: 0.5, voEnabled: true, muted: false },
  speed: 1,
  auto: { wave: false, upgrade: true, collect: true, build: true, guild: true, adapt: true },
  run: newRun(),
  stats: { kills: 0, bosses: 0, crits: 0, synergies: 0, goldEarned: 0, goldenClicks: 0, spells: 0, upgrades: 0, calls: 0, fusions: 0, cards: 0, clean: 0, streak: 0, cleanBosses: 0, interrupts: 0, missions: 0, deals: 0, playTime: 0 },
  goldRate: 0,
  lastSeen: Date.now(),
})

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
const num = (v: unknown, d: number, min = 0, max = Number.MAX_VALUE) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d
const int = (v: unknown, d: number, min = 0, max = 1e6) => Math.floor(num(v, d, min, max))
const strs = (v: unknown, allowed: string[]) =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && allowed.includes(x)))] : []

/** Rebuilds a Save from untrusted JSON (localStorage or a pasted export). Throws if it isn't one. */
export function parseSave(data: unknown): Save {
  const s = obj(data)
  if (typeof s.version !== 'number') throw new Error('No es una partida de Spellkeep')
  if (s.version > SAVE_VERSION) throw new Error('La partida es de una versión más nueva del juego')
  const d = newSave()
  const levels = <K extends string>(v: unknown, nodes: { id: K; max?: number }[]) => {
    const o = obj(v)
    return Object.fromEntries(nodes.map((n) => [n.id, int(o[n.id], 0, 0, n.max ?? 9999)]).filter(([, l]) => l)) as Partial<Record<K, number>>
  }
  const sameKeys = <T extends object>(v: unknown, def: T, min = 0, max?: number): T => {
    const o = obj(v)
    return Object.fromEntries(
      Object.entries(def).map(([k, x]) => [k, typeof x === 'boolean' ? (typeof o[k] === 'boolean' ? o[k] : x) : num(o[k], x as number, min, max)]),
    ) as T
  }
  const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
  const astral = levels(s.astral, ASTRAL)
  const seal = levels(s.seal, SEAL)
  const sketch = isMapSeed(s.daily) && parseSketch(s.sketch) ? (s.sketch as string) : null
  const map = sketch ? 'custom' : MAP_IDS.find((id) => id === s.map) ?? 'valley'
  const here = fieldOf({ map, astral, sketch }).slots
  const anywhere = MAP_IDS.flatMap((id) => FIELDS[id][astral.estate ?? 0].slots)
  /** Real towers on real plots, one per plot, next to the raw entry they came from. */
  const board = (v: unknown, plots: number[]) => {
    const slots = new Set<number>()
    return list(v).map(obj).flatMap((raw): { raw: typeof raw; at: Planned }[] => {
      const slot = int(raw.slot, -1, -1)
      if (typeof raw.type !== 'string' || !Object.hasOwn(TOWERS, raw.type) || !plots.includes(slot) || slots.has(slot)) return []
      slots.add(slot)
      return [{ raw, at: { type: raw.type as TowerId, slot, branch: raw.branch === 0 || raw.branch === 1 ? raw.branch : null } }]
    })
  }
  const planned = (v: unknown) => board(v, anywhere).map((x) => x.at)
  const towers = board(s.towers, here).map(({ raw, at }): Tower => {
    const [was] = raw.was ? board([{ ...obj(raw.was), slot: at.slot }], here) : []
    return {
      ...at, level: int(raw.level, 1, 1, 5000), spent: num(raw.spent, 0), ...(raw.standIn === true && { standIn: true }),
      ...(was && { was: { type: was.at.type, branch: was.at.branch, level: int(was.raw.level, 1, 1, 5000), spent: num(was.raw.spent, 0) } }),
    }
  })
  const used = new Set<number>()
  const steps = new Set(FIELDS.maze[astral.estate ?? 0].slots.filter(inMaze))
  // Runs from before the walls get their first pieces.
  const walls: Walls = map !== 'maze' ? noWalls() : {
    hand: s.walls ? list(obj(s.walls).hand).flatMap((v) => WALL_IDS.find((id) => id === v) ?? []).slice(0, WALL.hand) : WALL_IDS.slice(0, WALL.start),
    built: list(obj(s.walls).built).map(obj).flatMap((raw) => {
      const cells = [...new Set(list(raw.cells).map((x) => int(x, -1, -1)))].filter((x) => steps.has(x) && !used.has(x))
      if (cells.length !== 4) return []
      cells.forEach((x) => used.add(x))
      return [{ cells, level: int(raw.level, 1, 1, WALL.max) }]
    }),
  }
  const prestige = int(s.prestige, 0)
  const ngPlus = int(s.ngPlus, 0, 0, 100)
  const rebirths = int(s.rebirths, prestige + ngPlus)
  const skins = obj(s.skins)
  const skin = (v: unknown): SkinId => (SKIN_IDS.slice(0, rebirths + 1).find((id) => id === v) ?? 'classic')
  const dec = obj(s.decisions)
  const cards = obj(s.cards)
  const held = strs(cards.deck, CARD_IDS) as CardId[]
  const gem = (v: unknown) => GEM_IDS.find((id) => id === v)
  const gemsOf = (ids: CardId[]) => Object.fromEntries(ids.flatMap((id) => { const g = gem(obj(cards.gems)[id]); return g ? [[id, g]] : [] })) as Save['cards']['gems']
  const deck = held.slice(0, deckSize({ astral, cards: { ...newCards(), deck: held, gems: gemsOf(held) } }))
  const missions = list(s.missions).map(obj)
  const run = obj(s.run)
  const dailies = obj(s.dailies)
  const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v)
  const sieges = obj(s.sieges)
  const isWeek = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-W\d\d$/.test(v)
  const duel = parseDuel(s.duel)
  const [trip, trips] = [obj(s.trip), obj(s.trips)]
  const towerNums = (v: unknown) => Object.fromEntries(TOWER_IDS.map((id) => [id, num(obj(v)[id], 0)]).filter(([, n]) => n))
  const [event, omen] = [obj(s.event), obj(s.omen)]
  const scales = obj(s.scales)
  const foe = obj(s.nemesis)
  const trophy = (v: unknown): Trophy => ({ wave: int(obj(v).wave, 10, 10, 4000), scar: int(obj(v).scar, 0, 0, SCARS.length - 1) })
  const element = (v: unknown) => ELEMENTS.find((x) => x === v)
  const edict = (v: unknown) => EDICT_IDS.find((id) => id === v)
  const eventId = (v: unknown) => EVENT_IDS.find((id) => id === v) ?? null
  const visitor = eventId(event.id)
  const gear = levels(s.gear, GEAR_IDS.map((id) => ({ id, max: GEAR_MAX })))
  const wearing = (slot: GearSlot) => GEAR_IDS.find((id) => gear[id] && GEAR[id].slot === slot && id === obj(s.wearing)[slot]) ?? null
  const baton = (k: 'in' | 'out') => (parseRelay(obj(s.baton)[k]) ? (obj(s.baton)[k] as string) : null)
  const owned = (strs(obj(s.forge).owned, PIECE_IDS) as PieceId[]).filter((id) => !FREE.includes(id))
  const drawn = obj(obj(s.forge).design)
  const has = <T extends PieceId>(ids: T[], v: unknown) => ids.find((id) => id === v && (FREE.includes(id) || owned.includes(id)))
  const [base, ammo, core] = [has(BASE_IDS, drawn.base), has(AMMO_IDS, drawn.ammo), has(CORE_IDS, drawn.core)]
  const plan = base && ammo && core ? { base, ammo, core } : null
  const options = narrative.decisions.flatMap((q) => q.options)
  return {
    version: SAVE_VERSION,
    daily: isDate(s.daily) || isWeek(s.daily) || isTripSeed(s.daily) || isRelaySeed(s.daily) || isSortieSeed(s.daily) || sketch ? (s.daily as string) : null,
    trip: isTripSeed(s.daily) ? parseTrip(s.daily, int(trip.level, 1, 1, MAX_LEVEL), list(trip.path).map((x) => int(x, -1, -1)), int(trip.left, 0), int(trip.bought, 0, 0, 99)) : null,
    trips: { level: int(trips.level, 1, 1, MAX_LEVEL), wins: int(trips.wins, 0), open: trips.open === true },
    sieges: { week: isWeek(sieges.week) ? sieges.week : '', used: int(sieges.used, 0, 0, 3), best: int(sieges.best, 0, 0, 9999), open: sieges.open === true },
    dailies: { date: isDate(dailies.date) ? dailies.date : '', best: int(dailies.best, 0, 0, 4000), days: int(dailies.days, 0) },
    sortie: isSortieSeed(s.daily) ? { left: num(obj(s.sortie).left, SORTIE.seconds, 0, SORTIE.seconds), taps: int(obj(s.sortie).taps, 0) } : null,
    sorties: { best: int(obj(s.sorties).best, 0, 0, 4000), done: int(obj(s.sorties).done, 0) },
    rival: typeof s.rival === 'number' ? int(s.rival, 0) : null,
    duel: duel && duelCode(duel),
    raid: null,
    foe: parseRaid(s.foe) && (s.foe as string),
    relay: isRelaySeed(s.daily) ? (parseRelay(obj(s.relay).code)?.relay ?? null) : null,
    baton: { in: baton('in'), out: baton('out') },
    forge: { owned, design: plan && { ...plan, name: cleanName(String(drawn.name), 14).trim() || 'Mi torre' } },
    // Careers from before the town bring the people of their best run.
    folk: num(s.folk, int(s.maxWaveEver, 0, 0, 200)),
    town: levels(s.town, TOWN),
    prayer: num(s.prayer, 0, 0, 1),
    sketch,
    sketches: list(s.sketches).map(obj).filter((x) => parseSketch(x.code)).slice(0, MAX_SKETCHES).map((x) => ({ code: x.code as string, best: int(x.best, 0, 0, 4000) })),
    nick: typeof s.nick === 'string' ? cleanName(s.nick) : '',
    gold: num(s.gold, d.gold),
    fragments: int(s.fragments, 0, 0, Number.MAX_SAFE_INTEGER),
    wave: int(s.wave, 1, 1, 4000),
    runMaxWave: int(s.runMaxWave, 0, 0, 4000),
    maxWaveEver: int(s.maxWaveEver, 0, 0, 4000),
    runBossMax: int(s.runBossMax, 0, 0, 4000),
    lives: int(s.lives, d.lives, 1),
    towers,
    walls,
    guild: levels(s.guild, GUILD),
    astral,
    relics: levels(s.relics, RELICS),
    mastery: towerNums(s.mastery),
    cards: {
      deck,
      offer: (strs(cards.offer, CARD_IDS) as CardId[]).filter((id) => !deck.includes(id)).slice(0, 3 + (seal.hand ?? 0)),
      // Runs from before the deck existed get the cards they would have earned.
      pending: int(cards.pending, s.cards ? 0 : Math.min(10, Math.floor(int(s.runMaxWave, 0, 0, 4000) / CARD_EVERY)), 0, 999),
      rerolls: int(cards.rerolls, 0, 0, 99),
      gems: gemsOf(deck),
      loose: list(cards.loose).flatMap((v) => gem(v) ?? []).slice(0, 40),
      hands: levels(cards.hands, HAND_IDS.map((id) => ({ id, max: MAX_HAND }))),
      manuals: strs(cards.manuals, HAND_IDS) as HandId[],
    },
    event: visitor && { id: visitor, left: int(event.left, 1, 1, EVENT_WAIT) },
    eventAt: int(s.eventAt, int(s.wave, 1, 1, 4000) + 2, 0, 4100),
    lastEvent: eventId(s.lastEvent),
    omen: s.omen ? { hp: num(omen.hp, 1, 1, 2), gold: num(omen.gold, 1, 1, 3), left: int(omen.left, 1, 1, 9) } : null,
    nemesis: s.nemesis ? {
      ...trophy(s.nemesis), wins: int(foe.wins, 1, 1, 99), born: int(foe.born, 0),
      powers: BOSS_POWERS.map((p) => p.id).filter((id) => list(foe.powers).includes(id)).slice(0, 3),
    } : null,
    trophies: list(s.trophies).slice(0, 200).map(trophy),
    master: MASTER_IDS.find((id) => id === s.master) ?? null,
    scales: element(scales.element) ? { element: element(scales.element)!, at: int(scales.at, 1, 1, 4100) } : null,
    edict: edict(obj(s.edict).id) ? { id: edict(obj(s.edict).id)!, at: int(obj(s.edict).at, 1, 1, 4100) } : null,
    lastEdict: edict(s.lastEdict) ?? null,
    tide: { ready: !s.daily && obj(s.tide).ready === true, next: int(obj(s.tide).next, TIDE.from, 1, 4100) },
    debt: s.debt ? { at: int(obj(s.debt).at, 1, 1, 4100), paid: int(obj(s.debt).paid, 0, 0, CROWN.payments.length - 1) } : null,
    fused: strs(s.fused, FUSION_IDS) as TowerId[],
    recipes: strs(s.recipes, EVOLVED) as CardId[],
    plans: d.plans.map((_, i) => planned(list(s.plans)[i])),
    plan: int(s.plan, 0, 0, PLAN_SLOTS - 1),
    lastBoard: planned(s.lastBoard),
    prestige,
    ngPlus,
    breaks: int(s.breaks, 0),
    shards: int(s.shards, 0),
    seal,
    rebirths,
    skins: { towers: skin(skins.towers), map: skin(skins.map) },
    hero: HERO_IDS.find((id) => id === s.hero) ?? 'captain_mara',
    second: HERO_IDS.find((id) => id === s.second) ?? null,
    slain: levels(s.slain, BEAST_IDS.map((id) => ({ id, max: 1e9 }))),
    gear,
    wearing: { weapon: wearing('weapon'), charm: wearing('charm') },
    map,
    // Careers from before the maps were all fought in the valley.
    mapBest: s.mapBest ? levels(s.mapBest, MAP_IDS.map((id) => ({ id }))) : { valley: int(s.maxWaveEver, 0, 0, 4000) },
    challenge: CHALLENGE_IDS.find((id) => id === s.challenge) ?? null,
    trials: levels(s.trials, CHALLENGE_IDS.map((id) => ({ id }))),
    missions: MISSION_IDS.flatMap((id) => missions.filter((m) => m.id === id).slice(0, 1).map((m) => ({ id, from: num(m.from, 0) }))).slice(0, MISSION_SLOTS),
    feats: strs(s.feats, FEAT_IDS) as FeatId[],
    breaches: int(s.breaches, 0),
    storyFlags: strs(s.storyFlags, options.map((o) => o.flag)),
    doctrineScore: sameKeys(s.doctrineScore, d.doctrineScore, -99, 99),
    decisions: Object.fromEntries(
      narrative.decisions.filter((q) => q.options.some((o) => o.id === dec[q.id])).map((q) => [q.id, dec[q.id] as string]),
    ),
    seenDialogues: strs(s.seenDialogues, Object.keys(narrative.dialogues)),
    // Careers from before the guide already know their way around.
    lessons: (s.lessons ? strs(s.lessons, LESSON_IDS) : int(s.maxWaveEver, 0) >= 10 ? [...LESSON_IDS] : []) as LessonId[],
    endingsUnlocked: strs(s.endingsUnlocked, narrative.endings.map((e) => e.id)),
    audioPrefs: sameKeys(s.audioPrefs, d.audioPrefs, 0, 1),
    speed: int(s.speed, 1, 1, 3 + (seal.tempo ?? 0)),
    auto: sameKeys(s.auto, d.auto),
    run: {
      dmg: towerNums(run.dmg),
      kills: int(run.kills, 0), bosses: int(run.bosses, 0), breaches: int(run.breaches, 0), time: num(run.time, 0), draws: int(run.draws, 0), best: int(run.best, int(s.maxWaveEver, 0), 0, 4000), score: int(run.score, 0, 0, 9999), bestAt: num(run.bestAt, 0), told: run.told === true, barred: run.barred === true, el: Object.fromEntries(ELEMENTS.map((x) => [x, num(obj(run.el)[x], 0)]).filter(([, n]) => n)),
    },
    stats: sameKeys(s.stats, d.stats),
    goldRate: num(s.goldRate, 0),
    lastSeen: num(s.lastSeen, Date.now(), 0, Date.now()),
  }
}

// Saves are ASCII-only (ids and numbers), so btoa is safe.
export const exportSave = (s: Save) => btoa(JSON.stringify(s))
export function importSave(code: string): Save {
  let data: unknown
  try {
    data = JSON.parse(atob(code.trim()))
  } catch {
    throw new Error('El código está incompleto o dañado')
  }
  return parseSave(data)
}
