import { formations } from './cards.ts'
import { AUTO_WAVE_AT, BRANCH_LEVEL, ENEMIES, FIELDS, FUSE_LEVEL, FUSION_IDS, HEROES, HERO_IDS, PRESTIGE_WAVE, SHOP_IDS, SPELLS, SPELL_IDS, TOWERS, fieldOf } from './content.ts'
import { isReady } from './goals.ts'
import type { Game } from './sim.ts'
import type { Save } from './state.ts'

/*
 * The first hour: parts of the interface open as they become useful, and each one is explained once, when the
 * player can act on it. A lesson goes away by doing what it says.
 */

// --- What opens when ---
/** Wave to clear before each part shows up. */
export const OPENS = { guild: 2, menu: 4, prestige: 10, daily: 10, town: 12, trip: 15, siege: 20 }
export type Part = keyof typeof OPENS
export const isOpen = (s: Save, part: Part) => !!s.daily || s.prestige + s.ngPlus > 0 || s.maxWaveEver >= OPENS[part]

const NEWS: [wave: number, name: string][] = [
  [OPENS.guild + 1, 'el Gremio'], [OPENS.menu + 1, 'las misiones'], [OPENS.prestige + 1, 'el árbol astral'], [OPENS.daily + 1, 'el reto del día'], [OPENS.town + 1, 'el pueblo'], [OPENS.trip + 1, 'las expediciones'], [OPENS.siege + 1, 'el asedio semanal'], [PRESTIGE_WAVE, 'la ascensión'],
  ...SHOP_IDS.map((id): [number, string] => [TOWERS[id].unlockWave, TOWERS[id].name]),
  ...SPELL_IDS.map((id): [number, string] => [SPELLS[id].unlockWave, `hechizo ${SPELLS[id].name}`]),
  // Heroes come once their wave is cleared.
  ...HERO_IDS.map((id): [number, string] => [HEROES[id].unlockWave + 1, `${HEROES[id].name}, a pelear`]),
]
NEWS.sort((a, b) => a[0] - b[0])
/** The next wave never reached that brings something, and what. */
export function comingUp(s: Save): { wave: number; what: string } | null {
  const next = NEWS.find(([wave]) => wave > Math.max(s.wave, s.maxWaveEver + 1))?.[0]
  return next === undefined ? null : { wave: next, what: NEWS.filter(([wave]) => wave === next).map(([, name]) => name).join(' y ') }
}

