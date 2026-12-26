import { endingReady, narrative } from '../data/narrative.ts'
import { BEAST_IDS } from '../game/bestiary.ts'
import { AUTO_WAVE_AT, HEROES, actOf, canBuy } from '../game/content.ts'
import { CROWN, canBorrow, crownOpen } from '../game/crown.ts'
import { duelIn } from '../game/loop.ts'
import { eventOf } from '../game/events.ts'
import { forgeOpen } from '../game/forge.ts'
import { fmt } from '../game/format.ts'
import { FEAT_IDS, isReady } from '../game/goals.ts'
import { comingUp, isOpen } from '../game/guide.ts'
import { act, game, ui } from '../game/loop.ts'
import * as sim from '../game/sim.ts'
import { SKIN_IDS } from '../game/skins.ts'
import type { Save } from '../game/state.ts'
import { TOWN } from '../game/town.ts'
import { DailyCard, SiegeCard } from './Daily.tsx'
import { MapsCard } from './Draw.tsx'
import { DuelCard } from './Duel.tsx'
import { Icon, type IconName } from './Icon.tsx'
import { H3, type PanelProps } from './Panels.tsx'
import { RaidCard } from './Raid.tsx'
import { RelayCard } from './Relay.tsx'
import { SortieCard } from './Sortie.tsx'
import { TripCard } from './Trip.tsx'

export type Page = 'missions' | 'battles' | 'heroes' | 'town' | 'forge' | 'auto' | 'beasts' | 'progress' | 'feats' | 'story' | 'skins' | 'guide' | 'crown'

const awaited = (s: Save) => +!!duelIn(s) + +!!s.baton.in + +!!s.foe
const claims = (s: Save) => s.missions.filter((m) => isReady(s, m)).length
const canEnd = (s: Save) => narrative.endings.some((e) => !s.endingsUnlocked.includes(e.id) && endingReady(e, s))
const canHire = (s: Save) => isOpen(s, 'town') && canBuy(TOWN, s.town, s.folk)
/** Switches that are on and already earned. */
const working = ({ auto, astral, maxWaveEver }: Save) =>
  [auto.wave && maxWaveEver >= AUTO_WAVE_AT, auto.build && astral.blueprint, auto.upgrade && astral.architect, auto.guild && astral.steward, auto.collect && astral.gleaner].filter(Boolean).length
/** Whether the menu holds something to do right now. */
export const menuNews = (s: Save) => !!s.event || claims(s) > 0 || canEnd(s) || canHire(s)

const PAGES: { id: Page; icon: IconName; name: string; /** What it says under the name. */ now: (s: Save) => string; news?: (s: Save) => boolean; shown?: (s: Save) => boolean }[] = [
  { id: 'missions', icon: 'check', name: 'Misiones', now: (s) => (claims(s) ? `${claims(s)} para cobrar` : 'En curso'), news: (s) => claims(s) > 0 },
  { id: 'battles', icon: 'flag', name: 'Batallas', now: (s) => (awaited(s) ? 'Te esperan' : 'Otros modos'), news: (s) => awaited(s) > 0, shown: (s) => isOpen(s, 'daily') || awaited(s) > 0 || s.sketches.length > 0 },
  { id: 'heroes', icon: 'crown', name: 'Héroe', now: (s) => { const id = sim.heroOf(s); return id ? HEROES[id].name : 'Elige uno' }, shown: (s) => s.maxWaveEver >= HEROES.captain_mara.unlockWave },
  { id: 'town', icon: 'people', name: 'Pueblo', now: (s) => `${fmt(s.folk)} sin trabajo`, news: canHire, shown: (s) => isOpen(s, 'town') },
  { id: 'forge', icon: 'build', name: 'Taller', now: (s) => s.forge.design?.name ?? 'Arma tu torre', shown: forgeOpen },
  { id: 'crown', icon: 'ingots', name: 'Corona', now: (s) => (s.debt ? `Cuota en la ${s.debt.at}` : canBorrow(s) ? 'Presta oro' : s.run.barred ? 'No presta más' : `Oleada ${CROWN.from}`), shown: crownOpen },
  { id: 'auto', icon: 'repeat', name: 'Automático', now: (s) => { const n = working(s); return n ? `${n} en uso` : 'Apagado' }, shown: (s) => s.maxWaveEver >= AUTO_WAVE_AT || Object.keys(s.astral).length > 0 },
  { id: 'beasts', icon: 'skull', name: 'Bestiario', now: (s) => `${BEAST_IDS.filter((id) => s.slain[id]).length} de ${BEAST_IDS.length}` },
  { id: 'progress', icon: 'up', name: 'Progreso', now: (s) => `Récord: ${s.maxWaveEver}` },
  { id: 'feats', icon: 'chest', name: 'Logros', now: (s) => `${s.feats.length} de ${FEAT_IDS.length}` },
  { id: 'story', icon: 'story', name: 'Historia', now: (s) => (canEnd(s) ? 'Un final listo' : `Acto ${'I'.repeat(actOf(s.wave))}`), news: canEnd },
  { id: 'skins', icon: 'eye', name: 'Aspecto', now: (s) => `${Math.min(SKIN_IDS.length, s.rebirths + 1)} de ${SKIN_IDS.length}`, shown: (s) => s.rebirths > 0 },
  { id: 'guide', icon: 'cards', name: 'Guía', now: () => 'Cartas y torres' },
]

