import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { endingReady, narrative } from '../src/data/narrative.ts'
import { PATH, PATH_LEN, SLOTS, pointAt, TOWERS, TOWER_IDS } from '../src/game/content.ts'
import { fmt } from '../src/game/format.ts'
import * as sim from '../src/game/sim.ts'
import { exportSave, importSave, newSave, parseSave, type Save } from '../src/game/state.ts'

const seeded = (seed = 1) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32
const game = () => sim.createGame(newSave(), seeded())
const decideAll = (g: sim.Game, pick = (_: number) => 0) => {
  let i = 0
  while (g.decision) sim.decide(g, g.decision.options[pick(i++)].id)
  return i
}
const run = (g: sim.Game, seconds: number) => {
  for (let t = 0; t < seconds; t += 0.05) {
    decideAll(g)
    sim.step(g, 0.05)
    g.fx.length = 0
  }
}

test('narrative data is consistent and every voiced line has its audio file', () => {
  const ids = new Set<string>()
  const flags = narrative.decisions.flatMap((d) => d.options.map((o) => o.flag))
  for (const line of Object.values(narrative.dialogues).flat()) {
    assert.ok(!ids.has(line.id), `duplicate ${line.id}`)
    ids.add(line.id)
    assert.ok(narrative.characters[line.speaker], line.id)
    assert.ok(['neutral', 'alert', 'serious', 'euphoric', 'tired'].includes(line.emotion), line.id)
    if (line.requiresFlag) assert.ok(flags.includes(line.requiresFlag), line.id)
    assert.ok(existsSync(`public${line.audioUrl}`), `audio de ${line.id}`)
  }
  for (const d of narrative.decisions) for (const o of d.options) assert.ok(narrative.dialogues[`after_${o.id}`], o.id)
  for (const e of narrative.endings) assert.ok(narrative.dialogues[e.id], e.id)
})

test('build plots stay clear of the road and of each other', () => {
  for (const [i, [x, y]] of SLOTS.entries()) {
    for (let d = 0; d <= PATH_LEN; d += 5) {
      const [px, py] = pointAt(d)
      assert.ok(Math.hypot(px - x, py - y) > 50, `slot ${i} on the road`)
    }
    for (const [a, b] of SLOTS.slice(i + 1)) assert.ok(Math.hypot(a - x, b - y) > 60, `slot ${i} overlaps`)
  }
})

test('every ending is reachable through real decisions', () => {
  const reached = new Set<string>()
  for (let mask = 0; mask < 2 ** narrative.decisions.length; mask++) {
    const g = game()
    g.save.breaches = 10
    g.save.wave = 50
    g.save.prestige = 4
    sim.debugJump(g, 50)
    assert.equal(decideAll(g, (i) => (mask >> i) & 1), narrative.decisions.length)
    for (const e of narrative.endings) if (endingReady(e, g.save)) reached.add(e.id)
  }
  assert.equal(reached.size, narrative.endings.length)
})

test('towers never sit on the road', () => {
  for (const [x, y] of SLOTS)
    PATH.slice(1).forEach((b, i) => {
      const a = PATH[i]
      const cx = Math.max(Math.min(a[0], b[0]), Math.min(Math.max(a[0], b[0]), x))
      const cy = Math.max(Math.min(a[1], b[1]), Math.min(Math.max(a[1], b[1]), y))
      assert.ok(Math.hypot(x - cx, y - cy) >= 45, `${x},${y}`)
    })
})

test('nothing moves until the first tower, then waves clear and pay', () => {
  const g = game()
  run(g, 30)
  assert.equal(g.fighting, false)
  assert.ok(sim.build(g, 4, 'archer'))
  assert.ok(sim.build(g, 5, 'archer') === false, 'not enough gold')
  sim.callWave(g)
  run(g, 70)
  assert.ok(g.save.maxWaveEver >= 1)
  assert.ok(g.save.stats.kills > 0 && g.save.gold > 50)
})

test('a breach pulls back without wiping the run', () => {
  const g = game()
  sim.build(g, 4, 'archer')
  sim.debugJump(g, 33)
  while (!g.save.breaches) run(g, 1)
  assert.ok(g.save.wave < 36 && g.save.lives > 0)
  assert.equal(g.save.towers.length, 1)
})

