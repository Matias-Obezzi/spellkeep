import { CARD_IDS, GEM_IDS, HAND_IDS, deckSize, type CardId } from './cards.ts'
import { FIXED_MAPS, GUILD, MAP_IDS, RELICS, TOWERS, TOWER_IDS, fieldOf, type TowerId } from './content.ts'
import { narrative } from '../data/narrative.ts'
import { START_GOLD, newCards, newRun, newSave, type Save, type Tower } from './state.ts'

/*
 * One run played by many: each one holds the wall for ten waves and passes everything on in a link, as it stands.
 * It ends when the wall falls. Like challenges, there is no server and it pays nothing.
 * shortcut: whoever gets the link can play their leg again, a server would be needed to count only the first try.
 */
export const LEG = 10
/** Extra enemy life per wave from the second leg on, compounding, so a good team still falls some day. */
export const RELAY_RAMP = 1.05
const MAX_LEGS = 40
const MAX_NAME = 10
export interface Leg {
  name: string
  waves: number
  kills: number
  /** The kind of tower that did the most damage. */
  top: TowerId | null
}
export interface Relay {
  /** The link this leg started from. */
  code: string
  legs: Leg[]
  /** Last wave of this leg. */
  until: number
}
export const isRelaySeed = (v: unknown): v is string => typeof v === 'string' && /^posta-[a-z0-9]{1,8}$/.test(v)
/** Letters, numbers and single spaces: it travels in a link and lands on someone else's screen. */
export const cleanName = (v: string, max = MAX_NAME) => [...v.replace(/[^\p{L}\p{N} ]/gu, '').replace(/ +/g, ' ').trimStart()].slice(0, max).join('')

// --- The link ---
// Everything goes by its place in these lists: new towers, cards, maps and upgrades must be added at the end of theirs.
const b36 = (n: number, size: number) => Math.min(36 ** size - 1, Math.max(0, Math.round(n))).toString(36).padStart(size, '0')
/** Four characters for any amount of gold, good to one part in a thousand. */
const pack = (n: number) => {
  const zeros = Math.min(35, Math.max(0, Math.floor(Math.log10(Math.max(1, n))) - 3))
  return b36(n / 10 ** zeros, 3) + b36(zeros, 1)
}
const unpack = (v: string) => parseInt(v.slice(0, 3), 36) * 10 ** parseInt(v[3], 36)
const packLevels = (nodes: { id: string }[], levels: Partial<Record<string, number>>) => nodes.map((n) => b36(levels[n.id] ?? 0, 2)).join('').replace(/(00)+$/, '')
const unpackLevels = (nodes: { id: string; max?: number }[], v: string) =>
  Object.fromEntries((v.match(/../g) ?? []).slice(0, nodes.length).map((x, i) => [nodes[i].id, Math.min(nodes[i].max ?? 999, parseInt(x, 36))]).filter(([, l]) => l))

