import { useState } from 'react'
import { DOCTRINE_LABELS, endingChecks, endingReady, narrative, type DoctrineKey } from '../data/narrative.ts'
import { EL_COLOR, enemyIcon, skinPreview, towerIcon } from '../game/art.ts'
import { setAudioPrefs } from '../game/audio.ts'
import { formation, playHand, rowOf, rowSize, rowTypes } from '../game/cards.ts'
import {
  ASTRAL, LEARN, SEAL, SHARD_PRICE, AUTO_WAVE_AT, BRANCH_LEVEL, CHALLENGES, CHALLENGE_IDS, FIELDS, FUSE_LEVEL, GUILD, H, HEROES, HERO_IDS, MAPS, MAP_IDS, MASTERS, MASTER_IDS, MASTERY_DMG, MASTERY_MAX, PLAN_SLOTS, PRESTIGE_WAVE, RELICS, SHOP_IDS, SLOTS, SPELLS, TOWERS, TOWER_IDS, W, actOf, fieldOf, masteryLevel, masteryXp, nodeCost, seals,
  type Attack, type ChallengeId, type Field, type MasterId, type Node, type TowerId,
} from '../game/content.ts'
import { fmt, fmtTime } from '../game/format.ts'
import { act, career, game, noView, replaceSave, ui } from '../game/loop.ts'
import { SPELL_LOOK } from './Spells.tsx'
import { eventOf } from '../game/events.ts'
import { SCARS, nemesisLife, nemesisName, powersOf, shelf, trophyName } from '../game/nemesis.ts'
import { BEASTS, BEAST_IDS, WEAK_DMG, lookOf, lore, partsOf, stepsOf, type BeastId } from '../game/bestiary.ts'
import { GEAR, GEAR_IDS, GEAR_MAX, gearPower, wear, type GearId } from '../game/gear.ts'
import { comingUp, isOpen } from '../game/guide.ts'
import { FEATS, FEAT_IDS, isReady, missionDone, missionOf } from '../game/goals.ts'
import * as sim from '../game/sim.ts'
import { SKINS, SKIN_IDS } from '../game/skins.ts'
import { exportSave, importSave, newSave, type Planned, type Tower } from '../game/state.ts'
import { TINT } from './Cards.tsx'
import { Recipes } from './Cards.tsx'
import { DuelCard } from './Duel.tsx'
import { Workshop } from './Forge.tsx'
import { forgeOpen } from '../game/forge.ts'
import { Town } from './Town.tsx'
import { MapsCard } from './Draw.tsx'
import { RelayCard } from './Relay.tsx'
import { RaidCard } from './Raid.tsx'
import { TripCard } from './Trip.tsx'
import { DailyCard, SiegeCard } from './Daily.tsx'
import { Portrait } from './Portrait.tsx'
import { Cost, Icon, type IconName } from './Icon.tsx'
import { Modal, type Ask } from './Modals.tsx'

export interface PanelProps {
  ask: (a: Ask) => void
  close: () => void
}
const H3 = ({ children }: { children: string }) => <h3 className="mt-6 mb-2 font-display text-xl leading-none first:mt-0">{children}</h3>
const Rows = ({ rows, className = '' }: { rows: [string, string][]; className?: string }) => (
  <dl className={className}>
    {rows.map(([k, v]) => (
      <div key={k} className="flex justify-between gap-2 border-b border-rule/60 py-1.5">
        <dt className="text-soft">{k}</dt>
        <dd className="text-right font-bold">{v}</dd>
      </div>
    ))}
  </dl>
)

function Tabs<T extends string>({ views, view, set }: { views: Record<T, string>; view: T; set: (v: T) => void }) {
  return (
    <div className="mb-4 grid auto-cols-fr grid-flow-col gap-1 rounded-2xl bg-line/60 p-1">
      {(Object.keys(views) as T[]).map((v) => (
        <button key={v} aria-pressed={v === view} onClick={(e) => {
          set(v)
          e.currentTarget.closest('.overflow-y-auto')!.scrollTop = 0
        }} className={`min-h-11 rounded-xl text-[clamp(0.75rem,3.6vw,1rem)] font-extrabold ${v === view ? 'bg-card text-gold' : 'text-soft'}`}>
          {views[v]}
        </button>
      ))}
    </div>
  )
}

export const KIND: Record<Attack['kind'], string> = { shot: 'Proyectil', lob: 'Área', beam: 'Haz', chain: 'Cadena', aura: 'Aura' }
export const ELEMENT: Record<Attack['element'], string> = { phys: 'físico', fire: 'fuego', ice: 'hielo', bolt: 'rayo', arcane: 'arcano', acid: 'ácido' }
export const AGAINST: typeof ELEMENT = { phys: 'lo físico', fire: 'el fuego', ice: 'el hielo', bolt: 'el rayo', arcane: 'lo arcano', acid: 'el ácido' }
export function traits(a: Attack) {
  const pct = (v: number) => `${Math.round(v * 100)}%`
  return [
    a.element === 'arcane' ? 'ignora armadura' : a.pierce && `perfora ${pct(a.pierce)}`,
    a.slow && `frena ${pct(a.slow)}`,
    a.bleed && 'sangrado',
    a.burn && 'quemadura',
    a.jumps && `${a.jumps} saltos`,
    a.targets > 1 && `${a.targets} objetivos`,
    a.corrode && `disuelve ${pct(a.corrode)} de armadura`,
    a.push && 'empuja',
    a.rally && `fila +${pct(a.rally)} de cadencia`,
    a.bounty && `+${pct(a.bounty)} de oro cerca`,
    a.crit > 0.05 && `crítico ${pct(a.crit)}`,
  ].filter(Boolean).join(', ')
}

// --- Build ---
export function BuildPanel(props: PanelProps) {
  const { selected } = ui.view
  const tower = selected === null ? undefined : sim.towerAt(game.save, selected)
  return tower ? <TowerCard t={tower} {...props} /> : <Shop {...props} />
}

/** A tray of cards you flick through, so the map stays in sight. */
function Shop({ close }: PanelProps) {
  const s = game.save
  const m = sim.getMods(game)
  const { selected } = ui.view
  const next = SHOP_IDS.find((id) => !sim.isUnlocked(s, id))
  const row = selected === null ? null : rowOf(selected)
  /** The formation this tower would complete in the chosen row. */
  const wouldMake = (id: (typeof SHOP_IDS)[number]) => {
    if (row === null) return null
    const types = rowTypes(s, row)
    const after = formation([...types, id], rowSize(s, row))
    return after.power > formation(types, rowSize(s, row)).power ? after : null
  }
  if (selected !== null && seals(s, selected)) return <p className="tile p-3 leading-snug">{sim.SEALED}</p>
  const card = 'tall:w-40 tall:shrink-0 tall:snap-start flex tall:flex-col items-center gap-x-3 p-2 text-center wide:text-left'
  return (
    <ul className="no-bar gap-2 tall:-mx-4 tall:flex tall:snap-x tall:scroll-px-4 tall:overflow-x-auto tall:px-4 tall:pb-1 wide:grid">
      {(['custom', ...SHOP_IDS] as const).filter((id) => sim.isUnlocked(s, id)).map((id) => {
        const cost = sim.buildCost(s, id, m)
        const hand = wouldMake(id)
        return (
          <li key={id} className="contents">
            <button
              disabled={s.gold < cost}
              onClick={() => {
                if (selected === null) act(() => (ui.view.placing = id))()
                else {
                  sim.build(game, selected, id)
                  close()
                }
              }}
              className={`key relative bg-card ${card}`}
            >
              {hand && <span className="absolute top-1.5 right-1.5 z-10 rounded-full bg-gold px-2 text-xs leading-5 font-extrabold text-ember">{hand.name} ×{hand.power}</span>}
              <img src={towerIcon(id)} alt="" className="size-18 shrink-0 drop-shadow-[0_3px_3px_#0007]" />
              <span className="flex min-w-0 flex-1 flex-col self-stretch">
                <span className="text-lg leading-tight">{TOWERS[id].name}</span>
                <span className="mb-1.5 flex-1 text-sm leading-tight font-medium text-soft">{TOWERS[id].desc}</span>
                <Cost value={fmt(cost)} className="self-center text-lg text-gold wide:self-start" />
              </span>
            </button>
          </li>
        )
      })}
      {next && (
        <li className={`${card} justify-center rounded-2xl border-2 border-dashed border-rule text-soft`}>
          <Icon name="lock" className="size-8" />
          <span className="leading-tight">
            <span className="block font-bold text-bone">{TOWERS[next].name}</span>
            Oleada {TOWERS[next].unlockWave}
          </span>
        </li>
      )}
    </ul>
  )
}

