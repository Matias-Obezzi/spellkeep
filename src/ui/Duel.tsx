import { unlockAudio } from '../game/audio.ts'
import { MAPS } from '../game/content.ts'
import { dailyRules } from '../game/daily.ts'
import { duelCode, duelOf, markText, newDuel, type Duel } from '../game/duel.ts'
import { act, dropDuel, duelIn, enterDuel, game, leaveSide, restartSide, ui } from '../game/loop.ts'
import { isTripSeed } from '../game/trip.ts'
import { Battle } from './Fold.tsx'
import { Rules, dayName } from './Daily.tsx'
import { WhyItFell } from './Fall.tsx'
import { Modal, ShareButton, TopTowers } from './Modals.tsx'

const What = ({ duel }: { duel: Duel }) =>
  isTripSeed(duel.seed)
    ? <>Una expedición de dificultad {duel.level} en {MAPS[newDuel(duel, game.save).map].name}.</>
    : <>El reto del {dayName(duel.seed)}. <Rules {...dailyRules(duel.seed)} /></>

/** Someone opened a friend's link. */
export function DaredModal() {
  const duel = duelIn(game.save)!
  const later = act(() => (ui.dared = null))
  return (
    <Modal title="Te retaron" onCancel={later}>
      <p className="text-lg leading-snug"><What duel={duel} /></p>
      <p className="tile my-4 px-3 py-3 text-center text-xl font-extrabold">Tienes que {markText(duel.mark)}</p>
      <p className="leading-snug text-soft">Juegas con el mismo mapa y las mismas cartas. No cambia nada de tu partida ni da premios: es por el honor.</p>
      <button autoFocus className="btn-gold mt-5 min-h-14 w-full text-xl" onClick={act(() => {
        unlockAudio()
        ui.dared = null
        enterDuel()
      })}>Aceptar</button>
      <button className="btn-line mt-2 w-full" onClick={later}>Ahora no</button>
    </Modal>
  )
}
/** The challenge waiting in the career. */
export function DuelCard() {
  const duel = duelIn(game.save)
  if (!duel) return null
  return (
    <Battle icon="damage" title="Reto de un amigo" sub={`${markText(duel.mark)[0].toUpperCase()}${markText(duel.mark).slice(1)}`} action={<button className="btn px-4" onClick={act(enterDuel)}>Jugar</button>}>
      <What duel={duel} />
      <button className="btn-line mt-2 w-full" onClick={act(dropDuel)}>Descartar</button>
    </Battle>
  )
}
export function DuelOverModal() {
  const { best: mine, before: rival } = ui.result!
  const won = mine > rival
  return (
    <Modal title={won ? '¡Le ganaste!' : mine === rival ? 'Empate' : 'Esta vez no'}>
      <dl className="my-3 grid gap-2">
        {([['Tú', mine], ['Tu amigo', rival]] as const).map(([who, mark]) => (
          <div key={who} className="tile flex items-center justify-between gap-3 px-3 py-2"><dt className="text-soft">{who}</dt><dd className={`text-right text-lg font-extrabold ${mark === Math.max(mine, rival) ? 'text-gold' : ''}`}>{result(mark)}</dd></div>
        ))}
      </dl>
      <WhyItFell />
      <TopTowers dmg={game.save.run.dmg} />
      <button className="btn-gold mt-5 min-h-14 w-full text-xl" onClick={act(() => restartSide())}>{won ? 'Mejorar mi marca' : 'Intentar otra vez'}</button>
      <button className="btn mt-2 mb-2 w-full" onClick={act(leaveSide)}>Ir a mi partida</button>
      <ShareButton text={won ? 'Superé tu marca en Spellkeep. ¿La recuperas?' : 'Jugué tu reto en Spellkeep. Esta es mi marca, a ver quién la pasa.'} dare={`reto=${duelCode(duelOf(game.save))}`} />
    </Modal>
  )
}
/** The same mark, told as something that happened. */
const result = (mark: number) => markText(mark).replace('superar una oleada', 'ninguna oleada').replace('superar la oleada', 'oleada').replace('ganar en menos de', 'ganó en')
