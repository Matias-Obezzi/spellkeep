import type { Save } from './state.ts'

/*
 * Edicts: from wave 30 on, each boss of the career brings a rule of its own, known five waves before. There is time
 * to move towers and cards around. Beating it leaves one more gem.
 */
export const EDICT = { from: 30, warn: 5, range: 0.8, speed: 1.25 }
interface EdictDef {
  text: string
  /** Whether it would change anything for this player. */
  bites?: (s: Save) => boolean
}
const EDICTS = {
  low: { text: 'Parejas, dobles parejas y tríos no puntúan' },
  top: { text: 'Tu fila más fuerte no puntúa' },
  first: { text: 'La primera carta de tu mazo no juega', bites: (s) => s.cards.deck.length > 0 },
  fog: { text: `Las torres ven ${Math.round((1 - EDICT.range) * 100)}% menos` },
  dull: { text: 'No hay golpes críticos' },
  silence: { text: 'Los hechizos no responden', bites: (s) => s.challenge !== 'mute' },
  swift: { text: `Todos caminan ${Math.round((EDICT.speed - 1) * 100)}% más rápido` },
} satisfies Record<string, EdictDef>
export type EdictId = keyof typeof EDICTS
export const EDICT_IDS = Object.keys(EDICTS) as EdictId[]
export const edictOf = (id: EdictId): EdictDef => EDICTS[id]
/** The rule in force: from the calm before the boss until its wave is over. */
export const ruling = ({ edict, wave }: Pick<Save, 'edict' | 'wave'>) => (edict && edict.at === wave ? edict.id : null)
/** The rule of the boss five waves ahead, when it is time to know it. A boss that threw the player back keeps its own. */
export function nextEdict(s: Save, rng: () => number): Save['edict'] {
  if (s.edict && s.wave <= s.edict.at) return s.edict
  const at = s.wave + EDICT.warn
  if (s.daily || at % 10 || at < EDICT.from) return null
  const pool = EDICT_IDS.filter((id) => id !== s.lastEdict && (edictOf(id).bites?.(s) ?? true))
  return { id: pool[Math.floor(rng() * pool.length)], at }
}
