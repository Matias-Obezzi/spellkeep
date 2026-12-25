import { useEffect, useRef, type ReactNode } from 'react'
import { DOCTRINE_LABELS, narrative, type DoctrineKey, type Effects } from '../data/narrative.ts'
import { fmt, fmtTime } from '../game/format.ts'
import { act, game, ui, useGame } from '../game/loop.ts'
import { OFFLINE_CAP, decide, newGamePlus } from '../game/sim.ts'
import { Dialogue } from './Dialogue.tsx'

/** Native modal dialog: focus trap and inert background come from the browser. */
function Modal({ title, children, onCancel, wide }: { title: string; children: ReactNode; onCancel?: () => void; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        onCancel?.()
      }}
      // Chrome closes on a second Esc even when cancelled; a decision must stay open.
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !onCancel) e.preventDefault()
      }}
      className={`animate-rise max-h-[92dvh] w-[calc(100vw-1.5rem)] overflow-y-auto rounded-xl border-2 border-rule bg-panel p-5 text-ink shadow-2xl backdrop:bg-black/65 ${wide ? 'max-w-3xl' : 'max-w-lg'}`}
    >
      <h2 className="mb-2 font-display text-2xl leading-tight text-balance">{title}</h2>
      {children}
    </dialog>
  )
}

const percent = (what: string) => (v: number) => `+${Math.round((v - 1) * 100)}% de ${what}`
const EFFECT_TEXT: Record<Exclude<keyof Effects, DoctrineKey>, (v: number) => string> = {
  goldBonus: (v) => `+${v} de oro`,
  damageMult: percent('daño'),
  goldMult: percent('oro'),
  rateMult: percent('cadencia'),
  astralBonus: percent('fragmentos'),
  livesBonus: (v) => `${v > 0 ? '+' : '−'}${Math.abs(v)} de muralla`,
}
const describe = (fx: Effects) =>
  Object.entries(fx).map(([k, v]) =>
    k in DOCTRINE_LABELS ? `${DOCTRINE_LABELS[k as DoctrineKey][v > 0 ? 1 : 0]} +${Math.abs(v)}` : EFFECT_TEXT[k as keyof typeof EFFECT_TEXT](v),
  )

export function DecisionModal() {
  const d = game.decision!
  return (
    <Modal title={d.title}>
      <p className="mb-4 text-lg leading-snug text-pretty">{d.prompt}</p>
      <div className="grid gap-3">
        {d.options.map((o) => (
          <button key={o.id} onClick={act(() => decide(game, o.id))} className="rounded-lg border-2 border-rule bg-card p-3 text-left transition-colors hover:border-accent">
            <span className="block text-lg leading-tight font-bold">{o.label}</span>
            <span className="mt-1 block text-soft">{describe(o.effects).join(' · ')}</span>
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm text-soft">La batalla espera tu respuesta. Esta decisión no se puede deshacer en esta carrera.</p>
    </Modal>
  )
}

export function OfflineModal() {
  const o = ui.offline!
  const close = act(() => (ui.offline = null))
  return (
    <Modal title="La guardia sostuvo el camino" onCancel={close}>
      <p className="text-lg">
        Estuviste fuera {fmtTime(o.away)}. Tus torres reunieron <strong>{fmt(o.gold)} de oro</strong>, al {Math.round(o.eff * 100)}% del ritmo habitual.
      </p>
      {o.away > OFFLINE_CAP && <p className="mt-2 text-soft">Se cuentan hasta {fmtTime(OFFLINE_CAP)} por ausencia.</p>}
      <button autoFocus className="btn mt-4 w-full" onClick={close}>Volver a la muralla</button>
    </Modal>
  )
}

export interface Ask {
  title: string
  body: string
  yes: string
  onYes: () => void
}
export function ConfirmModal({ ask, close }: { ask: Ask; close: () => void }) {
  return (
    <Modal title={ask.title} onCancel={close}>
      <p className="text-lg leading-snug">{ask.body}</p>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button autoFocus className="btn-line" onClick={close}>Cancelar</button>
        <button
          className="btn"
          onClick={act(() => {
            close()
            ask.onYes()
          })}
        >
          {ask.yes}
        </button>
      </div>
    </Modal>
  )
}

export function EndingModal() {
  useGame()
  const s = game.save
  const i = narrative.endings.findIndex((e) => e.id === game.ending)
  const e = narrative.endings[i]
  const close = act(() => {
    game.ending = null
    game.dialogue = []
  })
  const chosen = narrative.decisions.flatMap((d) => d.options.filter((o) => s.decisions[d.id] === o.id).map((o) => ({ d, o })))
  const summary: [string, string][] = [
    ['Oleada máxima', String(s.maxWaveEver)],
    ['Ascensiones', String(s.prestige)],
    ['Brechas', String(s.breaches)],
    ['Enemigos', fmt(s.stats.kills)],
    ['Jefes', fmt(s.stats.bosses)],
    ['Tiempo', fmtTime(s.stats.playTime)],
  ]
  return (
    <Modal title={e.title} onCancel={close} wide>
      <p className="text-soft">Final {i + 1} de {narrative.endings.length}. Descubiertos: {s.endingsUnlocked.length}.</p>
      <p className="my-4 text-xl leading-relaxed text-pretty">{e.epilogue}</p>
      <Dialogue className="mb-4" />
      <h3 className="font-display text-lg">Resumen de carrera</h3>
      <dl className="grid grid-cols-2 gap-x-6 sm:grid-cols-3">
        {summary.map(([k, v]) => (
          <div key={k} className="flex justify-between border-b border-rule py-1">
            <dt className="text-soft">{k}</dt>
            <dd className="font-bold">{v}</dd>
          </div>
        ))}
      </dl>
      {chosen.length > 0 && (
        <ul className="mt-3 space-y-1">
          {chosen.map(({ d, o }) => (
            <li key={d.id}><span className="text-soft">{d.title}:</span> {o.label}</li>
          ))}
        </ul>
      )}
      <div className="mt-5 grid gap-2 sm:grid-cols-2">
        <button className="btn-line" onClick={close}>Seguir en modo libre</button>
        <button className="btn" onClick={act(() => newGamePlus(game))}>Empezar Nueva Partida+</button>
      </div>
      <p className="mt-2 text-sm text-soft">
        Nueva Partida+ reinicia la historia y las ascensiones. Conservas árbol astral, reliquias y finales, y sumas +50% de daño y oro.
      </p>
    </Modal>
  )
}
