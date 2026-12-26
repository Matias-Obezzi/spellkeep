import { CHALLENGES, MAPS, type ChallengeId, type MapId } from '../game/content.ts'
import { DAILY_START, dailyPrize, dailyRules, today } from '../game/daily.ts'
import { fmtTime } from '../game/format.ts'
import { act, career, enterDaily, enterSiege, game, leaveSide, restartSide, siegeOpen, triesLeft, ui } from '../game/loop.ts'
import { shotOf } from '../game/sim.ts'
import { GEAR } from '../game/gear.ts'
import { ELEMENT } from './Panels.tsx'
import { GEAR_PHASE, PARTS, PART_IDS, isSiege, phaseOf, scoreText, siegePrize, siegeRules, weekOf } from '../game/siege.ts'
import { WhyItFell } from './Fall.tsx'
import { Icon } from './Icon.tsx'
import { duelCode, duelOf, markText } from '../game/duel.ts'
import { DuelOverModal } from './Duel.tsx'
import { RaidOverModal } from './Raid.tsx'
import { DrawnOverModal, DrawnPanel } from './Draw.tsx'
import { RelayOverModal, RelayPanel } from './Relay.tsx'
import { TripOverModal, TripPanel } from './Trip.tsx'
import { Figures, Modal, Postcard, ShareButton, TopTowers } from './Modals.tsx'

export const dayName = (date: string) => new Date(`${date}T12:00`).toLocaleDateString('es', { day: 'numeric', month: 'long' })
const bestToday = () => {
  const { date, best } = (career() ?? game.save).dailies
  return date === (game.save.daily ?? today()) ? best : 0
}
export const Rules = ({ map, challenge }: { map: MapId; challenge: ChallengeId }) => (
  <>{MAPS[map].name}. {CHALLENGES[challenge].name}: {CHALLENGES[challenge].desc[0].toLowerCase()}{CHALLENGES[challenge].desc.slice(1)}.</>
)

/** The invitation, inside the career. */
export function DailyCard() {
  const best = bestToday()
  return (
    <div className="tile mb-4 p-3">
      <div className="flex items-center gap-3">
        <Icon name="flag" className="size-8 text-gold" />
        <p className="min-w-0 flex-1 text-lg leading-tight font-extrabold">Reto del {dayName(today())}</p>
        <button className="btn px-4" onClick={act(enterDaily)}>{best ? 'Repetir' : 'Jugar'}</button>
      </div>
      <p className="mt-2 text-sm leading-snug text-soft">
        <Rules {...dailyRules(today())} /> {best ? <strong className="text-bone">Tu mejor de hoy: oleada {best}.</strong> : 'Las mismas cartas para todos.'}
      </p>
    </div>
  )
}