export function MenuPanel({ go }: PanelProps) {
  const s = game.save
  const next = comingUp(s)
  return (
    <>
      {s.tide.ready && (
        <button className="btn-gold mb-3 flex min-h-14 w-full items-center gap-3 text-left leading-tight" onClick={act(() => (ui.fishing = true))}>
          <Icon name="drop" className="size-7" />
          <span className="flex-1">Marea baja<span className="block text-sm font-bold">Un juego corto que ayuda en la próxima oleada</span></span>
          Ir
        </button>
      )}
      {s.event && (
        <button className="btn-gold mb-3 flex min-h-14 w-full items-center gap-3 text-left leading-tight" onClick={act(() => (ui.visiting = true))}>
          <Icon name={eventOf(s.event.id).icon} className="size-7" />
          <span className="flex-1">{eventOf(s.event.id).name}<span className="block text-sm font-bold">Se va en {s.event.left} {s.event.left > 1 ? 'oleadas' : 'oleada'}</span></span>
          Atender
        </button>
      )}
      <ul className="grid grid-cols-3 gap-2">
        {PAGES.filter((p) => p.shown?.(s) ?? true).map(({ id, icon, name, now, news }) => (
          <li key={id} className="contents">
            <button className="key relative flex min-h-22 flex-col items-center justify-center bg-card px-1 py-2 text-center leading-tight" onClick={() => go(id)}>
              <Icon name={icon} className="mb-1 size-7 text-gold" />
              <span className="text-[clamp(0.8rem,3.9vw,1rem)] wide:text-sm">{name}</span>
              <span className="w-full truncate text-xs font-medium text-soft">{now(s)}</span>
              {news?.(s) && <span className="absolute top-1.5 right-1.5 size-3 rounded-full bg-gold"><span className="sr-only">Hay novedades</span></span>}
            </button>
          </li>
        ))}
      </ul>
      {next && <p className="mt-3 text-center text-sm text-soft">En la oleada {next.wave} llega: <strong className="text-bone">{next.what}</strong>.</p>}
    </>
  )
}

/** Every other way to play, none of which touches the career. */
export function BattlesPanel({ ask }: PanelProps) {
  const s = game.save
  const more = isOpen(s, 'daily')
  return (
    <>
      <p className="mb-3 text-soft">Se juegan aparte. Tu partida te espera.</p>
      <div className="grid gap-2">
        <DuelCard />
        {more && <SortieCard />}
        {more && <DailyCard />}
        {isOpen(s, 'trip') && <TripCard />}
        {isOpen(s, 'siege') && <SiegeCard />}
      </div>
      <H3>Con amigos</H3>
      <div className="grid gap-2">
        {(more || s.baton.in) && <RelayCard />}
        {(more || s.sketches.length > 0) && <MapsCard ask={ask} />}
        <RaidCard />
      </div>
    </>
  )
}
