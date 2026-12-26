import { useEffect, useRef, useState } from 'react'
import { playFx } from '../game/audio.ts'
import { fmt } from '../game/format.ts'
import { act, game, ui } from '../game/loop.ts'
import * as sim from '../game/sim.ts'
import { FINDS, TIDE, anyMove, beside, newBoard, noHaul, play, type Board, type Find, type Haul } from '../game/tide.ts'
import { Icon, type IconName } from './Icon.tsx'
import { Modal } from './Modals.tsx'

const LOOK: Record<Find, { icon: IconName; name: string; color: string }> = {
  coin: { icon: 'coin', name: 'Moneda', color: 'from-[#ffd76a] to-[#e09a1c] text-[#5a3200]' },
  wall: { icon: 'wall', name: 'Piedra', color: 'from-[#c4cbe0] to-[#7f89ab] text-[#232a45]' },
  steel: { icon: 'damage', name: 'Acero', color: 'from-[#ff9b85] to-[#d93a4a] text-[#4a0a14]' },
  spark: { icon: 'rate', name: 'Chispa', color: 'from-[#8fe3ff] to-[#2f8fe0] text-[#06294a]' },
  folk: { icon: 'guild', name: 'Insignia', color: 'from-[#a9f0a0] to-[#3a9e54] text-[#0a3a1a]' },
}
const gains = (haul: Haul) => {
  const got = sim.tideHaul(game, haul)
  return { coin: `+${fmt(got.gold)}`, wall: `+${got.wall}`, steel: `${got.dmg} s`, spark: `${got.haste} s`, folk: `+${got.folk}` }
}
const wait = (ms: number) => new Promise((done) => setTimeout(done, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms))

