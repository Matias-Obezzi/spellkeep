import type { CSSProperties } from 'react'
import { enemyIcon } from '../game/art.ts'
import { unlockAudio } from '../game/audio.ts'
import { ENEMIES, MAPS, fieldOf, type EnemyId } from '../game/content.ts'
import { act, career, dropFoe, enterRaid, game, leaveSide, restartSide, ui } from '../game/loop.ts'
import { RAID_POWERS, RAID_POWER_IDS, ROUNDS, SQUADS, attack, canSend, canUse, costOf, fits, forHire, parseRaid, raidCode, usePower, type RaidPower } from '../game/raid.ts'
import { BASE_LIVES } from '../game/state.ts'
import { Icon, type IconName } from './Icon.tsx'
import { Modal, ShareButton } from './Modals.tsx'

const POWER_LOOK: Record<RaidPower, { icon: IconName; tint: string }> = {
  charge: { icon: 'wings', tint: 'from-[#ff8f6b] to-[#c22a4a]' },
  ward: { icon: 'guild', tint: 'from-[#ffe08a] to-[#d08a1c]' },
  hush: { icon: 'lock', tint: 'from-[#c3a6ff] to-[#5b3bbf]' },
}
const NOTES: Partial<Record<EnemyId, string>> = { golem: 'Lento y muy duro', knight: 'Mucha armadura', brute: 'Aguanta golpes', runner: 'Rápido', wolf: 'Muchos y rápidos', riftling: 'Muchos y rápidos', raider: 'Baratos', wraith: 'Rápido, con armadura', boss: 'Si llega, quita 10 de muralla' }
const noteOf = (id: EnemyId) => NOTES[id] ?? ENEMIES[id].note![0].toUpperCase() + ENEMIES[id].note!.slice(1)
/** One of its own mind: the boss of the wave everyone sees in a raid. */
const face = (id: EnemyId) => enemyIcon(id, 25)
const What = ({ code }: { code: string }) => {
  const s = parseRaid(code)!
  return <>Una defensa de {s.towers.length} torres en {MAPS[s.map].name}.</>
}

/** Someone opened a friend's link. */
export function InvadeModal() {
  const code = game.save.foe!
  const later = act(() => (ui.dared = null))
  return (
    <Modal title="Te dejaron la puerta abierta" onCancel={later}>
      <p className="text-lg leading-snug"><What code={code} /></p>
      <p className="my-3 leading-snug">Esta vez <strong>mandas a la horda</strong>. Tienes {ROUNDS} rondas para elegir a quién envías y en qué orden, y derribar su muralla.</p>
      <p className="leading-snug text-soft">No cambia nada de tu partida ni da premios.</p>
      <button autoFocus className="btn-gold mt-5 min-h-14 w-full text-xl" onClick={act(() => {
        unlockAudio()
        ui.dared = null
        enterRaid(code)
      })}>Invadir</button>
      <button className="btn-line mt-2 w-full" onClick={later}>Ahora no</button>
    </Modal>
  )
}

const INVITE = '¿Puedes con mi defensa en Spellkeep? Esta vez tú mandas a la horda.'
/** Inside the career: the defense received, and the way to send one's own. */
export function RaidCard() {
  const s = game.save
  if (!s.foe && !canSend(s)) return null
  return (
    <div className="tile mb-4 p-3">
      <div className="flex items-center gap-3">
        <Icon name="skull" className="size-8 text-gold" />
        <p className="min-w-0 flex-1 text-lg leading-tight font-extrabold">Invasiones<span className="block text-sm font-bold text-soft">Manda a la horda contra una defensa</span></p>
      </div>
      {s.foe && (
        <>
          <p className="mt-2 leading-snug"><strong>De un amigo.</strong> <What code={s.foe} /></p>
          <div className="mt-2 flex gap-2 *:flex-1">
            <button className="btn" onClick={act(() => enterRaid(s.foe!))}>Invadir</button>
            <button className="btn-line" onClick={act(dropFoe)}>Descartar</button>
          </div>
        </>
      )}
      {canSend(s) && (
        <>
          <p className="mt-3 mb-2 text-sm leading-snug text-soft">Manda tu defensa tal como está ahora, o ponla a prueba tú.</p>
          <ShareButton label="Retar a que la invadan" text={INVITE} dare={`invadir=${raidCode(s)}`} />
          <button className="btn-line w-full" onClick={act(() => enterRaid(raidCode(s)))}>Invadir la mía</button>
        </>
      )}
    </div>
  )
}

