import { waveGold } from './content.ts'
import type { Mods } from './sim.ts'
import type { Save } from './state.ts'

/*
 * The Crown lends, and then collects: four payments, three waves apart, each one dearer. Whoever misses one loses
 * their best card and the credit for the rest of the run.
 */
export const CROWN = {
  from: 15,
  every: 3,
  /** Gold lent, and each payment, in waves' worth of gold of the wave they fall on. */
  gold: 8,
  payments: [1.5, 2, 2.5, 3.5],
  /** Wall taken from whoever has no cards to lose. */
  wall: 8,
}
export interface Debt {
  /** Wave after which the next payment is due. */
  at: number
  paid: number
}
export const crownOpen = (s: Save) => !s.daily && s.maxWaveEver >= CROWN.from
export const canBorrow = (s: Save) => crownOpen(s) && !s.debt && !s.run.barred && s.wave >= CROWN.from
/** What the Crown asks for next. */
export const payment = (s: Save, m: Mods) => (s.debt ? Math.ceil(waveGold(s.debt.at) * CROWN.payments[s.debt.paid] * m.gold) : 0)
/** Gold the automatic purchases leave alone: the payment, when it is due on this wave or the next. */
export const reserved = (s: Save, m: Mods) => (s.debt && s.wave >= s.debt.at - 1 ? payment(s, m) : 0)
export type Loan = 'gold' | 'card'
/** Best first: what the Crown takes. */
export const RANK = ['evolved', 'legend', 'curse', 'rare', 'common'] as const
