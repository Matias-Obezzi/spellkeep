import { useState } from 'react'
import { DOCTRINE_LABELS, endingChecks, endingReady, narrative, type DoctrineKey } from '../data/narrative.ts'
import { towerIcon } from '../game/art.ts'
import { setAudioPrefs } from '../game/audio.ts'
import {
  ASTRAL, AUTO_WAVE_AT, BRANCH_LEVEL, GUILD, PRESTIGE_WAVE, RELICS, TOWERS, TOWER_IDS, actOf, nodeCost, type Attack, type Node,
} from '../game/content.ts'
import { fmt, fmtTime } from '../game/format.ts'
import { act, game, replaceSave, ui } from '../game/loop.ts'
import * as sim from '../game/sim.ts'
import { exportSave, importSave, newSave, type Tower } from '../game/state.ts'
import type { Ask } from './Modals.tsx'

type AskFn = (a: Ask) => void
const H3 = ({ children }: { children: string }) => <h3 className="mt-5 mb-2 font-display text-lg leading-tight first:mt-0">{children}</h3>
const Rows = ({ rows, className = '' }: { rows: [string, string][]; className?: string }) => (
  <dl className={className}>
    {rows.map(([k, v]) => (
      <div key={k} className="flex justify-between gap-2 border-b border-rule py-1">
        <dt className="text-soft">{k}</dt>
        <dd className="text-right font-bold">{v}</dd>
      </div>
    ))}
  </dl>
)

const KIND: Record<Attack['kind'], string> = { shot: 'Proyectil', lob: 'Área', beam: 'Haz', chain: 'Cadena', aura: 'Aura' }
const ELEMENT: Record<Attack['element'], string> = { phys: 'físico', fire: 'fuego', ice: 'hielo', bolt: 'rayo', arcane: 'arcano' }
function traits(a: Attack) {
  const pct = (v: number) => `${Math.round(v * 100)}%`
  return [
    a.element === 'arcane' ? 'ignora armadura' : a.pierce && `perfora ${pct(a.pierce)}`,
    a.slow && `frena ${pct(a.slow)}`,
    a.bleed && 'sangrado',
    a.burn && 'quemadura',
    a.jumps && `${a.jumps} saltos`,
    a.targets > 1 && `${a.targets} objetivos`,
    a.crit > 0.05 && `crítico ${pct(a.crit)}`,
  ].filter(Boolean).join(', ')
}

// --- Build ---
export function BuildPanel({ ask }: { ask: AskFn }) {
  const { selected } = ui.view
  const tower = selected === null ? undefined : sim.towerAt(game.save, selected)
  return tower ? <TowerCard t={tower} ask={ask} /> : <Shop />
}

