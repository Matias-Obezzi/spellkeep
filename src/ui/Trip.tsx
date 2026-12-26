import { useState } from 'react'
import { MAPS } from '../game/content.ts'
import { fmt, fmtTime } from '../game/format.ts'
import { act, enterTrip, game, leaveSide, restartSide, ui } from '../game/loop.ts'
import { duelCode, duelOf } from '../game/duel.ts'
import { goTo, shotOf } from '../game/sim.ts'
import { FLOORS, LANES, MAX_LEVEL, STOPS, touches, tripMap, tripPrize, waysOn, type StopId } from '../game/trip.ts'
import { WhyItFell } from './Fall.tsx'
import { Icon } from './Icon.tsx'
import { Figures, Modal, Postcard, ShareButton, TopTowers } from './Modals.tsx'

const LEGEND: StopId[] = ['fight', 'elite', 'shop', 'visit']
/** Percent of the map, from its top left corner. The way goes up, or to the right on a phone lying down. */
const spot = (floor: number, lane: number, flat: boolean) => {
  const [along, across] = [((floor + 0.5) / FLOORS) * 100, ((lane + 0.5) / LANES) * 100]
  return flat ? [along, across] : [across, 100 - along]
}

/** The whole road. `go` makes the stops within reach into buttons that work. */
function Road({ go }: { go?: (lane: number) => void }) {
  const { daily, trip } = game.save
  const map = tripMap(daily!)
  const ways = waysOn(game.save)
  const { path } = trip!
  const flat = innerHeight < 500
  const at = (floor: number, lane: number) => spot(floor, lane, flat)
  return (
    <div className={`relative mx-auto rounded-2xl bg-line/40 ${flat ? 'h-36' : 'h-100 max-w-72 [@media(max-height:700px)]:h-76'}`}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full">
        {map.slice(0, -1).flatMap((stops, f) => stops.flatMap((a, i) => map[f + 1].map((b, j) => {
          if (!a || !b || !touches(i, j)) return null
          const [[x1, y1], [x2, y2]] = [at(f, i), at(f + 1, j)]
          const walked = path[f] === i && (path[f + 1] === j || (f === path.length - 1 && ways.includes(j)))
          return <line key={`${f}${i}${j}`} {...{ x1, y1, x2, y2 }} vectorEffect="non-scaling-stroke" className={walked ? 'stroke-gold' : 'stroke-edge'} strokeWidth={walked ? 4 : 2} strokeDasharray={path[f + 1] === j ? undefined : '5 5'} />
        })))}
      </svg>
      {map.flatMap((stops, f) => stops.map((stop, lane) => {
        if (!stop) return null
        const [x, y] = at(f, lane)
        const [done, open] = [path[f] === lane, f === path.length && ways.includes(lane)]
        return (
          <button
            key={`${f}${lane}`}
            disabled={!open || !go}
            aria-label={`Piso ${f + 1}: ${STOPS[stop].name}${done ? ', recorrido' : ''}`}
            onClick={() => go?.(lane)}
            style={{ left: `${x}%`, top: `${y}%` }}
            className={`absolute grid size-11 -translate-1/2 place-items-center rounded-full border-2 [@media(max-height:700px)]:size-9 ${done ? 'border-gold bg-gold text-ember' : open ? 'animate-beckon border-white bg-linear-150 from-accent-2 to-accent text-on-accent' : f < path.length ? 'border-edge bg-panel text-soft opacity-45' : 'border-edge bg-panel text-soft'}`}
          >
            <Icon name={STOPS[stop].icon} className="size-6 [@media(max-height:700px)]:size-5" />
          </button>
        )
      }))}
    </div>
  )
}
const Legend = () => (
  <ul className="mt-3 grid gap-1 text-sm leading-tight">
    {LEGEND.map((id) => <li key={id} className="flex items-center gap-2"><Icon name={STOPS[id].icon} className="size-5 text-gold" /><span><strong>{STOPS[id].name}.</strong> <span className="text-soft">{STOPS[id].desc}</span></span></li>)}
  </ul>
)

