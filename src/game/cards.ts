import { SLOTS, TOWERS, type Attack, type TowerId } from './content.ts'
import type { Mods } from './sim.ts'
import type { Save, Tower } from './state.ts'

/*
 * Every tower fights with a "power" that multiplies its damage. It starts at the value of its row's formation,
 * then the deck plays left to right: some cards add, some multiply. So order matters.
 */

// --- Formations: the "hands" of the map ---
const ROW_YS = [...new Set(SLOTS.map((p) => p[1]))]
export const rowOf = (slot: number) => ROW_YS.indexOf(SLOTS[slot][1])
const ROW_SIZE = ROW_YS.map((y) => SLOTS.filter((p) => p[1] === y).length)

export interface Formation {
  name: string
  power: number
}
export const FORMATIONS = {
  pair: { name: 'Pareja', power: 1.15, hint: '2 torres iguales' },
  twoPair: { name: 'Doble pareja', power: 1.35, hint: '2 y 2 iguales' },
  three: { name: 'Trío', power: 1.4, hint: '3 iguales' },
  mosaic: { name: 'Mosaico', power: 1.6, hint: '4 o más, todas distintas' },
  four: { name: 'Póker', power: 1.8, hint: '4 iguales' },
  full: { name: 'Full', power: 2, hint: '3 y 2 iguales' },
  five: { name: 'Falange', power: 2.3, hint: '5 o más iguales' },
  prism: { name: 'Prisma', power: 2.6, hint: '4 elementos distintos' },
}
export const FULL_ROW = 0.25

/** Best formation a set of towers makes in a row. A complete row of 3 or more adds a bit on top. */
export function formation(types: TowerId[], row: number): Formation {
  const counts = Object.values(Object.groupBy(types, (t) => t)).map((g) => g!.length).sort((a, b) => b - a)
  const [first = 0, second = 0] = counts
  const elements = new Set(types.map((t) => TOWERS[t].attack.element)).size
  const F = FORMATIONS
  const best =
    elements >= 4 ? F.prism
    : first >= 5 ? F.five
    : first >= 3 && second >= 2 ? F.full
    : first === 4 ? F.four
    : first === 1 && types.length >= 4 ? F.mosaic
    : first === 3 ? F.three
    : second === 2 ? F.twoPair
    : first === 2 ? F.pair
    : { name: '', power: 1 }
  const whole = types.length === ROW_SIZE[row] && types.length >= 3
  return { name: best.name || (whole ? 'Fila llena' : ''), power: best.power + (whole ? FULL_ROW : 0) }
}
export const rowTypes = (s: Save, row: number) => s.towers.filter((t) => rowOf(t.slot) === row).map((t) => t.type)
export const formations = (s: Save) => ROW_YS.map((_, row) => formation(rowTypes(s, row), row))

// --- Cards ---
const DECK_SIZE = 5
export const deckSize = (s: Pick<Save, 'astral'>) => DECK_SIZE + (s.astral.deck ?? 0)
export const CARD_EVERY = 5
export type Rarity = 'common' | 'rare' | 'legend'
export const RARITY: Record<Rarity, { name: string; weight: number }> = {
  common: { name: 'Común', weight: 60 },
  rare: { name: 'Rara', weight: 32 },
  legend: { name: 'Legendaria', weight: 8 },
}
/** Effects that live inside combat instead of in the tower's numbers. The value is how many copies are active. */
export type Rule = 'execute' | 'blast' | 'again' | 'synergy'
interface Hand {
  a: Attack
  t: Tower
  m: Mods
  power: number
}
interface CardDef {
  name: string
  desc: string
  rarity: Rarity
  /** A tower to draw on it, or the name of an interface glyph. */
  face: string
  needs?: { text: string; ok: (s: Save) => boolean }
  mods?: (m: Mods) => void
  play?: (h: Hand) => void
}
const boss = (n: number) => ({ text: `Supera la oleada ${n}`, ok: (s: Save) => s.maxWaveEver >= n })
const ascend = (n: number) => ({ text: n > 1 ? `Asciende ${n} veces` : 'Asciende una vez', ok: (s: Save) => s.prestige + s.ngPlus >= n })
const ending = { text: 'Descubre un final', ok: (s: Save) => s.endingsUnlocked.length > 0 }
const rule = (r: Rule) => (m: Mods) => void (m.rules[r] = (m.rules[r] ?? 0) + 1)
const digits = (n: number) => String(Math.floor(Math.max(1, n))).length
const only = (types: TowerId[], play: (h: Hand) => void) => (h: Hand) => void (types.includes(h.t.type) && play(h))