function Shop() {
  const s = game.save
  const m = sim.getMods(game)
  const { selected, placing } = ui.view
  const next = TOWER_IDS.find((id) => !sim.isUnlocked(s, id))
  return (
    <>
      <p className="mb-3 text-soft">
        {placing
          ? `Elige un solar libre para ${TOWERS[placing].name}.`
          : selected === null
            ? 'Elige una torre y luego un solar, o al revés.'
            : 'Solar elegido. ¿Qué construimos?'}
      </p>
      <ul className="grid gap-2">
        {TOWER_IDS.filter((id) => sim.isUnlocked(s, id)).map((id) => {
          const def = TOWERS[id]
          const cost = sim.buildCost(s, id, m)
          const on = placing === id
          return (
            <li key={id}>
              <button
                aria-pressed={on}
                disabled={s.gold < cost && !on}
                onClick={act(() => {
                  if (selected !== null) sim.build(game, selected, id)
                  else ui.view.placing = on ? null : id
                })}
                className={`flex w-full items-center gap-3 rounded-lg border-2 bg-card p-2 text-left transition-colors enabled:hover:border-accent disabled:opacity-55 ${on ? 'border-accent' : 'border-rule'}`}
              >
                <img src={towerIcon(id)} alt="" className="size-14 shrink-0" />
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="flex justify-between gap-2 font-bold">
                    <span className="text-lg">{def.name}</span>
                    <span className="whitespace-nowrap">{fmt(cost)} oro</span>
                  </span>
                  <span className="text-soft">{def.desc}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {next && (
        <p className="mt-3 text-soft">
          Próximo plano: <strong className="text-ink">{TOWERS[next].name}</strong>, en la oleada {TOWERS[next].unlockWave}.
        </p>
      )}
    </>
  )
}

function TowerCard({ t, ask }: { t: Tower; ask: AskFn }) {
  const s = game.save
  const m = sim.getMods(game)
  const def = TOWERS[t.type]
  const branch = t.branch === null ? null : def.branches[t.branch]
  const a = sim.towerStats(t, m)
  const mut = sim.mutationPlan(s, t, m)
  return (
    <>
      <div className="flex items-center gap-3">
        <img src={towerIcon(t.type, t.branch)} alt="" className="size-20 shrink-0 rounded-lg border-2 border-rule bg-card" />
        <div className="min-w-0 flex-1 leading-tight">
          <h3 className="font-display text-xl">{(branch ?? def).name}</h3>
          <p className="text-soft">Nivel {t.level}. {(branch ?? def).desc}</p>
        </div>
      </div>
      <Rows
        className="mt-3 grid grid-cols-2 gap-x-4"
        rows={[['Daño', fmt(a.dmg)], ['Golpes/s', a.rate.toFixed(2)], ['Rango', String(Math.round(a.range))], [KIND[a.kind], ELEMENT[a.element]]]}
      />
      {traits(a) && <p className="mt-1 text-soft first-letter:uppercase">{traits(a)}.</p>}

      <H3>Mejorar</H3>
      <div className="grid grid-cols-3 gap-2">
        {[1, 10, Infinity].map((n) => {
          const p = sim.upgradePlan(t, m, n, s.gold)
          return (
            <button key={n} className="btn leading-tight" disabled={s.gold < p.cost} onClick={act(() => sim.upgrade(game, t.slot, n))}>
              <span className="block">{n === Infinity ? `Máx. +${p.levels}` : `+${p.levels}`}</span>
              <span className="block text-sm font-medium">{fmt(p.cost)} oro</span>
            </button>
          )
        })}
      </div>
      <p className="mt-1 text-sm text-soft">Cada 10 niveles el daño salta ×1.6. Próximo salto: nivel {t.level + 10 - (t.level % 10)}.</p>

      {!branch && (
        <>
          <H3>Especialización</H3>
          <p className="mb-2 text-soft">{t.level < BRANCH_LEVEL ? `Se elige al nivel ${BRANCH_LEVEL}` : 'Elige una'}. Es definitiva.</p>
          <div className="grid gap-2">
            {def.branches.map((b, i) => (
              <button
                key={b.id}
                disabled={t.level < BRANCH_LEVEL}
                onClick={act(() => sim.chooseBranch(game, t.slot, i as 0 | 1))}
                className="rounded-lg border-2 border-rule bg-card p-2 text-left leading-tight transition-colors enabled:hover:border-accent disabled:opacity-55"
              >
                <span className="block text-lg font-bold">{b.name}</span>
                <span className="text-soft">{b.desc}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {mut && (
        <>
          <H3>Mutación arcana</H3>
          <button
            className="flex w-full items-center gap-3 rounded-lg border-2 border-accent bg-card p-2 text-left leading-tight disabled:opacity-55"
            disabled={s.gold < mut.pays}
            onClick={act(() => sim.mutate(game, t.slot))}
          >
            <img src={towerIcon(mut.to)} alt="" className="size-14 shrink-0" />
            <span>
              <span className="block text-lg font-bold">{TOWERS[mut.to].name}, nivel {mut.level}</span>
              <span className="text-soft">
                Reinvierte el 125% de lo gastado. {mut.pays ? `Pagas ${fmt(mut.pays)} de oro.` : 'Sin costo extra.'} Pierde la especialización.
              </span>
            </span>
          </button>
        </>
      )}
      <div className="mt-5 flex justify-between gap-2">
        <button className="btn-line" onClick={act(() => (ui.view.selected = null))}>Volver</button>
        <button
          className="btn-line"
          onClick={() =>
            ask({
              title: `¿Vender ${def.name}?`,
              body: `Recuperas ${fmt(sim.sellValue(t))} de oro, el 70% de lo invertido.`,
              yes: 'Vender',
              onYes: () => void sim.sell(game, t.slot),
            })
          }
        >
          Vender
        </button>
      </div>
    </>
  )
}

// --- Trees (guild and astral) ---
function Tree<Id extends string>({ nodes, levels, budget, unit, buy }: {
  nodes: Node<Id>[]
  levels: Partial<Record<Id, number>>
  budget: number
  unit: string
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
              <div className={`flex items-center gap-2 rounded-lg border border-rule bg-card p-2 leading-tight ${locked ? 'opacity-60' : ''}`}>
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{n.name}{n.max > 1 && <span className="font-medium text-soft"> {level}/{n.max}</span>}</p>
                  <p className="text-soft">{locked ? `Requiere ${nodes.find((x) => x.id === n.needs![0])!.name} ${n.needs![1]}` : n.desc}</p>
                </div>
                <button aria-label={`Mejorar ${n.name}`} className="btn shrink-0" disabled={locked || maxed || budget < cost} onClick={act(() => buy(n.id))}>
                  {maxed ? 'Listo' : `${fmt(cost)} ${unit}`}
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

export function GuildPanel() {
  const s = game.save
  return (
    <>
      <H3>Árbol del Gremio</H3>
      <p className="mb-3 text-soft">Mejora todas las torres. Se reinicia al ascender.</p>
      <Tree nodes={GUILD} levels={s.guild} budget={s.gold} unit="oro" buy={(id) => sim.buyGuild(game, id)} />
      <H3>Reliquias</H3>
      <p className="mb-2 text-soft">Salen del cofre de cada jefe. Son permanentes y suben de nivel al repetirse.</p>
      <ul className="grid gap-1">
        {RELICS.map((r) => {
          const l = s.relics[r.id]
          return (
            <li key={r.id} className={`flex justify-between gap-2 border-b border-rule py-1 ${l ? '' : 'opacity-55'}`}>
              {l ? <span><strong>{r.name}</strong> <span className="text-soft">{r.desc} por nivel</span></span> : <span>Sin descubrir</span>}
              {l && <span className="font-bold whitespace-nowrap">Nv. {l}</span>}
            </li>
          )
        })}
      </ul>
    </>
  )
}

// --- Chronicle ---
const ACTS = [
  ['Acto I: Acero', 'Una guerra de frontera, con piedra, madera y buena puntería.'],
  ['Acto II: Pólvora y alquimia', 'La brecha corrompe el suelo. El hierro solo ya no alcanza.'],
  ['Acto III: Arcano y ascensión', 'La magia vuelve desde las ruinas y las torres cambian de forma.'],
]

export function ChroniclePanel({ ask }: { ask: AskFn }) {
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
              <div className="relative mt-1 h-2 rounded-full bg-rule">
                <div
                  className="absolute top-1/2 size-4 -translate-1/2 rounded-full border-2 border-panel bg-accent transition-[left]"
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
            <li key={d.id} className="border-b border-rule py-1">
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
            <li key={e.id} className={`rounded-lg border-2 bg-card p-2 ${ready && !seen ? 'border-accent' : 'border-rule'}`}>
              <p className="font-bold">{seen || ready ? e.title : `Final ${i + 1}, sin descubrir`}</p>
              {!seen && (
                <ul className="my-1 text-soft">
                  {endingChecks(e, s).map((c) => <li key={c.label} className={c.ok ? 'text-good' : ''}>{c.ok ? '✓' : '○'} {c.label}</li>)}
                </ul>
              )}
              {seen ? (
                <button className="btn-line mt-1" onClick={act(() => sim.conclude(game, e.id))}>Releer epílogo</button>
              ) : (
                ready && (
                  <button
                    className="btn mt-1"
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
    <label className={`flex items-center justify-between gap-3 border-b border-rule py-2 leading-tight ${disabled ? 'opacity-60' : 'cursor-pointer'}`}>
      <span>
        <span className="block font-bold">{label}</span>
        <span className="text-soft">{hint}</span>
      </span>
      <input type="checkbox" className="size-6 shrink-0 accent-accent" checked={on && !disabled} disabled={disabled} onChange={(e) => act(() => set(e.target.checked))()} />
    </label>
  )
}
export function PrestigePanel({ ask }: { ask: AskFn }) {
  const s = game.save
  const gain = sim.prestigeGain(game)
  const autoWave = s.maxWaveEver >= AUTO_WAVE_AT
  return (
    <>
      <H3>Ascensión</H3>
      <p className="text-soft">
        Vuelve a la oleada 1 a cambio de Fragmentos Astrales. Pierdes oro, torres y Gremio. Conservas reliquias, decisiones y árbol astral.
      </p>
      <p className="my-2 text-lg">
        {gain ? (
          <>Ascender ahora da <strong>{fmt(gain)} fragmentos</strong>.</>
        ) : (
          <>Supera la oleada <strong>{PRESTIGE_WAVE}</strong> para ascender. Llevas {s.runMaxWave}.</>
        )}
      </p>
      <button
        className="btn w-full"
        disabled={!gain}
        onClick={() =>
          ask({
            title: '¿Reiniciar el tiempo?',
            body: `Ganas ${fmt(gain)} fragmentos y vuelves a la oleada 1, sin torres.`,
            yes: 'Ascender',
            onYes: () => {
              sim.prestige(game)
              ui.view = { selected: null, placing: null, hover: null }
            },
          })
        }
      >
        Ascender
      </button>
      <H3>Árbol astral</H3>
      <p className="mb-3">Tienes <strong>{fmt(s.fragments)}</strong> fragmentos (✦).</p>
      <Tree nodes={ASTRAL} levels={s.astral} budget={s.fragments} unit="✦" buy={(id) => sim.buyAstral(game, id)} />
      <H3>Automatización</H3>
      <Toggle
        label="Oleada automática"
        hint={autoWave ? 'Llama la siguiente apenas se despeja el camino' : `Se habilita al superar la oleada ${AUTO_WAVE_AT}`}
        disabled={!autoWave} on={s.auto.wave} set={(v) => (s.auto.wave = v)}
      />
      <Toggle
        label="Mejora automática"
        hint={s.astral.architect ? 'Compra la mejora más barata y reserva la mitad del oro' : 'Requiere Arquitecto espectral'}
        disabled={!s.astral.architect} on={s.auto.upgrade} set={(v) => (s.auto.upgrade = v)}
      />
      <Toggle
        label="Recolección automática"
        hint={s.astral.gleaner ? 'Abre cofres y atrapa meteoritos' : 'Requiere Espigador'}
        disabled={!s.astral.gleaner} on={s.auto.collect} set={(v) => (s.auto.collect = v)}
      />
    </>
  )
}

// --- Stats and settings ---
export function StatsPanel({ ask }: { ask: AskFn }) {
  const s = game.save
  const [code, setCode] = useState('')
  const [note, setNote] = useState('')
  const audio = (patch: Partial<typeof s.audioPrefs>) => act(() => setAudioPrefs(Object.assign(s.audioPrefs, patch)))()
  const volume = (label: string, key: 'sfxVolume' | 'voVolume') => (
    <label className="block">
      {label}
      <input type="range" min="0" max="1" step="0.05" className="block h-8 w-full accent-accent" value={s.audioPrefs[key]} onChange={(e) => audio({ [key]: +e.target.value })} />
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
          ['Brechas', String(s.breaches)],
          ['Ascensiones', String(s.prestige)],
          ['Nueva Partida+', String(s.ngPlus)],
          ['Tiempo de batalla', fmtTime(s.stats.playTime)],
        ]}
      />
      <H3>Sonido</H3>
      {volume('Efectos', 'sfxVolume')}
      {volume('Voces', 'voVolume')}
      <Toggle label="Diálogos con voz" hint="Sin voz, los textos avanzan a ritmo de lectura" on={s.audioPrefs.voEnabled} set={(v) => audio({ voEnabled: v })} />
      <H3>Partida</H3>
      <p className="mb-2 text-soft">Se guarda sola en este navegador. Exporta un código para llevarla a otro.</p>
      <button className="btn-line w-full" onClick={onExport}>Exportar</button>
      <label className="mt-3 block">
        Código de partida
        <textarea
          rows={3}
          spellCheck={false}
          className="mt-1 w-full rounded-md border border-rule bg-card p-2 text-sm break-all"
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
    </>
  )
}
