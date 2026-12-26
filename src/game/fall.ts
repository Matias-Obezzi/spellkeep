import { BEASTS, beastOf } from './bestiary.ts'
import { ENEMIES, SHOP_IDS, TOWERS, bossName, type Element, type EnemyId } from './content.ts'
import type { Save } from './state.ts'

/*
 * Why the wall fell, in a sentence, and what to try next. It looks at who got in at the end: how whole they
 * arrived, whether anything slowed them down and what makes that kind hard.
 */
export interface Leak {
  type: EnemyId
  wave: number
  /** Life left, from 0 to 1. */
  left: number
  /** Whether anything slowed it down for a while. */
  held: boolean
  titan: boolean
  /** When, in seconds of play. */
  at: number
}
export interface Fall {
  wave: number
  why: string
  tip: string
  /** The kind that did it. */
  type: EnemyId
}
/** Only the end counts, the same seconds the replay shows. A boss takes so much of the wall that it is remembered for longer. */
const RECENT = 10
const BOSS_RECENT = 45
/** How each kind is called when there are several, and whether the word is feminine. */
const MANY: Record<EnemyId, [string, boolean?]> = {
  raider: ['saqueadores'], runner: ['exploradores'], brute: ['brutos'], wolf: ['huargos'], knight: ['caballeros huecos'], wraith: ['espectros'], golem: ['gólems de fractura'],
  riftling: ['engendros'], boss: ['jefes'], shaman: ['chamanes'], ram: ['arietes'], pod: ['vainas', true], mite: ['crías', true], bat: ['murciélagos'], aegis: ['portaescudos'], stalker: ['acechadores'],
}
const COUNT = ['', '', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis', 'Siete', 'Ocho', 'Nueve', 'Diez', 'Once', 'Doce']
/** What makes a kind hard when it arrives almost whole. */
const HARD: Partial<Record<EnemyId, string>> = {
  bat: 'Esquivan uno de cada tres golpes: les hacen más daño los rayos y las torres que pegan muchas veces.',
  aegis: 'Su escudo frena los primeros 6 golpes: gástalo con torres que disparen rápido.',
  stalker: 'Saltan hacia adelante cada 3 segundos: reparte las torres por todo el camino.',
}
const FEARED: Record<Element, string> = { phys: 'el acero', fire: 'el fuego', ice: 'el hielo', bolt: 'el rayo', arcane: 'lo arcano', acid: 'el ácido' }
const cost = (l: Leak) => ENEMIES[l.type].leak ?? 1

export function explain(all: Leak[], s: Save): Fall {
  const last = all.at(-1) ?? { type: 'raider', wave: s.wave, left: 1, held: true, titan: false, at: 0 }
  const leaks = all.filter((l) => last.at - l.at <= (l.type === 'boss' ? BOSS_RECENT : RECENT))
  const toll = (type: EnemyId) => leaks.reduce((n, l) => n + (l.type === type ? cost(l) : 0), 0)
  const type = leaks.reduce((a, b) => (toll(b.type) > toll(a) ? b.type : a), last.type)
  const them = leaks.filter((l) => l.type === type)
  const one = them.at(-1) ?? last
  const left = them.reduce((n, l) => n + l.left, 0) / Math.max(1, them.length)
  const percent = `${Math.max(1, Math.round(left * 100))}%`
  const said = (why: string, tip: string): Fall => ({ wave: s.wave, why, tip, type })

  if (type === 'boss') {
    const name = one.titan ? 'El titán' : bossName(one.wave).split(',')[0]
    return said(`${name} llegó al castillo con el ${percent} de su vida.`, left > 0.4
      ? 'Contra un solo enemigo rinde más subir de nivel tu mejor torre que sumar otra.'
      : one.titan ? 'Faltó poco. Rompe primero las grebas: sin ellas camina casi a la mitad.' : 'Faltó poco. Lánzale un hechizo cuando prepara su poder: lo interrumpe.')
  }
  const n = them.length
  const [many, feminine] = MANY[type]
  const says = (one: string, more: string) => (n > 1 ? more : one)
  const whom = says(feminine ? 'la' : 'lo', feminine ? 'las' : 'los')
  const who = says(`Un${feminine ? 'a' : ''} ${ENEMIES[type].name.toLowerCase()}`, `${COUNT[n] ?? n} ${many}`)
  const { armor, speed } = ENEMIES[type]
  const fear = `Lo que más ${says('le', 'les')} duele es ${FEARED[BEASTS[beastOf(type, one.wave)].weak]}.`
  if (type !== 'shaman' && leaks.some((l) => l.type === 'shaman'))
    return said(`${who} ${says('llegó', 'llegaron')} con un chamán que ${whom} curaba.`, 'Derriba primero al chamán: un meteoro sobre el grupo suele alcanzar.')
  if (left > 0.7)
    return said(`${who} ${says('entró', 'entraron')} casi sin un rasguño.`, HARD[type] ?? (armor >= 0.45 ? 'Su armadura frena casi todo: lo arcano la ignora y el ácido la disuelve.' : `Faltó daño. Junta torres en una misma fila para que se potencien. ${fear}`))
  if (them.filter((l) => l.held).length <= n / 3) {
    const slows = SHOP_IDS.filter((id) => TOWERS[id].attack.slow > 0 && s.maxWaveEver + 1 >= TOWERS[id].unlockWave).map((id) => TOWERS[id].name)
    return said(`${who} ${says('pasó', 'pasaron')} sin que nada ${whom} frenara.`, slows.length ? `Pon algo que ${whom} demore cerca del castillo: ${slows.slice(-2).join(' o ')}.` : fear)
  }
  if (speed >= 1.4) return said(`${who} ${says('corrió', 'corrieron')} más rápido que tus torres.`, `Pon torres de disparo rápido donde el camino dobla. ${fear}`)
  return said(`${who} ${says('llegó', 'llegaron')} al castillo con el ${percent} de su vida.`, `Estuviste cerca. ${fear}`)
}
