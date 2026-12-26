import { useState } from 'react'
import { towerIcon } from '../game/art.ts'
import { unlockAudio } from '../game/audio.ts'
import { MAPS, TOWERS } from '../game/content.ts'
import { fmtTime } from '../game/format.ts'
import { act, career, dropRelay, enterRelay, game, keepRelay, leaveSide, signRelay, ui } from '../game/loop.ts'
import { LEG, canPass, legOf, parseRelay, type Leg } from '../game/relay.ts'
import { shotOf } from '../game/sim.ts'
import type { Save } from '../game/state.ts'
import { WhyItFell } from './Fall.tsx'
import { Icon } from './Icon.tsx'
import { Figures, Modal, Postcard, ShareButton } from './Modals.tsx'

const andList = (all: string[]) => (all.length > 1 ? `${all.slice(0, -1).join(', ')} y ${all.at(-1)}` : all[0])
const names = (legs: Leg[]) => [...new Set(legs.map((l) => l.name))]
const team = (legs: Leg[]) => andList(names(legs))
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** Who held the wall, and for how long. */
function Legs({ legs }: { legs: Leg[] }) {
  return (
    <ol className="my-3 grid grid-cols-1 gap-1.5">
      {legs.map((l, i) => (
        <li key={i} className="tile flex items-center gap-3 px-3 py-1.5 leading-tight">
          <span className="font-display text-xl text-gold">{i + 1}</span>
          <span className="min-w-0 flex-1 truncate font-extrabold">{l.name}<span className="block text-sm font-bold text-soft">{count(l.waves, 'oleada', 'oleadas')}, {count(l.kills, 'enemigo', 'enemigos')}</span></span>
          {l.top && <img src={towerIcon(l.top)} alt={`Su mejor torre: ${TOWERS[l.top].name}`} className="size-11 shrink-0" />}
        </li>
      ))}
    </ol>
  )
}
const Where = ({ s }: { s: Save }) => <>{MAPS[s.map].name}, oleada {s.wave}, muralla {s.lives}, {count(s.towers.length, 'torre', 'torres')}.</>

/** Someone opened the link of a relay. */
export function HandedModal() {
  const s = parseRelay(ui.handed)!
  const { legs, until } = s.relay!
  const later = act(() => {
    keepRelay()
    ui.dared = null
  })
  return (
    <Modal title={`${legs.at(-1)?.name ?? 'Un amigo'} te pasó la posta`} onCancel={later}>
      <p className="text-lg leading-snug">Te toca defender la muralla que vienen cuidando entre todos. Recibes sus torres, su mazo y su oro como quedaron.</p>
      <Legs legs={legs} />
      <p className="leading-snug text-soft"><Where s={s} /></p>
      <p className="tile my-4 px-3 py-3 text-center text-xl leading-tight font-extrabold">Aguanta hasta la oleada {until} y pásala</p>
      <button autoFocus className="btn-gold min-h-14 w-full text-xl" onClick={act(() => {
        unlockAudio()
        ui.dared = null
        enterRelay(ui.handed)
      })}>Tomar la posta</button>
      <button className="btn-line mt-2 w-full" onClick={later}>Ahora no</button>
    </Modal>
  )
}

/** Inside the career: the relay to play, the one to send again, or a new one. */
export function RelayCard() {
  const { in: mine, out } = game.save.baton
  const s = parseRelay(mine ?? out)
  return (
    <div className="tile mb-4 p-3">
      <div className="flex items-center gap-3">
        <Icon name="repeat" className="size-8 text-gold" />
        <p className="min-w-0 flex-1 text-lg leading-tight font-extrabold">La posta<span className="block text-sm font-bold text-soft">Una partida entre amigos</span></p>
        {!out && <button className="btn px-4" onClick={act(() => enterRelay())}>{mine ? 'Jugar' : 'Empezar'}</button>}
      </div>
      {s && s.relay!.legs.length > 0 && <p className="mt-2 leading-snug"><strong>{mine ? 'Te toca' : 'Ya la pasaste'}.</strong> <Where s={s} /></p>}
      {!s && <p className="mt-2 text-sm leading-snug text-soft">Juegas {LEG} oleadas y mandas el enlace. El siguiente sigue con tus torres, tu mazo y tu muralla. ¿Hasta dónde llegan juntos?</p>}
      {out && (
        <>
          <div className="mt-2"><ShareButton label="Enviarla otra vez" text={invite(s!.relay!.legs, s!.wave)} dare={`posta=${encodeURIComponent(out)}`} /></div>
          <button className="btn w-full" onClick={act(() => enterRelay(out))}>Seguir yo</button>
        </>
      )}
      {(mine || out) && <button className="btn-line mt-2 w-full" onClick={act(dropRelay)}>Descartar</button>}
    </div>
  )
}
const mates = (legs: Leg[]) => names(legs).filter((x) => x !== legs.at(-1)!.name)
const invite = (legs: Leg[], wave: number) =>
  `Te paso la posta en Spellkeep: ${mates(legs).length ? `con ${andList(mates(legs))} llegamos` : 'llegué'} a la oleada ${wave - 1}. Te toca aguantar ${LEG} más.`

