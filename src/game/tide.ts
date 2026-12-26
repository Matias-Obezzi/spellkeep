/*
 * Low tide: every few waves of the career the moat goes down and shows what those who crossed it lost. A short
 * match-three with no clock; what is gathered goes to the next wave. Only the rules live here, on a plain list.
 */
export const TIDE = {
  /** First wave it shows up after, and waves between one and the next. */
  from: 12,
  every: 8,
  size: 6,
  moves: 8,
}
export const FINDS = ['coin', 'wall', 'steel', 'spark', 'folk'] as const
export type Find = (typeof FINDS)[number]
/** What each piece gathered is worth. */
export const WORTH = {
  /** Waves of gold. */
  coin: 0.1,
  wall: 1 / 3,
  /** Seconds of double damage and of frenzy. */
  steel: 1.5,
  spark: 2,
  folk: 0.25,
}
export interface Piece { id: number; kind: Find }
/** Row by row, from the top. */
export type Board = Piece[]
export type Haul = Record<Find, number>
export const noHaul = (): Haul => ({ coin: 0, wall: 0, steel: 0, spark: 0, folk: 0 })
const N = TIDE.size
let ids = 0
const piece = (rng: () => number): Piece => ({ id: ids++, kind: FINDS[Math.floor(rng() * FINDS.length)] })

/** Places that are part of three or more in a line. */
export function lined(b: Board): Set<number> {
  const found = new Set<number>()
  const run = (at: (k: number) => number) => {
    for (let from = 0, k = 1; k <= N; k++) {
      if (k < N && b[at(k)].kind === b[at(from)].kind) continue
      if (k - from >= 3) for (let i = from; i < k; i++) found.add(at(i))
      from = k
    }
  }
  for (let i = 0; i < N; i++) (run((k) => i * N + k), run((k) => k * N + i))
  return found
}
export const beside = (a: number, b: number) => Math.abs((a % N) - (b % N)) + Math.abs(Math.floor(a / N) - Math.floor(b / N)) === 1
const swapped = (b: Board, i: number, j: number) => b.with(i, b[j]).with(j, b[i])
/** A move that lines something up, or null when there is none left. */
export function anyMove(b: Board): [number, number] | null {
  for (let i = 0; i < b.length; i++)
    for (const j of [i + 1, i + N]) if (j < b.length && beside(i, j) && lined(swapped(b, i, j)).size) return [i, j]
  return null
}
export function newBoard(rng: () => number): Board {
  for (;;) {
    const b = Array.from({ length: N * N }, () => piece(rng))
    // Whatever comes lined up is changed until nothing is.
    for (let bad = lined(b); bad.size; bad = lined(b)) for (const i of bad) b[i] = piece(rng)
    if (anyMove(b)) return b
  }
}
export interface Wave {
  /** The board with the pieces about to go, and which. */
  board: Board
  gone: Set<number>
}
/** Swaps two neighbours. Null if nothing lines up; otherwise each fall in order, the board at rest and what it gave: the later in the chain, the more. */
export function play(b: Board, i: number, j: number, rng: () => number): { waves: Wave[]; board: Board; haul: Haul } | null {
  if (!beside(i, j)) return null
  let board = swapped(b, i, j)
  const waves: Wave[] = []
  const haul = noHaul()
  for (let gone = lined(board); gone.size; gone = lined(board)) {
    waves.push({ board, gone })
    for (const k of gone) haul[board[k].kind] += 1 + 0.5 * (waves.length - 1)
    const next = [...board]
    for (let x = 0; x < N; x++) {
      const left = Array.from({ length: N }, (_, y) => y * N + x).filter((k) => !gone.has(k)).map((k) => board[k])
      const column = [...Array.from({ length: N - left.length }, () => piece(rng)), ...left]
      column.forEach((p, y) => (next[y * N + x] = p))
    }
    board = next
  }
  if (!waves.length) return null
  return { waves, board: anyMove(board) ? board : newBoard(rng), haul }
}
