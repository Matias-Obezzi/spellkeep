import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { narrative } from '../data/narrative.ts'
import { enemyIcon } from '../game/art.ts'
import { setAudioPrefs, unlockAudio } from '../game/audio.ts'
import { CARD_IDS } from '../game/cards.ts'
import { LEARN, NIGHT, isNight, ASTRAL, SEAL, ENEMIES, GUILD, HEROES, MASTERS, TOWERS, TOWER_IDS, actOf, bossName, canBuy, fieldOf, SLOTS, SPELLS, SPELL_IDS, type SpellId } from '../game/content.ts'
import { fmt } from '../game/format.ts'
import { act, enterDaily, enterTrip, game, hasProgress, leaveSide, noView, play, refresh, restartSide, startLoop, ui, useGame } from '../game/loop.ts'
import { Renderer } from '../game/render.ts'
import * as sim from '../game/sim.ts'
import { OPENS, isOpen, learn, lessonOf, type Part } from '../game/guide.ts'
import { isDue, nemesisName } from '../game/nemesis.ts'
import { PARTS, PART_HP, PART_IDS, PHASE_STEP, isSiege, phaseOf, siegeRules, type PartId } from '../game/siege.ts'
import { payment } from '../game/crown.ts'
import { edictOf, ruling } from '../game/edict.ts'
import { SKIN_IDS } from '../game/skins.ts'
import { DEBUG, type Tower } from '../game/state.ts'
import { DaredModal } from './Duel.tsx'
import { AttackButton, InvadeModal, RaidPanel, RaidPowers } from './Raid.tsx'
import { DrawModal, SentMapModal } from './Draw.tsx'
import { FallModal } from './Fall.tsx'
import { HandedModal } from './Relay.tsx'
import { TripMapModal } from './Trip.tsx'
import { SideOverModal, SidePanel } from './Daily.tsx'
import { DeckButton, DeckPanel, GuidePanel, OfferModal } from './Cards.tsx'
import { DebugPanel } from './Debug.tsx'
import { Dialogue } from './Dialogue.tsx'
import { Icon, type IconName } from './Icon.tsx'
import { ConfirmModal, DecisionModal, EndingModal, OfflineModal, SummaryModal, VisitModal, type Ask } from './Modals.tsx'
import { HeroButton, Spells } from './Spells.tsx'
import { MenuPanel, BattlesPanel, menuNews, type Page } from './Menu.tsx'
import { AGAINST, AutoPanel, BestiaryPanel, BuildPanel, FeatsPanel, GuildPanel, HeroPanel, MissionsPanel, PrestigePanel, ProgressPanel, SettingsPanel, SkinsPanel, StoryPanel, type PanelProps } from './Panels.tsx'
import { Workshop } from './Forge.tsx'
import { CrownPanel } from './Crown.tsx'
import { SortieClock } from './Sortie.tsx'
import { TideModal } from './Tide.tsx'
import { WallHint } from './Walls.tsx'
import { Town } from './Town.tsx'

interface PanelDef { title: string; Panel: (p: PanelProps) => ReactNode; /** Reached from the menu, and goes back to it. */ inMenu?: true }
type Tab = Page | 'build' | 'guild' | 'menu' | 'prestige' | 'settings' | 'deck' | 'daily' | 'raid'
const PANELS: Record<Tab, PanelDef> = {
  build: { title: 'Construir', Panel: BuildPanel },
  guild: { title: 'Gremio', Panel: GuildPanel },
  prestige: { title: 'Astral', Panel: PrestigePanel },
  menu: { title: 'Menú', Panel: MenuPanel },
  missions: { title: 'Misiones', Panel: MissionsPanel, inMenu: true },
  battles: { title: 'Batallas', Panel: BattlesPanel, inMenu: true },
  heroes: { title: 'Héroe', Panel: HeroPanel, inMenu: true },
  town: { title: 'Pueblo', Panel: Town, inMenu: true },
  forge: { title: 'Taller', Panel: Workshop, inMenu: true },
  auto: { title: 'Automático', Panel: AutoPanel, inMenu: true },
  beasts: { title: 'Bestiario', Panel: BestiaryPanel, inMenu: true },
  progress: { title: 'Progreso', Panel: ProgressPanel, inMenu: true },
  feats: { title: 'Logros', Panel: FeatsPanel, inMenu: true },
  story: { title: 'Historia', Panel: StoryPanel, inMenu: true },
  skins: { title: 'Aspecto', Panel: SkinsPanel, inMenu: true },
  crown: { title: 'La Corona', Panel: CrownPanel, inMenu: true },
  guide: { title: 'Guía', Panel: GuidePanel, inMenu: true },
  settings: { title: 'Ajustes', Panel: SettingsPanel },
  deck: { title: 'Mazo', Panel: DeckPanel },
  daily: { title: 'Reto del día', Panel: SidePanel },
  raid: { title: 'Tu horda', Panel: RaidPanel },
}

