import type { Point } from './content.ts'

/*
 * The open field: every plot is also a step of the road, so a tower on it is a wall. The way to the castle is the
 * shortest one left, and whoever is already walking looks for another when it changes.
 */
export const STEP = 75
/** Where the road enters the field and leaves it. Nobody can build there. */
export const GATE: Point = [75, 185]
export const EXIT: Point = [300, 560]
/** Going through a tower costs more than any detour: the way only does it when there is no other. */
const WALL = 1000
const SIDES: Point[] = [[0, STEP], [STEP, 0], [-STEP, 0], [0, -STEP]]
export const keyOf = ([x, y]: Point) => `${x},${y}`

export interface Flow {
  /** Steps from one of the field to the exit, both included. */
  way: (from: Point) => Point[]
  has: (p: Point) => boolean
  isWall: (p: Point) => boolean
  /** No way in without crossing a tower. */
  shut: boolean
}
export function flow(plots: Point[], walls: Point[]): Flow {
  const cells = new Map([GATE, EXIT, ...plots].map((p) => [keyOf(p), p]))
  const built = new Set(walls.map(keyOf))
  const cost = new Map([[keyOf(EXIT), 0]])
  const price = (k: string) => (cost.get(k) ?? Infinity) + 1 + (built.has(k) ? WALL : 0)
  const around = ([x, y]: Point) => SIDES.map(([dx, dy]) => `${x + dx},${y + dy}`).filter((k) => cells.has(k))
  for (let moved = true; moved; ) {
    moved = false
    for (const [k, p] of cells) {
      const best = Math.min(...around(p).map(price))
      if (best >= (cost.get(k) ?? Infinity)) continue
      cost.set(k, best)
      moved = true
    }
  }
  const next = (p: Point) => cells.get(around(p).reduce((a, b) => (price(b) < price(a) ? b : a)))!
  const way = (from: Point) => {
    const path = [cells.get(keyOf(from))!]
    while (path.at(-1) !== EXIT) path.push(next(path.at(-1)!))
    return path
  }
  return { way, has: (p) => cells.has(keyOf(p)), isWall: (p) => built.has(keyOf(p)), shut: cost.get(keyOf(GATE))! >= WALL }
}