test('calling waves early does not count them as cleared', () => {
  const g = game()
  sim.build(g, 4, 'archer')
  for (let i = 0; i < 40 && g.save.wave < 4; i++) {
    sim.callWave(g)
    run(g, 1)
  }
  assert.ok(g.save.wave > g.save.runMaxWave + 1)
})

test('arcane ignores armor and bolts punish chilled enemies', () => {
  const g = game()
  const m = sim.getMods(g)
  const dealt = (element: 'phys' | 'arcane' | 'bolt', slowT = 0) => {
    const e = { type: 'golem', hp: 1e6, maxHp: 1e6, armor: 0.75, x: 0, y: 0, bleedT: 0, burnT: 0, slowT, slow: 0.3 } as sim.Enemy
    sim.hit(g, e, { ...TOWERS.archer.attack, element, dmg: 100, crit: 0, bleed: 0 }, m)
    return 1e6 - e.hp
  }
  assert.equal(dealt('phys'), 25)
  assert.equal(dealt('arcane'), 100)
  assert.equal(dealt('bolt', 1), 37.5)
})

test('mutation keeps the investment and cannot be cashed out for profit', () => {
  const g = game()
  g.save.gold = 1e9
  g.save.maxWaveEver = 60
  for (const [slot, type] of TOWER_IDS.filter((t) => TOWERS[t].mutatesTo).entries()) {
    sim.build(g, slot, type)
    sim.upgrade(g, slot, 60)
    const before = g.save.gold + sim.towerAt(g.save, slot)!.spent
    assert.ok(sim.mutate(g, slot))
    const t = sim.towerAt(g.save, slot)!
    assert.equal(t.type, TOWERS[type].mutatesTo)
    assert.ok(g.save.gold + sim.sellValue(t) < before)
  }
})

test('ascension resets the run and keeps the permanent progress', () => {
  const g = game()
  sim.build(g, 0, 'archer')
  assert.equal(sim.prestige(g), false)
  sim.debugJump(g, 51)
  decideAll(g)
  g.golden.push({ kind: 'chest', x: 1, y: 1, vx: 0, vy: 0, ttl: 9 })
  assert.ok(sim.prestige(g))
  const s: Save = g.save
  assert.ok(s.fragments > 0 && s.prestige === 1 && s.wave === 1 && !s.towers.length)
  assert.equal(Object.values(s.relics).length, 1, 'pending chest is opened, not lost')
  assert.ok(s.storyFlags.includes('saved_suburb'))
  assert.equal(g.decision?.id, 'dec_act3_core')
  sim.decide(g, 'reinforce_seal')
  assert.ok(sim.conclude(g, 'ending_broken_cycle'))
  assert.equal(sim.conclude(g, 'ending_arcane_tyrant'), false)
  sim.newGamePlus(g)
  assert.deepEqual([s.prestige, s.storyFlags.length, s.endingsUnlocked.length], [0, 0, 1])
  assert.ok(s.fragments > 0)
})

test('saves round-trip, and hostile imports are cleaned or rejected', () => {
  const g = game()
  sim.build(g, 3, 'archer')
  g.save.decisions.dec_act1_breach = 'mine_bridge'
  assert.deepEqual(importSave(exportSave(g.save)), g.save)
  assert.throws(() => importSave('basura!!'))
  assert.throws(() => parseSave({}))
  assert.throws(() => parseSave({ version: 99 }))
  const s = parseSave({
    version: 1, gold: 'NaN', wave: -5, lives: 1e99, speed: 900, relics: { horn: null }, storyFlags: ['x', 4],
    towers: [{ type: '__proto__', slot: 1 }, { type: 'archer', slot: 999 }, { type: 'archer', slot: 2, level: -3 }, { type: 'mage', slot: 2 }],
  })
  assert.deepEqual([s.gold, s.wave, s.speed, s.storyFlags.length, s.towers.length, s.towers[0].level], [90, 1, 3, 0, 1, 1])
})

test('offline progress is capped and scaled', () => {
  const s = newSave()
  s.goldRate = 10
  assert.equal(sim.offlineGain(s, 100).gold, 300)
  assert.equal(sim.offlineGain(s, 1e9).gold, 10 * sim.OFFLINE_CAP * 0.3)
  assert.equal(sim.offlineGain(s, -50).gold, 0)
})

test('number format', () => {
  assert.deepEqual([0, 999, 1234, 4.5e6, 8.9e9, 1.2e12, 999_999].map(fmt), ['0', '999', '1.2K', '4.5M', '8.9B', '1.2T', '1.0M'])
})