const Chip = ({ icon, label, value }: { icon: IconName; label: string; value: string }) => (
  <div className="tile flex flex-col items-center py-1.5 leading-tight">
    <dt className="flex items-center gap-1 text-sm text-soft"><Icon name={icon} className="size-3.5" />{label}</dt>
    <dd className="text-xl font-extrabold">{value}</dd>
  </div>
)

function Practice({ type }: { type: TowerId }) {
  const xp = game.save.mastery[type] ?? 0
  const level = masteryLevel(xp)
  const [from, to] = [masteryXp(level), masteryXp(level + 1)]
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-soft">
      <div className="h-2.5 min-w-24 flex-1 overflow-hidden rounded-full bg-line/70"><div className="h-full bg-shard" style={{ width: `${level === MASTERY_MAX ? 100 : ((xp - from) / (to - from)) * 100}%` }} /></div>
      Maestría {level}{level > 0 && `: daño +${Math.round(level * MASTERY_DMG * 100)}%`}
    </div>
  )
}

function TowerCard({ t, ask, close }: PanelProps & { t: Tower }) {
  const s = game.save
  const m = sim.getMods(game)
  const def = TOWERS[t.type]
  const branch = t.branch === null ? null : def.branches[t.branch]
  const a = sim.towerStats(t, m)
  const mut = sim.mutationPlan(s, t, m)
  const fusions = sim.fusionPlans(s, t, m)
  const hand = m.rows[rowOf(t.slot)]
  const power = playHand({ ...a }, t, m)
  const step = (t.level % 10) / 10
  const awaits = sim.standsFor(s, t)
  const { scales } = game.save
  return (
    <>
      <div className="flex items-center gap-3">
        <img src={towerIcon(t.type, t.branch)} alt="" className="size-20 shrink-0 drop-shadow-[0_3px_3px_#0007]" />
        <div className="min-w-0 flex-1">
          <p className="leading-tight">{(branch ?? def).desc}</p>
          <p className="mt-1 leading-tight text-soft">
            {KIND[a.kind]}, {ELEMENT[a.element]}{traits(a) && `. ${traits(a)[0].toUpperCase()}${traits(a).slice(1)}`}.
          </p>
        </div>
      </div>
      {scales?.element === a.element && !game.save.raid && <p className="tile mt-3 px-3 py-2 leading-tight">{sim.scaled(game.save, game.save.wave) ? 'La horda' : `Desde la oleada ${scales.at}, la horda`} lleva armadura contra este elemento: esta torre hace {Math.round((1 - LEARN.dmg) * 100)}% menos de daño.</p>}
      {awaits && <p className="tile mt-3 px-3 py-2 leading-tight">Suplente del plano: deja su lugar a <strong>{TOWERS[awaits].name}</strong> apenas alcance el oro.</p>}
      {power !== 1 && (
        <p className="mt-3 flex items-center gap-2 rounded-2xl bg-linear-100 from-accent to-accent-2 px-3 py-1.5 leading-tight font-bold text-on-accent">
          <Icon name="cards" />
          <span className="flex-1">{hand.name || 'Sin formación'}{s.cards.deck.length > 0 && ' y mazo'}</span>
          <span className="font-display text-xl">×{+power.toFixed(2)}</span>
        </p>
      )}
      <dl className="mt-3 grid grid-cols-3 gap-2">
        <Chip icon="damage" label="Daño" value={fmt(a.dmg)} />
        <Chip icon="rate" label="Por seg." value={a.rate.toFixed(2)} />
        <Chip icon="range" label="Rango" value={String(Math.round(a.range))} />
      </dl>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {[1, 10, Infinity].map((n) => {
          const p = sim.upgradePlan(t, m, n, s.gold)
          return (
            <button key={n} className="btn-gold px-1 leading-tight" disabled={s.gold < p.cost} onClick={act(() => sim.upgrade(game, t.slot, n))}>
              <span className="flex items-center justify-center gap-1 text-lg"><Icon name="up" className="size-4" />{n === Infinity ? `Máx. ${p.levels}` : p.levels}</span>
              <Cost value={fmt(p.cost)} className="font-bold" />
            </button>
          )
        })}
      </div>
      <div className="mt-2 flex items-center gap-2 text-sm text-soft">
        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-line/70"><div className="h-full bg-gold" style={{ width: `${step * 100}%` }} /></div>
        Nivel {t.level + 10 - (t.level % 10)}: daño ×1.6
      </div>

      {!s.daily && <Practice type={t.type} />}

      {!branch && def.branches.length > 0 && (
        <>
          <H3>Especialización</H3>
          <p className="mb-2 text-soft">{t.level < BRANCH_LEVEL ? `Se elige al nivel ${BRANCH_LEVEL}` : 'Elige una'}. Es definitiva.</p>
          <div className="grid grid-cols-2 gap-2">
            {def.branches.map((b, i) => (
              <button
                key={b.id}
                disabled={t.level < BRANCH_LEVEL}
                onClick={act(() => sim.chooseBranch(game, t.slot, i as 0 | 1))}
                className="key flex flex-col items-center bg-card p-2 pb-3 text-center leading-tight"
              >
                <img src={towerIcon(t.type, i as 0 | 1)} alt="" className="size-14" />
                <span className="text-lg leading-tight">{b.name}</span>
                <span className="text-sm font-medium text-soft">{b.desc}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {fusions.length > 0 && (
        <>
          <H3>Fusionar</H3>
          <div className="grid gap-2">
            {fusions.map((f) => (
              <button
                key={f.to}
                className={`${f.ready ? 'btn' : 'btn-line'} flex w-full items-center gap-2 px-2 text-left leading-tight`}
                disabled={!f.ready || s.gold < f.pays}
                onClick={act(() => sim.fuse(game, t.slot, f.to))}
              >
                <img src={towerIcon(f.to)} alt="" className="size-14 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block text-lg leading-tight">{TOWERS[f.to].name}{f.ready && `, nivel ${f.level}`}</span>
                  <span className="text-sm font-semibold">
                    {f.ready ? `Consume tu ${TOWERS[f.needs].name} y libera su solar`
                      : f.partner ? `Sube esta torre a nivel ${FUSE_LEVEL}`
                      : `Necesita ${TOWERS[f.needs].name} de nivel ${FUSE_LEVEL}`}
                  </span>
                </span>
                {f.ready && (f.pays ? <Cost value={fmt(f.pays)} /> : 'Gratis')}
              </button>
            ))}
          </div>
        </>
      )}
      {mut && (
        <>
          <H3>Mutación arcana</H3>
          <button
            className="btn flex w-full items-center gap-3 px-2 text-left leading-tight"
            disabled={s.gold < mut.pays}
            onClick={act(() => sim.mutate(game, t.slot))}
          >
            <img src={towerIcon(mut.to)} alt="" className="size-16 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block text-xl">{TOWERS[mut.to].name}, nivel {mut.level}</span>
              <span className="text-sm font-medium">Reinvierte el {Math.round(sim.reinvestRate(s) * 100)}% de lo gastado. Pierde la especialización.</span>
            </span>
            {mut.pays ? <Cost value={fmt(mut.pays)} /> : 'Gratis'}
          </button>
        </>
      )}
      <button
        className="btn-line mt-6 flex w-full items-center justify-center gap-2"
        disabled={s.challenge === 'keep'}
        onClick={() =>
          ask({
            title: `¿Vender ${def.name}?`,
            body: `Recuperas ${fmt(sim.sellValue(t))} de oro, el 70% de lo invertido.`,
            yes: 'Vender',
            onYes: () => {
              sim.sell(game, t.slot)
              close()
            },
          })
        }
      >
        {s.challenge === 'keep' ? 'El desafío no deja vender' : <>Vender por <Cost value={fmt(sim.sellValue(t))} className="text-gold" /></>}
      </button>
    </>
  )
}

// --- Trees (guild and astral) ---
export function Tree<Id extends string>({ nodes, levels, budget, unit, buy }: {
  nodes: Node<Id>[]
  levels: Partial<Record<Id, number>>
  budget: number
  unit: 'oro' | 'fragmentos' | 'esquirlas' | 'personas'
  buy: (id: Id) => void
}) {
  const branch = (parent?: Id) => {
    const kids = nodes.filter((n) => n.needs?.[0] === parent)
    if (!kids.length) return null
    return (
      <ul className={parent ? 'mt-2 ml-3 grid gap-2 border-l-2 border-rule pl-3' : 'grid gap-3'}>
        {kids.map((n) => {
          const level = levels[n.id] ?? 0
          const cost = nodeCost(n, level)
          const locked = n.needs && (levels[n.needs[0]] ?? 0) < n.needs[1]
          const maxed = level >= n.max
          return (
            <li key={n.id}>
              <div className={`tile flex items-center gap-2 p-2 pl-3 leading-tight ${locked ? 'opacity-60' : ''}`}>
                <div className="min-w-0 flex-1">
                  <p className="text-lg leading-tight font-extrabold">{n.name}{n.max > 1 && <span className="text-base font-medium text-soft"> {level}/{n.max}</span>}</p>
                  <p className="text-soft">{n.desc}{locked && <span className="block text-sm">Requiere {nodes.find((x) => x.id === n.needs![0])!.name} {n.needs![1]}</span>}</p>
                </div>
                <button aria-label={`Mejorar ${n.name}`} className={`${unit === 'oro' ? 'btn-gold' : 'btn'} min-w-21 shrink-0 px-2`} disabled={locked || maxed || budget < cost} onClick={act(() => buy(n.id))}>
                  {maxed ? 'Listo' : <Cost value={fmt(cost)} unit={unit} />}
                </button>
              </div>
              {branch(n.id)}
            </li>
          )
        })}
      </ul>
    )
  }
  return branch()
}

function Gear() {
  const s = game.save
  const [picked, setPicked] = useState<GearId | null>(s.wearing.weapon ?? s.wearing.charm)
  const level = picked ? s.gear[picked] ?? 0 : 0
  const on = picked !== null && s.wearing[GEAR[picked].slot] === picked
  return (
    <>
      <H3>Equipo</H3>
      <p className="mb-2 text-soft">Lo sueltan los jefes y no se pierde. Se lleva un arma y un amuleto. Las piezas repetidas suben de nivel, hasta {GEAR_MAX}.</p>
      {(['weapon', 'charm'] as const).map((slot) => (
        <ul key={slot} aria-label={slot === 'weapon' ? 'Armas' : 'Amuletos'} className="mb-2 grid grid-cols-6 gap-2">
          {GEAR_IDS.filter((id) => GEAR[id].slot === slot).map((id) => {
            const { name, icon, rarity } = GEAR[id]
            const own = s.gear[id]
            return (
              <li key={id}>
                {own ? (
                  <button aria-pressed={id === picked} aria-label={`${name}, nivel ${own}${s.wearing[slot] === id ? ', en uso' : ''}`} onClick={() => setPicked(id)} className={`relative grid aspect-square w-full place-items-center rounded-xl bg-linear-160 text-white shadow-[inset_0_1px_0_#ffffff80] ${TINT[rarity]} ${id === picked ? 'ring-3 ring-white' : ''}`}>
                    <Icon name={icon} className="size-7 drop-shadow-[0_2px_2px_#0006]" />
                    {own > 1 && <span className="absolute right-0.5 bottom-0 text-xs font-extrabold [text-shadow:0_1px_2px_#000]">{own}</span>}
                    {s.wearing[slot] === id && <span className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-gold text-ember"><Icon name="check" className="size-3" /></span>}
                  </button>
                ) : (
                  <span className="grid aspect-square place-items-center rounded-xl border-2 border-dashed border-rule text-rule"><Icon name="lock" className="size-4" /><span className="sr-only">Pieza sin descubrir</span></span>
                )}
              </li>
            )
          })}
        </ul>
      ))}
      {picked && level > 0 && (
        <div className="tile flex items-center gap-3 p-3 leading-tight">
          <p className="min-w-0 flex-1"><span className="block font-extrabold">{GEAR[picked].name}{level > 1 && `, nivel ${level}`}</span><span className="text-sm text-soft">{GEAR[picked].desc(gearPower(level))}.</span></p>
          <button className={`${on ? 'btn-line' : 'btn-gold'} px-4`} onClick={act(() => wear(s, picked))}>{on ? 'Quitar' : 'Usar'}</button>
        </div>
      )}
    </>
  )
}

export function GuildPanel() {
  const s = game.save
  const [view, setView] = useState<'guild' | 'town'>('guild')
  if (s.daily || !isOpen(s, 'town')) return <Guild />
  return (
    <>
      <Tabs views={{ guild: 'Gremio', town: 'Pueblo' }} view={view} set={setView} />
      {view === 'guild' ? <Guild /> : <Town />}
    </>
  )
}
function Guild() {
  const s = game.save
  const hero = sim.heroOf(s)
  const known = TOWER_IDS.filter((id) => s.mastery[id]).sort((a, b) => s.mastery[b]! - s.mastery[a]!)
  return (
    <>
      {s.maxWaveEver >= 8 && <>
      <H3>Héroe</H3>
      <ul className="grid grid-cols-4 gap-2">
        {HERO_IDS.map((id) => {
          const { name, unlockWave } = HEROES[id]
          const open = sim.heroOpen(s, id)
          const on = sim.squad(s).includes(id)
          return (
            <li key={id}>
              <button aria-pressed={on} disabled={!open} onClick={act(() => sim.chooseHero(game, id))} className={`tile h-full w-full p-1.5 text-center leading-tight ${on ? 'border-gold ring-2 ring-gold' : ''}`}>
                <span className="mx-auto block size-12 overflow-hidden rounded-full bg-linear-160 from-[#6f86ff] to-[#2b2f8f]"><Portrait who={id} emotion={on ? 'euphoric' : 'neutral'} className={`block w-full ${open ? '' : 'brightness-0'}`} /></span>
                <span className="mt-1 block font-extrabold">{name}</span>
                {!open && <span className="block text-xs text-soft">Oleada {unlockWave}</span>}
              </button>
            </li>
          )
        })}
      </ul>
      <p className="mt-2 text-soft">{hero ? `${HEROES[hero].desc}. Pelea con la fuerza de tu mejor torre: toca su retrato, junto a la velocidad, y luego a dónde va.` : 'Uno de ellos bajará a pelear donde lo mandes.'}{s.seal.duet ? ' Pelean los dos últimos que elijas: toca el retrato otra vez para mover al segundo.' : ''}</p>
      {hero && !s.daily && <Gear />}
      </>}
      <H3>Mejoras</H3>
      <p className="mb-3 text-soft">Mejora todas las torres. Se reinicia al ascender.</p>
      <Tree nodes={GUILD} levels={s.guild} budget={s.gold} unit="oro" buy={(id) => sim.buyGuild(game, id)} />
      {!s.daily && s.maxWaveEver >= 5 && <>
      <H3>Maestría</H3>
      <p className="mb-2 text-soft">Cada tipo de torre aprende con lo que derrota y con cada oleada que resiste. Es permanente: +{MASTERY_DMG * 100}% de daño por nivel, hasta {MASTERY_MAX}.</p>
      {known.length > 0 ? (
        <ul className="grid grid-cols-2 gap-2">
          {known.map((type) => (
            <li key={type} className="tile p-2 leading-tight">
              <p className="flex items-center gap-1.5 font-extrabold"><img src={towerIcon(type)} alt="" className="size-10" /><span className="min-w-0">{TOWERS[type].name}</span></p>
              <Practice type={type} />
            </li>
          ))}
        </ul>
      ) : <p className="tile p-3">Todavía ninguna torre peleó.</p>}
      </>}
      {s.maxWaveEver >= 9 && <>
      <H3>Reliquias</H3>
      <p className="mb-2 text-soft">Salen del cofre de cada jefe. Son permanentes y suben de nivel al repetirse.</p>
      <ul className="grid grid-cols-2 gap-2">
        {RELICS.map((r) => {
          const l = s.relics[r.id]
          return (
            <li key={r.id} className={l ? 'tile p-2 leading-tight' : 'grid min-h-16 place-items-center rounded-2xl border-2 border-dashed border-rule text-soft'}>
              {l ? (
                <>
                  <span className="flex justify-between gap-1 font-extrabold">{r.name}<span className="whitespace-nowrap text-gold">Nv. {l}</span></span>
                  <span className="text-sm text-soft">{r.desc} por nivel</span>
                </>
              ) : (
                <><Icon name="lock" className="size-6" /><span className="sr-only">Reliquia sin descubrir</span></>
              )}
            </li>
          )
        })}
      </ul>
      </>}
    </>
  )
}

// --- Chronicle ---
const ACTS = [
  ['Acto I: Acero', 'Una guerra de frontera, con piedra, madera y buena puntería.'],
  ['Acto II: Pólvora y alquimia', 'La brecha corrompe el suelo. El hierro solo ya no alcanza.'],
  ['Acto III: Arcano y ascensión', 'La magia vuelve desde las ruinas y las torres cambian de forma.'],
]

const STORY_VIEWS = { missions: 'Misiones', feats: 'Logros', beasts: 'Bestias', recipes: 'Recetas', story: 'Historia' }

export function ChroniclePanel(props: PanelProps) {
  const s = game.save
  const next = comingUp(s)
  // An ending within reach is the reason to come here.
  const [view, setView] = useState<keyof typeof STORY_VIEWS>(() =>
    narrative.endings.some((e) => !s.endingsUnlocked.includes(e.id) && endingReady(e, s)) && !s.event && !s.missions.some((m) => isReady(s, m)) ? 'story' : 'missions')
  return (
    <>
      <Tabs views={STORY_VIEWS} view={view} set={setView} />
      {view === 'missions' && <>{next && <p className="mb-3 leading-snug">En la oleada <strong>{next.wave}</strong> llega: <strong>{next.what}</strong>.</p>}<Missions /><div className="h-4" /><Habits />{isOpen(s, 'daily') && <H3>Otras batallas</H3>}<DuelCard />{(isOpen(s, 'daily') || s.baton.in) && <RelayCard />}{(isOpen(s, 'daily') || s.sketches.length > 0) && <MapsCard ask={props.ask} />}{isOpen(s, 'trip') && <TripCard />}{isOpen(s, 'daily') && <DailyCard />}{isOpen(s, 'siege') && <SiegeCard />}<RaidCard /></>}
      {view === 'feats' && <Feats />}
      {view === 'beasts' && <Bestiary />}
      {view === 'recipes' && <Recipes />}
      {view === 'story' && <Story {...props} />}
    </>
  )
}

/** What the horde sees when it looks at this defense. */
function Habits() {
  const s = game.save
  const all = sim.habits(s)
  if (s.maxWaveEver < LEARN.from - 5 || s.challenge === 'fire' || !all.length) return null
  const [el, share] = all[0]
  const next = Math.max(LEARN.from, Math.ceil(s.wave / 10) * 10)
  return (
    <div className="tile mb-4 p-3">
      <p className="text-lg leading-tight font-extrabold">Lo que la horda aprende de ti</p>
      <div className="mt-2 flex h-4 overflow-hidden rounded-full bg-line">{all.map(([id, v]) => <span key={id} style={{ width: `${v * 100}%`, background: EL_COLOR[id] }} />)}</div>
      <p className="mt-2 text-sm leading-snug text-soft">
        {all.slice(0, 3).map(([id, v]) => `${ELEMENT[id][0].toUpperCase()}${ELEMENT[id].slice(1)} ${Math.round(v * 100)}%`).join(', ')}.{' '}
        {share >= LEARN.share ? <strong className="text-bone">Si sigue así, tras la oleada {next} vendrán con armadura contra {AGAINST[el]}.</strong> : `Mientras ningún elemento pase del ${LEARN.share * 100}%, no sabrán contra qué protegerse.`}
      </p>
    </div>
  )
}
function Missions() {
  const s = game.save
  return (
    <>
      {s.event && (
        <button className="btn-gold mb-4 flex min-h-14 w-full items-center gap-3 text-left leading-tight" onClick={act(() => (ui.visiting = true))}>
          <Icon name={eventOf(s.event.id).icon} className="size-7" />
          <span className="flex-1">{eventOf(s.event.id).name}<span className="block text-sm font-bold">Se va en {s.event.left} {s.event.left > 1 ? 'oleadas' : 'oleada'}</span></span>
          Atender
        </button>
      )}
      <p className="mb-3 text-soft">Al cobrar una misión llega otra. El premio crece con la oleada.</p>
      <ul className="grid gap-2">
        {s.missions.map((m) => {
          const { text, need } = missionOf(m.id)
          const done = missionDone(s, m)
          return (
            <li key={m.id} className={`tile p-3 ${isReady(s, m) ? 'border-gold!' : ''}`}>
              <div className="flex items-center justify-between gap-3 leading-tight">
                <span className="font-extrabold">{text}</span>
                <button className="btn-gold shrink-0 px-3" disabled={!isReady(s, m)} aria-label={`Cobrar: ${text}`} onClick={act(() => sim.claimMission(game, m.id))}>
                  <Cost value={`+${fmt(sim.missionGold(game, m.id))}`} />
                </button>
              </div>
              <div className="mt-2 flex items-center gap-3">
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-line">
                  <div className="h-full rounded-full bg-gold transition-[width]" style={{ width: `${(done / need) * 100}%` }} />
                </div>
                <span className="text-sm font-bold text-soft tabular-nums">{done} de {need}</span>
              </div>
            </li>
          )
        })}
      </ul>
      {!s.missions.length && <p className="font-bold">Las misiones llegan cuando empieza la batalla.</p>}
    </>
  )
}

function Feats() {
  const { feats } = game.save
  return (
    <>
      <p className="mb-3 text-soft">Se consiguen una sola vez y pagan fragmentos. Tienes {feats.length} de {FEAT_IDS.length}.</p>
      <ul className="grid gap-2">
        {[...FEAT_IDS].sort((a, b) => +feats.includes(a) - +feats.includes(b)).map((id) => {
          const { name, desc, prize } = FEATS[id]
          const got = feats.includes(id)
          return (
            <li key={id} className={`tile flex items-center gap-3 px-3 py-2 leading-tight ${got ? 'opacity-70' : ''}`}>
              <span className="min-w-0 flex-1">
                <span className="block font-extrabold">{name}</span>
                <span className="block text-sm text-soft">{desc}</span>
              </span>
              {got ? <><Icon name="check" className="size-6 text-good" /><span className="sr-only">Conseguido</span></> : <Cost value={`+${prize}`} unit="fragmentos" className="text-lg font-extrabold text-shard" />}
            </li>
          )
        })}
      </ul>
    </>
  )
}

function Bestiary() {
  const s = career() ?? game.save
  const [picked, setPicked] = useState<BeastId>(() => BEAST_IDS.find((id) => s.slain[id]) ?? 'raider')
  const { type, wave, name } = lookOf(picked)
  const kills = s.slain[picked] ?? 0
  const steps = stepsOf(picked)
  const parts = partsOf(s, picked)
  const from = parts ? steps[parts - 1] : 0
  const foe = s.nemesis
  const won = shelf(s)
  return (
    <>
      {foe && (
        <div className="mb-4 rounded-2xl border-3 border-[#ff5a6e] bg-[#5a1330] p-3 text-white">
          <div className="flex items-center gap-3">
            <img src={enemyIcon('boss', foe.wave, foe)} alt="" className="size-20 shrink-0" />
            <div className="min-w-0 flex-1 leading-tight">
              <p className="text-sm font-bold text-[#ffb3bf]">Tu némesis</p>
              <p className="font-display text-xl">{nemesisName(foe)}</p>
              <p className="mt-1 text-sm">Te venció {foe.wins > 1 ? `${foe.wins} veces` : 'una vez'}. {s.rebirths > foe.born ? 'Te espera' : 'Vuelve en tu próxima partida,'} desde la oleada {foe.wave}.</p>
            </div>
          </div>
          <p className="mt-2 leading-snug">Tendrá {Math.round((nemesisLife(foe) - 1) * 100)}% más de vida y usará {new Intl.ListFormat('es').format(powersOf(foe).map((p) => p.warn))}. Si lo derrotas, te quedas con su trofeo: <strong>{trophyName(foe)}</strong>, {SCARS[foe.scar].desc} para siempre.</p>
        </div>
      )}
      <div className="tile mb-4 p-3">
        <div className="flex items-center gap-3">
          <img src={enemyIcon(type, wave)} alt="" className={`size-20 shrink-0 ${kills ? '' : 'opacity-50 brightness-0'}`} />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="font-display text-xl">{kills ? name : 'Página en blanco'}</p>
            <p className="mt-1 text-sm text-soft">
              {kills ? <>Débil contra <strong className="text-bone">{ELEMENT[BEASTS[picked].weak]}</strong>: recibe {WEAK_DMG * 100}% más.</> : Number.isFinite(wave) ? `Aparece en la oleada ${wave}.` : 'Todavía no nació.'}
              {parts > 0 && ` Ya le pegas ${Math.round(lore(s, picked) * 100)}% más fuerte.`}
            </p>
          </div>
        </div>
        {kills > 0 && <>
          <p className="mt-2 leading-snug">{BEASTS[picked].text}</p>
          <div className="mt-3 flex items-center gap-1.5">
            {steps.map((n, i) => (
              <div key={n} className="h-2.5 flex-1 overflow-hidden rounded-full bg-line">
                <div className="h-full bg-gold" style={{ width: `${i < parts ? 100 : i > parts ? 0 : ((kills - from) / (n - from)) * 100}%` }} />
              </div>
            ))}
            <span className="ml-1.5 text-sm font-bold text-soft tabular-nums">{parts < 3 ? `${fmt(kills)} de ${fmt(steps[parts])}` : fmt(kills)}</span>
          </div>
        </>}
      </div>
      {won.length > 0 && <>
        <H3>Trofeos</H3>
        <ul className="mb-4 grid gap-2 min-[380px]:grid-cols-2">
          {won.map((t) => (
            <li key={trophyName(t)} className="tile flex items-center gap-2 p-2 leading-tight">
              <img src={enemyIcon('boss', t.wave, t)} alt="" className="size-11 shrink-0" />
              <span className="min-w-0"><span className="block font-extrabold">{trophyName(t)}</span><span className="text-sm text-soft">{SCARS[t.scar].desc}</span></span>
            </li>
          ))}
        </ul>
      </>}
      <p className="mb-3 text-soft">Cada página tiene tres partes. Por cada una pegas 5% más fuerte a ese enemigo, para siempre.</p>
      <ul className="grid grid-cols-5 gap-2">
        {BEAST_IDS.map((id) => {
          const look = lookOf(id)
          const known = !!s.slain[id]
          return (
            <li key={id}>
              <button aria-pressed={id === picked} aria-label={known ? `${look.name}, ${partsOf(s, id)} de 3 partes` : 'Página en blanco'} onClick={(e) => {
                setPicked(id)
                e.currentTarget.closest('.overflow-y-auto')!.scrollTop = 0
              }} className={`tile grid w-full place-items-center gap-1 p-1.5 ${id === picked ? 'border-gold!' : ''}`}>
                <img src={enemyIcon(look.type, look.wave)} alt="" className={`size-11 ${known ? '' : 'opacity-40 brightness-0'}`} />
                <span className="flex gap-1">{[0, 1, 2].map((i) => <span key={i} className={`size-1.5 rounded-full ${i < partsOf(s, id) ? 'bg-gold' : 'bg-line'}`} />)}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}

function Story({ ask }: PanelProps) {
  const s = game.save
  const [title, text] = ACTS[actOf(s.wave) - 1]
  const taken = narrative.decisions.filter((d) => s.decisions[d.id])
  return (
    <>
      <H3>{title}</H3>
      <p className="text-soft">{text}</p>
      <H3>Doctrina</H3>
      <div className="grid gap-3">
        {(Object.keys(DOCTRINE_LABELS) as DoctrineKey[]).map((k) => {
          const v = s.doctrineScore[k]
          const [low, high] = DOCTRINE_LABELS[k]
          return (
            <div key={k} role="img" aria-label={v ? `${v < 0 ? low : high} ${Math.abs(v)}` : `Equilibrio entre ${low} y ${high}`}>
              <div className="flex justify-between leading-tight">
                <span className={v < 0 ? 'font-bold' : 'text-soft'}>{low}</span>
                <span className={v > 0 ? 'font-bold' : 'text-soft'}>{high}</span>
              </div>
              <div className="relative mt-1.5 h-2.5 rounded-full bg-line">
                <div
                  className="absolute top-1/2 size-5 -translate-1/2 rounded-full border border-edge bg-gold transition-[left]"
                  style={{ left: `${50 + Math.max(-1, Math.min(1, v / 6)) * 47}%` }}
                />
              </div>
            </div>
          )
        })}
      </div>
      <H3>Decisiones</H3>
      {taken.length ? (
        <ul className="grid gap-1">
          {taken.map((d) => (
            <li key={d.id} className="border-b border-rule/60 py-1.5">
              <span className="text-soft">{d.title}.</span> {d.options.find((o) => o.id === s.decisions[d.id])!.label}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-soft">Todavía ninguna. La primera llega en la oleada 15.</p>
      )}
      <H3>Rutas y finales</H3>
      <ul className="grid gap-2">
        {narrative.endings.map((e, i) => {
          const seen = s.endingsUnlocked.includes(e.id)
          const ready = endingReady(e, s)
          return (
            <li key={e.id} className={`tile p-3 ${ready && !seen ? 'border-gold!' : ''}`}>
              <p className="text-lg leading-tight font-extrabold">{seen || ready ? e.title : `Final ${i + 1}, sin descubrir`}</p>
              {!seen && (
                <ul className="my-1 text-soft">
                  {endingChecks(e, s).map((c) => <li key={c.label} className={`flex items-center gap-1.5 ${c.ok ? 'text-good' : ''}`}><Icon name={c.ok ? 'check' : 'lock'} className="size-3.5" />{c.label}</li>)}
                </ul>
              )}
              {seen ? (
                <button className="btn-line mt-2 w-full" onClick={act(() => sim.conclude(game, e.id))}>Releer epílogo</button>
              ) : (
                ready && (
                  <button
                    className="btn-gold mt-2 w-full"
                    onClick={() =>
                      ask({
                        title: e.title,
                        body: 'Vas a cerrar esta crónica con este final. Después puedes seguir en modo libre o empezar Nueva Partida+.',
                        yes: 'Concluir',
                        onYes: () => void sim.conclude(game, e.id),
                      })
                    }
                  >
                    Concluir la crónica
                  </button>
                )
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}

// --- Prestige ---
function Toggle({ label, hint, on, disabled = false, set }: { label: string; hint: string; on: boolean; disabled?: boolean; set: (v: boolean) => void }) {
  return (
    <label className={`flex items-center justify-between gap-3 border-b border-rule/60 py-3 leading-tight ${disabled ? 'opacity-60' : 'cursor-pointer'}`}>
      <span>
        <span className="block font-bold">{label}</span>
        <span className="text-soft">{hint}</span>
      </span>
      <input type="checkbox" className="size-7 shrink-0 accent-gold" checked={on && !disabled} disabled={disabled} onChange={(e) => act(() => set(e.target.checked))()} />
    </label>
  )
}
/** A saved defense over the outline of the road. */
export const PlanMap = ({ plan, field = fieldOf({ ...game.save, towers: plan }) }: { plan: Planned[]; field?: Field }) => (
  <svg viewBox={`0 ${field.top} ${W} ${H - field.top}`} aria-hidden="true" className="w-full rounded-xl bg-line/60">
    <path d={field.roads.map((r) => `M${r.path.join('L')}`).join('')} fill="none" stroke="var(--rule)" strokeWidth="34" strokeLinejoin="round" strokeLinecap="round" opacity="0.5" />
    {field.slots.map((i) => <ellipse key={i} cx={SLOTS[i][0]} cy={SLOTS[i][1] + 4} rx="26" ry="12" fill="var(--rule)" opacity="0.7" />)}
    {plan.map((p) => <image key={p.slot} href={towerIcon(p.type, p.branch)} x={SLOTS[p.slot][0] - 55} y={SLOTS[p.slot][1] - 82} width="110" height="110" />)}
  </svg>
)

function Plans({ ask }: Pick<PanelProps, 'ask'>) {
  const s = game.save
  const owned = sim.planSlots(s)
  const missing = sim.planMissing(s, sim.getMods(game))
  const boards = s.plans.map((p) => sim.planHere(s, p))
  const plan = boards[s.plan]
  const store = (last: boolean) => () => {
    const go = () => void sim.savePlan(game, s.plan, last)
    if (!plan.length) act(go)()
    else ask({ title: `¿Reemplazar el plano ${s.plan + 1}?`, body: `Tiene ${plan.length} torres guardadas y se pierden.`, yes: 'Reemplazar', onYes: go })
  }
  return (
    <>
      <H3>Planos</H3>
      <p className="mb-3 text-soft">
        {owned
          ? 'Un plano recuerda qué torre va en cada solar, con su especialización. El juego compra primero la más barata y cubre los huecos con arqueros. Cada plano guarda una defensa por mapa.'
          : 'Guarda tu defensa y el juego la vuelve a construir solo en cada ascensión. Requiere Planos, en el árbol.'}
      </p>
      <div className="grid grid-cols-3 gap-2">
        {Array.from({ length: PLAN_SLOTS }, (_, i) =>
          i < owned ? (
            <button
              key={i}
              aria-pressed={i === s.plan}
              onClick={act(() => (s.plan = i))}
              className={`key bg-card p-1 pb-2 text-base leading-tight ${i === s.plan ? 'ring-3 ring-gold' : ''}`}
            >
              <PlanMap plan={boards[i]} />
              <span className="mt-1.5 block">Plano {i + 1}</span>
              <span className="block text-sm font-medium text-soft">{boards[i].length ? `${boards[i].length} torres` : 'Vacío'}</span>
            </button>
          ) : (
            <div key={i} className="grid min-h-32 content-center justify-items-center gap-1 rounded-2xl border-2 border-dashed border-rule text-soft">
              <Icon name="lock" className="size-6" />Plano {i + 1}
            </div>
          ),
        )}
      </div>
      {owned > 0 && (
        <>
          {plan.length > 0 && (
            <p role="status" className="mt-3 font-bold">
              {missing.length ? <>Faltan {missing.length}. Sigue {TOWERS[missing[0].type].name}, <Cost value={fmt(missing[0].cost)} className="text-gold" /></> : 'Plano completo'}
            </p>
          )}
          <button className="btn mt-3 w-full" disabled={!s.towers.length} onClick={store(false)}>Guardar mi defensa actual</button>
          {sim.planHere(s, s.lastBoard).length > 0 && <button className="btn-line mt-2 w-full" onClick={store(true)}>Usar la de mi última ascensión</button>}
        </>
      )}
    </>
  )
}

function Skins() {
  const s = game.save
  return (
    <>
      <p className="mb-3 text-soft">Cada reinicio desbloquea una apariencia. Puedes combinar las torres de una con el mapa de otra.</p>
      <ul className="grid grid-cols-2 gap-2">
        {SKIN_IDS.map((id, need) => {
          const open = s.rebirths >= need
          return (
            <li key={id} className="tile flex flex-col overflow-hidden leading-tight">
              <div className="relative">
                <img src={skinPreview(id)} alt="" className={`aspect-video w-full object-cover ${open ? '' : 'brightness-60 saturate-60'}`} />
                {!open && (
                  <p className="absolute inset-0 grid content-center justify-items-center gap-1 font-extrabold [text-shadow:0_1px_3px_#000]">
                    <Icon name="lock" className="size-7" />Reinicio {need}
                  </p>
                )}
              </div>
              <div className="flex flex-1 flex-col p-2">
                <p className="text-lg leading-tight font-extrabold">{SKINS[id].name}</p>
                <p className="flex-1 text-sm text-soft">{SKINS[id].desc}</p>
                {open && (
                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    {([['towers', 'Torres'], ['map', 'Mapa']] as const).map(([part, label]) => {
                      const on = s.skins[part] === id
                      return (
                        <button key={part} aria-pressed={on} aria-label={`${label}: ${SKINS[id].name}`} onClick={act(() => (s.skins[part] = id))} className={`${on ? 'btn-gold' : 'btn-line'} min-h-11 px-1 py-1 text-base`}>
                          {label}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}

/** Last step before ascending: optionally take a rule that pays more fragments. */
function AscendModal({ close }: { close: () => void }) {
  const s = game.save
  const [rule, setRule] = useState<ChallengeId | null>(null)
  const [map, setMap] = useState(s.map)
  const [master, setMaster] = useState<MasterId>(s.master ?? 'gunner')
  const choices: { id: ChallengeId | null; name: string; desc: string; bonus?: number }[] = [
    { id: null, name: 'Sin desafío', desc: 'Una partida normal' },
    ...CHALLENGE_IDS.map((id) => ({ id, ...CHALLENGES[id] })),
  ]
  return (
    <Modal title="¿Reiniciar el tiempo?" onCancel={close}>
      <p className="leading-snug">Ganas <strong>{fmt(sim.prestigeGain(game))} fragmentos</strong> y empiezas sin torres.</p>
      <H3>Maestro</H3>
      <p className="leading-snug text-soft">Llega con dos torres gratis y te presta su hechizo toda la partida.</p>
      <div role="radiogroup" aria-label="Maestro" className="mt-3 grid gap-1.5">
        {MASTER_IDS.map((id) => {
          const { name, desc, starts, spell } = MASTERS[id]
          return (
            <label key={id} className={`tile flex cursor-pointer items-center gap-2 p-2 leading-tight has-focus-visible:outline-3 has-focus-visible:outline-gold ${id === master ? 'ring-3 ring-gold' : ''}`}>
              <input type="radio" name="master" className="sr-only" checked={id === master} onChange={() => setMaster(id)} />
              <span className="flex w-20 shrink-0 -space-x-6">{starts.map((t) => <img key={t} src={towerIcon(t)} alt={TOWERS[t].name} className="size-13 drop-shadow-[0_3px_3px_#0007]" />)}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-extrabold">{name}</span>
                <span className="block text-sm text-soft">{desc}.</span>
                <span className="mt-1 block text-sm"><strong className="inline-flex items-center gap-1 align-bottom"><Icon name={SPELL_LOOK[spell].icon} className="size-4" />{SPELLS[spell].name}.</strong> {SPELLS[spell].desc(sim.spellPower(s))}.</span>
              </span>
            </label>
          )
        })}
      </div>
      <H3>Mapa</H3>
      <div role="radiogroup" aria-label="Mapa" className="grid grid-cols-2 gap-2">
        {MAP_IDS.map((id) => (
          <label key={id} className={`tile flex cursor-pointer flex-col p-2 leading-tight has-focus-visible:outline-3 has-focus-visible:outline-gold ${id === map ? 'ring-3 ring-gold' : ''}`}>
            <input type="radio" name="map" className="sr-only" checked={id === map} onChange={() => setMap(id)} />
            <div className="px-5"><PlanMap plan={[]} field={FIELDS[id][0]} /></div>
            <span className="mt-1.5 font-extrabold">{MAPS[id].name}</span>
            <span className="text-sm text-soft">{MAPS[id].desc}{s.mapBest[id] ? `. Tu récord: ${s.mapBest[id]}` : ''}</span>
            <span className="mt-1 text-sm">{MAPS[id].rule}</span>
          </label>
        ))}
      </div>
      <H3>Desafío</H3>
      <p className="leading-snug text-soft">Dura toda la próxima partida y suma fragmentos cuando vuelvas a ascender.</p>
      <div role="radiogroup" aria-label="Desafío" className="mt-3 grid gap-1.5">
        {choices.map(({ id, name, desc, bonus }) => (
          <label key={name} className={`tile flex cursor-pointer items-center gap-3 px-3 py-2 leading-tight ${id === rule ? 'ring-3 ring-gold' : ''}`}>
            <input type="radio" name="challenge" className="size-5 shrink-0 accent-gold" checked={id === rule} onChange={() => setRule(id)} />
            <span className="min-w-0 flex-1">
              <span className="block font-extrabold">{name}</span>
              <span className="block text-sm text-soft">{desc}{id && s.trials[id] ? `. Tu récord: oleada ${s.trials[id]}` : ''}</span>
            </span>
            {bonus && <span className="font-display text-lg text-shard">+{Math.round(bonus * 100)}%</span>}
          </label>
        ))}
      </div>
      <div className="sticky -bottom-5 -mx-5 mt-3 -mb-5 grid grid-cols-2 gap-2 bg-panel p-5 pt-3">
        <button className="btn-line" onClick={close}>Cancelar</button>
        <button
          className="btn"
          onClick={act(() => {
            close()
            sim.prestige(game, rule, map, master)
            ui.view = noView()
          })}
        >
          Ascender
        </button>
      </div>
    </Modal>
  )
}

const ASTRAL_VIEWS = { tree: 'Árbol', auto: 'Auto', skins: 'Aspecto' }

function Seal({ ask }: Pick<PanelProps, 'ask'>) {
  const s = game.save
  const gain = sim.sealGain(s)
  return (
    <>
      <p className="text-soft">Ya viste un final. Ahora puedes romper el Sello: empiezas sin fragmentos ni árbol astral, a cambio de esquirlas que cambian las reglas y nunca se pierden.</p>
      <p className="my-2 text-lg">
        {gain ? <>Romperlo ahora da <strong>{fmt(gain)} {gain > 1 ? 'esquirlas' : 'esquirla'}</strong>.</> : `Junta o gasta ${SHARD_PRICE} fragmentos para ganar la primera esquirla.`}
        <span className="block text-base text-soft">Cuentan los fragmentos que tienes y los que gastaste en el árbol.</span>
      </p>
      <button
        className="btn min-h-14 w-full text-xl" disabled={!gain}
        onClick={() => ask({
          title: '¿Romper el Sello?', body: `Pierdes la partida en curso, los fragmentos y el árbol astral${s.seal.memory ? ', salvo las automatizaciones' : ''}. Conservas el pueblo, reliquias, maestría, equipo, bestiario, planos, apariencias e historia. No se puede deshacer.`,
          yes: 'Romper', onYes: () => sim.breakSeal(game),
        })}
      >
        Romper el Sello
      </button>
      <H3>Reglas nuevas</H3>
      <p className="mb-3">Tienes <strong>{fmt(s.shards)}</strong> {s.shards === 1 ? 'esquirla' : 'esquirlas'}.</p>
      <Tree nodes={SEAL} levels={s.seal} budget={s.shards} unit="esquirlas" buy={(id) => sim.buySeal(game, id)} />
    </>
  )
}

export function PrestigePanel({ ask }: PanelProps) {
  const s = game.save
  const [view, setView] = useState<keyof typeof ASTRAL_VIEWS | 'seal' | 'forge'>('tree')
  const [leaving, setLeaving] = useState(false)
  const gain = sim.prestigeGain(game)
  const autoWave = s.maxWaveEver >= AUTO_WAVE_AT
  const nextSkin = SKIN_IDS[s.rebirths + 1]
  return (
    <>
      <Tabs views={{ ...ASTRAL_VIEWS, ...(forgeOpen(s) && { forge: 'Taller' }), ...(sim.sealReady(s) && { seal: 'Sello' }) } as Record<typeof view, string>} view={view} set={setView} />
      {view === 'seal' && <Seal ask={ask} />}
      {view === 'forge' && <Workshop />}
      {view === 'skins' && <Skins />}
      {view === 'tree' && (
        <>
          <p className="text-soft">
            Vuelve al comienzo a cambio de Fragmentos Astrales. Pierdes oro, torres, cartas y Gremio. Conservas el pueblo, las reliquias, las decisiones, los planos y el árbol astral.
          </p>
          <p className="my-2 text-lg">
            {gain ? (
              <>Ascender ahora da <strong>{fmt(gain)} fragmentos</strong>{nextSkin && <> y la apariencia <strong>{SKINS[nextSkin].name}</strong></>}.</>
            ) : (
              <>Supera la oleada <strong>{PRESTIGE_WAVE}</strong> para ascender. Llevas {s.runMaxWave}.</>
            )}
          </p>
          <button
            className="btn min-h-14 w-full text-xl"
            disabled={!gain}
            onClick={() => setLeaving(true)}
          >
            Ascender
          </button>
          {leaving && <AscendModal close={() => setLeaving(false)} />}
          {s.challenge && (
            <div className="tile mt-3 flex items-center gap-3 p-3 leading-tight">
              <Icon name="flag" className="size-7 text-gold" />
              <p className="min-w-0 flex-1">
                <span className="block font-extrabold">{CHALLENGES[s.challenge].name}, +{Math.round(CHALLENGES[s.challenge].bonus * 100)}% de fragmentos</span>
                <span className="text-sm text-soft">{CHALLENGES[s.challenge].desc}</span>
              </p>
              <button
                className="btn-line px-3"
                onClick={() => ask({ title: '¿Abandonar el desafío?', body: 'La partida sigue igual, sin la regla y sin los fragmentos extra.', yes: 'Abandonar', onYes: () => sim.abandonChallenge(game) })}
              >
                Dejar
              </button>
            </div>
          )}
          <H3>Árbol astral</H3>
          <p className="mb-3">Tienes <strong>{fmt(s.fragments)}</strong> fragmentos.</p>
          <Tree nodes={ASTRAL} levels={s.astral} budget={s.fragments} unit="fragmentos" buy={(id) => sim.buyAstral(game, id)} />
        </>
      )}
      {view === 'auto' && (
        <>
          <Toggle
            label="Oleada automática"
            hint={autoWave ? 'Llama la siguiente apenas se despeja el camino' : `Se habilita al superar la oleada ${AUTO_WAVE_AT}`}
            disabled={!autoWave} on={s.auto.wave} set={(v) => (s.auto.wave = v)}
          />
          <Toggle
            label="Construcción automática"
            hint={s.astral.blueprint ? 'Compra las torres del plano elegido' : 'Requiere Planos'}
            disabled={!s.astral.blueprint} on={s.auto.build} set={(v) => (s.auto.build = v)}
          />
          <Toggle
            label="Mejora automática"
            hint={s.astral.architect ? 'Compra la mejora más barata y reserva la mitad del oro' : 'Requiere Arquitecto espectral'}
            disabled={!s.astral.architect} on={s.auto.upgrade} set={(v) => (s.auto.upgrade = v)}
          />
          <Toggle
            label="Gremio automático"
            hint={s.astral.steward ? 'Compra la mejora más barata del Gremio' : 'Requiere Mayordomo'}
            disabled={!s.astral.steward} on={s.auto.guild} set={(v) => (s.auto.guild = v)}
          />
          <Toggle
            label="Recolección automática"
            hint={s.astral.gleaner ? 'Abre cofres y atrapa meteoritos' : 'Requiere Espigador'}
            disabled={!s.astral.gleaner} on={s.auto.collect} set={(v) => (s.auto.collect = v)}
          />
          <Plans ask={ask} />
        </>
      )}
    </>
  )
}

// --- Stats and settings ---
export function StatsPanel({ ask }: PanelProps) {
  const s = game.save
  const [code, setCode] = useState('')
  const [note, setNote] = useState('')
  const audio = (patch: Partial<typeof s.audioPrefs>) => act(() => setAudioPrefs(Object.assign(s.audioPrefs, patch)))()
  const volume = (label: string, key: 'sfxVolume' | 'voVolume' | 'musicVolume') => (
    <label className="block">
      {label}
      <input type="range" min="0" max="1" step="0.05" className="block h-11 w-full accent-gold" value={s.audioPrefs[key]} onChange={(e) => audio({ [key]: +e.target.value })} />
    </label>
  )
  const onExport = async () => {
    const text = exportSave(s)
    setCode(text)
    try {
      await navigator.clipboard.writeText(text)
      setNote('Código copiado.')
    } catch {
      setNote('Copia el código del cuadro.')
    }
  }
  const onImport = () => {
    try {
      const next = importSave(code)
      ask({
        title: '¿Reemplazar la partida?',
        body: `La actual se pierde. La importada llegó a la oleada ${next.maxWaveEver} con ${next.prestige} ascensiones.`,
        yes: 'Importar',
        onYes: () => replaceSave(next),
      })
    } catch (e) {
      setNote(`No se pudo importar. ${(e as Error).message}.`)
    }
  }
  const onReset = () =>
    ask({
      title: '¿Borrar todo?',
      body: 'Se eliminan torres, árbol astral, reliquias, decisiones y finales. No se puede deshacer.',
      yes: 'Borrar partida',
      onYes: () => {
        replaceSave({ ...newSave(), audioPrefs: s.audioPrefs })
        sim.say(game, 'intro')
      },
    })
  return (
    <>
      <H3>Sonido</H3>
      <Toggle label="Silenciar todo" hint="Música, efectos y voces" on={s.audioPrefs.muted} set={(v) => audio({ muted: v })} />
      <div className="h-3" />
      {volume('Música', 'musicVolume')}
      {volume('Efectos', 'sfxVolume')}
      {volume('Voces', 'voVolume')}
      <Toggle label="Diálogos con voz" hint="Sin voz, los textos avanzan a ritmo de lectura" on={s.audioPrefs.voEnabled} set={(v) => audio({ voEnabled: v })} />
      {!s.daily && <>
      <H3>Partida</H3>
      <p className="mb-2 text-soft">Se guarda sola en este navegador. Exporta un código para llevarla a otro.</p>
      <button className="btn-line w-full" onClick={onExport}>Exportar</button>
      <label className="mt-3 block">
        Código de partida
        <textarea
          rows={3}
          spellCheck={false}
          className="mt-1 w-full rounded-xl bg-line/70/60 p-2 text-base break-all"
          value={code}
          onChange={(e) => {
            setCode(e.target.value)
            setNote('')
          }}
        />
      </label>
      <button className="btn-line w-full" disabled={!code.trim()} onClick={onImport}>Importar</button>
      <p role="status" className="mt-1 min-h-6 font-bold">{note}</p>
      <button className="btn w-full" onClick={onReset}>Borrar partida</button>
      </>}
      <H3>Estadísticas</H3>
      <Rows
        rows={[
          ['Oleada máxima', String(s.maxWaveEver)],
          ['Enemigos derrotados', fmt(s.stats.kills)],
          ['Jefes derrotados', fmt(s.stats.bosses)],
          ['Golpes críticos', fmt(s.stats.crits)],
          ['Sinergias', fmt(s.stats.synergies)],
          ['Oro ganado', fmt(s.stats.goldEarned)],
          ['Oro por segundo', fmt(s.goldRate)],
          ['Tesoros recogidos', fmt(s.stats.goldenClicks)],
          ['Hechizos lanzados', fmt(s.stats.spells)],
          ['Brechas', String(s.breaches)],
          ['Ascensiones', String(s.prestige)],
          ['Nueva Partida+', String(s.ngPlus)],
          ['Sellos rotos', String(s.breaks)],
          ['Tiempo de batalla', fmtTime(s.stats.playTime)],
        ]}
      />
    </>
  )
}
