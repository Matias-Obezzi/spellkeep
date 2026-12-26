import { FIELDS, ROW_OF, SLOTS, lengthOf, type Field, type Point } from './content.ts'

/*
 * Maps drawn by the player: a road and some plots over a grid of steps, the plots of the map 'custom'.
 * Everything here works with those plots by their index in SLOTS, and nothing is read while loading:
 * content.ts needs this file to know the field of a drawn map.
 */
const SIDE = 75
export const GATE_AT: Point = [510, 110]
/** Where the road has to arrive; from there it goes on to the castle. */
export const ARRIVAL: Point = [360, 635]
export const [MIN_PLOTS, MAX_PLOTS] = [8, 30]
export const MAX_SKETCHES = 12
const NAME = 16
const SIDES: Record<string, Point> = { l: [-1, 0], r: [1, 0], u: [0, -1], d: [0, 1] }

/** Every step there is, road or plot. */
export const steps = () => FIELDS.custom[0].slots
export const stepAt = ([x, y]: Point) => steps().find((i) => SLOTS[i][0] === x && SLOTS[i][1] === y)
/** The top row is only for plots: the road comes in below it. */
const walkable = (i: number | undefined): i is number => i !== undefined && ROW_OF[i] > 0
const beside = (i: number, [dx, dy]: Point) => stepAt([SLOTS[i][0] + dx * SIDE, SLOTS[i][1] + dy * SIDE])
export const isDone = (road: number[]) => road.at(-1) === stepAt(ARRIVAL)

/** Takes the road towards a step, or back to it if it already goes through there. It never crosses itself. */
export function drawTo(road: number[], to: number): number[] {
  if (road.includes(to)) return road.slice(0, road.indexOf(to) + 1)
  const next = [...road]
  while (next.at(-1) !== to && !isDone(next)) {
    const from = next.at(-1)!
    const [dx, dy] = [SLOTS[to][0] - SLOTS[from][0], SLOTS[to][1] - SLOTS[from][1]]
    const ways: Point[] = [[Math.sign(dx), 0], [0, Math.sign(dy)]]
    if (Math.abs(dy) > Math.abs(dx)) ways.reverse()
    const step = ways.filter(([x, y]) => x || y).map((way) => beside(from, way)).find((i) => walkable(i) && !next.includes(i))
    if (step === undefined) break
    next.push(step)
  }
  return next
}
/** Plots along the road, first the ones that touch more of it. */
export function suggest(road: number[]) {
  const touch = (i: number) => Object.values(SIDES).filter((way) => road.includes(beside(i, way) ?? -1)).length
  return steps().filter((i) => !road.includes(i) && touch(i)).sort((a, b) => touch(b) - touch(a)).slice(0, MAX_PLOTS).sort((a, b) => a - b)
}
export function layOut(road: number[], plots: number[]): Field {
  const blank = FIELDS.custom[0]
  const all = [blank.roads[0].path[0], ...road.map((i) => SLOTS[i]), ...(isDone(road) ? blank.roads[0].path.slice(-1) : [])]
  // Only the corners matter.
  const path = all.filter(([x, y], i) => !i || i === all.length - 1 || !((all[i - 1][0] === x && all[i + 1][0] === x) || (all[i - 1][1] === y && all[i + 1][1] === y)))
  return { ...blank, len: lengthOf(path), roads: [{ path, from: 0 }], slots: plots, rows: blank.rows.map((_, row) => plots.filter((i) => ROW_OF[i] === row).length) }
}

// --- The link: the road as runs in each direction, the plots as bits, and the name ---
export interface Sketch {
  road: number[]
  plots: number[]
  name: string
}
export const sketchName = (v: string) => [...v.replace(/[^\p{L}\p{N} ]/gu, '').replace(/ +/g, ' ').trimStart()].slice(0, NAME).join('')
export function sketchCode({ road, plots, name }: Sketch) {
  const way = road.slice(1).map((i, n) => Object.keys(SIDES).find((k) => beside(road[n], SIDES[k]) === i)!)
  const runs = way.join('').replace(/(.)\1*/g, (run, k) => k + run.length)
  const bits = steps().map((i) => (plots.includes(i) ? 1 : 0)).join('').replace(/.{1,5}/g, (five) => parseInt(five.padEnd(5, '0'), 2).toString(32))
  return `${runs}.${bits}.${sketchName(name).trim() || 'Sin nombre'}`
}
/** What makes two maps the same one, whatever they are called. */
export const sketchId = (code: string) => code.split('.').slice(0, 2).join('.')
export function parseSketch(code: unknown): Sketch | null {
  const [, runs, bits, name] = (typeof code === 'string' && /^((?:[lrud][1-9]){1,40})\.([0-9a-v]{12})\.([\p{L}\p{N} ]{1,32})$/u.exec(code)) || []
  if (!runs || sketchName(name) !== name) return null
  const road = [stepAt(GATE_AT)!]
  for (const [k, n] of runs.match(/../g)!)
    for (let i = 0; i < +n; i++) {
      const step = beside(road.at(-1)!, SIDES[k])
      if (!walkable(step) || road.includes(step) || isDone(road)) return null
      road.push(step)
    }
  const marks = [...bits].map((x) => parseInt(x, 32).toString(2).padStart(5, '0')).join('')
  const plots = steps().filter((_, i) => marks[i] === '1')
  return isDone(road) && plots.length >= MIN_PLOTS && plots.length <= MAX_PLOTS && !plots.some((i) => road.includes(i)) ? { road, plots, name } : null
}
const known = new Map<string, Field>()
export function sketchField(code: string | null | undefined): Field {
  const id = sketchId(code ?? '')
  let field = known.get(id)
  if (!field) {
    const sketch = parseSketch(code)
    field = sketch ? layOut(sketch.road, sketch.plots) : FIELDS.custom[0]
    if (known.size > 100) known.clear()
    known.set(id, field)
  }
  return field
}
