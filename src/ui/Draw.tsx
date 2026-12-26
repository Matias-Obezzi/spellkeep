import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { paintField } from '../game/art.ts'
import { unlockAudio } from '../game/audio.ts'
import { FIELDS, H, SLOTS, W, fieldOf } from '../game/content.ts'
import { DAILY_START } from '../game/daily.ts'
import { fmtTime } from '../game/format.ts'
import { act, dropDrawn, enterDrawn, game, keepDrawn, leaveSide, restartSide, ui } from '../game/loop.ts'
import { shotOf } from '../game/sim.ts'
import { ARRIVAL, GATE_AT, MAX_PLOTS, MAX_SKETCHES, MIN_PLOTS, drawTo, isDone, layOut, parseSketch, sketchCode, sketchField, sketchName, stepAt, steps, suggest } from '../game/sketch.ts'
import { WhyItFell } from './Fall.tsx'
import { Icon } from './Icon.tsx'
import { Figures, Modal, Postcard, ShareButton, TopTowers } from './Modals.tsx'
import { PlanMap, type PanelProps } from './Panels.tsx'

const link = (code: string) => `mapa=${encodeURIComponent(code)}`
const invite = (code: string, best: number) => `Prueba este mapa de Spellkeep: ${parseSketch(code)!.name}. ${best ? `Resistí hasta la oleada ${best}. ¿Llegas más lejos?` : '¿Hasta qué oleada aguantas?'}`

