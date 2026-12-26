import { TOWER_SCALE, drawEnemy, drawScene, drawTower, glow, wear } from './art.ts'
import { H, SLOTS, W, actOf, isNight, pointAt, type Field } from './content.ts'
import type { Fall } from './fall.ts'
import type { Enemy, Game } from './sim.ts'
import type { Save, Tower } from './state.ts'

/* The last seconds of the battle, kept all the time so they can be seen again when the wall falls. */
const LENGTH = 10
const EVERY = 0.1
/** Slow motion. */
export const REPLAY_RATE = 0.5
interface Frame {
  at: number
  lives: number
  /** The enemy itself tells who is who from one frame to the next; the copy is how it was. */
  enemies: { who: Enemy; was: Enemy }[]
}
export interface Replay {
  frames: Frame[]
  field: Field
  save: Pick<Save, 'wave' | 'map' | 'skins' | 'storyFlags'>
  towers: Tower[]
  aim: number[]
  /** The ones that got in. */
  guilty: Set<Enemy>
}
export type FallShown = Fall & { replay: Replay | null }

let frames: Frame[] = []
export function record(g: Game) {
  const at = g.save.stats.playTime
  const last = frames.at(-1)
  // Another run, or nobody around: nothing before this belongs to it.
  if (last && (at < last.at || at - last.at > 2)) frames = []
  else if (last && at - last.at < EVERY) return
  frames.push({ at, lives: g.save.lives, enemies: g.enemies.map((e) => ({ who: e, was: { ...e } })) })
  while (frames[0].at < at - LENGTH) frames.shift()
}
/** Takes what was recorded, right after the wall fell. */
export function takeReplay(g: Game, before: Tower[]): Replay | null {
  const taken = frames
  frames = []
  if (taken.length < 10) return null
  const { len } = g.field
  // Whoever was at the gate when it was last seen and is gone since got in. Leaving `was` alone keeps their last position.
  const seen = new Map(taken.flatMap((f) => f.enemies.map(({ who, was }) => [who, was] as const)))
  const guilty = new Set([...seen].filter(([, was]) => was.dist > len - 45).map(([who]) => who))
  return { frames: taken, field: g.field, save: { wave: g.save.wave, map: g.save.map, skins: { ...g.save.skins }, storyFlags: [...g.save.storyFlags] }, towers: before.map((t) => ({ ...t })), aim: [...g.aim], guilty }
}
export const lengthOfReplay = ({ frames }: Replay) => frames.at(-1)!.at - frames[0].at

/** Draws any moment of it on a canvas: the camera goes with the ones that got in. */
export function painter(cv: HTMLCanvasElement, { frames, field, save, towers, aim, guilty }: Replay) {
  const c = cv.getContext('2d')!
  /** Map units across the picture. */
  const VIEW = 380
  const k = cv.width / VIEW
  const tall = cv.height / k
  wear(save.skins.towers)
  const land = document.createElement('canvas')
  land.width = W * k
  land.height = (H - field.top) * k
  const b = land.getContext('2d')!
  b.setTransform(k, 0, 0, k, 0, -field.top * k)
  drawScene(b, { act: actOf(save.wave), skin: save.skins.map, field, flags: save.storyFlags, hurt: true, night: isNight(save) }, { x0: 0, y0: field.top, x1: W, y1: H })
  const [SW, UP, DOWN] = [56 * TOWER_SCALE, 100 * TOWER_SCALE, 28 * TOWER_SCALE]
  const stood = towers.map((t) => {
    const tower = document.createElement('canvas')
    tower.width = SW * 2 * k
    tower.height = (UP + DOWN) * k
    const x = tower.getContext('2d')!
    x.scale(k, k)
    x.translate(SW, UP)
    x.scale(TOWER_SCALE, TOWER_SCALE)
    drawTower(x, t.type, t.level, t.branch, aim[t.slot], t.slot)
    return { at: SLOTS[t.slot], tower }
  })
  const [endX, endY] = pointAt(field, field.len)
  return (time: number) => {
    const at = frames[0].at + time
    const i = Math.max(0, frames.findIndex((f) => f.at > at) - 1)
    const frame = at >= frames.at(-1)!.at ? frames.at(-1)! : frames[i]
    const next = frames[Math.min(frames.length - 1, frames.indexOf(frame) + 1)]
    const part = next === frame ? 0 : (at - frame.at) / (next.at - frame.at)
    const now = frame.enemies.map(({ who, was }) => {
      const then = next.enemies.find((n) => n.who === who)?.was ?? was
      return { who, e: { ...was, x: was.x + (then.x - was.x) * part, y: was.y + (then.y - was.y) * part } }
    })
    // Between the ones that got in and the gate, closer to the gate as the end comes.
    const lead = now.filter((x) => guilty.has(x.who)).sort((p, q) => q.e.dist - p.e.dist)[0]?.e
    const pull = Math.min(1, time / Math.max(1, frames.at(-1)!.at - frames[0].at))
    const [lookX, lookY] = lead ? [lead.x + (endX - lead.x) * pull * 0.6, lead.y + (endY - lead.y) * pull * 0.6] : [endX, endY]
    const x0 = Math.min(W - VIEW, Math.max(0, lookX - VIEW / 2))
    const y0 = Math.min(H - tall, Math.max(field.top, lookY - tall / 2))
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.drawImage(land, x0 * k, (y0 - field.top) * k, cv.width, cv.height, 0, 0, cv.width, cv.height)
    c.setTransform(k, 0, 0, k, -x0 * k, -y0 * k)
    c.lineCap = c.lineJoin = 'round'
    const things = [
      ...stood.map(({ at: [x, y], tower }) => ({ y, draw: () => c.drawImage(tower, x - SW, y - UP, SW * 2, UP + DOWN) })),
      ...now.map(({ who, e }) => ({ y: e.y, draw: () => {
        if (guilty.has(who)) {
          glow(c, '#ff3b3b', e.x, e.y - 4, 34, 0.7)
          c.strokeStyle = '#ff5a4a'
          c.lineWidth = 3
          c.beginPath()
          c.ellipse(e.x, e.y + 7, 19, 9, 0, 0, Math.PI * 2)
          c.stroke()
        }
        const [ax] = pointAt(field, e.dist, e.road)
        const [bx] = pointAt(field, Math.min(field.len, e.dist + 12), e.road)
        drawEnemy(c, e, at, bx < ax ? -1 : 1)
      } })),
    ]
    things.sort((p, q) => p.y - q.y).forEach((x) => x.draw())
    return Math.max(0, frame.lives)
  }
}
