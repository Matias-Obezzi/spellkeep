import { masteryLevel, spentOn, type Node, type TowerId } from './content.ts'
import type { Save } from './state.ts'

/*
 * The town behind the wall. Every wave that takes nothing from it leaves people safe, and people are what its
 * buildings are made of: they are never lost, but there are never enough for everything. It works by the clock
 * while the player is away, like the towers do. The side runs know nothing about it.
 */
export type TownId = 'homes' | 'smithy' | 'tavern' | 'temple' | 'barracks'
export const TOWN: Node<TownId>[] = [
  { id: 'homes', name: 'Casas', desc: 'Se salva 20% más de gente', per: 0.2, cost: 8, growth: 1.5, max: 10 },
  { id: 'tavern', name: 'Taberna', desc: '+20% del oro que juntan tus torres sin ti', per: 0.2, cost: 10, growth: 1.5, max: 10 },
  { id: 'smithy', name: 'Herrería', desc: 'Sin ti, tus torres en pie ganan 30 de maestría por hora', per: 30, cost: 12, growth: 1.5, max: 10 },
  { id: 'barracks', name: 'Cuartel', desc: '+1 de muralla, siempre', mod: 'lives', per: 1, cost: 15, growth: 1.5, max: 10 },
  { id: 'temple', name: 'Templo', desc: 'Sin ti, reza por fragmentos: 1 cada 7 horas por nivel', per: 1 / 7, cost: 20, growth: 1.5, max: 10 },
]
export const townOf = (s: Save, id: TownId) => (s.town[id] ?? 0) * TOWN.find((n) => n.id === id)!.per
/** Everyone in town, at work or not. */
export const people = (s: Save) => Math.floor(s.folk) + spentOn(TOWN, s.town)
/** The ones a wave leaves safe if nobody got in. */
export const rescued = (s: Save, waves: number, bosses: number) => (waves + 4 * bosses) * (1 + townOf(s, 'homes'))
export interface Shift {
  /** Part of the gold that is thanks to the tavern. */
  tavern: number
  fragments: number
  /** Towers that learned, and whether they went up a level. */
  taught: { type: TowerId; up: boolean }[]
}
/** What the town did in that time. `gold` is what the towers made on their own. */
export function work(s: Save, seconds: number, gold: number): Shift {
  const hours = seconds / 3600
  s.prayer += townOf(s, 'temple') * hours
  const fragments = Math.floor(s.prayer + 1e-9)
  s.prayer -= fragments
  s.fragments += fragments
  const xp = townOf(s, 'smithy') * hours
  const types = xp ? [...new Set(s.towers.map((t) => t.type))] : []
  const taught = types.map((type) => {
    const before = masteryLevel(s.mastery[type])
    s.mastery[type] = (s.mastery[type] ?? 0) + xp
    return { type, up: masteryLevel(s.mastery[type]) > before }
  })
  return { tavern: Math.floor(gold * townOf(s, 'tavern')), fragments, taught }
}