const TOP = FIELDS.custom[0].top
/** The map itself, where the finger draws. */
function Board({ road, plots, mode, change }: { road: number[]; plots: number[]; mode: 'road' | 'plots'; change: (road: number[], plots: number[]) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  /** Step under the finger, and whether it is adding plots or taking them away. */
  const stroke = useRef<{ at: number; add: boolean } | null>(null)
  const [cursor, setCursor] = useState<number | null>(null)
  const skin = game.save.skins.map
  useEffect(() => {
    // Once per frame at most: a fast finger changes the road several times in one.
    const id = requestAnimationFrame(() => paintField(canvas.current!, layOut(road, plots), skin))
    return () => cancelAnimationFrame(id)
  }, [road, plots, skin])
  const stepUnder = (e: PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    const [x, y] = [((e.clientX - r.left) / r.width) * W, TOP + ((e.clientY - r.top) / r.height) * (H - TOP)]
    const near = (i: number) => Math.hypot(SLOTS[i][0] - x, SLOTS[i][1] - y)
    return steps().reduce((a, b) => (near(b) < near(a) ? b : a))
  }
  const walk = (to: number) => {
    const next = drawTo(road, to)
    if (next.join() !== road.join()) change(next, plots.filter((i) => !next.includes(i)))
  }
  const mark = (i: number, add: boolean) => {
    if (road.includes(i) || plots.includes(i) === add || (add && plots.length >= MAX_PLOTS)) return
    change(road, add ? [...plots, i].sort((a, b) => a - b) : plots.filter((x) => x !== i))
  }
  const onKey = (e: KeyboardEvent) => {
    const way = ({ ArrowLeft: [-75, 0], ArrowRight: [75, 0], ArrowUp: [0, -75], ArrowDown: [0, 75] } as Record<string, [number, number]>)[e.key]
    const from = mode === 'road' ? road.at(-1)! : (cursor ?? plots[0] ?? steps()[0])
    if (way) {
      const to = stepAt([SLOTS[from][0] + way[0], SLOTS[from][1] + way[1]])
      if (to !== undefined) mode === 'road' ? walk(to) : setCursor(to)
    } else if (mode === 'plots' && (e.key === 'Enter' || e.key === ' ')) mark(from, !plots.includes(from))
    else return
    e.preventDefault()
  }
  const end = SLOTS[road.at(-1)!]
  return (
    <div
      tabIndex={0} role="application"
      aria-label={mode === 'road' ? 'Mapa. Dibuja el camino con el dedo o con las flechas.' : 'Mapa. Toca para poner o quitar solares, o usa las flechas y Enter.'}
      className="relative mx-auto max-h-[56dvh] w-full max-w-[43.4dvh] touch-none overflow-hidden rounded-2xl border border-edge wide:max-h-[72dvh] wide:max-w-[55.8dvh]"
      style={{ aspectRatio: `${W} / ${H - TOP}` }}
      onKeyDown={onKey}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        const at = stepUnder(e)
        stroke.current = { at, add: !plots.includes(at) }
        setCursor(null)
        mode === 'road' ? walk(at) : mark(at, stroke.current.add)
      }}
      onPointerMove={(e) => {
        const at = stepUnder(e)
        if (!stroke.current || at === stroke.current.at) return
        stroke.current.at = at
        mode === 'road' ? walk(at) : mark(at, stroke.current.add)
      }}
      onPointerUp={() => (stroke.current = null)}
      onPointerCancel={() => (stroke.current = null)}
    >
      <canvas ref={canvas} width={W} height={H - TOP} className="block size-full" />
      <svg viewBox={`0 ${TOP} ${W} ${H - TOP}`} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full">
        {steps().filter((i) => !road.includes(i) && !plots.includes(i)).map((i) =>
          mode === 'road' ? <circle key={i} cx={SLOTS[i][0]} cy={SLOTS[i][1]} r="4" fill="#fff" opacity="0.45" />
            : <ellipse key={i} cx={SLOTS[i][0]} cy={SLOTS[i][1] + 3} rx="25" ry="11" fill="#0003" stroke="#fff" strokeOpacity="0.55" strokeWidth="2" strokeDasharray="7 6" />)}
        {!isDone(road) && <circle cx={ARRIVAL[0]} cy={ARRIVAL[1]} r="24" fill="#ffd23f55" stroke="#ffd23f" strokeWidth="4" strokeDasharray="10 7" />}
        {mode === 'road' && !isDone(road) && <circle cx={end[0]} cy={end[1]} r="17" fill="#ffd23f" stroke="#fff" strokeWidth="4" className="animate-pulse" />}
        {mode === 'plots' && cursor !== null && <ellipse cx={SLOTS[cursor][0]} cy={SLOTS[cursor][1] + 3} rx="34" ry="18" fill="none" stroke="#ffd23f" strokeWidth="5" />}
      </svg>
    </div>
  )
}