const DEFS = {
  drum: { name: 'Tambor de guerra', desc: 'Fuerza +0.5', rarity: 'common', face: 'drum', play: (h) => void (h.power += 0.5) },
  string: { name: 'Cuerda tensa', desc: 'Arqueros, ballestas y sus fusiones: fuerza +1', rarity: 'common', face: 'archer', play: only(['archer', 'ballista', 'watch', 'flame', 'glacier'], (h) => void (h.power += 1)) },
  quarry: { name: 'Cantera propia', desc: 'Catapultas, cañones, morteros y sus fusiones: fuerza +1', rarity: 'common', face: 'catapult', play: only(['catapult', 'cannon', 'mortar', 'mines', 'colossus'], (h) => void (h.power += 1)) },
  gate: { name: 'Última línea', desc: 'Las tres filas junto al castillo: fuerza +0.8', rarity: 'common', face: 'wall', play: (h) => void (SLOTS[h.t.slot][1] > 480 && (h.power += 0.8)) },
  twins: { name: 'Pareja real', desc: 'Filas con torres repetidas: fuerza +0.7', rarity: 'common', face: 'twins', play: (h) => void (rowTypes(h.m.save, rowOf(h.t.slot)).filter((x, i, all) => all.indexOf(x) !== i).length && (h.power += 0.7)) },
  clover: { name: 'Trébol', desc: '+15% de crítico', rarity: 'common', face: 'clover', mods: (m) => void (m.crit += 0.15) },
  loot: { name: 'Botín', desc: '+40% de oro', rarity: 'common', face: 'coin', mods: (m) => void (m.gold *= 1.4) },
  fuse: { name: 'Mecha corta', desc: '+35% de cadencia, −10% de rango', rarity: 'common', face: 'rate', play: (h) => void ((h.a.rate *= 1.35), (h.a.range *= 0.9)) },
  miser: { name: 'Avaro', desc: 'Fuerza +0.2 por cada cifra de tu oro', rarity: 'common', face: 'chest', play: (h) => void (h.power += 0.2 * digits(h.m.save.gold)) },
  legion: { name: 'Legión', desc: 'Fuerza +0.05 por cada torre en pie', rarity: 'common', face: 'guild', play: (h) => void (h.power += 0.05 * h.m.save.towers.length) },

  hermit: { name: 'Ermitaño', desc: 'Torre sola en su fila: fuerza ×3', rarity: 'rare', face: 'mage', play: (h) => void (rowTypes(h.m.save, rowOf(h.t.slot)).length === 1 && (h.power *= 3)) },
  mirror: { name: 'Espejo', desc: 'Copia la carta de su izquierda', rarity: 'rare', face: 'mirror' },
  bastion: { name: 'Último bastión', desc: 'Con 5 o menos de muralla: fuerza ×3', rarity: 'rare', face: 'heart', play: (h) => void (h.m.save.lives <= 5 && (h.power *= 3)) },
  trophies: { name: 'Trofeos', desc: 'Fuerza +0.3 por cada jefe vencido en esta ascensión', rarity: 'rare', face: 'skull', needs: boss(10), play: (h) => void (h.power += 0.3 * (h.m.save.runBossMax / 10)) },
  wet: { name: 'Pólvora mojada', desc: 'Cañones y morteros congelan en vez de quemar. Fuerza ×1.4', rarity: 'rare', face: 'cannon', needs: boss(15), play: only(['cannon', 'mortar'], (h) => void ((h.power *= 1.4), Object.assign(h.a, { element: 'ice', slow: 0.5, burn: 0 }))) },
  copper: { name: 'Virotes de cobre', desc: 'Las ballestas lanzan rayos que saltan. Fuerza ×1.4', rarity: 'rare', face: 'ballista', needs: boss(15), play: only(['ballista'], (h) => void ((h.power *= 1.4), Object.assign(h.a, { kind: 'chain', element: 'bolt', jumps: Math.max(3, h.a.jumps) }))) },
  giant: { name: 'Matagigantes', desc: 'Daño ×2 a los jefes', rarity: 'rare', face: 'boss', needs: boss(20), mods: (m) => void (m.boss *= 2) },
  execute: { name: 'Verdugo', desc: 'Daño ×2.5 a enemigos con menos del 30% de vida', rarity: 'rare', face: 'damage', needs: boss(10), mods: rule('execute') },
  again: { name: 'Doble toque', desc: '25% de disparar otra vez al instante', rarity: 'rare', face: 'repeat', needs: boss(20), mods: rule('again') },
  melting: { name: 'Crisol', desc: 'Fuerza +0.5 por cada elemento distinto en el mapa', rarity: 'rare', face: 'greekfire', needs: boss(20), play: (h) => void (h.power += 0.5 * new Set(h.m.save.towers.map((t) => TOWERS[t.type].attack.element)).size) },

  blast: { name: 'Reacción en cadena', desc: 'Al morir, cada enemigo estalla y quita 15% de vida alrededor', rarity: 'legend', face: 'bomb', needs: boss(30), mods: rule('blast') },
  glass: { name: 'Corazón de cristal', desc: 'Fuerza ×3. La muralla queda en 5', rarity: 'legend', face: 'shard', needs: boss(20), mods: (m) => void (m.lives = -999), play: (h) => void (h.power *= 3) },
  rows: { name: 'Mariscal', desc: 'El bono de las formaciones vale el doble', rarity: 'legend', face: 'cards', needs: ascend(1), mods: (m) => void (m.rows = m.rows.map((r) => ({ ...r, power: 1 + (r.power - 1) * 2 }))) },
  crown: { name: 'Corona vacía', desc: 'Fuerza ×1, más 0.7 por cada espacio libre del mazo (hasta 6)', rarity: 'legend', face: 'crown', needs: ascend(1), play: (h) => void (h.power *= 1 + 0.7 * Math.min(6, deckSize(h.m.save) - h.m.save.cards.deck.length)) },
  perfect: { name: 'Tormenta perfecta', desc: 'Super\u00adconductor y choque térmico hacen el triple', rarity: 'legend', face: 'storm', needs: ending, mods: rule('synergy') },
} satisfies Record<string, CardDef>

