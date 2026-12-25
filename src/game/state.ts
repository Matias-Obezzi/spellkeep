import { ASTRAL, FUSION_IDS, GUILD, RELICS, SLOTS, TOWERS, type AstralId, type GuildId, type RelicId, type TowerId } from './content.ts'
import { CARD_EVERY, CARD_IDS, DECK_SIZE, type CardId } from './cards.ts'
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
}
export interface AudioPrefs {
  sfxVolume: number
  voVolume: number
  voEnabled: boolean
  muted: boolean
}
export interface Save {
  version: number
  gold: number
  fragments: number
  wave: number
  /** Highest wave cleared this run / ever. */
  runMaxWave: number
  maxWaveEver: number
  runBossMax: number
  lives: number
  towers: Tower[]
  guild: Partial<Record<GuildId, number>>
  astral: Partial<Record<AstralId, number>>
  relics: Partial<Record<RelicId, number>>
  /** Lost on Ascension. `pending` choices wait until the player opens them; `offer` is the current one. */
  cards: { deck: CardId[]; offer: CardId[]; pending: number; rerolls: number }
  /** Recipes made at least once. */
  fused: TowerId[]
  prestige: number
  ngPlus: number
  breaches: number
  storyFlags: string[]
  doctrineScore: Doctrine
  /** decision id -> chosen option id */
  decisions: Record<string, string>
  seenDialogues: string[]
  endingsUnlocked: string[]
  audioPrefs: AudioPrefs
  speed: number
  auto: { wave: boolean; upgrade: boolean; collect: boolean }
  stats: { kills: number; bosses: number; crits: number; synergies: number; goldEarned: number; goldenClicks: number; playTime: number }
  goldRate: number
  lastSeen: number
}

export const newSave = (): Save => ({
  version: SAVE_VERSION,
  gold: START_GOLD,
  fragments: 0,
  wave: 1,
  runMaxWave: 0,
  maxWaveEver: 0,
  runBossMax: 0,
  lives: BASE_LIVES,
  towers: [],
  guild: {},
  astral: {},
  relics: {},
  cards: { deck: [], offer: [], pending: 0, rerolls: 0 },
  fused: [],
  prestige: 0,
  ngPlus: 0,
  breaches: 0,
  storyFlags: [],
  doctrineScore: { orderVsAmbition: 0, peopleVsPower: 0, sealVsAscend: 0 },
  decisions: {},
  seenDialogues: [],
  endingsUnlocked: [],
  audioPrefs: { sfxVolume: 0.5, voVolume: 0.9, voEnabled: true, muted: false },
  speed: 1,
  auto: { wave: false, upgrade: true, collect: true },
  stats: { kills: 0, bosses: 0, crits: 0, synergies: 0, goldEarned: 0, goldenClicks: 0, playTime: 0 },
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
  const slots = new Set<number>()
  const towers = (Array.isArray(s.towers) ? s.towers : []).map(obj).flatMap((t): Tower[] => {
    const slot = int(t.slot, -1, -1)
    if (typeof t.type !== 'string' || !Object.hasOwn(TOWERS, t.type) || slot < 0 || slot >= SLOTS.length || slots.has(slot)) return []
    slots.add(slot)
    return [{ type: t.type as TowerId, slot, level: int(t.level, 1, 1, 5000), branch: t.branch === 0 || t.branch === 1 ? t.branch : null, spent: num(t.spent, 0) }]
  })
  const dec = obj(s.decisions)
  const cards = obj(s.cards)
  const deck = (strs(cards.deck, CARD_IDS) as CardId[]).slice(0, DECK_SIZE)
  const options = narrative.decisions.flatMap((q) => q.options)
  return {
    version: SAVE_VERSION,
    gold: num(s.gold, d.gold),
    fragments: int(s.fragments, 0, 0, Number.MAX_SAFE_INTEGER),
    wave: int(s.wave, 1, 1, 4000),
    runMaxWave: int(s.runMaxWave, 0, 0, 4000),
    maxWaveEver: int(s.maxWaveEver, 0, 0, 4000),
    runBossMax: int(s.runBossMax, 0, 0, 4000),
    lives: int(s.lives, d.lives, 1),
    towers,
    guild: levels(s.guild, GUILD),
    astral: levels(s.astral, ASTRAL),
    relics: levels(s.relics, RELICS),
    cards: {
      deck,
      offer: (strs(cards.offer, CARD_IDS) as CardId[]).filter((id) => !deck.includes(id)).slice(0, 3),
      // Runs from before the deck existed get the cards they would have earned.
      pending: int(cards.pending, s.cards ? 0 : Math.min(2 * DECK_SIZE, Math.floor(int(s.runMaxWave, 0, 0, 4000) / CARD_EVERY)), 0, 999),
      rerolls: int(cards.rerolls, 0, 0, 99),
    },
    fused: strs(s.fused, FUSION_IDS) as TowerId[],
    prestige: int(s.prestige, 0),
    ngPlus: int(s.ngPlus, 0, 0, 100),
    breaches: int(s.breaches, 0),
    storyFlags: strs(s.storyFlags, options.map((o) => o.flag)),
    doctrineScore: sameKeys(s.doctrineScore, d.doctrineScore, -99, 99),
    decisions: Object.fromEntries(
      narrative.decisions.filter((q) => q.options.some((o) => o.id === dec[q.id])).map((q) => [q.id, dec[q.id] as string]),
    ),
    seenDialogues: strs(s.seenDialogues, Object.keys(narrative.dialogues)),
    endingsUnlocked: strs(s.endingsUnlocked, narrative.endings.map((e) => e.id)),
    audioPrefs: sameKeys(s.audioPrefs, d.audioPrefs, 0, 1),
    speed: int(s.speed, 1, 1, 3),
    auto: sameKeys(s.auto, d.auto),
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
