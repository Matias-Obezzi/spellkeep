import type { Block } from '../game/content.ts'
import { fmt } from '../game/format.ts'
import { act, game, noView, ui } from '../game/loop.ts'
import * as sim from '../game/sim.ts'
import { WALL, turned, wallCost, type WallId } from '../game/walls.ts'
import { Cost, Icon } from './Icon.tsx'

const pct = (level: number) => `${Math.round(level * WALL.dmg * 100)}%`
const NAMES: Record<WallId, string> = { i: 'recta', o: 'cuadrada', t: 'en T', l: 'en L', j: 'en J', s: 'en S', z: 'en Z' }
const Piece = ({ id }: { id: WallId }) => {
  const cells = turned(id, 0)
  const [w, h] = [0, 1].map((k) => Math.max(...cells.map((c) => c[k])) + 1)
  return (
    <svg viewBox={`0 0 ${w * 10} ${h * 10}`} className="h-8 fill-gold" style={{ height: `${h * 0.95}rem` }} aria-hidden="true">
      {cells.map(([x, y]) => <rect key={`${x},${y}`} x={x * 10 + 0.5} y={y * 10 + 0.5} width="9" height="9" rx="2" />)}
    </svg>
  )
}

/** The pieces in hand, on the open field. */
export function WallHand() {
  const { map, daily, walls } = game.save
  if (map !== 'maze' || daily) return null
  return (
    <div className="mb-3">
      <p className="mb-2 leading-tight"><strong>Muros.</strong> <span className="text-sm text-soft">Cierran el paso y refuerzan a las torres de encima. Llega una pieza cada {WALL.every} oleadas.</span></p>
      <ul className="grid grid-cols-4 gap-2">
        {walls.hand.map((id, i) => (
          <li key={i} className="contents">
            <button className="key grid h-14 place-items-center bg-card" aria-label={`Poner la pieza ${NAMES[id]}`} onClick={act(() => (ui.view = { ...noView(), selected: ui.view.selected, wall: { piece: id, turns: 0 } }))}><Piece id={id} /></button>
          </li>
        ))}
        {Array.from({ length: WALL.hand - walls.hand.length }, (_, i) => <li key={`-${i}`} className="h-14 rounded-2xl border-2 border-dashed border-rule" />)}
      </ul>
    </div>
  )
}

/** The wall under the chosen plot. */
export function WallCard({ block }: { block: Block }) {
  const s = game.save
  const cost = wallCost(block.level)
  const full = s.walls.hand.length >= WALL.hand
  return (
    <div className="tile mb-3 p-3">
      <p className="leading-tight"><strong>Muro de nivel {block.level}.</strong> <span className="text-soft">Las torres de encima hacen {pct(block.level)} más de daño.</span></p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button className="btn-gold px-2 leading-tight" disabled={block.level >= WALL.max || s.gold < cost} onClick={act(() => sim.raiseWall(game, block))}>
          {block.level >= WALL.max ? 'Nivel máximo' : <><span className="block">Mejorar a {pct(block.level + 1)}</span><Cost value={fmt(cost)} className="font-bold" /></>}
        </button>
        <button className="btn-line px-2 leading-tight" disabled={full || s.challenge === 'keep'} onClick={act(() => sim.takeWall(game, block))}>
          {full ? 'Tu mano está llena' : 'Volver a la mano'}
        </button>
      </div>
    </div>
  )
}

const WHY = { out: 'Ahí no entra. Gírala o prueba al lado', busy: 'Ahí ya hay algo construido', shut: 'Taparía el único paso' }
/** What to do with the piece being placed, down by the thumb. */
export function WallHint({ onClose }: { onClose: () => void }) {
  const { wall, selected } = ui.view
  const spot = selected === null ? null : sim.spotFor(game.save, wall!.piece, wall!.turns, selected)
  return (
    <div className="pill min-h-11 min-w-0 animate-rise gap-1 py-0 pr-0 text-base wide:max-w-[calc(50vw-10rem)]">
      <span role="status" className="min-w-0 leading-tight">{!spot ? 'Toca dónde va el muro' : spot.no ? WHY[spot.no] : 'Así irían ahora'}</span>
      <button aria-label="Girar" className="-my-px grid size-11 shrink-0 place-items-center text-gold" onClick={act(() => wall!.turns++)}><Icon name="repeat" className="size-6" /></button>
      {spot && !spot.no && <button className="btn-gold min-h-9 px-3 text-base" onClick={() => {
        sim.placeWall(game, wall!.piece, wall!.turns, selected!)
        onClose()
      }}>Poner</button>}
      <button aria-label="Cancelar" className="-my-px grid size-11 shrink-0 place-items-center" onClick={onClose}><Icon name="close" className="size-4" /></button>
    </div>
  )
}
