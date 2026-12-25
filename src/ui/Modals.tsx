import { useEffect, useRef, type ReactNode } from 'react'
import { DOCTRINE_LABELS, narrative, type DoctrineKey, type Effects } from '../data/narrative.ts'
import { fmt, fmtTime } from '../game/format.ts'
import { act, game, ui, useGame } from '../game/loop.ts'
import { OFFLINE_CAP, decide, newGamePlus } from '../game/sim.ts'
import { Dialogue } from './Dialogue.tsx'
import { Icon } from './Icon.tsx'

/** Native modal dialog: focus trap and inert background come from the browser. `full` takes over the screen. */
function Modal({ title, children, onCancel, full }: { title: string; children: ReactNode; onCancel?: () => void; full?: boolean }) {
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
      className={`no-bar overflow-y-auto overscroll-contain text-bone ${
        full
          ? 'h-dvh max-h-none w-screen max-w-none bg-transparent bg-linear-to-t from-line via-line/90 to-line/45 backdrop:bg-transparent'
          : 'max-h-[90dvh] w-[calc(100vw-2rem)] max-w-md animate-rise rounded-3xl border-2 border-line bg-panel p-5 shadow-[inset_0_2px_0_#ffffff24,0_20px_50px_#000a] backdrop:bg-line/75'
      }`}
    >
      {full ? (
        <div className="mx-auto flex min-h-full max-w-xl flex-col justify-end px-5 pt-[calc(3rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))] wide:justify-center">
          <h2 className="outlined mb-4 animate-rise font-display text-6xl leading-[0.9] font-extrabold text-balance text-gold">{title}</h2>
          {children}
        </div>
      ) : (
        <>
          <h2 className="mb-2 font-display text-3xl leading-none font-extrabold text-balance">{title}</h2>
          {children}
        </>
      )}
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
    k in DOCTRINE_LABELS
      ? { text: `${DOCTRINE_LABELS[k as DoctrineKey][v > 0 ? 1 : 0]} +${Math.abs(v)}`, prize: false }
      : { text: EFFECT_TEXT[k as keyof typeof EFFECT_TEXT](v), prize: true },
  )

export function DecisionModal() {
  const d = game.decision!
  return (
    <Modal title={d.title} full>
      <p className="mb-6 text-xl leading-snug text-pretty">{d.prompt}</p>
      <div className="grid gap-3">
        {d.options.map((o) => (
          <button key={o.id} onClick={act(() => decide(game, o.id))} className="key bg-card px-4 pt-3 pb-4 text-left">
            <span className="block text-xl leading-tight">{o.label}</span>
            <span className="mt-2 flex flex-wrap gap-1.5">
              {describe(o.effects).map((e) => (
                <span key={e.text} className={`rounded-lg px-2 py-0.5 text-base font-bold ${e.prize ? 'bg-gold text-ember' : 'bg-line/60 text-soft'}`}>{e.text}</span>
              ))}
            </span>
          </button>
        ))}
      </div>
      <p className="mt-4 text-soft">La batalla espera. En esta carrera no se puede deshacer.</p>
    </Modal>
  )
}

export function OfflineModal() {
  const o = ui.offline!
  const close = act(() => (ui.offline = null))
  return (
    <Modal title="La guardia sostuvo el camino" onCancel={close}>
      <p className="my-4 flex items-center justify-center gap-2 font-display text-6xl leading-none font-extrabold text-gold">
        <Icon name="coin" className="size-11" />+{fmt(o.gold)}
      </p>
      <p className="text-center text-lg">
        Lo reunieron tus torres en {fmtTime(o.away)}, al {Math.round(o.eff * 100)}% del ritmo habitual.
      </p>
      {o.away > OFFLINE_CAP && <p className="mt-2 text-center text-soft">Se cuentan hasta {fmtTime(OFFLINE_CAP)} por ausencia.</p>}
      <button autoFocus className="btn-gold mt-5 min-h-14 w-full text-xl" onClick={close}>Cobrar</button>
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
      <div className="mt-5 grid grid-cols-2 gap-2">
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
    <Modal title={e.title} onCancel={close} full>
      <p className="text-soft">Final {i + 1} de {narrative.endings.length}. Descubiertos: {s.endingsUnlocked.length}.</p>
      <p className="my-4 text-xl leading-relaxed text-pretty">{e.epilogue}</p>
      <Dialogue className="mb-6" />
      <dl className="grid grid-cols-3 gap-2">
        {summary.map(([k, v]) => (
          <div key={k} className="tile flex flex-col-reverse p-2 text-center">
            <dt className="text-sm leading-tight text-soft">{k}</dt>
            <dd className="text-2xl leading-tight font-extrabold">{v}</dd>
          </div>
        ))}
      </dl>
      {chosen.length > 0 && (
        <ul className="mt-4 space-y-1.5 leading-snug">
          {chosen.map(({ d, o }) => (
            <li key={d.id}><span className="text-soft">{d.title}:</span> {o.label}</li>
          ))}
        </ul>
      )}
      <div className="mt-6 grid gap-2">
        <button className="btn-gold min-h-14 text-xl" onClick={act(() => newGamePlus(game))}>Empezar Nueva Partida+</button>
        <button className="btn-line" onClick={close}>Seguir en modo libre</button>
      </div>
      <p className="mt-3 text-soft">
        Nueva Partida+ reinicia la historia y las ascensiones. Conservas árbol astral, reliquias y finales, y sumas +50% de daño y oro.
      </p>
    </Modal>
  )
}
