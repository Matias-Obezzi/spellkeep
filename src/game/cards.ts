import { ROW_OF, SLOTS, TOWERS, fieldOf, type Attack, type Element, type TowerId } from './content.ts'
import type { Mods } from './sim.ts'
import type { Save, Tower } from './state.ts'

/*
 * Every tower fights with a "power" that multiplies its damage. It starts at the value of its row's formation,
 * then the deck plays left to right: some cards add, some multiply. So order matters.
 */

// --- Formations: the "hands" of the map ---
export const rowOf = (slot: number) => ROW_OF[slot]
/** Plots in a row of the current map. */
export const rowSize = (s: Save, row: number) => fieldOf(s).rows[row]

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

/** Best formation a set of towers makes in a row of `size` plots. A complete row of 3 or more adds a bit on top. */
export function formation(types: TowerId[], size: number): Formation {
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
  const whole = isWhole(types, size)
  return { name: best.name || (whole ? 'Fila llena' : ''), power: best.power + (whole ? FULL_ROW : 0) }
}
const isWhole = (types: TowerId[], size: number) => types.length === size && types.length >= 3
export const rowTypes = (s: Save, row: number) => s.towers.filter((t) => rowOf(t.slot) === row).map((t) => t.type)
export const formations = (s: Save) => fieldOf(s).rows.map((size, row) => formation(rowTypes(s, row), size))


// --- Cards ---
const DECK_SIZE = 5
export const deckSize = (s: Pick<Save, 'astral'>) => DECK_SIZE + (s.astral.deck ?? 0)
export const CARD_EVERY = 5
export type Rarity = 'common' | 'rare' | 'legend' | 'curse' | 'evolved'
export const RARITY: Record<Rarity, { name: string; weight: number }> = {
  common: { name: 'Común', weight: 60 },
  rare: { name: 'Rara', weight: 32 },
  legend: { name: 'Legendaria', weight: 8 },
  /** Stronger than anything else, at a price. */
  curse: { name: 'Maldita', weight: 20 },
  /** Never dealt: another card turns into it. */
  evolved: { name: 'Evolucionada', weight: 0 },
}
/** Effects that live inside combat instead of in the tower's numbers. The value is how many copies are active. */
export type Rule = 'execute' | 'blast' | 'again' | 'synergy' | 'bard' | 'interest' | 'chill' | 'surge' | 'blood' | 'rush'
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
  /** The card that becomes this one, next to a tower of that kind and level. */
  from?: { card: string; tower: TowerId; level: number }
  mods?: (m: Mods) => void
  play?: (h: Hand) => void
}
const boss = (n: number) => ({ text: `Supera la oleada ${n}`, ok: (s: Save) => s.maxWaveEver >= n })
const ascend = (n: number) => ({ text: n > 1 ? `Asciende ${n} veces` : 'Asciende una vez', ok: (s: Save) => s.prestige + s.ngPlus >= n })
const ending = { text: 'Descubre un final', ok: (s: Save) => s.endingsUnlocked.length > 0 }
const rule = (r: Rule) => (m: Mods) => void (m.rules[r] = (m.rules[r] ?? 0) + 1)
const digits = (n: number) => String(Math.floor(Math.max(1, n))).length
const element = (...els: Element[]) => (h: Hand) => void (els.includes(h.a.element) && (h.power += 1))
const only = (types: TowerId[], play: (h: Hand) => void) => (h: Hand) => void (types.includes(h.t.type) && play(h))

