import { useEffect, useRef, useState } from 'react'
import { enemyIcon } from '../game/art.ts'
import { act, ui } from '../game/loop.ts'
import { REPLAY_RATE, lengthOfReplay, painter, type Replay } from '../game/replay.ts'
import { Icon } from './Icon.tsx'
import { Modal } from './Modals.tsx'

/** The last seconds, in slow motion. */
function Film({ replay }: { replay: Replay }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const bar = useRef<HTMLSpanElement>(null)
  const wall = useRef<HTMLSpanElement>(null)
  const at = useRef(0)
  const [playing, setPlaying] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const paint = useRef<ReturnType<typeof painter> | null>(null)
  const total = lengthOfReplay(replay)
  useEffect(() => {
    paint.current = painter(canvas.current!, replay)
    at.current = 0
  }, [replay])
  useEffect(() => {
    let raf = 0
    let prev = performance.now()
    const frame = (now: number) => {
      at.current = Math.min(total, at.current + (playing ? Math.min(0.1, (now - prev) / 1000) * REPLAY_RATE : 0))
      prev = now
      wall.current!.textContent = String(paint.current!(at.current))
      bar.current!.style.width = `${(at.current / total) * 100}%`
      if (at.current >= total) setPlaying(false)
      else if (playing) raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [playing, total])
  return (
    <button
      aria-label={playing ? 'Pausar la repetición' : 'Ver la repetición'}
      className="relative block w-full overflow-hidden rounded-2xl border border-edge"
      onClick={() => {
        if (at.current >= total) at.current = 0
        setPlaying(!playing)
      }}
    >
      <canvas ref={canvas} width={760} height={520} className="block w-full" />
      <span className="absolute top-2 left-2 flex items-center gap-1 rounded-full bg-line/80 px-2.5 py-1 font-extrabold"><Icon name="wall" className="size-4" /><span ref={wall} /></span>
      {!playing && <span className="absolute inset-0 grid place-items-center"><span className="grid size-16 place-items-center rounded-full bg-gold text-ember shadow-[0_4px_16px_#0009]"><Icon name="play" className="size-8" /></span></span>}
      <span className="absolute inset-x-0 bottom-0 h-1.5 bg-line/70"><span ref={bar} className="block h-full bg-gold" /></span>
    </button>
  )
}

/** Why the wall fell, with the film when there is one. Nothing if it still stands. */
export function WhyItFell({ broad }: { broad?: boolean }) {
  const fall = ui.fall
  if (!fall) return null
  return (
    <div className={`my-3 ${broad ? 'wide:grid wide:grid-cols-2 wide:items-center wide:gap-3' : ''}`}>
      {fall.replay && <Film replay={fall.replay} />}
      <div className="tile mt-2 flex items-center gap-3 p-3 leading-snug">
        <img src={enemyIcon(fall.type, fall.wave)} alt="" className="size-12 shrink-0 object-contain" />
        <p><strong>{fall.why}</strong> <span className="text-soft">{fall.tip}</span></p>
      </div>
    </div>
  )
}

/** In the career the battle goes on, so it waits until the player wants to look. */
export function FallModal() {
  const close = act(() => Object.assign(ui, { fall: null, reviewing: false }))
  return (
    <Modal title={`La muralla cayó en la oleada ${ui.fall!.wave}`} onCancel={close} broad>
      <WhyItFell broad />
      <button className="btn-gold min-h-14 w-full text-xl" onClick={close}>Seguir</button>
    </Modal>
  )
}