/** Hiring the horde. Squads leave in the order they are tapped. */
export function RaidPanel({ close }: { close: () => void }) {
  const r = game.save.raid!
  const roads = fieldOf(game.save).roads.length
  const left = r.points - costOf(r.army)
  const road = Math.min(ui.gate, roads - 1)
  if (game.fighting) return <p className="text-lg leading-snug">Tu horda está en camino. Usa tus poderes cuando la vanguardia lo necesite: cada uno sirve una vez por ronda.</p>
  return (
    <>
      <p className="leading-snug">Ronda <strong>{r.round} de {ROUNDS}</strong>. {r.round > 1 ? <>La anterior llegó <strong>{r.reach > 0.99 ? 'a la muralla' : `al ${Math.round(r.reach * 100)}% del camino`}</strong>. </> : 'Toca a quién quieres mandar. Salen en ese orden. '}<strong className="text-gold">Quedan {left} puntos.</strong></p>
      <h3 className="sr-only">Tu fila</h3>
      {r.army.length ? (
        <ol aria-label="Tocar para sacar" className="mt-3 flex min-h-12 flex-wrap gap-1.5">
          {r.army.map((x, i) => (
            <li key={i}>
              <button aria-label={`Sacar ${ENEMIES[x.type].name}`} onClick={act(() => r.army.splice(i, 1))} className="tile relative grid size-12 place-items-center">
                <img src={face(x.type)} alt="" className="size-10" />
                {roads > 1 && <span className="absolute -right-1 -bottom-1 rounded-md bg-line px-1 text-xs font-extrabold">{x.road ? 'Izq' : 'Der'}</span>}
              </button>
            </li>
          ))}
        </ol>
      ) : <p className="mt-3 flex min-h-12 items-center text-sm leading-tight text-soft">Tu fila está vacía. Los puntos que no gastes pasan a la ronda siguiente.</p>}
      {roads > 1 && (
        <div role="group" aria-label="Entrada" className="mt-3 flex gap-2 *:flex-1">
          {['Por la derecha', 'Por la izquierda'].map((name, i) => <button key={name} aria-pressed={road === i} className={road === i ? 'btn' : 'btn-line'} onClick={act(() => (ui.gate = i))}>{name}</button>)}
        </div>
      )}
      <ul className="mt-3 grid grid-cols-2 gap-2 min-[380px]:grid-cols-3 wide:grid-cols-2">
        {forHire(r.code).map((id) => {
          const { count, cost, max } = SQUADS[id]!
          return (
            <li key={id}>
              <button disabled={!fits(r.army, id, r.points)} onClick={act(() => r.army.push({ type: id, road }))} className="tile flex h-full w-full flex-col items-center px-1.5 pt-1 pb-2 text-center leading-tight disabled:opacity-50">
                <img src={face(id)} alt="" className="size-13" />
                <span className="text-sm font-extrabold">{ENEMIES[id].name}{count > 1 && ` ×${count}`}</span>
                <span className="mt-0.5 flex-1 text-xs text-soft">{noteOf(id)}{max && '. Uno por ronda'}</span>
                <span className="mt-1 font-display text-lg leading-none text-gold">{cost}<span className="sr-only"> puntos</span></span>
              </button>
            </li>
          )
        })}
      </ul>
      <button className="btn-gold mt-4 min-h-14 w-full text-xl" disabled={!r.army.length} onClick={act(() => {
        attack(game)
        close()
      })}>Atacar</button>
    </>
  )
}

