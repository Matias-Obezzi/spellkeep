import { useEffect, useRef, useState } from 'react'
import { narrative } from '../data/narrative.ts'
import { mouthLevel, speak, stopVoice } from '../game/audio.ts'
import { game, refresh, useGame } from '../game/loop.ts'
import { Portrait } from './Portrait.tsx'

/** Shows the head of the dialogue queue. Never pauses the battle; advances by itself. */
export function Dialogue({ className = '' }: { className?: string }) {
  useGame()
  const line = game.dialogue[0]
  const [take, setTake] = useState(0)
  const face = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!line) return
    let timer = 0
    const next = () => {
      if (game.dialogue[0] === line) game.dialogue.shift()
      refresh()
    }
    speak(line, narrative.characters[line.speaker].voiceProfile, (spoke) => {
      timer = window.setTimeout(next, spoke ? 900 : 1800 + line.text.length * 55)
    })
    let raf = requestAnimationFrame(function move() {
      face.current?.style.setProperty('--mouth', mouthLevel().toFixed(2))
      raf = requestAnimationFrame(move)
    })
    return () => {
      clearTimeout(timer)
      cancelAnimationFrame(raf)
      stopVoice()
    }
  }, [line, take])

  if (!line) return null
  const who = narrative.characters[line.speaker]
  const skip = (n: number) => {
    game.dialogue.splice(0, n)
    refresh()
  }
  const link = 'min-h-8 underline-offset-4 hover:underline'
  return (
    <section aria-label={`Diálogo de ${who.name}`} className={`flex overflow-hidden rounded-xl border-2 border-rule bg-panel text-ink shadow-2xl shadow-black/50 ${className}`}>
      <div ref={face} key={line.speaker} className="animate-rise w-24 shrink-0 self-stretch border-r-2 border-rule sm:w-32">
        <Portrait who={line.speaker} emotion={line.emotion} className="h-full max-h-44 min-h-28 w-full" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1 px-3 py-2">
        <p className="leading-tight">
          <span className="font-display text-base">{who.name}</span> <span className="text-sm text-soft">{who.role}</span>
        </p>
        <p aria-live="polite" className="flex-1 text-lg leading-snug">{line.text}</p>
        <div className="flex flex-wrap gap-x-4 text-sm font-bold text-link">
          <button className={link} onClick={() => skip(1)}>{game.dialogue.length > 1 ? 'Siguiente' : 'Cerrar'}</button>
          <button className={link} onClick={() => setTake(take + 1)}>Repetir</button>
          {game.dialogue.length > 1 && <button className={link} onClick={() => skip(Infinity)}>Saltar todo</button>}
        </div>
      </div>
    </section>
  )
}
