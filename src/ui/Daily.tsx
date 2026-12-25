import { CHALLENGES, MAPS, type ChallengeId, type MapId } from '../game/content.ts'
import { DAILY_START, dailyPrize, dailyRules, today } from '../game/daily.ts'
import { fmtTime } from '../game/format.ts'
import { act, career, enterDaily, game, leaveDaily, restartDaily, ui } from '../game/loop.ts'
import { Icon } from './Icon.tsx'
import { Figures, Modal, ShareButton, TopTowers } from './Modals.tsx'

const dayName = (date: string) => new Date(`${date}T12:00`).toLocaleDateString('es', { day: 'numeric', month: 'long' })
const bestToday = () => {
  const { date, best } = (career() ?? game.save).dailies
  return date === (game.save.daily ?? today()) ? best : 0
}
const Rules = ({ map, challenge }: { map: MapId; challenge: ChallengeId }) => (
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

/** What the run is about, while it lasts. */
export function DailyPanel() {
  const { daily, map, challenge, runMaxWave } = game.save
  const best = bestToday()
  return (
    <>
      <p className="text-lg leading-snug"><Rules map={map} challenge={challenge!} /></p>
      <p className="my-3 leading-snug text-soft">
        Empiezas en la oleada {DAILY_START} con todas las torres a la venta. Tu carrera no influye. Termina cuando cae la muralla.
      </p>
      <Figures rows={[['Superadas', String(runMaxWave)], ['Tu mejor', best ? String(best) : 'Ninguna'], ['Premio', `${dailyPrize(Math.max(best, runMaxWave))}`]]} />
      <p className="mt-2 text-sm text-soft">El premio se paga en fragmentos, una vez por día, según tu mejor intento del {dayName(daily!)}.</p>
    </>
  )
}

export function DailyOverModal() {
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
      <TopTowers dmg={run.dmg} />
      <button className="btn-gold mt-5 min-h-14 w-full text-xl" onClick={act(leaveDaily)}>Volver a mi partida</button>
      <button className="btn mt-2 mb-2 w-full" onClick={act(restartDaily)}>Intentar otra vez</button>
      <ShareButton text={`Reto del ${dayName(daily!)} en Spellkeep: resistí hasta la oleada ${wave}. ${MAPS[map].name}, ${rule}. ¿Llegas más lejos?`} />
    </Modal>
  )
}
