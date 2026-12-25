import { useEffect, useRef, useState } from 'react'
import { narrative } from '../data/narrative.ts'
import { mouthLevel, speak, stopVoice } from '../game/audio.ts'
import { game, refresh, useGame } from '../game/loop.ts'
import { Icon } from './Icon.tsx'
import { Portrait } from './Portrait.tsx'

/** Shows the head of the dialogue queue. Never pauses the battle; advances by itself or with a tap. */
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
  const more = game.dialogue.length > 1
  const tool = 'relative z-10 grid size-11 place-items-center text-soft hover:text-bone'
  return (
    <section aria-label={`Diálogo de ${who.name}`} className={`pt-10 ${className}`}>
      <div className="relative min-h-28 rounded-2xl border-2 border-line bg-panel/96 pl-30 shadow-[inset_0_2px_0_#ffffff24,0_8px_24px_#0008]">
        <div ref={face} key={line.speaker} className="sticker absolute bottom-0 left-0 w-30 animate-rise overflow-hidden rounded-bl-2xl">
          <Portrait who={line.speaker} emotion={line.emotion} className="block w-full" />
        </div>
        <p className="absolute -top-4 left-28 rounded-lg border-2 border-line bg-accent px-3 pb-0.5 font-display text-xl leading-6 font-extrabold text-on-accent">{who.name}</p>
        <p aria-live="polite" className="pt-4 pr-3 text-lg leading-snug">{line.text}</p>
        <button className="absolute inset-0 rounded-2xl" aria-label={more ? 'Siguiente' : 'Cerrar'} onClick={() => skip(1)} />
        <div className="flex justify-end">
          <button className={tool} aria-label="Repetir" onClick={() => setTake(take + 1)}><Icon name="repeat" className="size-4.5" /></button>
          {more && <button className={tool} aria-label="Saltar todo" onClick={() => skip(Infinity)}><Icon name="skip" className="size-4.5" /></button>}
        </div>
      </div>
    </section>
  )
}