export function RaidPowers() {
  return (
    <div className="flex gap-2 tall:absolute tall:right-2 tall:bottom-full tall:flex-col">
      {RAID_POWER_IDS.map((id) => {
        const { icon, tint } = POWER_LOOK[id]
        const spent = game.save.raid!.used.includes(id)
        return (
          <button key={id} disabled={!canUse(game, id) || ui.paused} aria-label={`${RAID_POWERS[id].name}. ${RAID_POWERS[id].desc}${spent ? '. Ya lo usaste' : ''}`} onClick={act(() => usePower(game, id))}
            className={`grid size-12 place-items-center rounded-full border-3 border-white/80 bg-linear-160 text-white shadow-[0_3px_10px_#0008] transition-transform enabled:active:scale-92 disabled:opacity-70 ${spent ? 'from-card to-line' : tint}`}>
            <Icon name={icon} className="size-7 drop-shadow-[0_2px_2px_#0006]" />
          </button>
        )
      })}
    </div>
  )
}
/** The seal of the dock, for the other side. */
export function AttackButton({ onHire }: { onHire: () => void }) {
  const r = game.save.raid!
  const ready = r.army.length > 0 && !game.fighting
  const marching = game.queue.length + game.enemies.length
  return (
    <button disabled={game.fighting || ui.paused} onClick={ready ? act(() => attack(game)) : onHire} style={{ '--left': `${(r.round / ROUNDS) * 360}deg` } as CSSProperties}
      className={`group relative -mt-10 mb-1 grid size-22 place-items-center justify-self-center rounded-full bg-[conic-gradient(var(--color-gold)_var(--left),var(--line)_0)] shadow-[0_6px_20px_#0009] transition-transform enabled:active:scale-95 wide:my-3 wide:size-18 wide:self-center ${ready ? 'animate-beckon' : ''}`}>
      <span className="absolute inset-1.5 grid content-center justify-items-center gap-0.5 rounded-full bg-linear-150 from-accent-2 to-accent text-on-accent shadow-[inset_0_2px_0_#ffffff70,inset_0_-5px_10px_#0000003d] group-disabled:from-card group-disabled:to-panel group-disabled:text-soft">
        {game.fighting ? <><span className="font-display text-3xl leading-none">{marching}</span><span className="text-xs leading-none font-bold">en pie</span></> : <><Icon name={ready ? 'damage' : 'skull'} className="size-7" /><span className="text-xs leading-none font-bold">{ready ? 'Atacar' : 'Elegir'}</span></>}
      </span>
    </button>
  )
}

export function RaidOverModal() {
  const { raid, lives, map } = game.save
  const won = lives <= 0
  const own = career()
  const fell = BASE_LIVES - Math.max(0, lives)
  return (
    <Modal title={won ? '¡La muralla cayó!' : 'La muralla resistió'}>
      <p className="mb-3 text-lg leading-snug">{won ? `Tomaste ${MAPS[map].name} en ${raid!.round} ${raid!.round > 1 ? 'rondas' : 'ronda'}.` : fell ? `Le quitaste ${fell} de ${BASE_LIVES} de muralla.` : `Tu último ataque llegó al ${Math.round(raid!.reach * 100)}% del camino.`}</p>
      {!won && <p className="leading-snug text-soft">Prueba otro orden: los que aguantan golpes delante y los que curan en el medio. El Apagón rinde más frente a la fila más fuerte.</p>}
      <button className="btn-gold mt-5 min-h-14 w-full text-xl" onClick={act(() => restartSide())}>Invadir otra vez</button>
      <button className="btn mt-2 mb-2 w-full" onClick={act(leaveSide)}>Ir a mi partida</button>
      <ShareButton label="Contarle cómo te fue" text={won ? `Derribé tu muralla de Spellkeep en ${raid!.round} ${raid!.round > 1 ? 'rondas' : 'ronda'}.${own && canSend(own) ? ' Ahora prueba con la mía.' : ''}` : `Tu defensa de Spellkeep resistió mi invasión.${own && canSend(own) ? ' A ver si puedes con la mía.' : ''}`} dare={own && canSend(own) ? `invadir=${raidCode(own)}` : undefined} />
    </Modal>
  )
}