const DEFS = {
  drum: { name: 'Tambor de guerra', desc: 'Fuerza +0.5', rarity: 'common', face: 'drum', play: (h) => void (h.power += 0.5) },
  string: { name: 'Cuerda tensa', desc: 'Arqueros, ballestas y sus fusiones: fuerza +1', rarity: 'common', face: 'archer', play: only(['archer', 'ballista', 'watch', 'flame', 'glacier'], (h) => void (h.power += 1)) },
  quarry: { name: 'Cantera propia', desc: 'Catapultas, cañones, morteros y sus fusiones: fuerza +1', rarity: 'common', face: 'catapult', play: only(['catapult', 'cannon', 'mortar', 'mines', 'colossus'], (h) => void (h.power += 1)) },
  gate: { name: 'Última línea', desc: 'Las tres filas junto al castillo: fuerza +0.8', rarity: 'common', face: 'wall', play: (h) => void (SLOTS[h.t.slot][1] >= fieldOf(h.m.save).near && (h.power += 0.8)) },
  twins: { name: 'Pareja real', desc: 'Filas con torres repetidas: fuerza +0.7', rarity: 'common', face: 'twins', play: (h) => void (rowTypes(h.m.save, rowOf(h.t.slot)).filter((x, i, all) => all.indexOf(x) !== i).length && (h.power += 0.7)) },
  clover: { name: 'Trébol', desc: '+15% de crítico', rarity: 'common', face: 'clover', mods: (m) => void (m.crit += 0.15) },
  loot: { name: 'Botín', desc: '+40% de oro', rarity: 'common', face: 'coin', mods: (m) => void (m.gold *= 1.4) },
  fuse: { name: 'Mecha corta', desc: '+35% de cadencia, −10% de rango', rarity: 'common', face: 'rate', play: (h) => void ((h.a.rate *= 1.35), (h.a.range *= 0.9)) },
  miser: { name: 'Avaro', desc: 'Fuerza +0.2 por cada cifra de tu oro', rarity: 'common', face: 'chest', play: (h) => void (h.power += 0.2 * digits(h.m.save.gold)) },
  legion: { name: 'Legión', desc: 'Fuerza +0.05 por cada torre en pie', rarity: 'common', face: 'guild', play: (h) => void (h.power += 0.05 * h.m.save.towers.length) },
  anvil: { name: 'Yunque', desc: 'Fuerza +0.03 por nivel de la torre (hasta +2)', rarity: 'common', face: 'up', play: (h) => void (h.power += Math.min(2, 0.03 * h.t.level)) },
  coals: { name: 'Brasas', desc: 'Torres de fuego: fuerza +1', rarity: 'common', face: 'flame', play: element('fire') },
  gale: { name: 'Temporal', desc: 'Torres de hielo y de rayo: fuerza +1', rarity: 'common', face: 'typhoon', play: element('ice', 'bolt') },
  lens: { name: 'Lente arcana', desc: 'Torres arcanas y de ácido: fuerza +1', rarity: 'common', face: 'obelisk', play: element('arcane', 'acid') },
  mason: { name: 'Albañiles', desc: '+10 de muralla', rarity: 'common', face: 'wall', mods: (m) => void (m.lives += 10) },
  rampart: { name: 'Muralla viva', desc: 'Fuerza +0.04 por cada punto de muralla en pie', rarity: 'common', face: 'palisade', play: (h) => void (h.power += 0.04 * h.m.save.lives) },
  bard: { name: 'Juglar', desc: 'Los estandartes dan 25% más de cadencia a su fila', rarity: 'common', face: 'banner', mods: rule('bard') },
  interest: { name: 'Prestamista', desc: 'Al despejar una oleada ganas 5% de tu oro, con un tope', rarity: 'common', face: 'mint', mods: rule('interest') },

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
  monolith: { name: 'Monocultivo', desc: 'Fuerza +0.15 por cada otra torre igual en el mapa', rarity: 'rare', face: 'colossus', play: (h) => void (h.power += 0.15 * (h.m.save.towers.filter((t) => t.type === h.t.type).length - 1)) },
  rainbow: { name: 'Arcoíris', desc: 'Filas con Prisma o Mosaico: fuerza ×1.5', rarity: 'rare', face: 'prism', needs: boss(15), play: (h) => void ([FORMATIONS.prism.name, FORMATIONS.mosaic.name].includes(h.m.rows[rowOf(h.t.slot)].name) && (h.power *= 1.5)) },
  ranks: { name: 'Filas cerradas', desc: 'Filas completas: fuerza ×1.6', rarity: 'rare', face: 'watch', needs: boss(10), play: (h) => void (isWhole(rowTypes(h.m.save, rowOf(h.t.slot)), rowSize(h.m.save, rowOf(h.t.slot))) && (h.power *= 1.6)) },
  collector: { name: 'Coleccionista', desc: 'Fuerza +0.2 por cada otra carta del mazo', rarity: 'rare', face: 'story', play: (h) => void (h.power += 0.2 * (h.m.save.cards.deck.length - 1)) },
  gambler: { name: 'Tahúr', desc: 'Fuerza ×1.25 por cada carta legendaria o maldita del mazo', rarity: 'rare', face: 'astral', needs: boss(25), play: (h) => void (h.power *= 1.25 ** h.m.save.cards.deck.filter((id) => ['legend', 'curse'].includes(CARDS[id].rarity)).length) },
  veteran: { name: 'Veteranos', desc: 'Fuerza +0.02 por cada oleada superada en esta ascensión', rarity: 'rare', face: 'flag', needs: boss(20), play: (h) => void (h.power += 0.02 * h.m.save.runMaxWave) },
  runes: { name: 'Runas vivas', desc: 'Los hechizos recargan 40% más rápido', rarity: 'rare', face: 'snow', needs: boss(10) },
  surge: { name: 'Eco rúnico', desc: 'Lanzar un hechizo da frenesí a todas las torres por 6 s', rarity: 'rare', face: 'meteor', needs: boss(10), mods: rule('surge') },
  chill: { name: 'Hielo fino', desc: 'Los enemigos frenados o congelados reciben 40% más de daño', rarity: 'rare', face: 'glacier', needs: boss(15), mods: rule('chill') },
  venom: { name: 'Ponzoña', desc: 'Sangrado, quemadura y sinergias hacen el doble', rarity: 'rare', face: 'caustic', needs: boss(15), mods: (m) => void (m.status *= 2) },

  blast: { name: 'Reacción en cadena', desc: 'Al morir, cada enemigo estalla y quita 15% de vida alrededor', rarity: 'legend', face: 'bomb', needs: boss(30), mods: rule('blast') },
  glass: { name: 'Corazón de cristal', desc: 'Fuerza ×3. La muralla queda en 5', rarity: 'legend', face: 'shard', needs: boss(20), mods: (m) => void (m.lives = -999), play: (h) => void (h.power *= 3) },
  rows: { name: 'Mariscal', desc: 'El bono de las formaciones vale el doble', rarity: 'legend', face: 'cards', needs: ascend(1), mods: (m) => void (m.rows = m.rows.map((r) => ({ ...r, power: 1 + (r.power - 1) * 2 }))) },
  crown: { name: 'Corona vacía', desc: 'Fuerza ×1, más 0.7 por cada espacio libre del mazo (hasta 6)', rarity: 'legend', face: 'crown', needs: ascend(1), play: (h) => void (h.power *= 1 + 0.7 * Math.min(6, deckSize(h.m.save) - h.m.save.cards.deck.length)) },
  perfect: { name: 'Tormenta perfecta', desc: 'Super\u00adconductor y choque térmico hacen el triple', rarity: 'legend', face: 'storm', needs: ending, mods: rule('synergy') },
  phoenix: { name: 'Fénix', desc: 'Cuando la muralla cae, la repara y arrasa el camino. Se gasta al usarse', rarity: 'legend', face: 'wings', needs: boss(25) },
  midas: { name: 'Rey Midas', desc: 'Fuerza ×1, más 0.1 por cada cifra de tu oro', rarity: 'legend', face: 'ingots', needs: boss(30), play: (h) => void (h.power *= 1 + 0.1 * digits(h.m.save.gold)) },
  encore: { name: 'Bis', desc: 'Vuelve a jugar la primera carta del mazo', rarity: 'legend', face: 'music', needs: boss(20) },

  pact: { name: 'Pacto de sangre', desc: 'Fuerza ×3. Cada oleada cuesta 2 de muralla', rarity: 'curse', face: 'drop', needs: boss(20), mods: rule('blood'), play: (h) => void (h.power *= 3) },
  greed: { name: 'Codicia', desc: 'Oro ×2.5. Fuerza ×0.7', rarity: 'curse', face: 'eye', needs: boss(20), mods: (m) => void (m.gold *= 2.5), play: (h) => void (h.power *= 0.7) },
  hollow: { name: 'Orden rota', desc: 'Fuerza ×4. Las formaciones no puntúan', rarity: 'curse', face: 'mines', needs: boss(25), mods: (m) => void (m.rows = m.rows.map(() => ({ name: '', power: 1 }))), play: (h) => void (h.power *= 4) },
  clock: { name: 'Reloj roto', desc: 'Cadencia ×2. Los enemigos caminan 25% más rápido', rarity: 'curse', face: 'clock', needs: boss(30), mods: rule('rush'), play: (h) => void (h.a.rate *= 2) },

  gale2: { name: 'Vendaval de astillas', desc: 'Arqueros, ballestas y sus fusiones: fuerza ×2.5 y un blanco más', rarity: 'evolved', face: 'archer', from: { card: 'string', tower: 'ballista', level: 30 }, play: only(['archer', 'ballista', 'watch', 'flame', 'glacier'], (h) => void ((h.power *= 2.5), h.a.targets++)) },
  avalanche: { name: 'Montaña que cae', desc: 'Catapultas, cañones, morteros y sus fusiones: fuerza ×2.5 y 30% más de área', rarity: 'evolved', face: 'colossus', from: { card: 'quarry', tower: 'catapult', level: 30 }, play: only(['catapult', 'cannon', 'mortar', 'mines', 'colossus'], (h) => void ((h.power *= 2.5), (h.a.splash *= 1.3))) },
  sun: { name: 'Sol cautivo', desc: 'Torres de fuego: fuerza ×2.5 y queman el doble', rarity: 'evolved', face: 'greekfire', from: { card: 'coals', tower: 'greekfire', level: 30 }, play: (h) => void (h.a.element === 'fire' && ((h.power *= 2.5), (h.a.burn *= 2))) },
  tempest: { name: 'Ojo de la tormenta', desc: 'Torres de hielo y de rayo: fuerza ×2.5. Los rayos saltan 2 veces más', rarity: 'evolved', face: 'storm', from: { card: 'gale', tower: 'storm', level: 25 }, play: (h) => void (['ice', 'bolt'].includes(h.a.element) && ((h.power *= 2.5), h.a.kind === 'chain' && (h.a.jumps += 2))) },
  prophecy: { name: 'Pupila del Sello', desc: 'Torres arcanas y de ácido: fuerza ×2.5 y 20% más de rango', rarity: 'evolved', face: 'obelisk', from: { card: 'lens', tower: 'obelisk', level: 25 }, play: (h) => void (['arcane', 'acid'].includes(h.a.element) && ((h.power *= 2.5), (h.a.range *= 1.2))) },
  host: { name: 'Ejército sin nombre', desc: 'Fuerza ×1.5, y +0.1 por cada torre en pie', rarity: 'evolved', face: 'banner', from: { card: 'legion', tower: 'banner', level: 15 }, play: (h) => void (h.power = h.power * 1.5 + 0.1 * h.m.save.towers.length) },
  tithe: { name: 'Diezmo real', desc: 'Oro ×2.2', rarity: 'evolved', face: 'mint', from: { card: 'loot', tower: 'mint', level: 15 }, mods: (m) => void (m.gold *= 2.2) },
  living: { name: 'Bosque amurallado', desc: '+15 de muralla. Fuerza +0.08 por cada punto en pie', rarity: 'evolved', face: 'palisade', from: { card: 'rampart', tower: 'palisade', level: 30 }, mods: (m) => void (m.lives += 15), play: (h) => void (h.power += 0.08 * h.m.save.lives) },
  oracle: { name: 'Sabio de la cumbre', desc: 'Torre sola en su fila: fuerza ×7', rarity: 'evolved', face: 'mage', from: { card: 'hermit', tower: 'mage', level: 40 }, play: (h) => void (rowTypes(h.m.save, rowOf(h.t.slot)).length === 1 && (h.power *= 7)) },
  philosopher: { name: 'Piedra filosofal', desc: 'Fuerza ×1, más 0.4 por cada elemento distinto en el mapa', rarity: 'evolved', face: 'prism', from: { card: 'melting', tower: 'alembic', level: 25 }, play: (h) => void (h.power *= 1 + 0.4 * new Set(h.m.save.towers.map((t) => TOWERS[t.type].attack.element)).size) },
  thousand: { name: 'Mil flechas', desc: '60% de disparar otra vez al instante', rarity: 'evolved', face: 'watch', from: { card: 'again', tower: 'archer', level: 60 }, mods: (m) => void (m.rules.again = (m.rules.again ?? 0) + 2.4) },
} satisfies Record<string, CardDef>

