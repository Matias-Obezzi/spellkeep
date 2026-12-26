import { useState } from 'react'
import { designIcon } from '../game/art.ts'
import { TOWERS } from '../game/content.ts'
import { AMMO_IDS, BASE_IDS, CORE_IDS, DEFAULT, attackOf, buyPiece, canRedesign, design, hasPiece, pieceCost, pieceOf, type Design, type PieceId } from '../game/forge.ts'
import { fmt } from '../game/format.ts'
import { act, game } from '../game/loop.ts'
import { cleanName } from '../game/relay.ts'
import { Icon } from './Icon.tsx'
import { KIND, ELEMENT, traits } from './Panels.tsx'

const SLOTS = [['base', 'Base', 'cómo dispara', BASE_IDS], ['ammo', 'Munición', 'qué lanza', AMMO_IDS], ['core', 'Núcleo', 'qué la hace especial', CORE_IDS]] as const

/** Puts a tower together out of three pieces. */
export function Workshop() {
  const s = game.save
  const [d, setD] = useState<Design>(s.forge.design ?? DEFAULT)
  const free = canRedesign(s)
  const a = attackOf(d)
  const cost = pieceCost(s)
  const ready = [d.base, d.ammo, d.core].every((id) => hasPiece(s, id))
  const same = !!s.forge.design && JSON.stringify(s.forge.design) === JSON.stringify({ ...d, name: d.name.trim() })
  const special = traits(a)
  const pick = (k: 'base' | 'ammo' | 'core', id: PieceId) => () => setD({ ...d, [k]: id })
  return (
    <>
      <p className="text-soft">Arma una torre propia con tres piezas. Aparece en Construir desde la oleada {TOWERS.custom.unlockWave} y es tuya para siempre.</p>
      <div className="tile sticky top-0 z-10 my-3 flex items-center gap-3 bg-card p-2 shadow-[0_8px_16px_-6px_#000a]">
        <img src={designIcon(d)} alt="" className="size-24 shrink-0 drop-shadow-[0_3px_3px_#0007]" />
        <div className="min-w-0 flex-1">
          <label className="block text-sm font-bold text-soft">Nombre
            <input className="mt-0.5 min-h-11 w-full rounded-xl bg-line px-3 text-lg font-extrabold text-bone" value={d.name} maxLength={14} onChange={(e) => setD({ ...d, name: cleanName(e.target.value, 14) })} />
          </label>
          <p className="mt-2 text-sm leading-snug"><strong>Daño {fmt(a.dmg)}, {a.rate.toFixed(1)} por segundo, rango {Math.round(a.range)}.</strong> {KIND[a.kind]}, {ELEMENT[a.element]}{special && `. ${special[0].toUpperCase()}${special.slice(1)}`}.</p>
        </div>
      </div>
      {!free && <p className="mb-2 leading-snug">Tienes una construida. Para cambiarla, vende las que haya o espera a la próxima ascensión.</p>}
      <button className="btn-gold min-h-14 w-full text-xl" disabled={!free || !ready || same} onClick={act(() => {
        if (design(s, d)) setD(s.forge.design!)
      })}>{!ready ? 'Te falta una pieza' : same ? 'Es la que usas' : s.forge.design ? 'Cambiar mi torre' : 'Construir este diseño'}</button>
      <p className="mt-4">Tienes <strong>{fmt(s.fragments)}</strong> fragmentos. Cada pieza nueva cuesta uno más que la anterior.</p>
      {SLOTS.map(([k, title, what, ids]) => (
        <section key={k} aria-label={title}>
          <h3 className="mt-4 mb-2 font-display text-xl leading-none">{title}<span className="font-sans text-sm font-bold text-soft">, {what}</span></h3>
          <div className="grid grid-cols-2 gap-2">
            {(ids as readonly PieceId[]).map((id) => {
              const { name, desc } = pieceOf(id)
              const mine = hasPiece(s, id)
              const on = d[k] === id
              return (
                <div key={id} className={`tile flex flex-col overflow-hidden ${on ? 'ring-3 ring-gold' : ''}`}>
                  <button aria-pressed={on} className="flex flex-1 flex-col p-2.5 text-left leading-tight" onClick={pick(k, id)}>
                    <span className="flex w-full items-center gap-1.5 font-extrabold"><span className="min-w-0 flex-1">{name}</span>{!mine && <Icon name="lock" className="size-4 text-soft" />}</span>
                    <span className="mt-0.5 text-sm text-soft">{desc}</span>
                  </button>
                  {!mine && on && <button className="btn m-1.5 mt-0 min-h-11" disabled={s.fragments < cost} onClick={act(() => buyPiece(s, id))}>Comprar: {cost}</button>}
                </div>
              )
            })}
          </div>
        </section>
      ))}
    </>
  )
}
