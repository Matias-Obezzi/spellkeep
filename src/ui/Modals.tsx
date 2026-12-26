import { useEffect, useRef, useState, type ReactNode } from 'react'
import { DOCTRINE_LABELS, narrative, type DoctrineKey, type Effects } from '../data/narrative.ts'
import { towerIcon } from '../game/art.ts'
import { CHALLENGES, MAPS, MASTERS, TOWERS, type TowerId } from '../game/content.ts'
import { SKINS, type SkinId } from '../game/skins.ts'
import { fmt, fmtTime } from '../game/format.ts'
import { act, game, openCards, ui, useGame } from '../game/loop.ts'
import { eventOf } from '../game/events.ts'
import { OFFLINE_CAP, deals, decide, newGamePlus, takeDeal, type Shot } from '../game/sim.ts'
import type { Shift } from '../game/town.ts'
import { Dialogue } from './Dialogue.tsx'
import { Cost, Icon } from './Icon.tsx'
import { postcard, type PostcardText } from './postcard.ts'
import { share, sharePicture } from './share.ts'

/** Native modal dialog: focus trap and inert background come from the browser. `full` takes over the screen. */
export function Modal({ title, children, onCancel, full, broad }: { title: string; children: ReactNode; onCancel?: () => void; full?: boolean; /** Two columns on a phone lying down. */ broad?: boolean }) {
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
          : 'max-h-[90dvh] w-[calc(100vw-2rem)] max-w-md animate-rise sheet rounded-4xl border p-5 backdrop:bg-line/75' + (broad ? ' wide:max-w-3xl' : '')
      }`}
    >
      {full ? (
        <div className="mx-auto flex min-h-full max-w-xl flex-col justify-end px-5 pt-[calc(3rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))] wide:justify-center">
          <h2 className="outlined mb-4 animate-rise font-display text-5xl leading-[0.95] [@media(max-height:640px)]:text-3xl text-balance text-gold">{title}</h2>
          {children}
        </div>
      ) : (
        <>
          <h2 className="mb-2 font-display text-2xl leading-tight text-balance">{title}</h2>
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

export const Figures = ({ rows }: { rows: [string, string][] }) => (
  <dl className="grid grid-cols-3 gap-2">
    {rows.map(([k, v]) => (
      <div key={k} className="tile flex flex-col-reverse px-1 py-2 text-center">
        <dt className="text-sm leading-tight text-soft max-[350px]:text-xs">{k}</dt>
        <dd className="text-2xl leading-tight font-extrabold">{v}</dd>
      </div>
    ))}
  </dl>
)
/** The towers that did most of the work in a run. */
export function TopTowers({ dmg }: { dmg: Partial<Record<TowerId, number>> }) {
  const all = (Object.entries(dmg) as [TowerId, number][]).sort((a, b) => b[1] - a[1])
  const total = all.reduce((n, [, v]) => n + v, 0)
  if (!total) return null
  return (
    <>
      <h3 className="mt-4 mb-2 font-display text-xl leading-none">Las que más daño hicieron</h3>
      <ul className="grid gap-1.5">
        {all.slice(0, 3).map(([id, v]) => (
          <li key={id} className="tile flex items-center gap-2 px-2 py-1">
            <img src={towerIcon(id)} alt="" className="size-11 shrink-0" />
            <span className="min-w-0 flex-1 leading-tight font-extrabold">
              {TOWERS[id].name}
              <span className="mt-1 block h-2 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-gold" style={{ width: `${(v / total) * 100}%` }} /></span>
            </span>
            <span className="font-display text-xl">{Math.round((v / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </>
  )
}
export function ShareButton({ text, dare, label = dare ? 'Retar a un amigo' : 'Compartir', primary }: { text: string; dare?: string; label?: string; primary?: boolean }) {
  const [note, setNote] = useState('')
  return (
    <>
      <button className={primary ? 'btn-gold min-h-14 w-full text-xl' : 'btn-line w-full'} onClick={async () => setNote(await share(text, dare))}>{label}</button>
      <p role="status" className="min-h-6 text-center font-bold">{note}</p>
    </>
  )
}

/** The run as a picture, ready to send. */
export function Postcard({ shot, text, ...words }: PostcardText & { shot: Shot; text: string }) {
  const [picture, setPicture] = useState<{ url: string; file: File } | null>(null)
  const [note, setNote] = useState('')
  useEffect(() => {
    let url = ''
    let gone = false
    postcard(shot, words).then((blob) => {
      if (gone) return
      url = URL.createObjectURL(blob)
      setPicture({ url, file: new File([blob], 'spellkeep.jpg', { type: 'image/jpeg' }) })
    }, () => setNote('No se pudo dibujar la postal.'))
    return () => {
      gone = true
      URL.revokeObjectURL(url)
    }
    // The run is over: it is drawn once.
  }, [])
  return (
    <div className="tile mt-4 flex items-center gap-3 p-2">
      <div className="aspect-3/4 w-28 shrink-0 overflow-hidden rounded-xl bg-line">{picture && <img src={picture.url} alt="Postal con tu defensa, tu mazo y tu marca" className="size-full animate-rise" />}</div>
      <div className="min-w-0 flex-1">
        <p className="font-display text-xl leading-none">Tu postal</p>
        <p className="mt-1.5 mb-2 text-sm leading-tight text-soft">Tu defensa, tu mazo y tu marca, en una imagen.</p>
        <button className="btn w-full px-2" disabled={!picture} onClick={async () => setNote(await sharePicture(picture!.file, text))}>Enviar</button>
        <p role="status" className="mt-1 text-center text-sm font-bold empty:hidden">{note}</p>
      </div>
    </div>
  )
}

export function SummaryModal() {
  const r = game.summary!
  const record = r.wave > r.best
  const close = act(() => (game.summary = null))
  return (
    <Modal title={`Llegaste a la oleada ${r.wave}`} onCancel={close}>
      <p className="mb-3 text-lg leading-snug">
        {MAPS[r.map].name}{r.challenge && `, con ${CHALLENGES[r.challenge].name}`}.{' '}
        {record ? <strong className="text-gold">{r.best ? `Nuevo récord: antes, ${r.best}.` : 'Tu primer récord en este mapa.'}</strong> : `Tu récord aquí es ${r.best}.`}
      </p>
      <Figures rows={[['Fragmentos', `+${fmt(r.gain)}`], ['Enemigos', fmt(r.kills)], ['Jefes', String(r.bosses)], ['Brechas', String(r.breaches)], ['Tiempo', fmtTime(r.time)]]} />
      <TopTowers dmg={r.dmg} />
      {r.skin && <p className="mt-3 leading-snug">Nueva apariencia: <strong>{SKINS[r.skin as SkinId].name}</strong>. Pruébala en Menú, Aspecto.</p>}
      <Postcard
        shot={r.shot} title={`Oleada ${r.wave}`} line={[MAPS[r.map].name, r.master && MASTERS[r.master].name, r.challenge && CHALLENGES[r.challenge].name].filter(Boolean).join(', ')}
        figures={[['Enemigos', fmt(r.kills)], ['Jefes', String(r.bosses)], ['Tiempo', fmtTime(r.time)]]} text={`Llegué a la oleada ${r.wave} de Spellkeep en ${MAPS[r.map].name}.`}
      />
      <button autoFocus className="btn-gold mt-5 mb-2 min-h-14 w-full text-xl" onClick={close}>Seguir</button>
    </Modal>
  )
}

export function VisitModal() {
  const { event, trip } = game.save
  const { id } = event!
  const { name, text, icon } = eventOf(id)
  const later = act(() => Object.assign(ui, { visiting: false, snubbed: true }))
  return (
    <Modal title={name} onCancel={trip ? undefined : later}>
      <div className="mb-4 flex items-center gap-4">
        <span className="grid size-18 shrink-0 place-items-center rounded-full bg-linear-150 from-accent-2 to-accent text-on-accent shadow-[inset_0_2px_0_#ffffff70]"><Icon name={icon} className="size-10" /></span>
        <p className="text-lg leading-snug">{text}</p>
      </div>
      <div className="grid gap-2">
        {deals(game).map((d, i) => (
          <button
            key={d.label}
            disabled={!d.ok}
            onClick={act(() => {
              const { pending } = game.save.cards
              ui.visiting = false
              takeDeal(game, i)
              if (game.save.cards.pending > pending) openCards()
            })}
            className="key flex items-center gap-3 bg-card px-4 pt-2 pb-3 text-left leading-tight"
          >
            <span className="min-w-0 flex-1"><span className="block text-lg">{d.label}</span><span className="text-sm font-medium text-soft">{d.desc}</span></span>
            {d.cost > 0 && <Cost value={fmt(d.cost)} className="text-lg text-gold" />}
          </button>
        ))}
      </div>
      {!trip && <button className="btn-line mt-4 w-full" onClick={later}>Decidir después</button>}
      <p className="mt-2 text-center text-sm text-soft">Tienes {fmt(game.save.gold)} de oro y {game.save.lives} de muralla.</p>
    </Modal>
  )
}

function TownWork({ tavern, fragments, taught }: Shift) {
  const up = taught.filter((x) => x.up).map((x) => TOWERS[x.type].name)
  if (!tavern && !fragments && !taught.length) return null
  return (
    <ul aria-label="Lo que hizo el pueblo" className="tile mt-4 grid gap-1.5 p-3 leading-snug">
      {tavern > 0 && <li className="flex items-center gap-2"><Icon name="coin" className="size-5 shrink-0 text-gold" />La taberna sumó {fmt(tavern)} de ese oro.</li>}
      {fragments > 0 && <li className="flex items-center gap-2"><Icon name="shard" className="size-5 shrink-0 text-gold" />El templo trajo {fragments} {fragments > 1 ? 'fragmentos' : 'fragmento'}.</li>}
      {taught.length > 0 && <li className="flex items-center gap-2"><Icon name="build" className="size-5 shrink-0 text-gold" />{up.length ? `La herrería subió la maestría de ${up.length > 2 ? `${up.length} torres` : up.join(' y ')}.` : 'La herrería enseñó algo más a tus torres.'}</li>}
    </ul>
  )
}
export function OfflineModal() {
  const o = ui.offline!
  const close = act(() => (ui.offline = null))
  return (
    <Modal title="La guardia sostuvo el camino" onCancel={close}>
      <p className="my-4 flex items-center justify-center gap-2 font-display text-6xl leading-none text-gold">
        <Icon name="coin" className="size-11" />+{fmt(o.gold + o.town.tavern)}
      </p>
      <p className="text-center text-lg">
        Lo reunieron tus torres en {fmtTime(o.away)}, al {Math.round(o.eff * 100)}% del ritmo habitual.
      </p>
      <TownWork {...o.town} />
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
      <Figures rows={summary} />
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