export function DrawModal() {
  const old = ui.drawing!.code
  const [{ road, plots, name }, set] = useState(() => parseSketch(old) ?? { road: [stepAt(GATE_AT)!], plots: [] as number[], name: '' })
  const [mode, setMode] = useState<'road' | 'plots'>('road')
  const close = act(() => (ui.drawing = null))
  const done = isDone(road)
  const what = !done
    ? road.length > 1 ? 'Sigue hasta el círculo, junto al castillo. Si te equivocas, vuelve hacia atrás.' : 'Arrastra el dedo desde la entrada, arriba a la derecha, hasta el círculo del castillo.'
    : plots.length < MIN_PLOTS ? `Pon al menos ${MIN_PLOTS} solares. Tienes ${plots.length}.` : `${plots.length} de ${MAX_PLOTS} solares. ${mode === 'road' ? 'Toca un punto del camino para seguir desde ahí.' : 'Toca para poner o quitar.'}`
  const code = sketchCode({ road, plots, name })
  const ready = parseSketch(code) !== null
  const full = old === null && game.save.sketches.length >= MAX_SKETCHES
  const save = (then: () => void) => act(() => {
    keepDrawn(code, old)
    ui.drawing = null
    then()
  })
  return (
    <Modal title={old ? 'Cambiar el mapa' : 'Dibujar un mapa'} onCancel={close} broad>
      <div className="wide:grid wide:grid-cols-[auto_1fr] wide:items-start wide:gap-4">
        <Board
          road={road} plots={plots} mode={mode}
          // The first time the road arrives, the plots along it are already there.
          change={(way, spots) => set({ name, road: way, plots: isDone(way) && !spots.length && mode === 'road' ? suggest(way) : spots })}
        />
        <div>
          <p role="status" className="my-2 min-h-10 text-center text-sm leading-snug font-bold text-balance">{what}</p>
          <div role="group" aria-label="Qué dibujar" className="grid grid-cols-2 gap-2">
            {([['road', 'Camino'], ['plots', 'Solares']] as const).map(([id, label]) => (
              <button key={id} aria-pressed={mode === id} className={`btn-line ${mode === id ? 'ring-3 ring-gold' : ''}`} onClick={() => setMode(id)}>{label}</button>
            ))}
          </div>
          <label className="mt-3 block font-extrabold">Nombre
            <input className="mt-1 min-h-11 w-full rounded-xl bg-line px-3 text-lg text-bone placeholder:text-soft" value={name} maxLength={16} placeholder="Ponle un nombre" onChange={(e) => set({ road, plots, name: sketchName(e.target.value) })} />
          </label>
          {full && <p className="mt-2 leading-snug">Ya tienes {MAX_SKETCHES} mapas. Borra uno para guardar este.</p>}
          <button className="btn-gold mt-3 min-h-14 w-full text-xl" disabled={!ready || full} onClick={save(() => enterDrawn(code))}>Guardar y jugar</button>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button className="btn-line" disabled={!ready || full} onClick={save(() => {})}>Guardar</button>
            <button className="btn-line" onClick={close}>Cancelar</button>
          </div>
        </div>
      </div>
    </Modal>
  )
}

