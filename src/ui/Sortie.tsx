import { MAPS } from '../game/content.ts'
import { act, enterSortie, game, leaveSide, restartSide, sortieOpen, ui } from '../game/loop.ts'
import { SORTIE, sortiePrize, wavesOut } from '../game/sortie.ts'
import { WhyItFell } from './Fall.tsx'
import { Battle } from './Fold.tsx'
import { Icon } from './Icon.tsx'
import { Figures, Modal, TopTowers } from './Modals.tsx'

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
export const SortieClock = () => {
  const left = Math.ceil(game.save.sortie!.left)
  return <p role="timer" aria-label="Tiempo que queda" className={`pill min-h-8 gap-1.5 text-lg ${left <= 30 ? 'bg-[#d92e4a] text-white' : ''}`}><Icon name="clock" className="size-5" />{clock(left)}</p>
}

export function SortieCard() {
  const { best } = game.save.sorties
  const open = sortieOpen()
  return (
    <Battle
      icon="clock" title="Salida de 5 minutos" sub={open ? 'Tienes una empezada' : best ? `Tu récord: ${best} oleadas` : 'Siempre salvas a alguien'}
      action={<button className="btn px-4" onClick={act(enterSortie)}>{open ? 'Seguir' : 'Salir'}</button>}
    >
      Las oleadas llegan una detrás de otra y tú también peleas: toca a los enemigos para golpearlos. La gente que salvas se queda en tu pueblo, aunque caiga la muralla.
    </Battle>
  )
}

export function SortiePanel() {
  const { map, sortie } = game.save
  const waves = wavesOut(game.save)
  return (
    <>
      <p className="text-lg leading-snug">{MAPS[map].name}. {MAPS[map].rule}.</p>
      <p className="my-3 leading-snug text-soft">Toca a los enemigos para golpearlos. Cada uno que derribas así acerca la recarga de tus hechizos {String(SORTIE.recharge).replace('.', ',')} segundos. El reloj empieza con tu primera torre.</p>
      <Figures rows={[['Oleadas', String(waves)], ['A mano', String(sortie!.taps)], ['Gente', String(sortiePrize(waves, false))]]} />
      <p className="mt-3 text-sm text-soft">Si resistes hasta el final, salvas a 3 personas más.</p>
    </>
  )
}

export function SortieOverModal() {
  const { sortie, run } = game.save
  const { best, before, people } = ui.result!
  const waves = wavesOut(game.save)
  const held = game.save.lives > 0
  return (
    <Modal title={held ? '¡Aguantaste los 5 minutos!' : `Cayó a los ${clock(SORTIE.seconds - sortie!.left)}`}>
      <p className="mb-3 text-lg leading-snug">
        {people} personas se mudan a tu pueblo.{' '}
        {waves > before ? <strong className="text-gold">Es tu récord: {waves} oleadas.</strong> : `Tu récord es de ${best} oleadas.`}
      </p>
      <Figures rows={[['Oleadas', String(waves)], ['Enemigos', String(run.kills)], ['A mano', String(sortie!.taps)]]} />
      {!held && <WhyItFell />}
      <TopTowers dmg={run.dmg} />
      <button className="btn-gold mt-5 min-h-14 w-full text-xl" onClick={act(() => restartSide())}>Otra salida</button>
      <button className="btn mt-2 mb-2 w-full" onClick={act(leaveSide)}>Volver a mi partida</button>
    </Modal>
  )
}