// --- Lessons ---
interface Lesson {
  text: string
  /** Button to light up. */
  at?: 'guild' | 'menu' | 'prestige' | 'wave' | 'spell' | 'hero'
  when: (g: Game) => boolean
  done: (s: Save) => boolean
  /** Plot to light up. */
  slot?: (s: Save) => number | undefined
}
const canBranch = (s: Save) => s.towers.find((t) => t.branch === null && t.level >= BRANCH_LEVEL && TOWERS[t.type].branches.length)
const canFuse = (s: Save) => {
  const ripe = s.towers.filter((t) => t.level >= FUSE_LEVEL)
  return ripe.find((a) => FUSION_IDS.some((to) => TOWERS[to].fusion!.includes(a.type) && ripe.some((b) => b.type !== a.type && TOWERS[to].fusion!.includes(b.type))))
}
/** In order of urgency: only the first one that applies is shown. */
const LESSONS = {
  build: { text: 'Toca un solar y levanta tu primera torre', when: () => true, done: (s) => s.towers.length > 0 },
  spell: { text: 'Lanza un hechizo: tócalo y después toca el camino', at: 'spell', when: (g) => g.save.maxWaveEver + 1 >= SPELLS.meteor.unlockWave && g.enemies.length > 3 && g.save.challenge !== 'mute', done: (s) => s.stats.spells > 0 },
  call: { text: 'Toca el sello para adelantar la oleada: paga oro extra', at: 'wave', when: (g) => !g.fighting && g.save.towers.length > 0, done: (s) => s.stats.calls > 0 },
  maze: { text: 'Las torres son muros: ponlas en hilera y alarga el camino', when: (g) => g.save.map === 'maze', done: (s) => s.map === 'maze' && fieldOf(s).len > FIELDS.maze[s.astral.estate ?? 0].len + 200 },
  upgrade: { text: 'Toca una torre para subirla de nivel', when: (g) => g.save.wave > 1 && g.save.gold >= 30, done: (s) => s.stats.upgrades > 0, slot: (s) => s.towers[0]?.slot },
  guild: { text: 'Abrió el Gremio: mejora todas las torres a la vez', at: 'guild', when: (g) => isOpen(g.save, 'guild') && g.save.gold >= 60, done: (s) => Object.keys(s.guild).length > 0 },
  row: { text: 'Pon dos torres iguales en la misma fila: pegan más fuerte', when: (g) => g.save.wave > 3 && g.save.towers.length > 1, done: (s) => formations(s).some((r) => r.name) },
  mission: { text: 'Cumpliste una misión. Cóbrala en Menú', at: 'menu', when: (g) => isOpen(g.save, 'menu') && g.save.missions.some((m) => isReady(g.save, m)), done: (s) => s.stats.missions > 0 },
  branch: { text: `Torre en nivel ${BRANCH_LEVEL}: tócala y especialízala`, when: (g) => !!canBranch(g.save), done: (s) => s.towers.some((t) => t.branch !== null), slot: (s) => canBranch(s)?.slot },
  astral: { text: 'Gasta tu fragmento en Astral: es para siempre', at: 'prestige', when: (g) => isOpen(g.save, 'prestige') && g.save.fragments > 0, done: (s) => Object.keys(s.astral).length > 0 },
  hero: { text: 'Toca el retrato y manda a Mara a donde haga falta', at: 'hero', when: (g) => g.save.maxWaveEver >= HEROES.captain_mara.unlockWave && g.fighting, done: () => false },
  fuse: { text: 'Esta torre se puede fusionar con otra. Tócala', when: (g) => !!canFuse(g.save), done: (s) => s.fused.length > 0, slot: (s) => canFuse(s)?.slot },
  auto: { text: 'Las oleadas ya pueden llegar solas: actívalo en Menú, Automático', at: 'menu', when: (g) => g.save.maxWaveEver >= AUTO_WAVE_AT, done: (s) => s.auto.wave },
  town: { text: 'La gente que salvaste levantó un pueblo. Míralo en Menú', at: 'menu', when: (g) => isOpen(g.save, 'town') && g.save.folk >= 8, done: (s) => Object.keys(s.town).length > 0 },
  ascend: { text: 'Si te trabas, asciende en Astral: vuelves más fuerte', at: 'prestige', when: (g) => g.save.runMaxWave >= PRESTIGE_WAVE && g.save.run.breaches > 0, done: (s) => s.prestige > 0 },
} satisfies Record<string, Lesson>
export type LessonId = keyof typeof LESSONS
export const LESSON_IDS = Object.keys(LESSONS) as LessonId[]
export const lessonOf = (id: LessonId): Lesson => LESSONS[id]

export const learn = (s: Save, id: LessonId) => void (s.lessons.includes(id) || s.lessons.push(id))
/** Marks what the player already did, and returns the lesson to show now. */
export function currentLesson(g: Game): LessonId | null {
  const s = g.save
  if (s.daily) return null
  for (const id of LESSON_IDS) if (!s.lessons.includes(id) && lessonOf(id).done(s)) learn(s, id)
  return LESSON_IDS.find((id) => !s.lessons.includes(id) && lessonOf(id).when(g)) ?? null
}

/** What to announce the first time a wave is reached. */
export const debuts = (wave: number) => [
  ...SHOP_IDS.filter((id) => wave > 1 && TOWERS[id].unlockWave === wave).map((id) => `Torre nueva: ${TOWERS[id].name}. ${TOWERS[id].desc}`),
  ...Object.values(ENEMIES).filter((e) => e.fromWave === wave && e.note).map((e) => `${e.name}: ${e.note}`),
]