export const topTower = (s: Save) => (Object.entries(s.run.dmg) as [TowerId, number][]).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
/** What the player did in the leg going on. */
export const legOf = (s: Save, name: string): Leg => ({ name: cleanName(name).trim() || 'Alguien', waves: s.runMaxWave - (s.relay!.until - LEG), kills: s.run.kills, top: topTower(s) })
/** Gems of the deck, one by one, then the level of each formation and then the loose gems. Runs without any keep the shorter link. */
const extras = ({ cards: { deck, gems, hands, loose } }: Save) => {
  const all = [...deck.map((id) => (gems[id] ? GEM_IDS.indexOf(gems[id]) + 1 : 0)), ...HAND_IDS.map((id) => hands[id] ?? 0), ...loose.map((id) => GEM_IDS.indexOf(id) + 1)]
  return all.some(Boolean) ? [all.map((n) => b36(n, 1)).join('')] : []
}
const write = (s: Save, legs: Leg[]) => [
  s.daily!.slice(6), MAP_IDS.indexOf(s.map), s.wave, s.lives, pack(s.gold), s.run.draws, s.cards.pending,
  s.cards.deck.map((id) => b36(CARD_IDS.indexOf(id), 2)).join(''), packLevels(GUILD, s.guild), packLevels(RELICS, s.relics),
  s.towers.map((t) => b36(TOWER_IDS.indexOf(t.type), 1) + b36(t.slot, 2) + b36(t.level, 2) + (t.branch ?? 2) + pack(t.spent)).join(''),
  legs.map((l) => [l.name, l.waves, l.kills, l.top ? TOWER_IDS.indexOf(l.top) : 'x'].join('-')).join('_'),
  ...extras(s),
  // Chats cut a link at a run of dots or at a dash in its end, so nothing goes empty.
].map((x) => (x === '' ? 'n' : x)).join('.')
/** The run as the next one gets it. */
export const relayCode = (s: Save, name: string) => write(s, [...s.relay!.legs, legOf(s, name)])
/** A run nobody has played yet. */
export function firstRelay(rng = Math.random) {
  const seed = rng().toString(36).slice(2, 9) || '0'
  return write({ ...newSave(), daily: `posta-${seed}`, map: FIXED_MAPS[Math.floor(rng() * FIXED_MAPS.length)], gold: START_GOLD * 1.5, cards: { ...newCards(), pending: 1 } }, [])
}
/** The run in a link, ready to go on, or null if there is anything wrong with it. */
export function parseRelay(code: unknown): Save | null {
  const m = typeof code === 'string' && code.length < 4000 &&
    /^([a-z0-9]{1,8})\.(\d)\.(\d{1,4})\.(\d{1,3})\.([\da-z]{4})\.(\d{1,4})\.(\d{1,2})\.((?:[\da-z]{2}){0,20})\.((?:[\da-z]{2})*)\.((?:[\da-z]{2})*)\.((?:[\da-z]{5}[012][\da-z]{4}){0,60})\.([^.]+)(?:\.([\da-z]{8,80}))?$/u.exec(code.split('.').map((x, i) => (i > 6 && i < 11 && x === 'n' ? '' : x)).join('.'))
  if (!m) return null
  const [, seed, map, wave, lives, gold, draws, pending, deck, guild, relics, towers, legs, more = ''] = m
  const at = +wave
  if (!MAP_IDS[+map] || at < 1 || at > 3000 || +lives < 1) return null
  const s: Save = {
    ...newSave(), daily: `posta-${seed}`, map: MAP_IDS[+map], wave: at, runMaxWave: at - 1, lives: +lives, gold: unpack(gold), eventAt: at + 2,
    guild: unpackLevels(GUILD, guild), relics: unpackLevels(RELICS, relics), astral: { deck: 2 }, maxWaveEver: 60, runBossMax: at - 1,
    seenDialogues: Object.keys(narrative.dialogues), // There are cards that count the bosses beaten since the start.
    run: { ...newRun(), draws: +draws, bosses: Math.floor((at - 1) / 10) },
  }
  const held = [...new Set((deck.match(/../g) ?? []).map((c): CardId | undefined => CARD_IDS[parseInt(c, 36)]).filter((id) => id !== undefined))]
  const digits = [...more].map((c) => parseInt(c, 36))
  const gem = (n: number) => GEM_IDS[n - 1] ?? null
  s.cards = {
    ...newCards(), pending: +pending, deck: held,
    gems: Object.fromEntries(held.flatMap((id, i) => (gem(digits[i]) ? [[id, gem(digits[i])]] : []))),
    hands: Object.fromEntries(HAND_IDS.map((id, i) => [id, digits[held.length + i] || 0]).filter(([, n]) => n)),
    loose: digits.slice(held.length + HAND_IDS.length).flatMap((n) => gem(n) ?? []),
  }
  s.cards.deck = held.slice(0, deckSize(s))
  const { slots } = fieldOf(s)
  for (const t of towers.match(/.{10}/g) ?? []) {
    const tower: Tower = { type: TOWER_IDS[parseInt(t[0], 36)], slot: parseInt(t.slice(1, 3), 36), level: Math.max(1, parseInt(t.slice(3, 5), 36)), branch: t[5] === '2' ? null : (+t[5] as 0 | 1), spent: unpack(t.slice(6)) }
    if (!tower.type || tower.type === 'custom' || !slots.includes(tower.slot) || s.towers.some((x) => x.slot === tower.slot)) return null
    if (tower.branch !== null && !TOWERS[tower.type].branches[tower.branch]) tower.branch = null
    s.towers.push(tower)
  }
  const done = legs !== 'n' ? legs.split('_').map((l): Leg | null => {
    const [, name, waves, kills, top] = /^([^-]+)-(\d{1,2})-(\d{1,7})-(\d{1,2}|x)$/u.exec(l) ?? []
    return name && cleanName(name) === name ? { name, waves: +waves, kills: +kills, top: TOWER_IDS[+top] ?? null } : null
  }) : []
  if (done.length > MAX_LEGS || done.includes(null)) return null
  s.relay = { code: code as string, legs: done as Leg[], until: at - 1 + LEG }
  return s
}
/** Only looks and preferences come along from the career. */
export const newRelay = (code: string, { audioPrefs, skins, rebirths, speed }: Save): Save => ({ ...parseRelay(code)!, audioPrefs: { ...audioPrefs }, skins: { ...skins }, rebirths, speed })
export const canPass = (s: Save) => s.relay!.legs.length + 1 < MAX_LEGS
