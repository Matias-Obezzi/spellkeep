import { CARDS, CARD_IDS, cardUnlocked, drawOffer, passGem, type Rarity } from './cards.ts'
import { waveGold } from './content.ts'
import type { Game, Mods } from './sim.ts'
import type { Save } from './state.ts'

/*
 * Visitors: between waves someone shows up with a deal. They wait a few waves and leave.
 */
export interface Visit {
  g: Game
  m: Mods
  maxLives: number
  earn: (gold: number) => void
  /** Luck of this visit. */
  rng: () => number
}
interface Choice {
  label: string
  desc: string
  /** Price, in waves' worth of gold. */
  cost?: number
  ok?: (v: Visit) => boolean
  /** The deal stays on the table after it, dearer each time. */
  stay?: true
  /** Does it, and returns what to tell the player. */
  go: (v: Visit) => string
}
interface EventDef {
  name: string
  text: string
  icon: 'coin' | 'eye' | 'build' | 'mirror' | 'heart' | 'music' | 'drop' | 'cards'
  open?: (s: Save) => boolean
  choices: Choice[]
}
/** Waves between visits, and how long each one waits. */
export const EVENT_EVERY = [6, 9]
export const EVENT_WAIT = 3

const worth = ({ g, m }: Visit, waves: number) => Math.ceil(waveGold(g.save.wave) * waves * m.gold)
const mend = ({ g, maxLives }: Visit, n: number) => void (g.save.lives = Math.min(maxLives, g.save.lives + n))
const levels = (n: number) => ({ g }: Visit) => g.save.towers.forEach((t) => void (t.level += n))
const takesCards = (s: Save) => s.challenge !== 'bare'
const best: Rarity[] = ['legend', 'curse']
const strong = (s: Save) => CARD_IDS.some((id) => best.includes(CARDS[id].rarity) && cardUnlocked(s, id) && !s.cards.deck.includes(id))
const leave = (label: string): Choice => ({ label, desc: 'No pasa nada', go: () => '' })
const bet = (share: number) => (v: Visit) => {
  const stake = Math.floor(v.g.save.gold * share)
  if (v.rng() < 0.5) {
    v.earn(stake)
    return 'Cara. Ganas la apuesta.'
  }
  v.g.save.gold -= stake
  return 'Cruz. El tahúr guarda la moneda y se va rápido.'
}