export function TideModal() {
  const [board, setBoard] = useState<Board>(() => newBoard(game.rng))
  const [gone, setGone] = useState<Set<number>>(new Set())
  const [picked, setPicked] = useState<number | null>(null)
  const [moves, setMoves] = useState(TIDE.moves)
  const [haul, setHaul] = useState(noHaul)
  const busy = useRef(false)
  const from = useRef<{ i: number; x: number; y: number } | null>(null)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => void (alive.current = false)
  }, [])
  const n = TIDE.size
  const swap = async (i: number, j: number) => {
    setPicked(null)
    if (busy.current || !moves || !beside(i, j)) return
    busy.current = true
    const played = play(board, i, j, game.rng)
    if (!played) {
      // It shows the swap and takes it back.
      setBoard(board.with(i, board[j]).with(j, board[i]))
      await wait(200)
      if (alive.current) setBoard(board)
    } else {
      setMoves(moves - 1)
      for (const { board: now, gone } of played.waves) {
        setBoard(now)
        await wait(220)
        if (!alive.current) return
        setGone(gone)
        playFx([{ k: 'build', x: 0, y: 0 }])
        await wait(200)
        if (!alive.current) return
        setGone(new Set())
      }
      setBoard(played.board)
      setHaul((had) => Object.fromEntries(FINDS.map((k) => [k, had[k] + played.haul[k]])) as Haul)
      await wait(220)
    }
    busy.current = false
  }
  const tap = (i: number) => (picked === null || !beside(picked, i) ? setPicked(picked === i ? null : i) : void swap(picked, i))
  const got = gains(haul)
  const later = act(() => (ui.fishing = false))
  // The one who looks for long gets a hand.
  const [hint, setHint] = useState<[number, number] | null>(null)
  useEffect(() => {
    setHint(null)
    const t = setTimeout(() => moves && setHint(anyMove(board)), 6000)
    return () => clearTimeout(t)
  }, [board, moves])
  return (
    <Modal title="Marea baja" onCancel={moves === TIDE.moves ? later : undefined} broad>
      <div className="wide:grid wide:grid-cols-2 wide:items-start wide:gap-5">
        <div>
          <p className="mb-3 leading-snug text-soft">{moves ? <>Junta tres o más iguales. <strong className="text-bone">{moves > 1 ? `Quedan ${moves} movimientos` : 'Queda 1 movimiento'}.</strong></> : <strong className="text-bone">El agua vuelve a subir. Esto es lo que juntaste.</strong>}</p>
          <div className={`relative mx-auto aspect-square w-full max-w-88 touch-none rounded-2xl bg-line/60 wide:max-w-[min(22rem,68dvh)] ${moves ? '' : 'opacity-50'}`}>
            {[...board.entries()].sort(([, a], [, b]) => a.id - b.id).map(([i, p]) => (
              <button
                key={p.id}
                aria-label={`${LOOK[p.kind].name}, fila ${Math.floor(i / n) + 1}, columna ${(i % n) + 1}`}
                aria-pressed={picked === i}
                disabled={!moves}
                className="absolute p-0.5 transition-[top,left] duration-200 ease-in starting:-translate-y-full starting:opacity-0"
                style={{ width: `${100 / n}%`, height: `${100 / n}%`, left: `${((i % n) * 100) / n}%`, top: `${(Math.floor(i / n) * 100) / n}%` }}
                onPointerDown={(e) => {
                  from.current = { i, x: e.clientX, y: e.clientY }
                  // So the swipe goes on over the other pieces.
                  e.currentTarget.setPointerCapture(e.pointerId)
                }}
                onPointerMove={(e) => {
                  const f = from.current
                  if (!f || Math.hypot(e.clientX - f.x, e.clientY - f.y) < 22) return
                  from.current = null
                  const [dx, dy] = [e.clientX - f.x, e.clientY - f.y]
                  const to = Math.abs(dx) > Math.abs(dy) ? f.i + Math.sign(dx) : f.i + n * Math.sign(dy)
                  if (to >= 0 && to < n * n) void swap(f.i, to)
                }}
                onPointerCancel={() => (from.current = null)}
                // A swipe is not a tap too. Keyboards send no pointer.
                onClick={(e) => (from.current || !e.detail) && ((from.current = null), tap(i))}
              >
                <span className={`grid size-full place-items-center rounded-xl bg-linear-to-b shadow-[inset_0_2px_0_#ffffff70,0_2px_0_#0006] transition-[scale,opacity] duration-150 ${LOOK[p.kind].color} ${gone.has(i) ? 'scale-125 opacity-0' : picked === i ? 'scale-90 ring-4 ring-bone' : hint?.includes(i) ? 'animate-pulse ring-3 ring-bone/80' : ''}`}><Icon name={LOOK[p.kind].icon} className="size-3/5" /></span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <ul aria-label="Lo que juntaste" className="mt-3 grid grid-cols-5 gap-1.5 text-center text-sm leading-tight font-extrabold wide:mt-0 wide:grid-cols-1 wide:text-left wide:text-base">
            {FINDS.map((k) => (
              <li key={k} className="tile flex flex-col items-center gap-1 px-1 py-2 wide:flex-row wide:gap-3 wide:px-3">
                <span className={`grid size-7 place-items-center rounded-lg bg-linear-to-b ${LOOK[k].color}`}><Icon name={LOOK[k].icon} className="size-5" /></span>
                <span>{got[k]}<span className="block text-xs font-medium text-soft">{{ coin: 'oro', wall: 'muralla', steel: 'daño ×2', spark: 'ritmo ×1,5', folk: 'gente' }[k]}</span></span>
              </li>
            ))}
          </ul>
          <button className={`${moves ? 'btn-line' : 'btn-gold min-h-14 text-xl'} mt-4 w-full`} onClick={moves === TIDE.moves ? later : act(() => {
            sim.haulIn(game, haul)
            ui.fishing = false
          })}>{moves === TIDE.moves ? 'Dejarlo para después' : moves ? 'Terminar ahora' : 'A la batalla'}</button>
          <p className="mt-2 text-center text-xs text-soft">El daño y el ritmo de disparo empiezan a contar al volver.</p>
        </div>
      </div>
    </Modal>
  )
}
