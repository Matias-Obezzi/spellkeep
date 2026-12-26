import { useEffect, useRef } from 'react'
import { TOWN_VIEW, drawTown } from '../game/art.ts'
import { actOf } from '../game/content.ts'
import { fmt } from '../game/format.ts'
import { game } from '../game/loop.ts'
import * as sim from '../game/sim.ts'
import { TOWN, people } from '../game/town.ts'
import { Tree } from './Panels.tsx'

function Scene() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = canvas.current!.getContext('2d')!
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    c.scale(2, 2)
    c.lineCap = c.lineJoin = 'round'
    let raf = 0
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const s = game.save
      drawTown(c, { town: s.town, people: people(s), dark: actOf(s.wave) > 1 }, still ? 0 : now / 1000)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [])
  return <canvas ref={canvas} width={TOWN_VIEW[0] * 2} height={TOWN_VIEW[1] * 2} aria-hidden="true" className="block w-full rounded-2xl border border-edge" />
}

/** What the people saved are building behind the wall. */
export function Town() {
  const s = game.save
  return (
    <>
      <Scene />
      <p className="mt-3 text-lg leading-snug"><strong>{fmt(people(s))} personas</strong> viven aquí. {Math.floor(s.folk) ? <><strong className="text-gold">{fmt(s.folk)}</strong> esperan que les des trabajo.</> : 'Todas tienen trabajo.'}</p>
      <p className="mt-1 mb-3 leading-snug text-soft">Cada oleada que no toca la muralla salva gente. Trabajan mientras no estás, hasta 8 horas, y siguen aquí cuando asciendes.</p>
      <Tree nodes={TOWN} levels={s.town} budget={s.folk} unit="personas" buy={(id) => sim.buyTown(game, id)} />
    </>
  )
}