/** What the run is about, while it lasts. */
export function RelayPanel() {
  const { legs, until } = game.save.relay!
  return (
    <>
      <p className="text-lg leading-snug">Aguanta hasta superar la oleada <strong>{until}</strong> y pasa la posta. Si la muralla cae, termina para todos.</p>
      <p className="mt-2 leading-snug text-soft">Quien siga recibe tus torres, tu mazo, tu oro y las mejoras del gremio como las dejes.</p>
      {legs.length > 0 && <Legs legs={legs} />}
    </>
  )
}

export function RelayOverModal() {
  const s = game.save
  const [name, setName] = useState(career()!.nick)
  const legs = [...s.relay!.legs, legOf(s, name)]
  const held = s.lives > 0
  if (held && canPass(s))
    return (
      <Modal title="¡Aguantaste! Pasa la posta">
        <p className="leading-snug">Dejas la muralla en {s.lives} y la oleada {s.wave} por delante.</p>
        <label className="mt-3 block font-extrabold">Tu nombre
          <input className="mt-1 min-h-11 w-full rounded-xl bg-line px-3 text-lg text-bone placeholder:text-soft" value={name} maxLength={10} autoComplete="nickname" placeholder="Para que sepan quién fuiste" onChange={(e) => {
            signRelay(e.target.value)
            setName(career()!.nick)
          }} />
        </label>
        <Legs legs={legs} />
        <ShareButton primary label="Pasar la posta" text={invite(legs, s.wave)} dare={`posta=${encodeURIComponent(career()!.baton.out!)}`} />
        <button className="btn w-full" onClick={act(() => enterRelay(career()!.baton.out!))}>Seguir yo {LEG} más</button>
        <button className="btn-line mt-2 w-full" onClick={act(leaveSide)}>Volver a mi partida</button>
        <p className="mt-2 text-center text-sm text-soft">Queda guardada en Crónica por si quieres enviarla después.</p>
      </Modal>
    )
  const wave = s.runMaxWave
  return (
    <Modal title={held ? 'Nadie la pudo derribar' : `Cayó en la oleada ${s.wave}`}>
      <p className="text-lg leading-snug">{mates(legs).length ? `${team(legs)} llegaron juntos a la oleada ${wave}.` : `Llegaste a la oleada ${wave}. La próxima vez, pásala a tiempo.`}</p>
      <WhyItFell />
      <Legs legs={legs} />
      <Figures rows={[['Tramos', String(legs.length)], ['Enemigos', String(legs.reduce((n, l) => n + l.kills, 0))], ['Tu tiempo', fmtTime(s.run.time)]]} />
      <Postcard
        shot={shotOf(s)} title={`Oleada ${wave}`} line={`La posta de ${team(legs)}`} figures={legs.slice(-4).map((l) => [l.name, `+${l.waves}`])}
        text={`Nuestra posta en Spellkeep llegó a la oleada ${wave}. ¿Armamos otra?`}
      />
      <button className="btn-gold mt-5 min-h-14 w-full text-xl" onClick={act(leaveSide)}>Volver a mi partida</button>
      <button className="btn mt-2 mb-2 w-full" onClick={act(() => enterRelay())}>Empezar otra posta</button>
    </Modal>
  )
}