/** Inside the career: every map drawn or received, with its record. */
export function MapsCard({ ask }: Pick<PanelProps, 'ask'>) {
  const { sketches } = game.save
  const [open, setOpen] = useState<string | null>(null)
  return (
    <div className="tile mb-4 p-3">
      <div className="flex items-center gap-3">
        <Icon name="pencil" className="size-8 text-gold" />
        <p className="min-w-0 flex-1 text-lg leading-tight font-extrabold">Tus mapas<span className="block text-sm font-bold text-soft">Los dibujas y los compartes</span></p>
        <button className="btn px-4" disabled={sketches.length >= MAX_SKETCHES} onClick={act(() => (ui.drawing = { code: null }))}>Dibujar</button>
      </div>
      {!sketches.length && <p className="mt-2 text-sm leading-snug text-soft">Traza el camino con el dedo, elige dónde se construye y manda el enlace. Cada mapa guarda tu récord.</p>}
      <ul className="mt-2 grid gap-2 empty:hidden">
        {sketches.map(({ code, best }) => (
          <li key={code}>
            <div className="flex items-center gap-3">
              <button aria-expanded={open === code} className="flex min-w-0 flex-1 items-center gap-3 text-left leading-tight" onClick={() => setOpen(open === code ? null : code)}>
                <span className="w-14 shrink-0"><PlanMap plan={[]} field={sketchField(code)} /></span>
                <span className="min-w-0"><span className="block truncate font-extrabold">{parseSketch(code)!.name}</span><span className="text-sm text-soft">{best ? `Récord: oleada ${best}` : 'Sin jugar'}</span><span className="block text-sm font-bold text-gold">{open === code ? 'Menos' : 'Compartir o cambiar'}</span></span>
              </button>
              <button className="btn px-4" onClick={act(() => enterDrawn(code))}>Jugar</button>
            </div>
            {open === code && (
              <div className="mt-2">
                <ShareButton label="Mandar a un amigo" text={invite(code, best)} dare={link(code)} />
                <div className="grid grid-cols-2 gap-2">
                  <button className="btn-line" onClick={act(() => (ui.drawing = { code }))}>Cambiar</button>
                  <button className="btn-line" onClick={() => ask({ title: `¿Borrar ${parseSketch(code)!.name}?`, body: 'Se pierden el mapa y su récord. No se puede deshacer.', yes: 'Borrar', onYes: () => dropDrawn(code) })}>Borrar</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Someone opened the link of a map. */
export function SentMapModal() {
  const code = ui.handed
  const { name, plots } = parseSketch(code)!
  const room = keepable(code)
  const later = act(() => {
    keepDrawn(code)
    ui.dared = null
  })
  return (
    <Modal title={`Te mandaron un mapa: ${name}`} onCancel={later}>
      <div className="mx-auto max-w-44"><PlanMap plan={[]} field={sketchField(code)} /></div>
      <p className="my-3 leading-snug">{plots.length} solares. Empiezas en la oleada {DAILY_START} con todas las torres a la venta y las mismas cartas que tu amigo. Tu carrera no influye.</p>
      {!room && <p className="mb-3 leading-snug text-soft">Ya tienes {MAX_SKETCHES} mapas, así que este no se guarda. Borra uno para guardar su récord.</p>}
      <button autoFocus className="btn-gold min-h-14 w-full text-xl" onClick={act(() => {
        unlockAudio()
        keepDrawn(code)
        ui.dared = null
        enterDrawn(code)
      })}>Jugar</button>
      <button className="btn-line mt-2 w-full" onClick={later}>{room ? 'Guardar para después' : 'Ahora no'}</button>
    </Modal>
  )
}
const keepable = (code: string) => game.save.sketches.length < MAX_SKETCHES || game.save.sketches.some((x) => x.code === code)

/** What the run is about, while it lasts. */
export function DrawnPanel() {
  const { sketch, runMaxWave } = game.save
  return (
    <>
      <p className="text-lg leading-snug"><strong>{parseSketch(sketch)!.name}.</strong> Aguanta todas las oleadas que puedas. Termina cuando cae la muralla.</p>
      <p className="my-3 leading-snug text-soft">Empezaste en la oleada {DAILY_START} con todas las torres a la venta. Las cartas de cada mapa son iguales para todos.</p>
      <Figures rows={[['Superadas', String(runMaxWave)], ['Camino', `${Math.round(fieldOf(game.save).len / 75)} pasos`], ['Solares', String(fieldOf(game.save).slots.length)]]} />
    </>
  )
}
export function DrawnOverModal() {
  const s = game.save
  const { best, before } = ui.result!
  const { name } = parseSketch(s.sketch)!
  const wave = s.runMaxWave
  return (
    <Modal title={`Resististe hasta la oleada ${wave}`}>
      <p className="mb-3 text-lg leading-snug">{name}. {wave > before ? <strong className="text-gold">Es tu récord en este mapa.</strong> : `Tu récord aquí es ${best}.`}</p>
      <Figures rows={[['Enemigos', String(s.run.kills)], ['Jefes', String(s.run.bosses)], ['Tiempo', fmtTime(s.run.time)]]} />
      <WhyItFell />
      <TopTowers dmg={s.run.dmg} />
      <Postcard
        shot={shotOf(s)} title={`Oleada ${wave}`} line={`Un mapa propio: ${name}`} figures={[['Enemigos', String(s.run.kills)], ['Tiempo', fmtTime(s.run.time)]]}
        text={`Resistí hasta la oleada ${wave} en ${name}, un mapa dibujado en Spellkeep.`}
      />
      <button className="btn-gold mt-5 min-h-14 w-full text-xl" onClick={act(leaveSide)}>Volver a mi partida</button>
      <button className="btn mt-2 mb-2 w-full" onClick={act(() => restartSide())}>Intentar otra vez</button>
      <ShareButton label="Mandar el mapa a un amigo" text={invite(s.sketch!, best)} dare={link(s.sketch!)} />
    </Modal>
  )
}
