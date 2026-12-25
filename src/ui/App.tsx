import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { narrative } from '../data/narrative.ts'
import { setAudioPrefs, unlockAudio } from '../game/audio.ts'
import { ENEMIES, H, SLOTS, TOWER_IDS, W, actOf, bossName, waveGroups } from '../game/content.ts'
import { fmt } from '../game/format.ts'
import { act, game, hasProgress, play, refresh, startLoop, ui, useGame } from '../game/loop.ts'
import { Renderer } from '../game/render.ts'
import * as sim from '../game/sim.ts'
import { DEBUG } from '../game/state.ts'
import { DebugPanel } from './Debug.tsx'
import { Dialogue } from './Dialogue.tsx'
import { ConfirmModal, DecisionModal, EndingModal, OfflineModal, type Ask } from './Modals.tsx'
import { BuildPanel, ChroniclePanel, GuildPanel, PrestigePanel, StatsPanel } from './Panels.tsx'

const TABS = [
  ['build', 'Construir', BuildPanel],
  ['guild', 'Gremio', GuildPanel],
  ['story', 'Crónica', ChroniclePanel],
  ['prestige', 'Prestigio', PrestigePanel],
  ['stats', 'Estadísticas', StatsPanel],
] as const
type Tab = (typeof TABS)[number][0]

const setSpeed = (n: number) => act(() => (game.save.speed = n))
const togglePause = act(() => (ui.paused = !ui.paused))
const toggleMute = act(() => {
  game.save.audioPrefs.muted = !game.save.audioPrefs.muted
  setAudioPrefs(game.save.audioPrefs)
})
const nextWave = act(() => !ui.paused && sim.callWave(game))

function pointOnMap(e: PointerEvent<HTMLCanvasElement>) {
  const r = e.currentTarget.getBoundingClientRect()
  return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]
}
/** Index of the closest point within `max`, or null. */
function nearest(points: readonly (readonly [number, number])[], [x, y]: number[], max: number) {
  let best: number | null = null
  for (const [i, p] of points.entries()) {
    const d = Math.hypot(p[0] - x, p[1] - y)
    if (d < max) [best, max] = [i, d]
  }
  return best
}

