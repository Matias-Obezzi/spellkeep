import { CROWN, canBorrow, payment, type Loan } from '../game/crown.ts'
import { waveGold } from '../game/content.ts'
import { fmt } from '../game/format.ts'
import { act, game, openCards } from '../game/loop.ts'
import * as sim from '../game/sim.ts'
import { Cost } from './Icon.tsx'
import type { PanelProps } from './Panels.tsx'

/** Asking the Crown for a loan, and paying it. */
export function CrownPanel({ ask }: PanelProps) {
  const s = game.save
  const m = sim.getMods(game)
  const { debt } = s
  const n = CROWN.payments.length
  const sign = (what: Loan) => () =>
    ask({
      title: '¿Firmar el préstamo?', yes: 'Firmar',
      body: `Pagas ${n} cuotas, una cada ${CROWN.every} oleadas, y cada una es más cara. Si no llegas a una, la Corona se lleva tu mejor carta y no te presta más hasta que asciendas.`,
      onYes: () => {
        if (sim.borrow(game, what) && what === 'card') openCards()
      },
    })
  if (debt) {
    const due = payment(s, m)
    return (
      <>
        <p className="mb-3 leading-snug">Debes la cuota <strong>{debt.paid + 1} de {n}</strong>. Se cobra sola al superar la oleada <strong>{debt.at}</strong>.</p>
        <ol className="mb-3 grid grid-cols-4 gap-2" aria-label="Cuotas">
          {CROWN.payments.map((_, i) => <li key={i} className={`tile py-2 text-center text-sm font-extrabold ${i < debt.paid ? 'text-soft' : i === debt.paid ? 'ring-2 ring-gold' : ''}`}>{i < debt.paid ? 'Pagada' : i === debt.paid ? <Cost value={fmt(due)} className="text-gold" /> : `Oleada ${debt.at + (i - debt.paid) * CROWN.every}`}</li>)}
        </ol>
        <button className="btn-gold min-h-14 w-full text-lg" disabled={s.gold < due} onClick={act(() => sim.payCrown(game))}>{s.gold < due ? `Te faltan ${fmt(due - s.gold)}` : 'Pagar ahora'}</button>
        <p className="mt-3 text-sm text-soft">Si no te alcanza, pierdes tu mejor carta. Las compras automáticas dejan aparte el oro de la cuota desde la oleada anterior.</p>
      </>
    )
  }
  if (s.run.barred) return <p className="tile p-3 leading-snug">No pagaste a tiempo. La Corona no te presta más hasta que asciendas.</p>
  const open = canBorrow(s)
  return (
    <>
      <p className="mb-3 leading-snug text-soft">La Corona adelanta lo que necesites y después cobra {n} cuotas, una cada {CROWN.every} oleadas.</p>
      {!open && <p className="tile mb-3 p-3 leading-snug">Vuelve en la oleada {CROWN.from} de esta partida.</p>}
      <div className="grid gap-2">
        <button className="key flex items-center gap-3 bg-card px-4 pt-2 pb-3 text-left leading-tight" disabled={!open} onClick={sign('gold')}>
          <span className="flex-1"><span className="block text-lg">Pedir oro</span><span className="text-sm font-medium text-soft">Lo que dan {CROWN.gold} oleadas</span></span>
          <Cost value={`+${fmt(waveGold(s.wave) * CROWN.gold * m.gold)}`} className="text-lg text-gold" />
        </button>
        <button className="key bg-card px-4 pt-2 pb-3 text-left leading-tight" disabled={!open || s.challenge === 'bare'} onClick={sign('card')}>
          <span className="block text-lg">Pedir una carta legendaria</span><span className="text-sm font-medium text-soft">{s.challenge === 'bare' ? 'El desafío no deja recibir cartas' : 'Eliges entre las que tienes desbloqueadas'}</span>
        </button>
      </div>
      <p className="mt-3 text-sm text-soft">Al ascender, la deuda desaparece.</p>
    </>
  )
}