export type CardId = keyof typeof DEFS
export const CARDS: Record<CardId, CardDef> = DEFS
export const CARD_IDS = Object.keys(DEFS) as CardId[]
export const cardUnlocked = (s: Save, id: CardId) => CARDS[id].needs?.ok(s) ?? true

/** The deck as it plays: each mirror becomes the card to its left. */
export function activeCards(deck: CardId[]): CardId[] {
  const out: CardId[] = []
  for (const id of deck) out.push(id === 'mirror' ? (out.at(-1) ?? 'mirror') : id)
  return out
}
/** Plays the deck on a tower: changes its attack and returns its final power. */
export function playHand(a: Attack, t: Tower, m: Mods): number {
  const hand: Hand = { a, t, m, power: m.rows[rowOf(t.slot)].power }
  for (const id of m.cards) CARDS[id].play?.(hand)
  return hand.power
}

/** Three different cards the player doesn't hold, rarer ones less often. */
export function drawOffer(s: Save, rng: () => number): CardId[] {
  const pool = CARD_IDS.filter((id) => cardUnlocked(s, id) && !s.cards.deck.includes(id))
  const offer: CardId[] = []
  while (offer.length < 3 && pool.length) {
    let roll = rng() * pool.reduce((n, id) => n + RARITY[CARDS[id].rarity].weight, 0)
    const i = pool.findIndex((id) => (roll -= RARITY[CARDS[id].rarity].weight) < 0)
    offer.push(...pool.splice(Math.max(0, i), 1))
  }
  return offer
}