export function App() {
  useGame()
  const canvas = useRef<HTMLCanvasElement>(null)
  const [tab, setTab] = useState<Tab>('build')
  const [open, setOpen] = useState(true)
  const [ask, setAsk] = useState<Ask | null>(null)
  const s = game.save
  const { view } = ui

  useEffect(() => startLoop(new Renderer(canvas.current!)), [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (!ui.playing || e.ctrlKey || e.metaKey || e.altKey || el.closest('input, textarea, dialog')) return
      if (e.key === ' ' && !el.closest('button, summary')) nextWave()
      else if (['1', '2', '3'].includes(e.key)) setSpeed(+e.key)()
      else if (e.key === 'p') togglePause()
      else if (e.key === 'm') toggleMute()
      else if (e.key === 'Escape') act(() => (ui.view = { selected: null, placing: null, hover: null }))()
      else return
      e.preventDefault()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  const pickSlot = (slot: number | null) => {
    if (slot !== null && view.placing && !sim.towerAt(s, slot)) {
      sim.build(game, slot, view.placing)
      if (s.gold < sim.buildCost(s, view.placing, sim.getMods(game))) view.placing = null
    } else {
      view.selected = view.selected === slot ? null : slot
      view.placing = null
      if (slot !== null) {
        setTab('build')
        setOpen(true)
      }
    }
    refresh()
  }
  const onTap = (e: PointerEvent<HTMLCanvasElement>) => {
    const p = pointOnMap(e)
    // Fingers need a bigger target than a mouse on a scaled-down map.
    const reach = Math.max(38, (22 * W) / e.currentTarget.clientWidth)
    const gold = nearest(game.golden.map((g) => [g.x, g.y] as const), p, reach + 8)
    if (gold !== null) act(() => sim.collectGolden(game, game.golden[gold]))()
    else pickSlot(nearest(SLOTS, p, reach))
  }

  const lives = sim.maxLives(sim.getMods(game))
  const Panel = TABS.find((t) => t[0] === tab)![2]
  const nextUp = game.fighting ? s.wave + 1 : s.wave
  const foes = waveGroups(nextUp).map((f) => (f.type === 'boss' ? bossName(nextUp) : `${ENEMIES[f.type].name} ×${f.count}`)).join(', ')
  const buffs = ([['dmg', 'Daño ×2'], ['gold', 'Oro ×2'], ['haste', 'Frenesí']] as const).filter(([k]) => game.buffs[k] > 0)
  const callable = sim.canCallWave(game)

  return (
    <div data-act={actOf(s.wave)} className="flex h-dvh flex-col lg:flex-row">
      <main inert={!ui.playing} className="flex min-h-0 min-w-0 flex-col max-lg:shrink-0 lg:flex-1">
        <header className="flex flex-wrap items-center gap-x-5 px-3 py-2">
          <h1 className="font-display text-xl max-sm:sr-only">Spellkeep</h1>
          <Stat label="Oleada" value={String(s.wave)} />
          <Stat label="Oro" value={fmt(s.gold)} className="text-gold" />
          <Stat label="Muralla" value={`${s.lives}/${lives}`} className={s.lives < lives / 2 ? 'text-[#ff8c7a]' : ''} />
          {(s.fragments > 0 || s.prestige > 0) && <Stat label="Fragmentos" value={fmt(s.fragments)} className="text-[#d9b8ff]" />}
          <span className="ml-auto flex gap-3 text-sm font-bold text-gold">
            {buffs.map(([k, label]) => <span key={k}>{label} {Math.ceil(game.buffs[k])} s</span>)}
          </span>
        </header>

        <div className="stage relative grid place-items-center max-lg:aspect-[960/600] max-lg:max-h-[52dvh] lg:min-h-0 lg:flex-1">
          <canvas
            ref={canvas}
            tabIndex={0}
            role="application"
            aria-label="Campo de batalla. Flechas para recorrer los solares, Enter para construir la torre elegida."
            className={`touch-manipulation rounded-md ${view.placing ? 'cursor-crosshair' : 'cursor-pointer'}`}
            onPointerUp={onTap}
            onPointerMove={(e) => {
              if (e.pointerType === 'mouse') view.hover = nearest(SLOTS, pointOnMap(e), 38)
            }}
            onPointerLeave={() => (view.hover = null)}
            onKeyDown={(e) => {
              const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
              if (dir) {
                e.preventDefault()
                view.selected = ((view.selected ?? (dir > 0 ? -1 : 0)) + dir + SLOTS.length) % SLOTS.length
                refresh()
              } else if (e.key === 'Enter' && view.selected !== null && view.placing) pickSlot(view.selected)
            }}
          />
          {!s.towers.length && ui.playing && !game.dialogue.length && (
            <p className="pointer-events-none absolute top-3 rounded-lg bg-stone/85 px-4 py-2 text-center text-lg">
              Toca un solar junto al camino y levanta tu primera torre.
            </p>
          )}
          {ui.paused && <p className="pointer-events-none absolute rounded-lg bg-stone/85 px-6 py-3 font-display text-2xl">En pausa</p>}
          <div role="status" className="pointer-events-none absolute top-2 right-2 grid max-w-[min(20rem,70%)] gap-2">
            {game.toasts.map((t) => <p key={t.id} className="animate-rise rounded-lg bg-stone/90 px-3 py-2 leading-tight font-bold text-gold">{t.text}</p>)}
          </div>
          {ui.playing && !game.ending && !game.decision && (
            <Dialogue className="z-10 max-lg:fixed max-lg:inset-x-2 max-lg:bottom-2 lg:absolute lg:bottom-3 lg:w-[min(38rem,94%)]" />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 px-3 py-2">
          <button className="btn-stone bg-gold text-stone max-sm:w-full" disabled={!callable || ui.paused} onClick={nextWave}>
            {game.fighting ? 'Adelantar oleada' : `Llamar oleada ${s.wave}`}
            {callable && <span className="font-medium"> +{fmt(sim.callBonus(game))} oro</span>}
          </button>
          <div role="group" aria-label="Velocidad" className="flex gap-1">
            {[1, 2, 3].map((n) => (
              <button key={n} aria-pressed={s.speed === n} onClick={setSpeed(n)} className={`btn-stone ${s.speed === n ? 'bg-bone text-stone' : ''}`}>x{n}</button>
            ))}
          </div>
          <button className="btn-stone" onClick={togglePause}>{ui.paused ? 'Seguir' : 'Pausar'}</button>
          <button className="btn-stone" onClick={toggleMute}>{s.audioPrefs.muted ? 'Con sonido' : 'Silenciar'}</button>
          <p className="min-w-0 flex-1 text-sm leading-tight text-bone/75 max-sm:hidden">
            {!game.fighting && s.towers.length > 0 && `Empieza en ${Math.ceil(game.timer)} s. `}
            {game.fighting ? 'Después: ' : 'Viene: '}
            {foes}
          </p>
        </div>
      </main>

      <aside inert={!ui.playing} className={`flex min-h-0 flex-col bg-panel text-ink transition-colors duration-1000 lg:w-[26rem] ${open ? 'max-lg:flex-1' : ''}`}>
        <nav role="tablist" aria-label="Paneles" className="flex shrink-0 overflow-x-auto border-b-2 border-rule">
          {TABS.map(([id, label]) => {
            const on = tab === id && open
            return (
              <button
                key={id}
                role="tab"
                aria-selected={on}
                // On small screens the active tab folds the panel away; on desktop it is always open.
                onClick={() => {
                  setOpen(!on || innerWidth >= 1024)
                  setTab(id)
                }}
                className={`min-h-11 flex-1 px-2 font-bold whitespace-nowrap ${on ? 'bg-accent text-on-accent' : 'hover:bg-card'}`}
              >
                {label}
              </button>
            )
          })}
        </nav>
        {open && <div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto p-4 leading-snug max-lg:pb-52"><Panel ask={setAsk} /></div>}
      </aside>

      {DEBUG && ui.playing && <DebugPanel />}
      {!ui.playing && <Title />}
      {ui.playing && game.decision && <DecisionModal key={game.decision.id} />}
      {game.ending && <EndingModal key={game.ending} />}
      {ui.offline && !game.decision && <OfflineModal />}
      {ask && <ConfirmModal ask={ask} close={() => setAsk(null)} />}
    </div>
  )
}

const Stat = ({ label, value, className = '' }: { label: string; value: string; className?: string }) => (
  <p className="leading-tight">
    <span className="text-sm text-bone/70">{label} </span>
    <strong className={`text-xl ${className}`}>{value}</strong>
  </p>
)

function Title() {
  const begin = () => {
    unlockAudio()
    play()
  }
  return (
    <div className="fixed inset-0 z-30 grid place-items-center bg-linear-to-t from-stone via-stone/90 to-stone/60 p-6 text-center">
      <div className="animate-rise max-w-xl">
        <h1 className="font-display text-6xl tracking-tight text-gold sm:text-8xl">Spellkeep</h1>
        <p className="mx-auto mt-3 max-w-md text-xl leading-snug text-balance">
          Eres el último de los constructores. Defiende el reino con piedra, después con pólvora, y decide qué hacer cuando vuelva la magia.
        </p>
        <button autoFocus className="btn mt-7 min-h-13 px-10 text-xl" onClick={begin}>{hasProgress() ? 'Continuar' : 'Tomar el mando'}</button>
        <p className="mt-4 text-bone/75">Con voces y sonido. {TOWER_IDS.length} torres, {narrative.endings.length} finales.</p>
      </div>
    </div>
  )
}