const siegeBest = () => {
  const { week, best } = (career() ?? game.save).sieges
  return week === (game.save.daily ?? weekOf()) ? best : 0
}
const Titan = ({ week }: { week: string }) => {
  const { map, titan } = siegeRules(week)
  return <>{MAPS[map].name}. Débil contra {ELEMENT[titan.weak]}, resiste {ELEMENT[titan.resist]}.</>
}
export function SiegeCard() {
  const [best, left, open] = [siegeBest(), triesLeft(), siegeOpen()]
  return (
    <div className="tile mb-4 p-3">
      <div className="flex items-center gap-3">
        <Icon name="skull" className="size-8 text-gold" />
        <p className="min-w-0 flex-1 text-lg leading-tight font-extrabold">{siegeRules(weekOf()).titan.name}<span className="block text-sm font-bold text-soft">Asedio de la semana</span></p>
        <button className="btn px-4" disabled={!open && !left} onClick={act(enterSiege)}>{open ? 'Seguir' : left ? 'Pelear' : 'Hecho'}</button>
      </div>
      <p className="mt-2 text-sm leading-snug text-soft">
        <Titan week={weekOf()} /> {best > 0 && <strong className="text-bone">Tu mejor: {scoreText(best)}. </strong>}
        {left ? `${left > 1 ? `Quedan ${left} intentos` : 'Queda 1 intento'} esta semana.` : 'El lunes llega otro.'}
      </p>
    </div>
  )
}
function SiegePanel() {
  const { daily, run, wave } = game.save
  const best = Math.max(siegeBest(), run.score)
  return (
    <>
      <p className="text-lg leading-snug"><strong>{siegeRules(daily!).titan.name}.</strong> <Titan week={daily!} /></p>
      <p className="my-3 leading-snug text-soft">Si llega al castillo, termina el intento. Cuando cae, vuelve a empezar el camino más fuerte. Elige abajo a qué parte apuntan todos.</p>
      <Figures rows={[['Fase', String(phaseOf(wave))], ['Tu mejor', best ? scoreText(best).slice(5) : 'Ninguno'], ['Premio', String(siegePrize(best))]]} />
      <ul className="mt-3 grid gap-2">
        {PART_IDS.map((id) => (
          <li key={id} className="tile flex items-center gap-3 px-3 py-2 leading-tight"><Icon name={PARTS[id].icon} className="size-7 text-gold" /><span><span className="block font-extrabold">{PARTS[id].name}</span><span className="text-sm text-soft">{PARTS[id].desc}. Paga oro al romperse.</span></span></li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-soft">El premio son fragmentos, según tu mejor intento de la semana. Quien completa {GEAR_PHASE} fases gana además una pieza de equipo para su héroe.</p>
    </>
  )
}

/** What the run is about, while it lasts. */
export function SidePanel() {
  const { trip, rival, relay, sketch } = game.save
  return (
    <>
      {rival !== null && <p className="tile mb-3 px-3 py-2 font-extrabold">Para ganar el reto: {markText(rival)}.</p>}
      {sketch ? <DrawnPanel /> : relay ? <RelayPanel /> : trip ? <TripPanel /> : isSiege(game.save) ? <SiegePanel /> : <DailyPanel />}
    </>
  )
}
function DailyPanel() {
  const { daily, map, challenge, runMaxWave } = game.save
  const best = bestToday()
  return (
    <>
      <p className="text-lg leading-snug"><Rules map={map} challenge={challenge!} /></p>
      <p className="mt-2 leading-snug">{MAPS[map].rule}.</p>
      <p className="my-3 leading-snug text-soft">
        Empiezas en la oleada {DAILY_START} con todas las torres a la venta. Tu carrera no influye. Termina cuando cae la muralla.
      </p>
      <Figures rows={[['Superadas', String(runMaxWave)], ['Tu mejor', best ? String(best) : 'Ninguna'], ['Premio', `${dailyPrize(Math.max(best, runMaxWave))}`]]} />
      <p className="mt-2 text-sm text-soft">El premio se paga en fragmentos, una vez por día, según tu mejor intento del {dayName(daily!)}.</p>
    </>
  )
}

export function SideOverModal() {
  return game.save.sketch ? <DrawnOverModal /> : game.save.raid ? <RaidOverModal /> : game.save.relay ? <RelayOverModal /> : game.save.rival !== null ? <DuelOverModal /> : game.save.trip ? <TripOverModal /> : isSiege(game.save) ? <SiegeOverModal /> : <DailyOverModal />
}
function SiegeOverModal() {
  const { daily, run } = game.save
  const { fragments, best, before, gear } = ui.result!
  const { titan } = siegeRules(daily!)
  const left = triesLeft()
  return (
    <Modal title={`Llegaste a la ${scoreText(run.score)}`}>
      <p className="mb-3 text-lg leading-snug">
        {titan.name}.{' '}
        {run.score > before ? <strong className="text-gold">Es tu mejor intento de la semana.</strong> : `Tu mejor de la semana: ${scoreText(best)}.`}
      </p>
      <Figures rows={[['Fragmentos', `+${fragments}`], ['Enemigos', String(run.kills)], ['Tiempo', fmtTime(run.time)]]} />
      {gear && <p className="mt-3 leading-snug">Equipo para tu héroe: <strong>{GEAR[gear].name}</strong>. Míralo en Gremio.</p>}
      <WhyItFell />
      <TopTowers dmg={run.dmg} />
      <Postcard
        shot={shotOf(game.save)} title={`${scoreText(run.score)[0].toUpperCase()}${scoreText(run.score).slice(1)}`} line={`Asedio contra ${titan.name}`} figures={[['Enemigos', String(run.kills)], ['Tiempo', fmtTime(run.time)]]}
        text={`Asedio de la semana en Spellkeep: llegué a la ${scoreText(run.score)} contra ${titan.name}. ¿Llegas más lejos?`}
      />
      <button className="btn-gold mt-5 min-h-14 w-full text-xl" onClick={act(leaveSide)}>Volver a mi partida</button>
      <button className="btn mt-2 mb-2 w-full" disabled={!left} onClick={act(() => restartSide())}>{left ? `Intentar otra vez (${left > 1 ? `quedan ${left}` : 'queda 1'})` : 'Sin intentos hasta el lunes'}</button>
    </Modal>
  )
}
function DailyOverModal() {
  const { daily, map, challenge, runMaxWave: wave, run } = game.save
  const { fragments, best, before } = ui.result!
  const rule = CHALLENGES[challenge!].name
  return (
    <Modal title={`Resististe hasta la oleada ${wave}`}>
      <p className="mb-3 text-lg leading-snug">
        Reto del {dayName(daily!)}. {MAPS[map].name}, {rule}.{' '}
        {wave > before ? <strong className="text-gold">Es tu mejor intento de hoy.</strong> : `Tu mejor de hoy es ${best}.`}
      </p>
      <Figures rows={[['Fragmentos', `+${fragments}`], ['Enemigos', String(run.kills)], ['Tiempo', fmtTime(run.time)]]} />
      <WhyItFell />
      <TopTowers dmg={run.dmg} />
      <Postcard
        shot={shotOf(game.save)} title={`Oleada ${wave}`} line={`Reto del ${dayName(daily!)}: ${MAPS[map].name}, ${rule}`} figures={[['Enemigos', String(run.kills)], ['Tiempo', fmtTime(run.time)]]}
        text={`Reto del ${dayName(daily!)} en Spellkeep: resistí hasta la oleada ${wave}.`}
      />
      <button className="btn-gold mt-5 min-h-14 w-full text-xl" onClick={act(leaveSide)}>Volver a mi partida</button>
      <button className="btn mt-2 mb-2 w-full" onClick={act(() => restartSide())}>Intentar otra vez</button>
      <ShareButton text={`Reto del ${dayName(daily!)} en Spellkeep: resistí hasta la oleada ${wave}. ${MAPS[map].name}, ${rule}. ¿Llegas más lejos?`} dare={`reto=${duelCode(duelOf(game.save))}`} />
    </Modal>
  )
}