export const EVENTS = {
  merchant: {
    name: 'Mercader errante', icon: 'coin', text: 'Trae un cajón de cartas y otro de ladrillos. Cobra por los dos.',
    choices: [
      { label: 'Comprar una carta', desc: 'Eliges una entre tres', cost: 5, ok: (v) => takesCards(v.g.save), go: (v) => (v.g.save.cards.pending++, '') },
      { label: 'Comprar ladrillos', desc: '+8 de muralla, hasta el máximo', cost: 2.5, ok: (v) => v.g.save.lives < v.maxLives, go: (v) => (mend(v, 8), 'La muralla vuelve a parecer una muralla.') },
      leave('Seguir de largo'),
    ],
  },
  /** Only at the shops of an expedition. */
  bazaar: {
    name: 'Tienda del camino', icon: 'coin', text: 'Compra lo que quieras. Cada cosa que lleves encarece la siguiente.', open: () => false,
    choices: [
      { label: 'Una carta', desc: 'Eliges una entre tres', cost: 3, stay: true, go: (v) => (v.g.save.cards.pending++, '') },
      {
        label: 'Una carta rara o mejor', desc: 'Eliges una entre tres', cost: 6, stay: true,
        go: ({ g, rng }) => (Object.assign(g.save.cards, { pending: g.save.cards.pending + 1, offer: drawOffer(g.save, rng, ['rare', ...best]) }), ''),
      },
      { label: 'El herrero', desc: '+3 niveles para todas tus torres', cost: 5, stay: true, ok: (v) => v.g.save.towers.length > 0, go: (v) => (levels(3)(v), 'Todas las torres subieron tres niveles.') },
      { label: 'Ladrillos', desc: '+8 de muralla, hasta el máximo', cost: 2, stay: true, ok: (v) => v.g.save.lives < v.maxLives, go: (v) => (mend(v, 8), 'La muralla vuelve a parecer una muralla.') },
      { label: 'Seguir viaje', desc: 'Vuelves al mapa', go: () => '' },
    ],
  },
  dice: {
    name: 'El tahúr del puente', icon: 'eye', text: 'Tira una moneda y jura que es normal. Si aciertas, dobla lo que pongas.',
    choices: [
      { label: 'Apostar la mitad de tu oro', desc: 'Cara o cruz', go: bet(0.5) },
      { label: 'Apostar una décima parte', desc: 'Cara o cruz', go: bet(0.1) },
      leave('No jugar'),
    ],
  },
  smith: {
    name: 'Herrero de paso', icon: 'build', text: 'Tiene una tarde libre y un martillo enorme. No cobra: quiere practicar.', open: (s) => s.towers.length > 1,
    choices: [
      {
        label: 'Que afile la mejor', desc: '+6 niveles para tu torre de mayor nivel',
        go: ({ g }) => (g.save.towers.reduce((a, b) => (b.level > a.level ? b : a)).level += 6, 'Tu mejor torre quedó como nueva. Mejor que nueva.'),
      },
      { label: 'Que reparta el trabajo', desc: '+1 nivel para todas tus torres', go: (v) => (levels(1)(v), 'Todas las torres subieron un nivel.') },
    ],
  },
  ruin: {
    name: 'La ruina que zumba', icon: 'mirror', text: 'Una torre rota canta al costado del camino. Quien la toca se fortalece. El enemigo también la oye.', open: (s) => s.towers.length > 1,
    choices: [
      {
        label: 'Tocarla', desc: '+3 niveles para todas tus torres. Por 4 oleadas, los enemigos tienen 40% más de vida',
        go: (v) => (levels(3)(v), (v.g.save.omen = { hp: 1.4, gold: 1, left: 4 }), 'Las torres crecieron. Del otro lado, algo contestó.'),
      },
      { label: 'Taparla con piedras', desc: '+3 de muralla', go: (v) => (mend(v, 3), 'Sobraron piedras para la muralla.') },
    ],
  },
  caravan: {
    name: 'Caravana de refugiados', icon: 'heart', text: 'Treinta personas, dos carros y una cabra. Piden pasar antes de que anochezca.', open: (s) => !s.daily,
    choices: [
      { label: 'Abrirles el portón', desc: '−4 de muralla. Pagan con todo lo que traen', ok: (v) => v.g.save.lives > 4, go: (v) => ((v.g.save.lives -= 4), v.earn(worth(v, 5)), 'La cabra también pagó.') },
      { label: 'Escoltarlos hasta el valle', desc: '+1 fragmento', cost: 4, go: (v) => (v.g.save.fragments++, 'Llegaron todos. Te dejaron un fragmento.') },
      leave('Que sigan su camino'),
    ],
  },
  horn: {
    name: 'El cuerno del desertor', icon: 'music', text: 'Un desertor te regala el cuerno que llama a su ejército. Dice que pagan bien por perder.',
    choices: [
      {
        label: 'Soplarlo', desc: 'Por 3 oleadas, los enemigos tienen 60% más de vida y dan 150% más de oro',
        go: (v) => ((v.g.save.omen = { hp: 1.6, gold: 2.5, left: 3 }), 'Se oyó hasta el otro lado de la frontera.'),
      },
      { label: 'Fundirlo', desc: 'Un poco de oro', go: (v) => (v.earn(worth(v, 1)), 'Era de buen bronce.') },
    ],
  },
  altar: {
    name: 'Altar de la fractura', icon: 'drop', text: 'La piedra está tibia. Ofrece cartas que nadie debería tener, y no acepta oro.', open: (s) => takesCards(s) && strong(s),
    choices: [
      {
        label: 'Ofrecer la muralla', desc: 'Pierdes la mitad de la muralla. Eliges entre cartas legendarias y malditas', ok: (v) => v.g.save.lives >= 6,
        go: ({ g, rng }) => {
          g.save.lives = Math.ceil(g.save.lives / 2)
          Object.assign(g.save.cards, { pending: g.save.cards.pending + 1, offer: drawOffer(g.save, rng, best) })
          return ''
        },
      },
      leave('Alejarse despacio'),
    ],
  },
  forger: {
    name: 'El falsificador', icon: 'cards', text: 'Copia cartas a la perfección. También las compra, sin preguntar de dónde salieron.', open: (s) => takesCards(s) && s.challenge !== 'keep' && s.cards.deck.length > 0,
    choices: [
      {
        label: 'Cambiar tu última carta', desc: 'Te da otra al azar, rara o mejor',
        go: ({ g, rng }) => {
          const { deck } = g.save.cards
          const [id] = drawOffer(g.save, rng, ['rare', ...best])
          if (!id) return 'No tenía ninguna que te faltara.'
          passGem(g.save, deck.at(-1)!, id)
          deck[deck.length - 1] = id
          return `Ahora tienes ${CARDS[id].name}.`
        },
      },
      {
        label: 'Venderle tu última carta', desc: 'Paga lo de seis oleadas',
        go: (v) => {
          const { deck, gems, loose } = v.g.save.cards
          const id = deck.pop()!
          if (gems[id]) loose.push(gems[id])
          delete gems[id]
          v.earn(worth(v, 6))
          return `Vendiste ${CARDS[id].name}.`
        },
      },
      leave('Guardar el mazo'),
    ],
  },
} satisfies Record<string, EventDef>
export type EventId = keyof typeof EVENTS
export const EVENT_IDS = Object.keys(EVENTS) as EventId[]
export const eventOf = (id: EventId): EventDef => EVENTS[id]

/** Someone different from the last visitor. */
export function drawEvent(s: Save, rng: () => number, not?: EventId): EventId {
  const pool = EVENT_IDS.filter((id) => id !== not && (eventOf(id).open?.(s) ?? true))
  return pool[Math.floor(rng() * pool.length)]
}
/** The deals on the table, priced and checked. */
export const dealsOf = (id: EventId, v: Visit) =>
  eventOf(id).choices.map((c) => {
    const cost = c.cost ? Math.ceil(worth(v, c.cost) * 1.5 ** (v.g.save.trip?.bought ?? 0)) : 0
    return { ...c, cost, ok: v.g.save.gold >= cost && (c.ok?.(v) ?? true) }
  })