/** Between stops: where to go next. */
export function TripMapModal() {
  const s = game.save
  const field = act(() => (ui.scouting = true))
  return (
    <Modal title={s.trip!.path.length ? '¿Por dónde sigues?' : 'Empieza la expedición'} onCancel={field}>
      <p className="mb-3 leading-snug text-soft">{s.trip!.path.length ? `Tienes ${fmt(s.gold)} de oro y ${s.lives} de muralla.` : `${MAPS[s.map].name}. ${MAPS[s.map].rule}. Tus torres y tus cartas te acompañan hasta el jefe.`}</p>
      <Road go={(lane) => act(() => goTo(game, lane))()} />
      <Legend />
      <button className="btn-line mt-4 w-full" onClick={field}>Ver el campo</button>
    </Modal>
  )
}
export function TripPanel() {
  const { trip, map } = game.save
  return (
    <>
      <p className="mb-3 leading-snug"><strong>{MAPS[map].name}, dificultad {trip!.level}.</strong> Vas por el piso {trip!.path.length} de {FLOORS}. Si cae la muralla, termina el viaje.</p>
      <Road />
      <Legend />
      <p className="mt-3 text-sm text-soft">Hasta aquí ganaste {tripPrize(trip!)} fragmentos. Si vences al jefe, serán {tripPrize({ ...trip!, won: true })}.</p>
    </>
  )
}

/** The invitation, inside the career. */
export function TripCard() {
  const { level: max, open, wins } = game.save.trips
  const [level, setLevel] = useState(max)
  const step = (by: number, name: string) => (
    <button className="btn-line size-11 min-h-0 p-0 text-2xl" aria-label={name} disabled={level + by < 1 || level + by > max} onClick={() => setLevel(level + by)}>{by > 0 ? '+' : '−'}</button>
  )
  return (
    <div className="tile mb-4 p-3">
      <div className="flex items-center gap-3">
        <Icon name="flag" className="size-8 text-gold" />
        <p className="min-w-0 flex-1 text-lg leading-tight font-extrabold">Expedición<span className="block text-sm font-bold text-soft">{wins ? `${wins} ${wins > 1 ? 'ganadas' : 'ganada'}` : 'Una partida de 10 a 15 minutos'}</span></p>
        <button className="btn px-4" onClick={act(() => enterTrip(open ? undefined : level))}>{open ? 'Seguir' : 'Partir'}</button>
      </div>
      <p className="mt-2 text-sm leading-snug text-soft">Eliges el camino en un mapa y armas un mazo desde cero. Tu carrera no influye.</p>
      {open ? (
        <button className="btn-line mt-2 w-full" onClick={act(() => enterTrip(level))}>Abandonar y empezar otra</button>
      ) : max > 1 && (
        <div className="mt-2 flex items-center gap-2">
          {step(-1, 'Menos dificultad')}
          <p className="flex-1 text-center font-extrabold">Dificultad {level}<span className="block text-xs text-soft">Premio: hasta {tripPrize({ level, won: true, path: [], left: 0, bought: 0 })} fragmentos</span></p>
          {step(1, 'Más dificultad')}
        </div>
      )}
    </div>
  )
}

export function TripOverModal() {
  const { trip, map, run } = game.save
  const { won, level, path } = trip!
  const { fragments, best, before } = ui.result!
  const next = won ? Math.min(MAX_LEVEL, level + 1) : level
  return (
    <Modal title={won ? '¡Expedición ganada!' : `Caíste en el piso ${path.length} de ${FLOORS}`}>
      <p className="mb-3 text-lg leading-snug">{MAPS[map].name}, dificultad {level}. {best > before && <strong className="text-gold">Se abrió la dificultad {best}.</strong>}</p>
      <Figures rows={[['Fragmentos', `+${fragments}`], ['Enemigos', String(run.kills)], ['Tiempo', fmtTime(run.time)]]} />
      <WhyItFell />
      <TopTowers dmg={run.dmg} />
      <Postcard
        shot={shotOf(game.save)} title={won ? 'Expedición ganada' : `Piso ${path.length} de ${FLOORS}`} line={`${MAPS[map].name}, dificultad ${level}`} figures={[['Enemigos', String(run.kills)], ['Tiempo', fmtTime(run.time)]]}
        text={won ? `Gané una expedición de dificultad ${level} en Spellkeep.` : `Mi expedición en Spellkeep llegó al piso ${path.length} de ${FLOORS}.`}
      />
      <button className="btn-gold mt-5 min-h-14 w-full text-xl" onClick={act(() => restartSide(next))}>{next > level ? `Otra, en dificultad ${next}` : 'Intentar otra vez'}</button>
      <button className="btn mt-2 mb-2 w-full" onClick={act(leaveSide)}>Volver a mi partida</button>
      <ShareButton text={won ? `Gané una expedición de dificultad ${level} en Spellkeep. ¿Tú hasta dónde llegas?` : `Mi expedición en Spellkeep llegó al piso ${path.length} de ${FLOORS}, en dificultad ${level}. ¿Llegas más lejos?`} dare={`reto=${duelCode(duelOf(game.save))}`} />
    </Modal>
  )
}
