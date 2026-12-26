import { FIELDS, SLOTS, inMaze, waveGold, withWalls, type Block } from './content.ts'
import { STEP } from './maze.ts'
import type { Save } from './state.ts'

/*
 * Walls of the open field: pieces of four plots that close the way like a tower does, and hold towers on top, which
 * hit harder the better the wall is. A new piece comes every few waves; the ones in place go back to the hand.
 */
const SHAPES = {
  i: [[0, 0], [1, 0], [2, 0], [3, 0]],
  o: [[0, 0], [1, 0], [0, 1], [1, 1]],
  t: [[0, 0], [1, 0], [2, 0], [1, 1]],
  l: [[0, 0], [1, 0], [2, 0], [2, 1]],
  j: [[0, 0], [1, 0], [2, 0], [0, 1]],
  s: [[1, 0], [2, 0], [0, 1], [1, 1]],
  z: [[0, 0], [1, 0], [1, 1], [2, 1]],
} satisfies Record<string, [number, number][]>
export type WallId = keyof typeof SHAPES
export const WALL_IDS = Object.keys(SHAPES) as WallId[]
export const WALL = {
  start: 3,
  hand: 4,
  /** Waves between pieces. */
  every: 3,
  max: 5,
  /** Damage of the towers on top, per level. */
  dmg: 0.1,
}
export interface Walls {
  hand: WallId[]
  built: Block[]
}
export const noWalls = (): Walls => ({ hand: [], built: [] })
export const dealPiece = (rng: () => number) => WALL_IDS[Math.floor(rng() * WALL_IDS.length)]
/** The steps of a piece after so many quarter turns, from its top left corner. */
export function turned(piece: WallId, turns: number): [number, number][] {
  let cells: [number, number][] = SHAPES[piece]
  for (let i = 0; i < turns % 4; i++) cells = cells.map(([x, y]) => [-y, x])
  const [left, top] = [0, 1].map((k) => Math.min(...cells.map((c) => c[k])))
  return cells.map(([x, y]) => [x - left, y - top])
}
const shapeOf = (cells: number[][]) => {
  const [left, top] = [0, 1].map((k) => Math.min(...cells.map((c) => c[k])))
  return cells.map(([x, y]) => `${x - left},${y - top}`).sort().join(' ')
}
const PIECE_OF = new Map(WALL_IDS.flatMap((id) => [0, 1, 2, 3].map((n) => [shapeOf(turned(id, n)), id] as const)))
/** The piece that covers those plots. Only a tampered save has others. */
export const pieceOf = (cells: number[]) => PIECE_OF.get(shapeOf(cells.map((i) => SLOTS[i].map((v) => Math.round((v - 35) / STEP))))) ?? 'i'
export const wallAt = (s: Pick<Save, 'walls'>, slot: number) => s.walls.built.find((b) => b.cells.includes(slot))
export const footing = (s: Pick<Save, 'walls'>, slot: number) => (wallAt(s, slot)?.level ?? 0) * WALL.dmg
/** Gold to bring a wall of this level to the next one. */
export const wallCost = (level: number) => Math.ceil(waveGold(level * 10) * 2)
/** What was paid for it. */
export const wallSpent = (level: number) => Array.from({ length: level - 1 }, (_, i) => wallCost(i + 1)).reduce((a, b) => a + b, 0)

export interface Spot {
  cells: number[]
  /** Why it can not go there. */
  no: 'out' | 'busy' | 'shut' | null
}
const AT = new Map(FIELDS.maze.at(-1)!.slots.filter(inMaze).map((slot) => [SLOTS[slot].join(), slot]))
/** Where a piece would go with a finger on that plot: the first way to cover it that fits, or else the best of the rest. */
export function spotFor(s: Save, piece: WallId, turns: number, slot: number): Spot {
  const shape = turned(piece, turns)
  const [x, y] = SLOTS[slot]
  const taken = (i: number) => !!wallAt(s, i) || s.towers.some((t) => t.slot === i)
  const spots = shape.map(([ax, ay]): Spot => {
    const cells = shape.map(([cx, cy]) => AT.get(`${x + (cx - ax) * STEP},${y + (cy - ay) * STEP}`)).filter((i) => i !== undefined)
    const no = cells.length < shape.length ? 'out' : cells.some(taken) ? 'busy' : withWalls(s, cells).flow?.shut ? 'shut' : null
    return { cells, no }
  })
  return spots.find((p) => !p.no) ?? spots.find((p) => p.no === 'shut') ?? spots.find((p) => p.no === 'busy') ?? spots[0]
}