/** How long the tide shows on the battlefield. */
const TIDE_MS = 40_000
const clearView = () => (ui.view = noView())
const setSpeed = (n: number) => act(() => (game.save.speed = n))
const togglePause = act(() => (ui.paused = !ui.paused))
const toggleMute = act(() => {
  game.save.audioPrefs.muted = !game.save.audioPrefs.muted
  setAudioPrefs(game.save.audioPrefs)
})
const nextWave = act(() => !ui.paused && sim.callWave(game))

/** Index of the closest point within `max`, or null. */
function nearest(points: readonly (readonly [number, number])[], [x, y]: number[], max: number) {
  let best: number | null = null
  for (const [i, p] of points.entries()) {
    const d = Math.hypot(p[0] - x, p[1] - y)
    if (d < max) [best, max] = [i, d]
  }
  return best
}
/** The plot under a finger, or null. */
const plotNear = (slots: number[], p: number[], max: number) => {
  const i = nearest(slots.map((slot) => SLOTS[slot]), p, max)
  return i === null ? null : slots[i]
}
const towerName = (t: Tower) => (TOWERS[t.type].branches[t.branch ?? 0] && t.branch !== null ? TOWERS[t.type].branches[t.branch]! : TOWERS[t.type]).name

export function App() {
  useGame()
  const canvas = useRef<HTMLCanvasElement>(null)
  const renderer = useRef<Renderer>(null)
  const hud = useRef<HTMLElement>(null)
  const tools = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLElement>(null)
  const dock = useRef<HTMLElement>(null)
  const [tab, setTab] = useState<Tab | null>(null)
  const [ask, setAsk] = useState<Ask | null>(null)
  const s = game.save
  const { view } = ui
  const { slots } = fieldOf(s)
  const siege = isSiege(s)

  useEffect(() => {
    renderer.current = new Renderer(canvas.current!, () => {
      const wide = innerWidth >= innerHeight
      const [top, docked] = [hud.current!.offsetHeight, dock.current!]
      const cover = sheet.current
      return wide
        ? { top, left: docked.offsetWidth, bottom: 8, coverRight: cover?.offsetWidth ?? 0, coverBottom: 0 }
        : {
            top, left: 0, bottom: docked.offsetHeight + tools.current!.offsetHeight,
            coverRight: 0, coverBottom: cover?.offsetHeight ?? 0,
          }
    })
    return startLoop(renderer.current)
  }, [])

  const close = () => {
    clearView()
    setTab(null)
    refresh()
  }
  const leave = () => setAsk({
    title: '¿Volver a tu partida?', body: s.raid ? 'La invasión no se guarda. Puedes empezarla de nuevo desde Menú, Batallas.' : s.sortie ? 'El reloj se detiene y la salida queda guardada. La sigues desde Menú, Batallas.' : s.sketch ? 'La partida en este mapa queda guardada como está. La sigues desde Menú, Batallas.' : s.relay ? 'La posta queda guardada como está. La sigues desde Menú, Batallas.' : s.rival !== null ? 'El reto queda guardado como está. Lo sigues desde Menú, Batallas.' : s.trip ? 'La expedición queda guardada como está y puedes seguirla cuando quieras.' : siege ? 'El asedio queda guardado en esta fase y puedes seguirlo hasta el domingo. No gasta otro intento.' : 'El reto queda guardado como está y puedes seguirlo hasta que termine el día.', yes: 'Volver',
    onYes: () => {
      close()
      leaveSide()
    },
  })
  /** Casts at once, or waits for a target. A second press on the same spell cancels. */
  const castSpell = (id: SpellId | 'hero') => {
    const again = ui.view.casting === id
    // Pressing the hero key again moves on to the other one.
    const who = id === 'hero' && again ? ui.view.who + 1 : 0
    close()
    if ((again && !who) || ui.paused || !(id === 'hero' ? sim.squad(game.save)[who] : sim.canCast(game, id))) return
    if (id === 'hero' || SPELLS[id].aim) Object.assign(ui.view, { casting: id, who })
    else sim.cast(game, id)
    refresh()
  }
  const release = (at: [number, number]) => {
    if (view.casting === 'hero') {
      sim.sendHero(game, ...at, view.who)
      learn(s, 'hero')
    } else sim.cast(game, view.casting!, ...at)
    close()
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (!ui.playing || e.ctrlKey || e.metaKey || e.altKey || el.closest('input, textarea, dialog')) return
      if (e.key === ' ' && !el.closest('button, summary')) nextWave()
      else if ('12345'.includes(e.key)) setSpeed(Math.min(+e.key, sim.topSpeed(game.save)))()
      else if (e.key === 'p') togglePause()
      else if (e.key === 'm') toggleMute()
      else if ('qwe'.includes(e.key)) castSpell(SPELL_IDS['qwe'.indexOf(e.key)])
      else if (e.key === 'r' && ui.view.wall) act(() => ui.view.wall!.turns++)()
      else if (e.key === 'r') castSpell('hero')
      else if (e.key === 't' && game.save.master) castSpell(MASTERS[game.save.master].spell)
      else if (e.key === 'Escape') close()
      else return
      e.preventDefault()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  const pickSlot = (slot: number | null) => {
    // Someone else's towers are only to look at.
    if (s.raid) return void act(() => (ui.view = { ...noView(), selected: view.selected === slot ? null : slot }))()
    if (slot !== null && view.placing && !sim.towerAt(s, slot)) {
      sim.build(game, slot, view.placing)
      if (s.gold < sim.buildCost(s, view.placing, sim.getMods(game))) close()
      else refresh()
    } else if (view.wall) act(() => {
      // The first tap shows how they would walk; the second one on the same plot settles it.
      if (slot === null || slot !== view.selected) view.selected = slot
      else if (sim.placeWall(game, view.wall!.piece, view.wall!.turns, slot)) close()
    })()
    else if (slot === null || view.selected === slot) close()
    else {
      ui.view = { ...noView(), selected: slot }
      setTab('build')
      refresh()
    }
  }
  const onTap = (e: PointerEvent<HTMLCanvasElement>) => {
    const r = renderer.current!
    const p = r.toWorld(e.clientX, e.clientY)
    // Fingers need at least a 44px target, whatever the map scale.
    const reach = Math.max(38, 24 * r.unit)
    const gold = nearest(game.golden.map((g) => [g.x, g.y] as const), p, reach + 10)
    const plot = plotNear(slots, p, reach)
    if (gold !== null) return act(() => sim.collectGolden(game, game.golden[gold]))()
    // Whichever is closer to the finger: the enemy or the plot next to the road.
    if (s.sortie && !view.placing && !ui.paused && sim.poke(game, ...p, plot === null ? reach + 8 : Math.hypot(SLOTS[plot][0] - p[0], SLOTS[plot][1] - p[1]))) return
    pickSlot(plot)
  }
  /** Where the finger is, and whether it already moved enough to be a drag instead of a tap. */
  const finger = useRef({ y: 0, down: false, moved: false })

  const lives = sim.maxLives(sim.getMods(game))
  const boss = game.enemies.find((e) => e.type === 'boss')
  const bossTitle = boss && (siege ? `${siegeRules(s.daily!).titan.name.split(',')[0]}, fase ${phaseOf(boss.wave)}` : boss.nemesis ? nemesisName(boss.nemesis) : bossName(boss.wave))
  const buffs = ([['dmg', 'Daño ×2'], ['gold', 'Oro ×2'], ['haste', 'Frenesí']] as const).filter(([k]) => game.buffs[k] > 0)
  // Each kind of run has its own panels: going in or out of the daily one closes whatever was open.
  const now = s.raid ? `raid ${s.raid.round}` : s.daily
  const [run, setRun] = useState(now)
  if (run !== now) {
    setRun(now)
    // Every round of a raid starts by hiring.
    setTab(s.raid ? 'raid' : null)
  }
  const open = tab !== null && !view.placing && !view.wall
  const hint = view.casting === 'hero' ? `Toca a dónde va ${HEROES[sim.squad(s)[view.who] ?? s.hero].name}` : view.casting ? `${SPELLS[view.casting].name}: toca ${SPELLS[view.casting].aim}` : view.placing && `Toca un solar para ${TOWERS[view.placing].name}`
  const tower = tab === 'build' && view.selected !== null ? sim.towerAt(s, view.selected) : undefined
  const swipe = useRef(0)

  const lesson = ui.lesson && lessonOf(ui.lesson)
  const dockItem = ({ id, icon, label, news = false }: { id: Tab; icon: IconName; label: string; news?: boolean }) =>
    dockTab({
    icon, label, news, on: open && (tab === id || (id === 'menu' && !!PANELS[tab].inMenu)), lit: lesson?.at === id,
    wait: id in OPENS && !isOpen(s, id as Part) ? OPENS[id as Part] : 0,
    onClick: () => {
      clearView()
      setTab(open && tab === id ? null : id)
      refresh()
    },
  })

  return (
    <div data-act={actOf(s.wave)} className="fixed inset-0 overflow-hidden">
      <div inert={!ui.playing}>
        <canvas
          ref={canvas}
          tabIndex={0}
          role="application"
          aria-label="Campo de batalla. Flechas para recorrer los solares, Enter para construir la torre elegida."
          className={`absolute inset-0 size-full touch-none ${view.placing || view.casting ? 'cursor-crosshair' : 'cursor-pointer'}`}
          onPointerDown={(e) => {
            if (!e.isPrimary) return
            finger.current = { y: e.clientY, down: true, moved: false }
            if (view.casting) view.aim = renderer.current!.toWorld(e.clientX, e.clientY)
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerUp={(e) => {
            if (!e.isPrimary) return
            finger.current.down = false
            if (view.casting) release(renderer.current!.toWorld(e.clientX, e.clientY))
            else if (!finger.current.moved) onTap(e)
          }}
          onPointerCancel={() => (finger.current.down = false)}
          onPointerMove={(e) => {
            const f = finger.current
            if (view.casting) {
              if (f.down || e.pointerType === 'mouse') view.aim = renderer.current!.toWorld(e.clientX, e.clientY)
              return
            }
            if (f.down && e.isPrimary && (f.moved || Math.abs(e.clientY - f.y) > 10)) {
              renderer.current!.drag(e.clientY - f.y)
              Object.assign(f, { y: e.clientY, moved: true })
            }
            if (e.pointerType === 'mouse') view.hover = plotNear(slots, renderer.current!.toWorld(e.clientX, e.clientY), 38)
          }}
          onPointerLeave={() => (view.hover = null)}
          onKeyDown={(e) => {
            const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
            if (dir) {
              e.preventDefault()
              const at = view.selected === null ? (dir > 0 ? -1 : 0) : slots.indexOf(view.selected)
              const slot = slots[(at + dir + slots.length) % slots.length]
              view.selected = slot
              if (!view.placing && !view.wall && !s.raid) setTab('build')
              refresh()
            } else if (e.key === 'Enter' && view.casting) {
              const { x, y } = game.enemies[0] ?? game.heroes[view.who]
              release([x, y])
            }
            else if (e.key === 'Enter' && view.selected !== null && (view.placing || view.wall)) pickSlot(view.selected)
          }}
        />

        <header
          ref={hud}
          className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center gap-1.5 p-2 max-[350px]:gap-1 pt-[max(0.5rem,env(safe-area-inset-top))] *:pointer-events-auto wide:pl-24"
        >
          <h1 className="sr-only">Spellkeep</h1>
          {s.raid ? <Stat icon="skull" label="Puntos de horda" value={String(s.raid.points)} className="text-gold" /> : <Stat icon="coin" label="Oro" value={fmt(s.gold)} className="text-gold" />}
          <Stat icon="wall" label="Muralla" value={`${s.lives}/${lives}`} className={s.lives < lives / 2 ? 'text-wall' : ''} />
          {(s.fragments > 0 || s.prestige > 0) && <Stat icon="shard" label="Fragmentos" value={fmt(s.fragments)} className="text-shard" />}
          <span className="flex-1" />
          <button className="key grid size-11 shrink-0 place-items-center bg-card" aria-label={ui.paused ? 'Seguir' : 'Pausar'} onClick={togglePause}>
            <Icon name={ui.paused ? 'play' : 'pause'} />
          </button>
          <button
            className="key grid size-11 shrink-0 place-items-center bg-card"
            aria-label="Ajustes"
            onClick={() => {
              clearView()
              setTab(tab === 'settings' ? null : 'settings')
            }}
          >
            <Icon name="gear" className="size-6" />
          </button>
        </header>

        {/* Everything that hangs under the HUD. */}
        <div className={`pointer-events-none absolute inset-x-3 top-[calc(3.9rem+env(safe-area-inset-top))] z-10 flex flex-col items-center gap-2 wide:left-25 ${open ? 'wide:right-[calc(min(23rem,46vw)+0.75rem)]' : ''}`}>
          {boss && (
            <div role="img" aria-label={`Vida de ${bossTitle}`} className="w-full max-w-sm text-center">
              <p className="outlined font-display text-xl leading-none">{bossTitle}</p>
              <div className="mt-1 h-4 overflow-hidden rounded-full bg-line/70">
                <div className="h-full rounded-full bg-linear-to-b from-[#ff9a5c] to-[#ff2f5b] transition-[width] duration-150" style={{ width: `${Math.max(0, boss.hp / boss.maxHp) * 100}%` }} />
              </div>
              {boss.windup > 0 && (
                <p className="pill mt-2 inline-flex min-h-8 animate-rise bg-[#d92e4a] text-base text-white">
                  Prepara {sim.powerOf(boss).warn}{SPELL_IDS.some((id) => id !== 'fury' && id !== 'raise' && sim.canCast(game, id)) && '. ¡Lánzale un hechizo!'}
                </p>
              )}
            </div>
          )}
          {s.sortie && <SortieClock />}
          {s.omen && <p className="pill min-h-8 bg-[#8a2352] text-base text-white">Enemigos +{Math.round((s.omen.hp - 1) * 100)}% de vida: {s.omen.left} {s.omen.left > 1 ? 'oleadas' : 'oleada'}</p>}
          {s.scales && !s.raid && <p className={`pill min-h-8 text-base ${sim.scaled(s, s.wave) ? 'bg-[#8a2352] text-white' : ''}`}>{sim.scaled(s, s.wave) ? `Armadura contra ${AGAINST[s.scales.element]}: −${Math.round((1 - LEARN.dmg) * 100)}%` : `Desde la ${s.scales.at}: armadura contra ${AGAINST[s.scales.element]}`}</p>}
          {s.edict && <p className={`pill min-h-8 py-1 text-center text-base leading-tight ${ruling(s) ? 'bg-[#8a2352] text-white' : ''}`}>{ruling(s) ? edictOf(s.edict.id).text : `Jefe de la ${s.edict.at}: ${edictOf(s.edict.id).text.toLowerCase()}`}</p>}
          {s.debt && s.wave >= s.debt.at - 1 && <p className={`pill min-h-8 text-base ${s.gold < payment(s, sim.getMods(game)) ? 'bg-[#8a2352] text-white' : ''}`}>La Corona cobra {fmt(payment(s, sim.getMods(game)))} {s.wave === s.debt.at ? 'tras esta oleada' : 'en la próxima oleada'}</p>}
          {isNight(s) && <p className="pill min-h-8 text-base">Noche: rango −{Math.round((1 - NIGHT.range) * 100)}%, oro +{Math.round((NIGHT.gold - 1) * 100)}%</p>}
          {buffs.length > 0 && (
            <p className="flex gap-2">
              {buffs.map(([k, label]) => <span key={k} className="pill min-h-8 bg-gold text-base text-ember">{label} {Math.ceil(game.buffs[k])} s</span>)}
            </p>
          )}
          {ui.paused && <p className="outlined font-display text-5xl">En pausa</p>}
          <div role="status" className="grid justify-items-center gap-1.5">
            {game.toasts.map((t) => <p key={t.id} className="pill animate-rise py-2 text-center text-base text-gold">{t.text}</p>)}
          </div>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col">
          <div ref={tools} className={`relative flex items-end gap-2 p-2 *:pointer-events-auto tall:pb-8.5 wide:pl-24 ${open ? 'invisible *:pointer-events-none! wide:visible' : ''}`}>
            {/* Down here because every plot has to stay in sight and within reach. */}
            {view.wall ? <WallHint onClose={close} /> : hint ? (
              <p className="pill min-h-11 min-w-0 animate-rise py-0 pr-0 text-base wide:max-w-[calc(50vw-10rem)]">
                {hint}
                <button aria-label="Cancelar" className="-my-px grid size-11 shrink-0 place-items-center" onClick={close}><Icon name="close" className="size-4" /></button>
              </p>
            ) : lesson ? (
              <p role="status" key={ui.lesson} className="flex min-h-11 min-w-0 animate-rise items-center rounded-2xl bg-gold pl-3 text-sm leading-tight font-extrabold text-ember shadow-[0_4px_12px_-2px_#0006]">
                {lesson.text}
                <button aria-label="Entendido" className="grid size-11 shrink-0 place-items-center" onClick={act(() => learn(s, ui.lesson!))}><Icon name="close" className="size-3.5" /></button>
              </p>
            ) : ui.fall && !s.daily ? (
              <button className="key flex min-h-11 animate-rise items-center gap-2 bg-gold px-3 text-base text-ember" onClick={act(() => (ui.reviewing = true))}><Icon name="play" className="size-5" />¿Por qué cayó?</button>
            ) : s.tide.ready && performance.now() - ui.tideAt < TIDE_MS ? (
              <button className="key flex min-h-11 animate-rise items-center gap-2 bg-gold px-3 text-base text-ember" onClick={act(() => (ui.fishing = true))}><Icon name="drop" className="size-5" />Marea baja</button>
            ) : s.raid ? null : boss?.parts ? <Parts parts={boss.parts} max={boss.maxHp * PART_HP} /> : <Scouts />}
            <span className="flex-1" />
            {s.raid ? <RaidPowers /> : !view.placing && !view.wall && <Spells lit={lesson?.at === 'spell'} onCast={castSpell} />}
            {/* With two heroes it stays while aiming: pressing it again is for the other one. */}
            {!view.wall && (!hint || (view.casting === 'hero' && sim.squad(s).length > 1)) && <HeroButton lit={lesson?.at === 'hero'} onSend={() => castSpell('hero')} />}
            {!hint && !view.wall && (
              <>
                {!s.raid && <DeckButton onClick={() => {
                  clearView()
                  setTab(tab === 'deck' ? null : 'deck')
                  refresh()
                }} />}
                {sim.topSpeed(s) > 1 && <button className="key min-h-11 min-w-12 bg-card px-2 text-lg" aria-label={`Velocidad ×${s.speed}. Cambiar`} onClick={setSpeed((s.speed % sim.topSpeed(s)) + 1)}>
                  ×{s.speed}
                </button>}
              </>
            )}
          </div>

          {open && (
            <section
              ref={sheet}
              key={PANELS[tab].inMenu ? 'menu' : tab}
              aria-label={PANELS[tab].title}
              className="pointer-events-auto flex max-h-[66dvh] animate-sheet flex-col sheet rounded-t-4xl border-t tall:-mb-20 wide:fixed wide:inset-y-0 wide:right-0 wide:max-h-none wide:w-[min(23rem,46vw)] wide:rounded-none wide:rounded-l-3xl wide:border-l"
            >
              {/* Drag the header down to dismiss, like any phone sheet. */}
              <div
                className="flex touch-none items-center gap-3 px-4 pt-3 pb-1"
                onPointerDown={(e) => (swipe.current = e.clientY)}
                onPointerUp={(e) => e.clientY - swipe.current > 32 && close()}
              >
                {PANELS[tab].inMenu && <button autoFocus key={tab} className="-ml-2 grid size-11 place-items-center rounded-xl bg-card" aria-label="Volver al menú" onClick={() => setTab('menu')}><Icon name="down" className="size-5 rotate-90" /></button>}
                <h2 className="flex-1 font-display text-2xl leading-none">
                  {tower ? towerName(tower) : tab === 'daily' && s.sortie ? 'Salida de 5 minutos' : tab === 'daily' && s.sketch ? 'Mapa propio' : tab === 'daily' && s.relay ? 'La posta' : tab === 'daily' && s.rival !== null ? 'Reto de un amigo' : tab === 'daily' && s.trip ? 'Expedición' : tab === 'daily' && siege ? 'Asedio de la semana' : PANELS[tab].title}
                </h2>
                {tower && <span className="rounded-lg bg-line px-2 py-1 font-extrabold text-gold">Nv. {tower.level}</span>}
                <button className="-mr-2 grid size-11 place-items-center text-soft" aria-label="Cerrar" onClick={close}><Icon name="close" /></button>
              </div>
              <div key={tab} className="no-bar min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-1 pb-26 leading-snug wide:pb-6">
                {(() => {
                  const { Panel } = PANELS[tab]
                  return <Panel ask={setAsk} close={close} go={setTab} />
                })()}
              </div>
            </section>
          )}

          <nav
            ref={dock}
            aria-label="Menú"
            className="pointer-events-auto relative px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] wide:fixed wide:inset-y-0 wide:left-0 wide:grid wide:w-22 wide:p-2 wide:pl-[max(0.5rem,env(safe-area-inset-left))]"
          >
            <div className="grid grid-cols-[1fr_1fr_5.5rem_1fr_1fr] items-end rounded-3xl border border-edge bg-panel bg-linear-to-b from-white/12 to-transparent px-1 pb-1 shadow-[0_8px_24px_#0007] wide:flex wide:flex-col wide:items-stretch wide:justify-center wide:gap-1 wide:p-1">
            {s.raid ? (
              <>
                {dockItem({ id: 'raid', icon: 'skull', label: 'Horda' })}
                {dockTab({ icon: 'drop', label: 'Vaciar', news: false, on: false, lit: false, wait: 0, onClick: act(() => !game.fighting && (s.raid!.army = [])) })}
                <AttackButton onHire={() => setTab('raid')} />
                {dockTab({ icon: 'repeat', label: 'Reiniciar', news: false, on: false, lit: false, wait: 0, onClick: act(() => {
                  restartSide()
                  setTab('raid')
                }) })}
                {dockTab({ icon: 'close', label: 'Salir', news: false, on: false, lit: false, wait: 0, onClick: leave })}
              </>
            ) : (
              <>
            {dockItem({ id: 'build', icon: 'build', label: 'Construir' })}
            {dockItem({ id: 'guild', icon: 'guild', label: 'Gremio', news: !(s.auto.guild && s.astral.steward) && canBuy(GUILD, s.guild, s.gold) })}
            <WaveButton small={open} />
              </>
            )}
            {s.raid ? null : s.daily ? (
              <>
                {dockItem({ id: 'daily', icon: s.sortie ? 'clock' : siege ? 'skull' : s.sketch ? 'pencil' : s.relay ? 'repeat' : 'flag', label: s.sortie ? 'Salida' : s.sketch ? 'Mapa' : s.relay ? 'Posta' : s.trip ? 'Viaje' : siege ? 'Asedio' : 'Reto' })}
                {dockTab({ icon: 'close', label: 'Salir', news: false, on: false, lit: false, wait: 0, onClick: leave })}
              </>
            ) : (
              <>
            {dockItem({ id: 'prestige', icon: 'astral', label: 'Astral', news: canBuy(ASTRAL, s.astral, s.fragments) || canBuy(SEAL, s.seal, s.shards) })}
            {dockItem({ id: 'menu', icon: 'menu', label: 'Menú', news: menuNews(s) })}
              </>
            )}
            </div>
          </nav>
        </div>

        {ui.playing && !game.ending && !game.decision && !game.summary && !ui.picking && !ui.visiting && (
          <Dialogue
            className={`absolute inset-x-2 z-20 mx-auto max-w-lg wide:top-auto wide:right-auto wide:bottom-16 wide:left-26 wide:w-[min(32rem,calc(54vw-7.5rem))] ${
              open ? 'top-[calc(4rem+env(safe-area-inset-top))]' : 'bottom-[calc(8.6rem+env(safe-area-inset-bottom))]'
            }`}
          />
        )}
      </div>

      {DEBUG && ui.playing && <DebugPanel />}
      {!ui.playing && <Title />}
      {!ui.playing && ui.dared === 'duel' && <DaredModal />}
      {!ui.playing && ui.dared === 'raid' && <InvadeModal />}
      {!ui.playing && ui.dared === 'relay' && <HandedModal />}
      {!ui.playing && ui.dared === 'map' && <SentMapModal />}
      {ui.drawing && <DrawModal key={ui.drawing.code} />}
      {ui.playing && game.summary && <SummaryModal />}
      {ui.playing && game.decision && !game.summary && <DecisionModal key={game.decision.id} />}
      {ui.picking && !game.decision && !game.ending && !ui.offline && <OfferModal />}
      {ui.visiting && !game.over && game.save.event && !ui.picking && !game.decision && !game.ending && !game.summary && !ui.offline && <VisitModal />}
      {ui.playing && s.trip && !s.trip.left && !s.event && !ui.picking && !ui.scouting && !game.over && <TripMapModal />}
      {ui.fishing && s.tide.ready && !ui.picking && !ui.visiting && !game.decision && !game.ending && !game.summary && <TideModal />}
      {ui.reviewing && ui.fall && <FallModal />}
      {ui.result && <SideOverModal />}
      {game.ending && <EndingModal key={game.ending} />}
      {ui.offline && !game.decision && <OfflineModal />}
      {ask && <ConfirmModal ask={ask} close={() => setAsk(null)} />}
    </div>
  )
}

const Stat = ({ icon, label, value, className = '' }: { icon: IconName; label: string; value: string; className?: string }) => (
  <p className={`pill tall:gap-1 tall:px-2 tall:text-[clamp(0.8rem,4vw,1.125rem)] max-[350px]:[&>svg]:hidden ${className}`}>
    <Icon name={icon} />
    <span className="sr-only">{label} </span>
    {value}
  </p>
)

/** A plain function, not a component: its buttons must keep their identity between renders. */
const dockTab = ({ icon, label, news, on, lit, wait, onClick }: { icon: IconName; label: string; news: boolean; on: boolean; lit: boolean; /** Wave that opens it. */ wait: number; onClick: () => void }): ReactNode => (
  <button
    aria-expanded={on}
    aria-label={wait ? `${label}, se abre al superar la oleada ${wait}` : undefined}
    disabled={wait > 0}
    onClick={onClick}
    className={`${lit ? 'animate-beckon ring-3 ring-gold' : ''} relative grid min-h-15 content-center justify-items-center gap-1 rounded-2xl text-xs leading-none font-bold transition-colors ${on ? 'bg-white/12 text-gold' : 'text-soft hover:text-bone'}`}
  >
    <span className="relative">
      <Icon name={wait ? 'lock' : icon} className={`size-7 transition-transform ${on ? '-translate-y-0.5 scale-115' : ''}`} />
      {news && !wait && <span className="absolute -top-0.5 -right-1.5 size-3 rounded-full border-2 border-panel bg-gold"><span className="sr-only">Hay novedades</span></span>}
    </span>
    {wait ? `Oleada ${wait}` : label}
  </button>
)

/** The seal in the middle of the dock: calls the wave, and its ring shows what is left. */
function WaveButton({ small }: { /** Out of the way of the open panel. */ small: boolean }) {
  const s = game.save
  const callable = sim.canCallWave(game) && !ui.paused
  if (s.trip && !s.trip.left)
    return (
      <button onClick={act(() => (ui.scouting = false))} className="relative -mt-10 mb-1 grid size-22 animate-beckon place-items-center justify-self-center rounded-full bg-gold shadow-[0_6px_20px_#0009] wide:my-3 wide:size-18 wide:self-center">
        <span className="absolute inset-1.5 grid content-center justify-items-center gap-1 rounded-full bg-linear-150 from-accent-2 to-accent text-on-accent"><Icon name="flag" className="size-8" /><span className="text-xs leading-none font-bold">Mapa</span></span>
      </button>
    )
  const total = sim.groupsOf(s).reduce((n, g) => n + g.count, 0)
  const left = game.fighting ? (game.queue.length + game.enemies.length) / total : s.towers.length ? game.timer / sim.WAVE_PAUSE : 1
  return (
    <button
      disabled={!callable}
      onClick={nextWave}
      aria-label={callable ? `${game.fighting ? 'Adelantar la próxima oleada' : `Llamar la oleada ${s.wave}`}, más ${fmt(sim.callBonus(game))} de oro` : `Oleada ${s.wave} en curso`}
      style={{ '--left': `${Math.min(1, left) * 360}deg` } as CSSProperties}
      className={`group relative ${small ? 'tall:-mt-3 tall:size-17' : 'tall:-mt-10 tall:size-22'} mb-1 grid place-items-center justify-self-center rounded-full bg-[conic-gradient(var(--color-gold)_var(--left),var(--line)_0)] shadow-[0_6px_20px_#0009] transition-transform enabled:active:scale-95 wide:my-3 wide:size-18 wide:self-center ${callable && !game.fighting ? 'animate-beckon' : ''}`}
    >
      <span className="absolute inset-1.5 grid content-center justify-items-center rounded-full bg-linear-150 from-accent-2 to-accent text-on-accent shadow-[inset_0_2px_0_#ffffff70,inset_0_-5px_10px_#0000003d] group-disabled:from-card group-disabled:to-panel group-disabled:text-soft">
        <span className="text-xs leading-none font-bold wide:text-[0.7rem]">{isSiege(s) ? 'Fase' : 'Oleada'}</span>
        <span className={`font-display leading-none wide:text-2xl ${small ? 'text-2xl' : 'text-3xl'}`}>{isSiege(s) ? phaseOf(s.wave) : s.wave}</span>
      </span>
      {callable && (
        <span className="absolute -bottom-1.5 inline-flex items-center gap-1 rounded-full bg-gold px-2 text-sm leading-5 font-extrabold whitespace-nowrap text-ember shadow-[0_2px_6px_#0007]">
          <Icon name={game.fighting ? 'skip' : 'play'} className="size-3" />+{fmt(sim.callBonus(game))}
        </span>
      )}
    </button>
  )
}

/** Where everyone aims at the titan. Pressing the one in use goes back to the body. */
function Parts({ parts, max }: { parts: Record<PartId, number>; max: number }) {
  return (
    <div role="group" aria-label="Apuntar a" className="flex gap-2 max-[350px]:gap-1">
      {PART_IDS.map((id) => {
        const { name, icon } = PARTS[id]
        const on = game.focus === id
        const left = parts[id] / max
        return (
          <button
            key={id} aria-pressed={on} disabled={left <= 0} aria-label={left > 0 ? `${name}, ${Math.ceil(left * 100)}%` : `${name}, roto`}
            onClick={act(() => sim.aimAt(game, id))}
            style={{ '--ready': `${left * 360}deg` } as CSSProperties}
            className={`relative grid size-12 place-items-center rounded-full bg-[conic-gradient(var(--color-gold)_var(--ready),var(--line)_0)] shadow-[0_3px_10px_#0008] transition-transform max-[350px]:size-9 disabled:opacity-60 ${on ? 'scale-110 ring-3 ring-white' : ''}`}
          >
            <span className={`absolute inset-1 grid place-items-center rounded-full ${on ? 'bg-linear-150 from-accent-2 to-accent text-on-accent' : 'bg-panel text-soft'}`}><Icon name={left > 0 ? icon : 'close'} className="size-6 max-[350px]:size-4" /></span>
          </button>
        )
      })}
    </div>
  )
}

/** Who comes next, as faces instead of a sentence. */
function Scouts() {
  const next = game.fighting ? game.save.wave + (isSiege(game.save) ? PHASE_STEP : 1) : game.save.wave
  const foe = isDue(game.save, next) ? game.save.nemesis! : undefined
  return (
    <ul aria-label={game.fighting ? 'Después vienen' : 'Vienen'} className="pill h-11 min-w-0 gap-1.5 overflow-hidden px-2.5 py-0">
      {sim.groupsOf(game.save, next).map((f) => (
        <li key={f.type} className="flex items-center text-base">
          <img src={f.type === 'boss' && foe ? enemyIcon('boss', foe.wave, foe) : enemyIcon(f.type, next)} alt={f.type === 'boss' ? (isSiege(game.save) ? 'El titán' : foe ? nemesisName(foe) : bossName(next)) : ENEMIES[f.type].name} className="size-8" />
          {(f.type !== 'boss' || f.count > 1) && `×${f.count}`}
        </li>
      ))}
    </ul>
  )
}

function Title() {
  const begin = () => {
    unlockAudio()
    play()
  }
  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-between bg-linear-to-t from-line via-line/35 to-line/80 px-6 pt-[calc(14dvh+env(safe-area-inset-top))] pb-[calc(9dvh+env(safe-area-inset-bottom))] text-center wide:pt-[8dvh] wide:pb-[6dvh]">
      <div className="animate-rise">
        <h1 className="outlined font-display text-[min(18.5vw,8rem)] leading-[0.85] text-gold [@media(max-height:480px)]:text-6xl">Spellkeep</h1>
        <p className="outlined mt-4 text-2xl font-extrabold">De acero a arcano</p>
      </div>
      <div className="w-full max-w-sm animate-rise">
        <p className="mb-5 text-xl leading-snug text-balance">Eres el último de los constructores. Defiende el reino y decide qué hacer cuando vuelva la magia.</p>
        <button autoFocus className="btn-gold min-h-16 w-full text-2xl" onClick={begin}>{hasProgress() ? 'Continuar' : 'Jugar'}</button>
        {isOpen(game.save, 'daily') && (
          <div className="mt-2 flex gap-2 *:flex-1">
            {isOpen(game.save, 'trip') && <button className="btn-line" onClick={act(() => {
              unlockAudio()
              enterTrip()
            })}>Expedición</button>}
            <button className="btn-line" onClick={act(() => {
              unlockAudio()
              enterDaily()
            })}>Reto del día</button>
          </div>
        )}
        <p className="mt-3 text-soft">{TOWER_IDS.length} torres, {CARD_IDS.length} cartas, {SKIN_IDS.length} apariencias, {narrative.endings.length} finales</p>
      </div>
    </div>
  )
}