export type CardId = keyof typeof DEFS
export const CARDS: Record<CardId, CardDef> = DEFS
export const CARD_IDS = Object.keys(DEFS) as CardId[]
/** Cards that only exist by turning another one into them. */
export const EVOLVED = CARD_IDS.filter((id) => CARDS[id].from)
/** What a card can become. */
export const evolutionOf = (card: CardId) => EVOLVED.find((id) => CARDS[id].from!.card === card)
export const cardUnlocked = (s: Save, id: CardId) => CARDS[id].needs?.ok(s) ?? true

/** The deck as it plays: a mirror becomes the card to its left, an encore the first one. */
export function activeCards(deck: CardId[]): CardId[] {
  const out: CardId[] = []
  for (const id of deck) out.push((id === 'mirror' ? out.at(-1) : id === 'encore' ? out[0] : id) ?? id)
  return out
}
/** Plays the deck on a tower: changes its attack and returns its final power. */
export function playHand(a: Attack, t: Tower, m: Mods): number {
  const hand: Hand = { a, t, m, power: m.rows[rowOf(t.slot)].power }
  for (const id of m.cards) CARDS[id].play?.(hand)
  return hand.power
}

/** Three different cards the player doesn't hold, or four, rarer ones less often. `only` limits them to some rarities. */
export function drawOffer(s: Save, rng: () => number, only?: Rarity[]): CardId[] {
  const { deck } = s.cards
  // A card that already evolved doesn't come back as it was.
  const pool = CARD_IDS.filter((id) => !CARDS[id].from && !deck.includes(evolutionOf(id) ?? id) && (!only || only.includes(CARDS[id].rarity)) && cardUnlocked(s, id) && !deck.includes(id))
  const offer: CardId[] = []
  while (offer.length < 3 + (s.seal.hand ?? 0) && pool.length) {
    let roll = rng() * pool.reduce((n, id) => n + RARITY[CARDS[id].rarity].weight, 0)
    const i = pool.findIndex((id) => (roll -= RARITY[CARDS[id].rarity].weight) < 0)
    offer.push(...pool.splice(Math.max(0, i), 1))
  }
  return offer
}
