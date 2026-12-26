import { SCARS } from '../src/game/nemesis.ts'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { endingReady, narrative } from '../src/data/narrative.ts'
import { CARDS, CARD_IDS, EVOLVED, activeCards, deckSize, drawOffer, formation, rowOf, type CardId } from '../src/game/cards.ts'
import { ENEMIES, FIELDS, FUSION_IDS, bossName, HERO_IDS, MAP_IDS, MASTERY_DMG, MASTERY_MAX, RELICS, SLOTS, masteryLevel, masteryXp, pointAt, TOWERS, TOWER_IDS, fieldOf, waveGroups } from '../src/game/content.ts'
import { DAILY_START, dailyPrize, newDaily } from '../src/game/daily.ts'
import { SORTIE, newSortie, sortiePrize } from '../src/game/sortie.ts'
import { WALL, WALL_IDS, turned, wallCost } from '../src/game/walls.ts'
import { anyMove, lined, newBoard, play } from '../src/game/tide.ts'
import { payment } from '../src/game/crown.ts'
import type { EdictId } from '../src/game/edict.ts'
import { EVENT_IDS } from '../src/game/events.ts'
import { fmt } from '../src/game/format.ts'
import { GEAR, GEAR_IDS, GEAR_MAX, gainGear } from '../src/game/gear.ts'
import { beastOf, partsOf } from '../src/game/bestiary.ts'
import { LESSON_IDS, comingUp, currentLesson, isOpen } from '../src/game/guide.ts'
import { newSiege, siegePrize, siegeRules, weekOf } from '../src/game/siege.ts'
import { duelCode, duelOf, markText, newDuel, parseDuel } from '../src/game/duel.ts'
import { ROUND_POINTS, attack, costOf, forHire, newRaid, parseRaid, raidCode, usePower } from '../src/game/raid.ts'
import { LEG, cleanName, firstRelay, newRelay, parseRelay, relayCode } from '../src/game/relay.ts'
import { AMMO_IDS, BASE_IDS, CORE_IDS, attackOf, buyPiece, design, hasPiece, pieceCost, pieceOf, wield, type Design } from '../src/game/forge.ts'
import { MAX_PLOTS, drawTo, isDone, parseSketch, sketchCode, sketchField, stepAt, suggest } from '../src/game/sketch.ts'
import { newDrawn } from '../src/game/daily.ts'
import { explain, type Leak } from '../src/game/fall.ts'
import { lengthOfReplay, record, takeReplay } from '../src/game/replay.ts'
import { TOWN, people, townOf } from '../src/game/town.ts'
import { FLOORS, STOPS, newTrip, stopOf, touches, tripMap, tripPrize, waysOn } from '../src/game/trip.ts'
import * as sim from '../src/game/sim.ts'
import { SKINS } from '../src/game/skins.ts'
import { exportSave, importSave, newCards, newSave, parseSave, type Save } from '../src/game/state.ts'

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

test('build plots stay clear of the road and of each other, at every size of the map', () => {
  assert.deepEqual(FIELDS.valley.map((f) => f.slots.length), [26, 32, 38, 44])
  assert.deepEqual([FIELDS.valley[3].slots[43], rowOf(0), rowOf(43)], [43, 0, 8], 'saved plots keep their index')
  // The grid for drawn maps is all of its steps, with the road among them.
  for (const f of MAP_IDS.flatMap((id) => FIELDS[id])) {
    assert.equal(f.rows.length, new Set(f.slots.map(rowOf)).size)
    for (const [i, slot] of f.slots.entries()) {
      const [x, y] = SLOTS[slot]
      // On the open field the plots are the road.
      if (f.map !== 'maze' || y < 150 || y > 600) for (const [road, { from }] of f.roads.entries())
        for (let d = from; d <= f.len; d += 5) {
          const [px, py] = pointAt(f, d, road)
          assert.ok(Math.hypot(px - x, py - y) > 50, `${f.map} slot ${x},${y} on the road`)
        }
      for (const other of f.slots.slice(i + 1)) assert.ok(Math.hypot(SLOTS[other][0] - x, SLOTS[other][1] - y) > 60, `${f.map} slot ${x},${y} overlaps`)
    }
    for (const road of f.roads.keys()) assert.deepEqual(pointAt(f, f.len, road), [450, 640])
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

test('a run remembers which towers did the work, and ascending sums it up', () => {
  const g = ascended({}, 5)
  sim.build(g, 4, 'archer')
  sim.callWave(g)
  run(g, 20)
  const { dmg, kills } = g.save.run
  assert.deepEqual(Object.keys(dmg), ['archer'])
  assert.ok(dmg.archer! > 0 && kills > 0)
  assert.deepEqual(parseSave(JSON.parse(JSON.stringify(g.save))).run, g.save.run)
  sim.debugJump(g, 61)
  decideAll(g)
  assert.ok(sim.prestige(g, null, 'cross'))
  assert.deepEqual([g.summary!.map, g.summary!.wave, g.summary!.kills, g.summary!.dmg.archer], ['valley', 60, kills, dmg.archer])
  assert.deepEqual(g.save.run.dmg, {})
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

test('rows score like hands', () => {
  const hand = (...types: Parameters<typeof formation>[0]) => formation(types, 6)
  assert.equal(hand('archer').power, 1)
  assert.equal(hand('archer', 'archer').name, 'Pareja')
  assert.equal(hand('archer', 'archer', 'cannon', 'cannon').name, 'Doble pareja')
  assert.equal(hand('archer', 'archer', 'archer', 'cannon', 'cannon').name, 'Full')
  assert.equal(hand('archer', 'mage', 'greekfire', 'storm').name, 'Prisma')
})

test('the deck plays left to right and mirrors copy their left card', () => {
  assert.deepEqual(activeCards(['drum', 'mirror', 'mirror']), ['drum', 'drum', 'drum'])
  assert.deepEqual(activeCards(['mirror', 'drum']), ['mirror', 'drum'])
  const g = game()
  sim.build(g, 0, 'archer')
  const dmg = (...deck: typeof g.save.cards.deck) => {
    g.save.cards.deck = deck
    return Math.round(sim.towerStats(g.save.towers[0], sim.getMods(g)).dmg * 100)
  }
  const base = dmg()
  assert.ok(Math.abs(dmg('drum', 'hermit') / base - 4.5) < 0.01)
  assert.ok(Math.abs(dmg('hermit', 'drum') / base - 3.5) < 0.01)
})

test('cards are offered every five waves, replaced when full, and lost on ascending', () => {
  const g = game()
  const c = g.save.cards
  g.save.maxWaveEver = 40
  c.pending = 6
  for (let i = 0; i < 5; i++) {
    assert.ok(sim.openOffer(g))
    assert.equal(new Set(c.offer).size, 3)
    assert.ok(sim.takeCard(g, c.offer[0]))
  }
  assert.ok(sim.openOffer(g))
  const [id] = c.offer
  assert.equal(sim.takeCard(g, id), false, 'full deck')
  assert.ok(sim.takeCard(g, id, c.deck[2]))
  assert.deepEqual([c.deck.length, c.deck[2], c.pending, sim.openOffer(g)], [5, id, 0, false])
  sim.debugJump(g, 51)
  decideAll(g)
  assert.ok(sim.prestige(g))
  assert.deepEqual(g.save.cards, newCards())
  assert.deepEqual(parseSave({ version: 1, cards: { deck: ['drum', 'drum', '__proto__'], offer: ['drum', 'nope'], pending: -4 } }).cards, { ...newCards(), deck: ['drum'] })
  assert.equal(parseSave({ version: 1, runMaxWave: 23 }).cards.pending, 4, 'older saves catch up')
  assert.equal(CARD_IDS.length - EVOLVED.length, 50)
})

test('gems change how a card plays, stay in its place, and are never lost by moving things around', () => {
  const g = game()
  const s = g.save
  Object.assign(s, { gold: 1e9, maxWaveEver: 60 })
  sim.build(g, 2, 'archer')
  s.cards.deck = ['drum', 'hermit']
  s.cards.loose = ['ruby', 'diamond', 'onyx', 'emerald', 'amber']
  const power = () => { const m = sim.getMods(g); return sim.towerStats(s.towers[0], m).dmg / sim.towerStats(s.towers[0], { ...m, cards: [] }).dmg }
  assert.equal(+power().toFixed(3), 4.5)
  assert.ok(sim.setGem(g, 'hermit', 'ruby'))
  assert.equal(+power().toFixed(3), 13.5, 'x3 twice')
  assert.ok(sim.setGem(g, 'drum', 'diamond'))
  assert.equal(+power().toFixed(3), 18.9)
  const size = deckSize(s)
  assert.ok(sim.setGem(g, 'drum', 'onyx'))
  assert.equal(deckSize(s), size + 1)
  assert.deepEqual(s.cards.loose.toSorted(), ['amber', 'diamond', 'emerald'])
  s.cards.deck = ['drum', 'hermit', 'string', 'quarry', 'gate', 'twins']
  assert.ok(!sim.setGem(g, 'drum', 'amber'), 'the deck would not fit')
  assert.deepEqual(parseSave(JSON.parse(JSON.stringify(s))).cards, s.cards)
  // Another card in the place of one keeps its gem, and so do evolving and forging.
  Object.assign(s.cards, { offer: ['clover'], pending: 1 })
  assert.ok(sim.takeCard(g, 'clover', 'drum'))
  assert.equal(s.cards.gems.clover, 'onyx')
  assert.ok(s.cards.deck.length <= deckSize(s))
  sim.dropCard(g, 'hermit')
  assert.ok(s.cards.loose.includes('ruby') && !s.cards.gems.hermit)
  const lives = s.lives
  sim.setGem(g, 'string', 'emerald')
  assert.deepEqual([s.lives, sim.maxLives(sim.getMods(g))], [lives + 6, lives + 6])
  const gold = sim.getMods(g).gold
  sim.setGem(g, 'gate', 'amber')
  assert.equal(+(sim.getMods(g).gold / gold).toFixed(3), 1.25)
  // Bosses drop them, once each.
  s.cards.loose = []
  for (const wave of [10, 10, 20]) {
    g.enemies = []
    sim.spawn(g, 'boss', wave, 0, 300)
    sim.hit(g, g.enemies[0], { ...TOWERS.archer.attack, dmg: 1e12 }, sim.getMods(g))
  }
  assert.equal(s.cards.loose.length, 2)
})

test('a formation can be studied instead of taking a card', () => {
  const g = game()
  const s = g.save
  Object.assign(s, { gold: 1e9, maxWaveEver: 60 })
  sim.build(g, 2, 'archer')
  sim.build(g, 3, 'archer')
  s.cards.pending = 2
  sim.openOffer(g)
  assert.equal(new Set(s.cards.manuals).size, 2)
  s.cards.manuals = ['pair', 'prism']
  assert.ok(!sim.study(g, 'full'), 'only what is on the table')
  const before = sim.getMods(g).rows[1].power
  assert.ok(sim.study(g, 'pair'))
  assert.equal(+(sim.getMods(g).rows[1].power - before).toFixed(3), 0.2)
  assert.deepEqual([s.cards.pending, s.cards.offer, s.cards.manuals], [1, [], []])
  assert.deepEqual(parseSave(JSON.parse(JSON.stringify(s))).cards, s.cards)
})

test('from wave 30 each boss brings a rule, known five waves before, that only holds on its wave', () => {
  const g = game()
  const s = g.save
  Object.assign(s, { gold: 1e9, maxWaveEver: 60, seenDialogues: Object.keys(narrative.dialogues) })
  for (const [slot, type] of [[2, 'cannon'], [3, 'cannon'], [8, 'mage'], [9, 'archer'], [10, 'greekfire'], [11, 'alembic']] as const) sim.build(g, slot, type)
  s.cards.deck = ['drum', 'clover']
  const clear = (wave: number) => {
    Object.assign(s, { wave, runMaxWave: wave - 1 })
    Object.assign(g, { fighting: true, queue: [], enemies: [] })
    sim.step(g, 0.01)
    decideAll(g)
  }
  clear(14)
  assert.equal(s.edict, null)
  clear(24)
  assert.equal(s.edict!.at, 30)
  const first = s.edict
  Object.assign(s, { wave: 22 })
  clear(24)
  assert.equal(s.edict, first, 'being thrown back does not change it')
  assert.deepEqual(parseSave(JSON.parse(JSON.stringify(s))).edict, s.edict)
  const now = (id: EdictId, wave: number) => {
    Object.assign(s, { edict: { id, at: 30 }, wave })
    return sim.getMods(g)
  }
  const [row, cards] = [(m: sim.Mods, i: number) => m.rows[i].power, (m: sim.Mods) => sim.towerStats(s.towers[0], m).dmg]
  assert.ok(row(now('low', 29), 1) > 1 && row(now('low', 30), 1) === 1 && row(now('low', 30), 2) > 1)
  assert.ok(row(now('top', 30), 2) === 1 && row(now('top', 30), 1) > 1)
  assert.ok(cards(now('first', 30)) < cards(now('first', 29)))
  assert.ok(sim.towerStats(s.towers[0], now('fog', 30)).range < sim.towerStats(s.towers[0], now('fog', 29)).range)
  assert.equal(sim.towerStats(s.towers[0], now('dull', 30)).crit, 0)
  sim.spawn(g, 'raider', 30, 0, 300)
  now('silence', 30)
  assert.ok(!sim.canCast(g, 'meteor'))
  now('silence', 29)
  assert.ok(sim.canCast(g, 'meteor'))
  const walk = (wave: number) => { now('swift', wave); g.enemies = []; sim.spawn(g, 'raider', 30, 0, 300); s.towers = []; sim.step(g, 0.01); return g.enemies[0].dist - 300 }
  assert.ok(Math.abs(walk(30) / walk(29) - 1.25) < 1e-6)
  now('fog', 30)
  s.cards.loose = []
  sim.spawn(g, 'boss', 30, 0, 300)
  sim.hit(g, g.enemies.at(-1)!, { ...TOWERS.archer.attack, dmg: 1e15 }, sim.getMods(g))
  assert.equal(s.cards.loose.length, 2, 'one more gem for beating it')
  clear(30)
  assert.equal(s.edict, null)
})

test('the Crown lends, collects every three waves, and takes the best card from whoever can not pay', () => {
  const g = game()
  const s = g.save
  Object.assign(s, { wave: 14, maxWaveEver: 60, runMaxWave: 13, eventAt: 999, seenDialogues: Object.keys(narrative.dialogues) })
  const clear = (wave: number) => {
    Object.assign(s, { wave, runMaxWave: wave - 1 })
    Object.assign(g, { fighting: true, queue: [], enemies: [] })
    sim.step(g, 0.01)
    decideAll(g)
  }
  s.decisions = Object.fromEntries(narrative.decisions.map((d) => [d.id, d.options[0].id]))
  assert.ok(!sim.borrow(g, 'gold'), 'not that early')
  s.wave = 16
  const had = s.gold
  assert.ok(sim.borrow(g, 'gold') && !sim.borrow(g, 'gold'))
  const lent = s.gold - had
  let paid = 0
  for (const wave of [17, 18, 19, 22, 25, 28]) {
    const due = payment(s, sim.getMods(g))
    const { debt } = s
    s.gold = 1e9
    clear(wave)
    if (wave >= debt!.at) (paid += due), assert.equal(Math.round(1e9 - s.gold), due)
    else assert.equal(s.gold, 1e9)
  }
  assert.ok(s.debt === null && paid > lent, 'it is a loan, not a gift')
  // A card, and the one that can not pay.
  s.wave = 30
  assert.ok(sim.borrow(g, 'card'))
  assert.ok(s.cards.offer.every((id) => CARDS[id].rarity === 'legend'))
  sim.takeCard(g, s.cards.offer[0])
  s.cards.deck.unshift('drum')
  assert.deepEqual(parseSave(JSON.parse(JSON.stringify(s))).debt, s.debt)
  s.gold = 0
  clear(33)
  assert.deepEqual([s.debt, s.cards.deck], [null, ['drum']])
  assert.ok(!sim.borrow(g, 'gold'), 'no credit left')
  assert.equal(parseSave(JSON.parse(JSON.stringify(s))).run.barred, true)
})

test('a sortie lasts five minutes, waves follow each other, and taps hit', () => {
  const g = sim.createGame(newSortie(newSave(), seeded()), seeded())
  const s = g.save
  run(g, 5)
  assert.equal(s.sortie!.left, SORTIE.seconds, 'the clock waits for the first tower')
  s.gold = 1e6
  for (const slot of fieldOf(s).slots.slice(0, 6)) sim.build(g, slot, 'archer')
  assert.equal(sim.topSpeed(s), 1)
  run(g, 1)
  assert.ok(g.fighting)
  // The next one comes with some of the last still walking.
  const wave = s.wave
  g.queue.length = 0
  g.enemies = []
  for (let i = 0; i < SORTIE.refill; i++) sim.spawn(g, 'brute', wave, 0, 50)
  sim.step(g, 0.01)
  sim.step(g, 0.01)
  assert.ok(s.wave === wave + 1 && g.fighting && g.enemies.length >= SORTIE.refill)
  g.enemies = []
  sim.spawn(g, 'raider', wave, 0, 300)
  const e = g.enemies[0]
  g.spellIn.meteor = 10
  assert.ok(!sim.poke(g, e.x + 200, e.y, 40))
  for (let i = 0; i < Math.ceil(1 / SORTIE.tap); i++) assert.ok(sim.poke(g, e.x + 5, e.y, 40))
  assert.ok(e.hp <= 0 && s.sortie!.taps === 1 && g.spellIn.meteor === 10 - SORTIE.recharge)
  const saved = parseSave(JSON.parse(JSON.stringify(s)))
  assert.deepEqual([saved.sortie, saved.daily], [s.sortie, s.daily])
  s.sortie!.left = 0.01
  sim.step(g, 0.02)
  assert.ok(g.over && s.lives > 0)
  assert.ok(sortiePrize(0, false) > 0 && sortiePrize(10, true) > sortiePrize(10, false))
  // Nobody taps in the career.
  const career = game()
  sim.spawn(career, 'raider', 1, 0, 300)
  assert.ok(!sim.poke(career, career.enemies[0].x, career.enemies[0].y, 40))
})

test('low tide: three in a line go, the rest fall, there is always a move, and the haul helps', () => {
  const rng = seeded()
  let b = newBoard(rng)
  assert.equal(play(b, 0, 7, rng), null, 'only neighbours')
  for (let n = 0; n < 200; n++) {
    assert.equal(lined(b).size, 0)
    const move = anyMove(b)!
    const { waves, board, haul } = play(b, ...move, rng)!
    const gone = waves.reduce((sum, w) => sum + w.gone.size, 0)
    assert.ok(waves[0].gone.size >= 3 && Object.values(haul).reduce((x, y) => x + y) >= gone)
    assert.deepEqual([board.length, new Set(board.map((p) => p.id)).size], [36, 36])
    b = board
  }
  const still = b.findIndex((_, i) => i % 6 < 5 && !lined(b.with(i, b[i + 1]).with(i + 1, b[i])).size)
  assert.equal(play(b, still, still + 1, rng), null, 'a swap that lines nothing up is not a move')

  const g = game()
  const s = g.save
  Object.assign(s, { wave: 12, runMaxWave: 11, maxWaveEver: 60, eventAt: 999, lives: 5, seenDialogues: Object.keys(narrative.dialogues) })
  Object.assign(g, { fighting: true, queue: [], enemies: [] })
  const haul = { coin: 20, wall: 9, steel: 4, spark: 5, folk: 8 }
  assert.ok(!sim.haulIn(g, haul), 'nothing before the tide goes down')
  sim.step(g, 0.01)
  decideAll(g)
  assert.ok(s.tide.ready)
  assert.deepEqual(parseSave(JSON.parse(JSON.stringify(s))).tide, s.tide)
  const [gold, folk, lives] = [s.gold, s.folk, s.lives]
  assert.ok(sim.haulIn(g, haul) && !sim.haulIn(g, haul))
  assert.ok(s.gold > gold)
  assert.deepEqual([s.folk - folk, s.lives - lives, g.buffs.dmg, g.buffs.haste], [2, 3, 6, 10])
})

test('cards that act outside the tower numbers', () => {
  const g = game()
  const s = g.save
  s.maxWaveEver = 60
  s.gold = 1e6
  sim.build(g, 2, 'archer')
  assert.deepEqual(activeCards(['drum', 'hermit', 'encore', 'mirror']), ['drum', 'hermit', 'drum', 'drum'])
  for (const id of CARD_IDS) {
    s.cards.deck = [id]
    const m = sim.getMods(g)
    assert.ok(sim.towerStats(s.towers[0], m).dmg > 0 && sim.maxLives(m) >= 5, id)
  }
  s.cards = { ...newCards(), offer: ['mason'], pending: 1 }
  sim.takeCard(g, 'mason')
  assert.equal(s.lives, 30)
  s.cards.deck = ['pact', 'runes']
  sim.startWave(g)
  assert.equal(s.lives, 28)
  assert.ok(Math.abs(sim.spellCooldown(s, 'meteor') - 14.4) < 1e-9)
  s.cards.deck = ['phoenix']
  sim.spawn(g, 'raider', 1, 1, 700)
  s.lives = 0
  sim.step(g, 0.01)
  assert.deepEqual([s.breaches, s.lives, s.cards.deck.length, g.enemies.filter((e) => e.hp > 0).length], [0, 20, 0, 0])
})

test('fusions merge two towers into one plot without printing gold', () => {
  for (const to of FUSION_IDS) {
    const g = game()
    const [a, b] = TOWERS[to].fusion!
    g.save.gold = 1e12
    g.save.maxWaveEver = 60
    assert.equal(sim.build(g, 3, to), false, 'not for sale')
    sim.build(g, 0, a)
    sim.build(g, 1, b)
    assert.equal(sim.fuse(g, 0, to), false, 'needs level 5')
    sim.upgrade(g, 0, 20)
    sim.upgrade(g, 1, 20)
    const before = g.save.gold + g.save.towers.reduce((n, t) => n + t.spent, 0)
    assert.ok(sim.fuse(g, 0, to), to)
    assert.deepEqual(g.save.towers.map((t) => [t.slot, t.type]), [[0, to]])
    assert.ok(g.save.gold + sim.sellValue(g.save.towers[0]) < before)
    assert.deepEqual(g.save.fused, [to])
  }
})

test('enemies use their tricks', () => {
  for (const [id, def] of Object.entries(ENEMIES)) if (def.note) assert.ok(waveGroups(def.fromWave).some((x) => x.type === id), id)
  const g = game()
  const m = sim.getMods(g)
  const spawned = (type: sim.Enemy['type']) => {
    sim.spawn(g, type, 20, 1, 100)
    return g.enemies.at(-1)!
  }
  const a = { ...TOWERS.archer.attack, dmg: 1, crit: 0 }
  const pod = spawned('pod')
  sim.hit(g, pod, { ...a, dmg: 1e9 }, m)
  assert.equal(g.enemies.filter((e) => e.type === 'mite').length, 3)
  const aegis = spawned('aegis')
  sim.hit(g, aegis, a, m)
  assert.equal(aegis.shield, 5)
  sim.hit(g, aegis, { ...a, corrode: 0.1, push: 30 }, m)
  assert.ok(Math.abs(aegis.armor - 0.1) < 1e-9 && aegis.dist === 70)
})

const ascended = (astral: Save['astral'], wave = 51) => {
  const g = game()
  g.save.astral = astral
  sim.debugJump(g, wave)
  decideAll(g)
  return g
}

test('a plan rebuilds the last defense by itself, with stand-ins until the gold arrives', () => {
  const g = ascended({ architect: 1 })
  const s = g.save
  s.gold = 1e9
  sim.build(g, 2, 'archer')
  sim.build(g, 3, 'mage')
  sim.build(g, 4, 'archer')
  sim.build(g, 5, 'palisade')
  sim.upgrade(g, 3, 9)
  sim.chooseBranch(g, 3, 1)
  sim.upgrade(g, 4, 4)
  sim.upgrade(g, 5, 4)
  assert.ok(sim.fuse(g, 4, 'watch'))
  assert.ok(sim.prestige(g))
  s.auto = { ...s.auto, upgrade: false }
  s.fragments = 10
  assert.ok(sim.buyAstral(g, 'blueprint'))
  assert.deepEqual(s.plans[0].map((p) => [p.slot, p.type]), [[2, 'archer'], [3, 'mage'], [4, 'watch']])
  run(g, 1.5)
  assert.ok(sim.towerAt(s, 2) && s.gold < 60, 'spends what it has')
  s.gold = 200
  run(g, 1)
  assert.ok(s.towers.some(sim.isStandIn), 'an archer holds an expensive plot')
  s.gold = 1e6
  run(g, 3)
  assert.deepEqual(s.towers.map((t) => [t.slot, t.type]).sort(), [[2, 'archer'], [3, 'mage'], [4, 'watch']])
  assert.equal(sim.planMissing(s, sim.getMods(g)).length, 0)
  sim.upgrade(g, 3, 9)
  run(g, 1)
  assert.equal(sim.towerAt(s, 3)!.branch, 1, 'takes the saved specialization')
  sim.sell(g, 3)
  run(g, 2)
  assert.ok(!s.auto.build && !sim.towerAt(s, 3), 'selling is respected')
  assert.deepEqual(parseSave(JSON.parse(JSON.stringify(s))).plans, s.plans)
})

test('the plan changes shape against the armor of the horde and goes back with what was spent meanwhile', () => {
  const g = ascended({ architect: 1, blueprint: 1 })
  const s = g.save
  const all = () => s.towers.map(({ type, slot, level, branch }) => ({ type, slot, level, branch }))
  Object.assign(s, { wave: 33, maxWaveEver: 60, gold: 1e7 })
  s.auto = { ...s.auto, upgrade: false, guild: false }
  for (const slot of [2, 3, 4]) sim.build(g, slot, 'cannon')
  sim.build(g, 5, 'mage')
  sim.build(g, 6, 'mint')
  for (const slot of [2, 3, 4]) sim.upgrade(g, slot, 24)
  sim.savePlan(g, 0)
  sim.build(g, 8, 'cannon')
  const before = all()
  s.gold = 0
  s.scales = { element: 'fire', at: 34 }
  run(g, 1)
  assert.deepEqual(all(), before, 'not before the armor arrives')
  s.scales.at = 33
  s.auto.adapt = false
  run(g, 1)
  assert.deepEqual(all(), before, 'only if the player wants it')
  s.auto.adapt = true
  run(g, 2)
  const changed = s.towers.filter((t) => t.was)
  assert.ok(changed.length > 0 && changed.every((t) => [2, 3, 4].includes(t.slot) && TOWERS[t.type].attack.element !== 'fire'))
  assert.equal(sim.towerAt(s, 8)!.type, 'cannon', 'what the player put on their own stays')
  assert.equal(s.gold < 1e5, true, 'it gives no gold')
  assert.deepEqual(parseSave(JSON.parse(JSON.stringify(s))).towers, s.towers)
  assert.equal(sim.planMissing(s, sim.getMods(g)).length, 0)
  const [one] = changed
  s.gold = 1e7
  sim.upgrade(g, one.slot, 10)
  s.scales = null
  run(g, 1)
  const after = all()
  assert.ok(after.every((t, i) => t.type === before[i].type && t.branch === before[i].branch && t.level === before[i].level + (t.slot === one.slot ? t.level - before[i].level : 0)))
  assert.ok(sim.towerAt(s, one.slot)!.level > 25, 'the levels bought meanwhile come along')
  assert.ok(s.towers.every((t) => !t.was))
})

test('a plan leaves towers the player put elsewhere alone', () => {
  const g = ascended({ blueprint: 1 }, 40)
  g.save.plans[0] = [{ slot: 2, type: 'cannon', branch: null }]
  g.save.gold = 1e6
  sim.build(g, 2, 'mage')
  run(g, 2)
  assert.equal(sim.towerAt(g.save, 2)!.type, 'mage')
})

test('each map has its own plots, plans and record, and both gates are used', () => {
  const g = ascended({ blueprint: 1 })
  const s = g.save
  s.gold = 1e6
  sim.build(g, 2, 'archer')
  assert.ok(sim.savePlan(g, 0))
  s.mapBest.valley = 50
  assert.ok(sim.prestige(g, null, 'gates'))
  s.auto = { ...s.auto, upgrade: false }
  s.gold = 1e6
  run(g, 1)
  assert.deepEqual([s.map, s.towers.length, sim.build(g, 2, 'archer')], ['gates', 0, false], 'the valley plan waits')
  const [plot] = FIELDS.gates[0].slots
  assert.ok(sim.build(g, plot, 'archer') && sim.savePlan(g, 0))
  assert.deepEqual(s.plans[0].map((p) => p.slot), [2, plot], 'one plan, a defense per map')
  sim.startWave(g)
  for (let i = 0; i < 60; i++) sim.step(g, 0.05)
  assert.equal(new Set(g.enemies.map((e) => e.road)).size, 2)
  const back = parseSave(JSON.parse(JSON.stringify(s)))
  assert.deepEqual([back.map, back.towers.length, back.plans, back.mapBest], ['gates', 1, s.plans, { valley: 50 }])
  assert.deepEqual(parseSave({ version: 1, map: 'toString', maxWaveEver: 9 }).mapBest, { valley: 9 })
})

test('astral upgrades that act outside the modifiers', () => {
  const g = ascended({ vanguard: 2, foundations: 1, deck: 1, steward: 1, geometry: 5 })
  const s = g.save
  assert.ok(sim.prestige(g))
  assert.deepEqual([s.wave, s.runMaxWave, s.cards.pending], [11, 10, 2])
  assert.ok(s.gold > 500)
  sim.build(g, 2, 'archer')
  sim.build(g, 3, 'archer')
  assert.equal(s.towers[0].level, 3)
  assert.ok(Math.abs(sim.getMods(g).rows[1].power - 1.225) < 1e-9)
  assert.equal(deckSize(s), 6)
  run(g, 1)
  assert.ok(Object.keys(s.guild).length > 0, 'the steward shops')
})

test('new land opens plots without moving whoever is on the road, and the deck grows to 15', () => {
  const g = ascended({ legacy: 2 })
  const s = g.save
  Object.assign(s, { gold: 1e9, fragments: 1e9 })
  assert.equal(sim.build(g, 26, 'archer'), false, 'not ours yet')
  sim.spawn(g, 'raider', 1, 1, 700)
  const [e] = g.enemies
  const at = [e.x, e.y]
  assert.ok(sim.buyAstral(g, 'estate'))
  assert.deepEqual(pointAt(FIELDS.valley[1], e.dist), at.map((v) => v))
  assert.ok(sim.build(g, 26, 'archer'))
  assert.equal(parseSave(JSON.parse(JSON.stringify(s))).towers.length, 1)
  assert.equal(parseSave({ ...s, astral: {} }).towers.length, 0, 'no plot, no tower')
  while (sim.buyAstral(g, 'deck'));
  assert.equal(deckSize(s), 15)
})

test('bosses warn, then use their power, unless a spell interrupts them', () => {
  const arena = (wave: number) => {
    const g = game()
    g.save.maxWaveEver = 60
    g.save.gold = 1e6
    sim.build(g, 4, 'archer')
    sim.spawn(g, 'boss', wave, 1, 700)
    const [boss] = g.enemies
    boss.hp = boss.maxHp = 1e12
    boss.powerIn = 0
    sim.step(g, 0.01)
    assert.ok(boss.windup > 0)
    const at = boss.dist
    for (let i = 0; i < 40; i++) sim.step(g, 0.05)
    assert.equal(boss.dist, at, 'stands still while it warns')
    return { g, boss, at, finish: () => { for (let i = 0; i < 20; i++) sim.step(g, 0.05) } }
  }
  const charge = arena(10)
  charge.finish()
  assert.ok(charge.boss.dash > 0)
  const brood = arena(20)
  brood.finish()
  assert.equal(brood.g.enemies.filter((e) => e.type === 'mite').length, 5)
  const ward = arena(30)
  ward.finish()
  assert.ok(ward.boss.ward > 0)
  const hush = arena(40)
  hush.finish()
  assert.ok(hush.g.hushed.left > 0 && hush.g.hushed.row === rowOf(4))
  const rift = arena(50)
  rift.finish()
  assert.ok(rift.boss.dist >= rift.at + 130 && rift.g.enemies.length === 4)
  const spoiled = arena(40)
  assert.ok(sim.cast(spoiled.g, 'frost'))
  spoiled.finish()
  assert.deepEqual([spoiled.boss.windup, spoiled.g.hushed.left > 0, spoiled.g.save.stats.interrupts], [0, false, 1])
})

test('a challenge bends the run and pays on the next ascension', () => {
  const under = (id: Save['challenge']) => {
    const g = ascended({ vanguard: 2 })
    assert.ok(sim.prestige(g, id))
    g.save.gold = 1e9
    g.save.maxWaveEver = 60
    sim.build(g, 2, 'archer')
    return g
  }
  const dmg = (g: sim.Game) => sim.towerStats(g.save.towers[0], sim.getMods(g)).dmg
  const plain = under(null)
  assert.equal(dmg(under('fire')) * 2, dmg(plain))
  assert.equal(under('paper').save.lives, 5)
  assert.deepEqual([plain.save.cards.pending, under('bare').save.cards.pending], [2, 0])
  assert.equal(sim.sell(under('keep'), 2), false)
  assert.equal(sim.groupsOf(under('duo').save, 10).at(-1)!.count, 2)
  const g = under('mute')
  sim.spawn(g, 'raider', 1, 1, 700)
  assert.equal(sim.cast(g, 'frost'), false)
  sim.debugJump(g, 91)
  const paid = sim.prestigeGain(g)
  assert.deepEqual(parseSave(JSON.parse(JSON.stringify(g.save))).challenge, 'mute')
  sim.abandonChallenge(g)
  assert.ok(paid > sim.prestigeGain(g) * 1.18)
  g.save.challenge = 'mute'
  sim.prestige(g)
  assert.deepEqual([g.save.challenge, g.save.trials.mute], [null, 90])
})

test('missions count from when they were dealt; feats pay once', () => {
  const g = game()
  const s = g.save
  s.stats.kills = 500
  s.missions = [{ id: 'kills', from: 500 }]
  sim.build(g, 4, 'archer')
  sim.step(g, 0.01)
  assert.equal(new Set(s.missions.map((m) => m.id)).size, 3)
  assert.equal(sim.claimMission(g, 'kills'), false)
  s.stats.kills += 120
  const { gold } = s
  assert.ok(sim.claimMission(g, 'kills') && s.gold > gold && s.missions.length === 3)
  assert.ok(!s.missions.some((m) => m.id === 'kills'))
  s.maxWaveEver = 25
  for (let i = 0; i < 30; i++) sim.step(g, 0.05)
  assert.deepEqual([s.feats, s.fragments], [['wave10', 'wave25'], 2])
  const back = parseSave(JSON.parse(JSON.stringify(s)))
  assert.deepEqual([back.feats, back.missions.length, back.stats.missions], [s.feats, 3, 1])
  assert.deepEqual(parseSave({ version: 1, missions: [{ id: 'x' }, 4], feats: ['toString'] }).missions, [])
})

test('the guide teaches one thing at a time, forgets what was done, and leaves veterans alone', () => {
  const g = game()
  const s = g.save
  assert.equal(currentLesson(g), 'build')
  sim.build(g, 4, 'archer')
  assert.equal(currentLesson(g), 'call')
  sim.callWave(g)
  assert.equal(currentLesson(g), null)
  assert.deepEqual([isOpen(s, 'guild'), isOpen(s, 'menu'), comingUp(s)], [false, false, { wave: 3, what: 'el Gremio y Empalizada' }])
  sim.debugJump(g, 3)
  Object.assign(s, { gold: 100, stats: { ...s.stats, upgrades: 1 } })
  assert.ok(isOpen(s, 'guild') && currentLesson(g) === 'guild')
  sim.buyGuild(g, 'forge')
  assert.notEqual(currentLesson(g), 'guild')
  s.guild = {}
  assert.notEqual(currentLesson(g), 'guild', 'learned for good')
  assert.deepEqual(parseSave(JSON.parse(JSON.stringify(s))).lessons, s.lessons)
  assert.deepEqual(parseSave({ version: 1, maxWaveEver: 30 }).lessons, LESSON_IDS)
  assert.equal(comingUp({ ...s, maxWaveEver: 80 }), null)
})

test('visitors come, wait, leave, and every deal keeps the run sane', () => {
  const g = ascended({}, 6)
  const s = g.save
  s.eventAt = 7
  sim.build(g, 4, 'archer')
  s.gold = 1e6
  sim.upgrade(g, 4, 60)
  sim.callWave(g)
  while (!s.event) run(g, 1)
  assert.equal(s.runMaxWave, 7, 'the card wave stays free')
  assert.deepEqual(parseSave(JSON.parse(JSON.stringify(s))).event, s.event)
  while (s.event) run(g, 1)
  assert.ok(s.runMaxWave <= 10 && s.eventAt >= 13)
  for (const id of EVENT_IDS)
    for (let i = 0; i < 3; i++) {
      s.maxWaveEver = 60
      s.towers.length = 1
      Object.assign(s, { gold: 1e6, lives: 15, omen: null, event: { id, left: 1 }, cards: { ...newCards(), deck: ['drum'] } })
      const deal = sim.deals(g)[i]
      if (!deal) continue
      assert.ok(deal.ok && sim.takeDeal(g, i), `${id} ${i}`)
      assert.ok(!s.event && s.gold >= 0 && s.lives > 0 && new Set(s.cards.deck).size === s.cards.deck.length)
    }
  assert.equal(sim.takeDeal(g, 0), false, 'nobody there')
  s.omen = { hp: 1.6, gold: 2.5, left: 1 }
  sim.spawn(g, 'raider', 5, 10)
  s.omen = null
  sim.spawn(g, 'raider', 5, 10)
  const [cursed, plain] = g.enemies.slice(-2)
  assert.ok(Math.abs(cursed.hp / plain.hp - 1.6) < 1e-9 && cursed.gold === 25)
})

test('the daily run is the same for everybody, ignores the career, and ends with the wall', () => {
  const rich = newSave()
  Object.assign(rich, { astral: { might: 50 }, relics: { horn: 9 }, gold: 1e9 })
  const day = '2026-12-25'
  const [a, b] = [sim.createGame(newDaily(day, newSave()), seeded(1)), sim.createGame(newDaily(day, rich), seeded(2))]
  const face = (g: sim.Game) => {
    sim.openOffer(g)
    const { map, challenge, gold, cards, astral, relics } = g.save
    return { map, challenge, gold, cards, astral, relics }
  }
  assert.deepEqual(face(a), face(b))
  for (const g of [a, b]) sim.takeCard(g, g.save.cards.offer[1])
  a.save.cards.pending = b.save.cards.pending = 1
  assert.deepEqual(face(a), face(b))
  const days = Array.from({ length: 28 }, (_, i) => newDaily(`2027-02-${String(i + 1).padStart(2, '0')}`, rich))
  assert.ok(new Set(days.map((s) => s.map + s.challenge + s.cards.deck)).size > 20)
  const s = a.save
  a.save.runMaxWave = 60
  sim.debugJump(a, 60)
  assert.deepEqual([a.decision, sim.prestige(a), a.dialogue.length], [null, false, 0])
  assert.deepEqual(parseSave(JSON.parse(JSON.stringify(s))), s)
  s.lives = 0
  sim.step(a, 0.01)
  const { time } = s.run
  sim.step(a, 1)
  assert.deepEqual([a.over, s.breaches, s.run.time], [true, 0, time])
  assert.deepEqual([dailyPrize(DAILY_START - 1), dailyPrize(DAILY_START + 20)], [0, 5])
  assert.equal(parseSave({ version: 1, daily: '../x', dailies: { date: 4 } }).daily, null)
})

test('a run that stops making progress says it is time to ascend, once', () => {
  const g = game()
  const s = g.save
  Object.assign(s, { runMaxWave: 60, wave: 61, maxWaveEver: 0 })
  const heard = () => g.toasts.filter((t) => t.text.includes('ascender')).length
  s.run.time = 100
  run(g, 1)
  assert.equal(heard(), 0)
  s.run.time = 300
  run(g, 5)
  assert.equal(heard(), 1)
})

test('breaking the Seal trades the astral tree for rules that stay', () => {
  const g = ascended({ might: 6, architect: 1 })
  const s = g.save
  assert.equal(sim.sealGain(s), 0, 'an ending comes first')
  Object.assign(s, { endingsUnlocked: [narrative.endings[0].id], fragments: 340 })
  assert.equal(sim.sealGain(s), 3)
  Object.assign(s, { maxWaveEver: 60, relics: { [RELICS[0].id]: 2 }, gear: { boots: 1 } })
  assert.ok(sim.breakSeal(g))
  assert.deepEqual([s.shards, s.breaks, s.fragments, s.astral, s.wave, s.gear.boots, s.relics[RELICS[0].id]], [3, 1, 0, {}, 1, 1, 2])
  assert.ok(!sim.breakSeal(g), 'nothing left to trade')
  assert.ok(sim.buySeal(g, 'duet') && !sim.buySeal(g, 'hand'))
  assert.equal(sim.squad(s).length, 2)
  sim.chooseHero(g, 'archmage_lyra')
  assert.deepEqual(sim.squad(s), ['archmage_lyra', 'captain_mara'])
  sim.sendHero(g, 100, 200, 1)
  assert.deepEqual([g.heroes[1].tx, g.heroes[1].ty], [100, 200])
  s.shards = 100
  for (const id of ['memory', 'hand', 'tempo', 'double', 'graft', 'calm'] as const) assert.ok(sim.buySeal(g, id))
  assert.ok(s.astral.architect && s.astral.blueprint && sim.topSpeed(s) === 4)
  assert.equal(drawOffer(s, seeded()).length, 4)
  s.gold = 1e9
  sim.build(g, 4, 'cannon')
  const [t] = s.towers
  Object.assign(t, { level: 50, branch: 0 })
  const rate = () => sim.towerStats(t, sim.getMods(g)).rate
  const grafted = rate()
  s.seal.graft = 0
  assert.ok(Math.abs(grafted / rate() - 2.6) < 1e-9)
  g.fighting = true
  sim.spawn(g, 'golem', 5, 0, 300)
  g.queue = [{ type: 'golem', at: 1e9, road: 0 }]
  assert.ok(sim.cast(g, 'frost'))
  Object.assign(g.enemies[0], { frozen: 0, hp: 1e15, maxHp: 1e15 })
  for (let i = 0; i < 65; i++) sim.step(g, 0.05)
  assert.ok(g.enemies[0].frozen > 0)
  assert.deepEqual(parseSave(JSON.parse(JSON.stringify(s))).seal, { duet: 1, memory: 1, hand: 1, tempo: 1, double: 1, calm: 1 })
})

test('the bestiary counts kills for good, rewards pages and gives every enemy a weakness', () => {
  assert.deepEqual([10, 20, 30, 40, 50, 60].map((w) => beastOf('boss', w)), ['vorgath', 'ash', 'aldren', 'warden', 'nyx', 'vorgath'])
  const g = sim.createGame(newSave(), seeded())
  const s = g.save
  const m = sim.getMods(g)
  const blow = (element: 'phys' | 'fire' | 'ice', type: sim.Enemy['type'] = 'raider') => {
    g.enemies = []
    sim.spawn(g, type, 10, 0)
    const [e] = g.enemies
    e.hp = e.maxHp = 1e6
    e.armor = 0
    sim.hit(g, e, { ...TOWERS.archer.attack, element, crit: 0, bleed: 0, burn: 0, slow: 0, dmg: 100 }, m)
    return Math.round(1e6 - e.hp)
  }
  assert.deepEqual([blow('phys'), blow('fire'), blow('ice', 'boss')], [100, 125, 125])
  s.slain.raider = 49
  g.enemies[0].type = 'raider'
  g.enemies[0].hp = 1
  sim.hit(g, g.enemies[0], { ...TOWERS.archer.attack, dmg: 1e6 }, m)
  assert.deepEqual([s.slain.raider, partsOf(s, 'raider'), blow('phys')], [50, 1, 105])
  assert.deepEqual(parseSave({ version: 1, slain: { raider: 5e6, dragon: 3, nyx: -2 } }).slain, { raider: 5e6 })
})

test('the weekly siege: same titan for all, parts to break, phases that harden, and no way past the castle', () => {
  assert.deepEqual([weekOf(new Date(2026, 11, 25)), weekOf(new Date(2027, 0, 1)), weekOf(new Date(2024, 11, 30))], ['2026-W52', '2026-W53', '2025-W01'])
  const weeks = Array.from({ length: 52 }, (_, i) => siegeRules(`2027-W${String(i + 1).padStart(2, '0')}`))
  assert.deepEqual([new Set(weeks.map((x) => x.map)).size, new Set(weeks.map((x) => x.titan.name)).size], [4, 5])
  const g = sim.createGame(newSiege('2026-W52', newSave()), seeded())
  const s = g.save
  assert.deepEqual(parseSave(JSON.parse(JSON.stringify(s))), s)
  const [plot] = FIELDS[s.map][0].slots
  assert.ok(sim.build(g, plot, 'archer') && sim.callWave(g))
  while (!g.enemies.some((e) => e.parts)) sim.step(g, 0.05)
  const titan = g.enemies.find((e) => e.parts)!
  const a = { ...TOWERS.archer.attack, crit: 0, bleed: 0, pierce: 1, dmg: 10 }
  const m = sim.getMods(g)
  const body = () => {
    const { hp } = titan
    sim.hit(g, titan, a, m)
    return hp - titan.hp
  }
  assert.deepEqual([g.focus, body()], ['shield', 0])
  sim.aimAt(g, 'shield')
  const guarded = body()
  sim.aimAt(g, 'shield')
  const { gold } = s
  sim.hit(g, titan, { ...a, dmg: 1e9 }, m)
  assert.ok(titan.parts!.shield === 0 && g.focus === null && s.gold > gold && titan.hp > 0)
  assert.ok(Math.abs(body() / guarded - 2.5) < 1e-6)
  titan.hp = titan.maxHp * 0.4
  sim.step(g, 0.01)
  assert.equal(s.run.score, 60)
  sim.hit(g, titan, { ...a, dmg: 1e12 }, m)
  g.queue = []
  g.enemies = []
  sim.step(g, 0.01)
  assert.deepEqual([s.run.score, s.wave, siegePrize(100)], [100, 25, 3])
  sim.startWave(g)
  while (!g.enemies.some((e) => e.parts)) sim.step(g, 0.05)
  const next = g.enemies.find((e) => e.parts)!
  assert.ok(next.maxHp > titan.maxHp * 2)
  s.cards.deck = ['phoenix']
  next.dist = 1e6
  sim.step(g, 0.01)
  assert.deepEqual([g.over, s.breaches], [true, 0])
})

test('expeditions: a road that never dead-ends, stops that pay, and an end on both sides', () => {
  for (let i = 0; i < 200; i++) {
    const map = tripMap(`exp-${i}`)
    for (const [f, stops] of map.slice(0, -1).entries()) {
      if (f) assert.ok(stops.includes('fight'))
      for (const lane of [0, 1, 2]) assert.ok(!stops[lane] || map[f + 1].some((next, to) => next && touches(lane, to)), `exp-${i} floor ${f}`)
    }
  }
  const g = sim.createGame(newTrip('exp-7', 1, newSave()), seeded())
  const s = g.save
  s.gold = 1e9
  assert.equal(sim.canCallWave(g), false)
  for (const slot of fieldOf(s).slots.slice(0, 8)) sim.build(g, slot, 'archer')
  run(g, 30)
  assert.equal(g.fighting, false, 'nobody comes while choosing the way')
  assert.equal(sim.goTo(g, 0), false)
  for (const t of s.towers) t.level = 200
  while (!g.over) {
    const lane = waysOn(s).sort((a, b) => (tripMap(s.daily!)[s.trip!.path.length][a] === 'shop' ? -1 : 1) - (tripMap(s.daily!)[s.trip!.path.length][b] === 'shop' ? -1 : 1))[0]
    assert.ok(sim.goTo(g, lane))
    const stop = stopOf(s)!
    const { pending } = s.cards
    if (stop === 'shop') {
      const [{ cost }] = sim.deals(g)
      sim.takeDeal(g, 0)
      assert.ok(sim.deals(g)[0].cost > cost, 'the shop stays open, dearer')
      sim.takeDeal(g, 4)
      assert.deepEqual([s.event, s.cards.pending], [null, pending + 1])
    } else if (stop === 'visit') s.event = null
    else {
      // Leaving halfway comes back to the same stop.
      assert.deepEqual(parseSave(JSON.parse(JSON.stringify(s))).trip, s.trip)
      assert.equal(s.trip!.left, STOPS[stop].waves)
      for (let i = 0; i < 300 && s.trip!.left; i++) run(g, 1)
      assert.equal(s.trip!.left, 0)
      if (stop !== 'boss') assert.equal(s.cards.pending, pending + 1)
    }
  }
  assert.deepEqual([s.trip!.won, s.trip!.path.length, tripPrize(s.trip!)], [true, FLOORS, FLOORS + 6])
  // A way that isn't on the map is cut where it goes wrong.
  assert.deepEqual(parseSave({ version: 1, daily: 'exp-7', trip: { level: 99, path: [1, 9, 1], left: 50 } }).trip, { level: 20, path: [1], left: 3, bought: 0, won: false })
  assert.equal(parseSave({ version: 1, daily: 'exp-../x', trip: {} }).trip, null)
  const lost = sim.createGame(newTrip('exp-8', 1, newSave()), seeded())
  sim.build(lost, fieldOf(lost.save).slots[0], 'archer')
  sim.goTo(lost, 1)
  lost.save.lives = 0
  run(lost, 1)
  assert.deepEqual([lost.over, tripPrize(lost.save.trip!)], [true, 0])
})

test('cards evolve next to their tower, keep their place, and are never dealt', () => {
  for (const to of EVOLVED) {
    const { card, tower, level } = CARDS[to].from!
    const g = game()
    const s = g.save
    s.cards.deck = ['drum', card as CardId]
    const put = { type: tower, slot: 0, level: level - 1, branch: null, spent: 0 }
    s.towers = [put]
    run(g, 1)
    assert.deepEqual([s.cards.deck, s.recipes], [['drum', card], []], `${to} waits for its level`)
    const before = sim.towerStats(put, sim.getMods(g))
    put.level++
    run(g, 1)
    assert.deepEqual([s.cards.deck, s.recipes], [['drum', to], [to]])
    const after = sim.towerStats(put, sim.getMods(g))
    if (CARDS[to].play && !['philosopher'].includes(to)) assert.ok(after.dmg > before.dmg * 1.2, `${to} is worth it`)
    assert.deepEqual(parseSave(JSON.parse(JSON.stringify(s))).recipes, [to])
    s.maxWaveEver = 100
    const dealt = Array.from({ length: 60 }, (_, i) => drawOffer(s, seeded(i + 1))).flat()
    assert.ok(!dealt.some((id) => CARDS[id].from || id === card))
  }
})

test('a challenge link brings the same run and a mark, and nothing it could break', () => {
  const mine = newTrip('exp-7', 3, newSave())
  mine.runMaxWave = 22
  const lost = duelCode(duelOf(mine))
  assert.equal(lost, 'exp-7.3.22')
  Object.assign(mine.trip!, { won: true })
  mine.run.time = 452
  const [slow, fast] = [duelOf(mine), duelOf({ ...mine, run: { ...mine.run, time: 300 } })]
  assert.ok(fast.mark > slow.mark && slow.mark > 22)
  assert.equal(markText(slow.mark), 'ganar en menos de 7:32')
  const theirs = newDuel(parseDuel(duelCode(slow))!, { ...newSave(), fragments: 500 })
  assert.deepEqual([theirs.map, theirs.cards.deck, theirs.trip!.level, theirs.rival, theirs.fragments], [mine.map, mine.cards.deck, 3, slow.mark, 0])
  assert.deepEqual(parseSave(JSON.parse(JSON.stringify(theirs))).rival, slow.mark)
  const daily = newDuel(parseDuel('2026-12-25.1.31')!, newSave())
  assert.deepEqual([daily.daily, daily.rival, daily.cards.deck], ['2026-12-25', 31, newDaily('2026-12-25', newSave()).cards.deck])
  for (const bad of ['', 'exp-7', 'exp-7.3', 'exp-7.3.999999', 'exp-../x.1.1', '2026-W52.1.100', 'exp-7.3.22<b>', null, 4]) assert.equal(parseDuel(bad), null, String(bad))
  assert.equal(parseSave({ version: 1, duel: '<img>' }).duel, null)
})

test('each map has its own rule', () => {
  const on = (map: Save['map'], wave: number) => {
    const g = game()
    Object.assign(g.save, { map, wave, maxWaveEver: 60 })
    return g
  }
  // The ford slows whoever walks through it.
  const walk = (map: Save['map'], left: number) => {
    const g = on(map, 1)
    sim.spawn(g, 'raider', 1, 0, fieldOf(g.save).len - left)
    const from = g.enemies[0].dist
    sim.step(g, 0.1)
    return g.enemies[0].dist - from
  }
  assert.ok(Math.abs(walk('valley', 770) / walk('valley', 1200) - 0.6) < 0.01)
  assert.equal(walk('cross', 770), walk('cross', 1200))
  // Nights come at the end of each ten.
  const range = (wave: number) => sim.getMods(on('cross', wave)).range
  assert.deepEqual([range(6), range(7), range(10), range(11)], [1, 0.8, 0.8, 1])
  assert.equal(sim.getMods(on('valley', 7)).range, 1)
  // A fallen bridge sends everyone through the other gate, one side each time.
  const roads = (wave: number) => {
    const g = on('gates', wave)
    sim.startWave(g)
    return [...new Set(g.queue.map((q) => q.road))].sort()
  }
  assert.deepEqual([roads(5), roads(11), roads(14), roads(15), roads(21)], [[0, 1], [0], [0], [0, 1], [1]])
  // Rocks fall on the one ahead, but don't finish bosses.
  const g = on('cliffs', 1)
  sim.spawn(g, 'raider', 1, 0, 300)
  g.rockIn = 0.05
  const { maxHp } = g.enemies[0]
  run(g, 1)
  assert.ok(Math.abs(g.enemies[0].hp / maxHp - 0.8) < 0.01)
})

test('a defense travels in a link and the horde is measured against it', () => {
  const mine = newSave()
  Object.assign(mine, { map: 'gates', astral: { estate: 1 } })
  mine.cards.deck = [CARD_IDS[0], CARD_IDS[3], 'phoenix']
  mine.towers = fieldOf(mine).slots.slice(0, 12).map((slot, i) => ({ type: (['archer', 'cannon', 'mage'] as const)[i % 3], slot, level: 10 + i, branch: i % 2 ? 1 : null, spent: 9 }))
  const code = raidCode(mine)
  const theirs = parseRaid(code)!
  assert.deepEqual(theirs.towers.map(({ type, slot, level, branch }) => [type, slot, level, branch]), mine.towers.map(({ type, slot, level, branch }) => [type, slot, level, branch]))
  assert.deepEqual([theirs.map, theirs.astral.estate, theirs.cards.deck], ['gates', 1, [CARD_IDS[0], CARD_IDS[3]]])
  assert.equal(parseSave({ version: 1, foe: code }).foe, code)
  for (const bad of ['', null, code + '!', code.slice(0, -1), '190..000010', '100..zzzzz2', '100..<b>', `${code}${code.slice(-6)}`]) assert.equal(parseRaid(bad), null, String(bad))
  // The place in these lists is the meaning of old links: add at the end, never in between.
  assert.deepEqual(MAP_IDS.slice(0, 4), ['valley', 'cliffs', 'cross', 'gates'])
  assert.deepEqual([TOWER_IDS.indexOf('beacon'), CARD_IDS.indexOf('phoenix')], [23, 43])

  const g = sim.createGame(newRaid(code), seeded())
  assert.deepEqual(newRaid(code).raid, g.save.raid)
  assert.equal(sim.callWave(g), false)
  assert.equal(attack(g), false)
  const [first] = forHire(code)
  g.save.raid!.army = Array.from({ length: 9 }, () => ({ type: first, road: 0 }))
  assert.equal(attack(g), false, 'more than the purse holds')
  g.save.raid!.army.length = 2
  assert.ok(attack(g))
  assert.equal(usePower(g, 'ward'), false, 'nobody out yet')
  run(g, 1)
  assert.ok(usePower(g, 'ward') && !usePower(g, 'ward'))
  while (g.save.raid!.round === 1 && !g.over) run(g, 1)
  const { points, round, used, reach } = g.save.raid!
  assert.deepEqual([round, used, points], [2, [], ROUND_POINTS[0] - costOf([{ type: first, road: 0 }, { type: first, road: 0 }]) + ROUND_POINTS[1]])
  assert.ok(reach > 0.1 && g.save.gold >= 0 && !g.golden.length)
  // A wall that can't stand anything falls, and that ends it.
  g.save.lives = 1
  g.save.raid!.hp = 1e12
  g.save.raid!.army = [{ type: first, road: 0 }]
  attack(g)
  for (let i = 0; i < 200 && !g.over; i++) run(g, 1)
  assert.ok(g.over && g.save.lives <= 0)
})

test('a relay goes on from one player to the next exactly as it was left', () => {
  const first = firstRelay(seeded())
  const g = sim.createGame(newRelay(first, newSave()), seeded())
  const s = g.save
  assert.deepEqual([s.wave, s.relay!.until, s.relay!.legs], [1, LEG, []])
  s.gold = 1e9
  for (const [i, type] of (['archer', 'cannon', 'mage'] as const).entries()) sim.build(g, fieldOf(s).slots[i], type)
  sim.upgrade(g, s.towers[0].slot, 14)
  sim.chooseBranch(g, s.towers[0].slot, 1)
  sim.buyGuild(g, 'forge')
  s.cards.deck = ['twins', 'hermit']
  Object.assign(s.cards, { gems: { hermit: 'ruby' }, hands: { pair: 2, prism: 1 }, loose: ['onyx', 'amber'] })
  s.gold = 123456
  Object.assign(s, { wave: LEG, runMaxWave: LEG - 1, lives: 9 })
  // The last wave of the leg can not be hurried past.
  g.fighting = true
  assert.ok(!sim.canCallWave(g))
  g.enemies.length = g.queue.length = 0
  run(g, 0.2)
  assert.ok(g.over && s.wave === LEG + 1)
  const code = relayCode(s, 'Ána ♥.-_x')
  const next = newRelay(decodeURIComponent(encodeURIComponent(code)), newSave())
  assert.deepEqual([next.wave, next.lives, next.guild, next.cards.deck, next.map, next.daily, next.relay!.until], [LEG + 1, s.lives, s.guild, s.cards.deck, s.map, s.daily, LEG * 2])
  assert.deepEqual([next.cards.gems, next.cards.hands, next.cards.loose], [s.cards.gems, s.cards.hands, s.cards.loose])
  assert.ok(Math.abs(next.gold - s.gold) / s.gold < 1e-3)
  assert.deepEqual(next.towers.map(({ spent: _, ...t }) => t), s.towers.map(({ spent: _, ...t }) => t))
  assert.deepEqual(next.relay!.legs.map((l) => [l.name, l.waves]), [['Ána x', LEG]])
  // Halfway through, it is saved and comes back. The career keeps the link.
  assert.deepEqual(parseSave(JSON.parse(JSON.stringify(next))).relay, next.relay)
  assert.deepEqual(parseSave({ version: 1, baton: { in: code, out: 'x' }, nick: '<b>Ana</b>' }).baton, { in: code, out: null })
  assert.equal(cleanName('<b>Ana</b> de los Andes'), 'bAnab de l')
  for (const bad of ['', first + '-', code.replace(/^\w+/, 'W W'), code.replace('Ána x', '<img>'), code.replace(/\.(\d)\./, '.9.')]) assert.equal(parseRelay(bad), null, bad)
})

test('the workshop makes a tower of three pieces, which is built, sent and invaded like any other', () => {
  const g = game()
  const s = g.save
  const mine: Design = { name: 'Rayito', base: 'coil', ammo: 'spark', core: 'mirror' }
  Object.assign(s, { gold: 1e9, maxWaveEver: 60, fragments: 100 })
  const [a] = fieldOf(s).slots
  assert.ok(!sim.isUnlocked(s, 'custom') && !design(s, mine))
  s.prestige = 1
  // Pieces are bought first, each dearer than the last.
  assert.ok(!design(s, mine))
  for (const id of ['coil', 'spark', 'mirror'] as const) assert.ok(buyPiece(s, id) && hasPiece(s, id) && !buyPiece(s, id))
  assert.deepEqual([s.fragments, pieceCost(s)], [100 - 3 - 4 - 5, 6])
  assert.ok(design(s, mine) && sim.build(g, a, 'custom'))
  const stats = sim.towerStats(s.towers[0], sim.getMods(g))
  assert.deepEqual([TOWERS.custom.name, stats.kind, stats.element, stats.jumps], ['Rayito', 'chain', 'bolt', 6])
  // One already standing does not turn into something else.
  assert.ok(!design(s, { ...mine, base: 'lathe' }))
  for (const i of fieldOf(s).slots.slice(2, 6)) sim.build(g, i, 'archer')
  const code = raidCode(s)
  wield(null)
  assert.equal(attackOf(parseRaid(code)!.forge.design!).kind, 'chain')
  assert.equal(parseRaid(code.slice(0, -4)), null, 'without its design the tower is unknown')
  const back = parseSave(JSON.parse(JSON.stringify(s)))
  assert.deepEqual(back.forge, s.forge)
  assert.equal(parseSave({ ...JSON.parse(JSON.stringify(s)), forge: { owned: [], design: mine } }).forge.design, null, 'pieces have to be owned')
  // Every combination does something and says what it is.
  for (const base of BASE_IDS) for (const ammo of AMMO_IDS) for (const core of CORE_IDS) {
    const x = attackOf({ name: '', base, ammo, core })
    assert.ok(x.dmg > 0 && x.rate > 0 && x.range > 90 && pieceOf(core).desc)
  }
  assert.ok(sim.sell(g, a) && design(s, { ...mine, base: 'lathe' }) && sim.build(g, a, 'custom'))
  wield(null)
})

test('people saved build a town that works while nobody plays', () => {
  const g = game()
  const s = g.save
  s.gold = 1e9
  for (const i of fieldOf(s).slots.slice(0, 12)) sim.build(g, i, 'archer')
  for (const t of s.towers) t.level = 60
  sim.callWave(g)
  for (let t = 0; t < 600 && s.wave < 12; t += 0.05) sim.step(g, 0.05)
  assert.ok(s.wave >= 12 && s.stats.clean === 11 && s.folk === 11 + 4, `${s.wave} ${s.stats.clean} ${s.folk}`)
  assert.ok(!sim.buyTown(g, 'temple') && sim.buyTown(g, 'homes'))
  assert.deepEqual([s.folk, people(s), townOf(s, 'homes')], [7, 15, 0.2], 'who works still lives there')
  // The barracks raise the wall, and everything stays after ascending.
  s.folk = 1e4
  const wall = sim.maxLives(sim.getMods(g))
  for (const { id } of TOWN) for (let i = 0; i < 12; i++) sim.buyTown(g, id)
  assert.ok(TOWN.every(({ id, max }) => s.town[id] === max))
  assert.equal(sim.maxLives(sim.getMods(g)), wall + 10)
  s.runMaxWave = 60
  const before = structuredClone(s.town)
  assert.ok(sim.prestige(g))
  assert.deepEqual(s.town, before)
  // Eight hours at most: ten levels of temple make a bit more than a fragment an hour.
  sim.build(g, fieldOf(s).slots[0], 'archer')
  s.goldRate = 10
  const [fragments, gold, xp] = [s.fragments, s.gold, s.mastery.archer ?? 0]
  const r = sim.applyOffline(g, 1e6)
  assert.deepEqual([r.town.fragments, s.fragments - fragments, r.town.tavern], [11, 11, r.gold * 2])
  assert.equal(s.gold - gold, r.gold * 3)
  assert.equal(s.mastery.archer! - xp, 300 * 8)
  assert.ok(s.prayer > 0.4 && s.prayer < 0.5, 'what is left of a fragment waits for the next time')
  assert.deepEqual([parseSave(JSON.parse(JSON.stringify(s))).town, parseSave({ version: s.version, maxWaveEver: 35 }).folk, parseSave({ ...newSave(), folk: 3.4 }).folk], [s.town, 35, 3.4])
  // Side runs neither help the town nor get help from it.
  const day = sim.createGame(newDaily('2026-12-25', s))
  assert.ok(!sim.buyTown(day, 'homes') && !Object.keys(day.save.town).length)
})

test('when the wall falls the game knows why, and has the last seconds at hand', () => {
  const s = { ...newSave(), maxWaveEver: 40, wave: 30 }
  const leak = (type: Leak['type'], left: number, held = false, at = 100): Leak => ({ type, wave: 30, left, held, titan: false, at })
  const why = (...leaks: Leak[]) => explain(leaks, s).why
  assert.equal(why(leak('knight', 0.5), leak('knight', 0.4), leak('knight', 0.3)), 'Tres caballeros huecos pasaron sin que nada los frenara.')
  assert.equal(why(leak('mite', 0.5)), 'Una cría pasó sin que nada la frenara.')
  assert.equal(why(leak('bat', 0.9), leak('bat', 1)), 'Dos murciélagos entraron casi sin un rasguño.')
  assert.equal(why(leak('brute', 0.5, true), leak('shaman', 0.5, true), leak('brute', 0.5, true)), 'Dos brutos llegaron con un chamán que los curaba.')
  assert.equal(why(leak('brute', 0.25, true)), 'Un bruto llegó al castillo con el 25% de su vida.')
  assert.equal(why(leak('raider', 1), leak('raider', 1), leak('boss', 0.6)), bossName(30).split(',')[0] + ' llegó al castillo con el 60% de su vida.')
  assert.equal(why(...Array.from({ length: 9 }, () => leak('wolf', 1, false, 0)), leak('ram', 0.5, true, 100)), 'Un ariete llegó al castillo con el 50% de su vida.', 'what happened long ago does not count')
  assert.ok(explain([], s).why)
  for (const type of Object.keys(ENEMIES) as Leak['type'][]) for (const left of [0.2, 0.9]) for (const held of [true, false]) {
    const { why, tip } = explain([leak(type, left, held)], s)
    assert.ok(why.endsWith('.') && tip.endsWith('.') && !/undefined|NaN/.test(why + tip), why + tip)
  }
  // In a real run, down to the last frame.
  const g = sim.createGame(newDrawn('l6d2r6d2l6d3r4.o0vg3u03uu1u.X', newSave()), seeded(5))
  sim.build(g, fieldOf(g.save).slots[2], 'archer')
  sim.callWave(g)
  for (let t = 0; t < 400 && !g.fall; t += 0.05) {
    record(g)
    sim.step(g, 0.05)
  }
  assert.ok(g.over && g.fall && !g.leaks.length)
  const film = takeReplay(g, g.save.towers)!
  assert.ok(lengthOfReplay(film) > 8 && lengthOfReplay(film) <= 10.1 && film.guilty.size > 0)
  assert.equal(takeReplay(g, []), null, 'it is taken only once')
})

test('a map drawn with the finger is played, saved and sent like any other', () => {
  const to = (road: number[], x: number, y: number) => drawTo(road, stepAt([x, y])!)
  let road = [stepAt([510, 110])!]
  assert.ok(!isDone(road) && parseSketch(sketchCode({ road, plots: suggest(road), name: 'Corto' })) === null, 'it has to reach the castle')
  road = to(road, 60, 110)
  assert.equal(road.length, 7)
  // Going back over it takes it away, and it never crosses itself.
  assert.equal(to(road, 285, 110).length, 4)
  road = to(to(road, 60, 260), 510, 260)
  assert.equal(new Set(to(road, 435, 35)).size, to(road, 435, 35).length)
  road = to(to(to(road, 510, 410), 60, 410), 60, 635)
  road = to(road, 360, 635)
  assert.ok(isDone(road))
  assert.deepEqual(to(road, 360, 710), road, 'nothing to draw past the castle')
  const plots = suggest(road)
  assert.ok(plots.length <= MAX_PLOTS && !plots.some((i) => road.includes(i)))
  const code = sketchCode({ road, plots, name: 'Vuelta Ñandú' })
  assert.deepEqual(parseSketch(code), { road, plots, name: 'Vuelta Ñandú' })
  const field = sketchField(code)
  // From above the screen to the castle, turn by turn.
  assert.equal(field.len, 190 + 450 + 150 + 450 + 150 + 450 + 225 + 300 + 90)
  assert.deepEqual([pointAt(field, 0), pointAt(field, field.len)], [[510, -80], [450, 635]])
  assert.equal(field.rows.reduce((a, b) => a + b), plots.length)
  for (const bad of [null, '', code.replace('l6', 'l7'), code.replace('l6', 'u1'), `${code}<b>`, code.replace(/\.[^.]+\./, '.000000000000.'), code.replace(/\.[^.]+\./, '.vvvvvvvvvvvu.')]) assert.equal(parseSketch(bad), null, String(bad))
  const g = sim.createGame(newDrawn(code, newSave()), seeded(3))
  const s = g.save
  assert.ok(fieldOf(s) === field && sim.build(g, plots[0], 'archer') && !sim.build(g, road[3], 'archer'))
  assert.deepEqual(newDrawn(code, newSave()).cards, newDrawn(code.replace('Vuelta Ñandú', 'Otro'), newSave()).cards, 'same cards whatever its name')
  const back = parseSave(JSON.parse(JSON.stringify(s)))
  assert.deepEqual([back.map, back.sketch, back.daily, back.towers.length], ['custom', code, s.daily, 1])
  assert.deepEqual([parseSave({ ...JSON.parse(JSON.stringify(s)), sketch: 'x' }).map, parseSave({ ...newSave(), sketches: [{ code, best: 12 }, { code: 'x' }] }).sketches], ['valley', [{ code, best: 12 }]])
  sim.callWave(g)
  for (let t = 0; t < 400 && !g.over; t += 0.05) sim.step(g, 0.05)
  assert.ok(g.over, 'it ends when the wall falls')
})

test('on the open field towers are walls: the way goes around them, can not be closed, and those walking turn', () => {
  const g = game()
  const s = g.save
  s.map = 'maze'
  s.gold = 1e9
  const at = (x: number, y: number) => fieldOf(s).slots.find((i) => SLOTS[i][0] === x && SLOTS[i][1] === y)!
  const bare = fieldOf(s).len
  const wall = (y: number, ...xs: number[]) => xs.map((x) => sim.build(g, at(x, y), 'archer'))
  assert.ok(wall(260, 75, 150, 225, 300, 375, 450).every(Boolean))
  assert.equal(fieldOf(s).len, bare + 450)
  assert.deepEqual(wall(260, 525), [false], 'the last gap stays open')
  assert.ok(g.toasts.some((t) => t.text === sim.SEALED))
  for (const f of [fieldOf(s)]) for (let d = 0; d <= f.len; d += 5) for (const t of s.towers) assert.ok(Math.hypot(pointAt(f, d)[0] - SLOTS[t.slot][0], pointAt(f, d)[1] - SLOTS[t.slot][1]) > 50)

  // Everybody keeps their place when the way changes, and all of them still get to the castle.
  g.fighting = true
  g.save.towers.forEach((t) => (g.cooldown[t.slot] = 1e9))
  for (const d of [100, 500, 700, 950, 1300, 2000]) sim.spawn(g, 'brute', 1, 0, d)
  sim.step(g, 1e-6)
  const before = g.enemies.map((e) => [e.x, e.y])
  assert.ok(wall(410, 150, 225, 300, 375, 450, 525).every(Boolean))
  sim.sell(g, at(300, 260))
  g.save.towers.forEach((t) => (g.cooldown[t.slot] = 1e9))
  sim.step(g, 1e-6)
  for (const [i, e] of g.enemies.entries()) assert.ok(Math.hypot(e.x - before[i][0], e.y - before[i][1]) < 0.1, `enemy ${i} jumped`)
  for (const e of g.enemies) assert.deepEqual(pointAt(fieldOf(s), fieldOf(s).len, e.road), [450, 640])
  const lives = s.lives
  g.timer = 1e9
  for (let i = 0; i < 4000 && g.enemies.length; i++) {
    const was = g.enemies.map((e) => [e, e.x, e.y] as const)
    sim.step(g, 0.05)
    for (const [e, x, y] of was) assert.ok(Math.hypot(e.x - x, e.y - y) < 12, 'nobody teleports')
  }
  assert.equal(s.lives < lives, true)
  assert.deepEqual(parseSave(JSON.parse(JSON.stringify(s))).towers, s.towers)
})

test('wall pieces close the way, hold towers that hit harder, and come back to the hand', () => {
  const g = game()
  const s = g.save
  Object.assign(s, { map: 'maze', gold: 1e9, maxWaveEver: 60, runMaxWave: 60, wave: 61 })
  assert.ok(sim.prestige(g, null, 'maze'))
  Object.assign(g, { decision: null })
  assert.equal(s.walls.hand.length, WALL.start)
  for (const id of WALL_IDS) for (let n = 0; n < 4; n++) assert.equal(new Set(turned(id, n).map(String)).size, 4)
  const at = (x: number, y: number) => fieldOf(s).slots.find((i) => SLOTS[i][0] === x && SLOTS[i][1] === y)!
  const bare = fieldOf(s).len
  s.gold = 1e9
  s.walls.hand = ['i', 'i', 'o', 't']
  assert.ok(!sim.placeWall(g, 'z', 0, at(75, 260)), 'only what is in the hand')
  assert.ok(sim.placeWall(g, 'i', 0, at(75, 260)))
  assert.deepEqual([s.walls.hand, s.walls.built[0].cells], [['i', 'o', 't'], [75, 150, 225, 300].map((x) => at(x, 260))])
  assert.ok(fieldOf(s).len > bare)
  assert.equal(sim.spotFor(s, 'i', 0, at(75, 260)).no, 'busy')
  assert.equal(sim.spotFor(s, 'i', 0, at(525, 260)).no, 'busy', 'only three plots are left in that row')
  for (const x of [375, 450]) assert.ok(sim.build(g, at(x, 260), 'archer'))
  assert.equal(sim.spotFor(s, 'i', 1, at(525, 260)).no, 'shut')
  assert.ok(!sim.placeWall(g, 'i', 1, at(525, 260)))
  // It is still a plot, and does not close anything new.
  const block = s.walls.built[0]
  const len = fieldOf(s).len
  assert.ok(sim.build(g, at(75, 260), 'archer'))
  assert.equal(fieldOf(s).len, len)
  const dmg = (x: number) => sim.towerStats(sim.towerAt(s, at(x, 260))!, sim.getMods(g)).dmg
  assert.equal(+(dmg(75) / dmg(375)).toFixed(3), 1 + WALL.dmg)
  const gold = s.gold
  assert.ok(sim.raiseWall(g, block))
  assert.equal(gold - s.gold, wallCost(1))
  assert.equal(+(dmg(75) / dmg(375)).toFixed(3), 1 + 2 * WALL.dmg)
  assert.deepEqual(parseSave(JSON.parse(JSON.stringify(s))).walls, s.walls)
  // A friend invades the same field.
  for (const x of [150, 225]) sim.build(g, at(x, 260), 'mage')
  const raid = parseRaid(raidCode(s))!
  assert.deepEqual([raid.walls.built, fieldOf(raid).len], [s.walls.built, len])
  assert.ok(sim.takeWall(g, block))
  assert.deepEqual([s.walls.built, s.walls.hand], [[], ['i', 'o', 't', 'i']])
  assert.ok(sim.towerAt(s, at(75, 260)) && fieldOf(s).len < len)
  // One more every few waves, while they fit.
  s.walls.hand = []
  for (const wave of [1, 2, 3]) {
    Object.assign(s, { wave, runMaxWave: wave - 1 })
    Object.assign(g, { fighting: true, queue: [], enemies: [], decision: null })
    sim.step(g, 0.01)
  }
  assert.equal(s.walls.hand.length, 1)
  // Runs from before the walls get theirs, and other maps none.
  const { walls: _, ...old } = JSON.parse(JSON.stringify(s))
  assert.equal(parseSave(old).walls.hand.length, WALL.start)
  assert.deepEqual(parseSave({ ...old, map: 'valley' }).walls, { hand: [], built: [] })
})

test('each master arrives with two towers and a spell that only works with them', () => {
  const g = game()
  const s = g.save
  assert.ok(!sim.spellOpen(s, 'raise'))
  const ascend = (master: 'gunner' | 'druid' | 'necro', map: Save['map'] = 'valley') => {
    Object.assign(s, { runMaxWave: 60, wave: 61, maxWaveEver: 0 })
    assert.ok(sim.prestige(g, null, map, master))
    Object.assign(g, { decision: null, fighting: true, timer: 1e9 })
    return s.towers.map((t) => t.type)
  }
  const horde = () => {
    g.enemies = []
    for (let i = 0; i < 10; i++) sim.spawn(g, 'brute', 30, 0, 600 + i * 30)
    g.cooldown.fill(1e9)
    return g.enemies.reduce((n, e) => n + e.hp, 0)
  }
  const life = () => g.enemies.reduce((n, e) => n + e.hp, 0)
  const run = (secs: number) => { for (let i = 0; i < secs * 20; i++) (sim.step(g, 0.05), g.cooldown.fill(1e9)) }

  assert.deepEqual(ascend('gunner'), ['cannon', 'catapult'])
  let full = horde()
  assert.ok(sim.cast(g, 'salvo'))
  run(3)
  assert.ok(life() < full * 0.85)
  assert.equal(g.shots.length, 0)

  assert.deepEqual(ascend('druid', 'maze'), ['palisade', 'alembic'])
  assert.ok(!fieldOf(s).flow!.shut)
  assert.ok(!sim.cast(g, 'salvo'))
  full = horde()
  sim.step(g, 0.01)
  assert.ok(sim.cast(g, 'roots', g.enemies[5].x, g.enemies[5].y))
  run(3)
  assert.ok(life() < full && g.enemies.some((e) => e.slowT > 0))

  assert.deepEqual(ascend('necro', 'gates'), ['mage', 'mint'])
  full = horde()
  assert.ok(!sim.cast(g, 'raise'), 'nobody has fallen yet')
  g.enemies[0].hp = 1e-9
  g.enemies[0].burnT = g.enemies[0].burn = 1
  run(0.1)
  assert.equal(g.fallen.length, 1)
  assert.ok(sim.cast(g, 'raise'))
  assert.equal(g.allies.length, 1)
  const [before, theirs] = [life(), g.allies[0].hp]
  for (let i = 0; i < 20 && g.allies.length; i++) run(1)
  assert.equal(g.allies.length, 0)
  assert.ok(Math.abs(before - life() - theirs) < 1e-6 * before, 'it trades its life for theirs')
  assert.equal(parseSave(JSON.parse(JSON.stringify(s))).master, 'necro')
})

test('the boss that brings the wall down comes back in the next run, and beaten leaves a trophy', () => {
  const g = game()
  const s = g.save
  Object.assign(s, { wave: 50, runMaxWave: 60, maxWaveEver: 0, lives: 3 })
  g.fighting = true
  const leak = (wave: number) => {
    g.enemies = []
    s.lives = 3
    sim.spawn(g, 'boss', wave, 0, fieldOf(s).len - 0.01)
    sim.step(g, 0.1)
  }
  leak(50)
  const foe = s.nemesis!
  assert.deepEqual([foe.wave, foe.wins, foe.powers.length, foe.born], [50, 1, 1, s.rebirths])
  assert.ok(!foe.powers.includes('rift'), 'it learns a new one')
  sim.spawn(g, 'boss', 50, 0)
  assert.equal(g.enemies.at(-1)!.nemesis, undefined, 'not in the same run')
  leak(60)
  assert.deepEqual(s.nemesis, foe, 'one grudge at a time')

  const plain = (g.enemies = [], sim.spawn(g, 'boss', 50, 0), g.enemies[0].maxHp)
  assert.ok(sim.prestige(g))
  Object.assign(g, { decision: null, fighting: true, enemies: [] })
  sim.spawn(g, 'boss', 40, 0)
  sim.spawn(g, 'boss', 50, 0)
  sim.spawn(g, 'boss', 50, 0)
  const back = g.enemies[1]
  assert.deepEqual(g.enemies.map((e) => !!e.nemesis), [false, true, false])
  assert.ok(Math.abs(back.maxHp / plain - 1.6) < 1e-9)
  assert.equal(sim.powerOf(back).id, 'rift')
  assert.equal(sim.powerOf({ ...back, turns: 1 }).id, foe.powers[0])
  assert.deepEqual(parseSave(JSON.parse(JSON.stringify(s))).nemesis, s.nemesis)

  leak(50)
  assert.deepEqual([s.nemesis!.wins, s.nemesis!.scar, s.nemesis!.powers.length], [2, foe.scar, 2], 'it wins again and learns more')
  s.runMaxWave = 60
  assert.ok(sim.prestige(g))
  Object.assign(g, { decision: null, fighting: true, enemies: [] })
  sim.spawn(g, 'boss', 60, 0, 300)
  const before = sim.getMods(g)
  Object.assign(g.enemies[0], { hp: 1e-9, burn: 1, burnT: 1 })
  sim.step(g, 0.05)
  assert.deepEqual([s.nemesis, s.trophies], [null, [{ wave: 50, scar: foe.scar }]])
  const { mod } = SCARS[foe.scar]
  assert.ok(sim.getMods(g)[mod] > before[mod])
  assert.deepEqual(parseSave(JSON.parse(JSON.stringify(s))).trophies, s.trophies)
})

test('the horde learns the element that kills it, wears armor for a while and forgets', () => {
  const g = game()
  const s = g.save
  const clear = (wave: number, el: Save['run']['el']) => {
    Object.assign(s, { wave, runMaxWave: wave - 1, maxWaveEver: 60, seenDialogues: Object.keys(narrative.dialogues) })
    s.run.el = el
    Object.assign(g, { fighting: true, queue: [], enemies: [] })
    sim.step(g, 0.01)
    decideAll(g)
  }
  clear(20, { fire: 50, ice: 50 })
  assert.equal(s.scales, null)
  clear(30, { fire: 80, ice: 20 })
  assert.deepEqual([s.scales, s.run.el], [{ element: 'fire', at: 33 }, {}])
  assert.deepEqual([32, 33, 37, 38].map((w) => sim.scaled(s, w)), [false, true, true, false])
  assert.deepEqual(parseSave(JSON.parse(JSON.stringify(s))).scales, s.scales)
  const loss = (element: 'fire' | 'ice', wave: number) => {
    g.enemies = []
    sim.spawn(g, 'raider', wave, 0, 300)
    const [e] = g.enemies
    sim.hit(g, e, { ...TOWERS.archer.attack, element, dmg: 1, crit: 0, bleed: 0 }, sim.getMods(g))
    return e.maxHp - e.hp
  }
  assert.ok(Math.abs(loss('fire', 33) / loss('fire', 32) - 0.6) < 1e-6)
  assert.ok(Math.abs(loss('ice', 33) / loss('ice', 32) - 1) < 1e-6)
  clear(37, {})
  assert.equal(s.scales, null)
  s.challenge = 'fire'
  clear(40, { fire: 100 })
  assert.equal(s.scales, null)
})

test('a kind of tower gets better with use, for good, but not in a daily run', () => {
  for (let l = 1; l <= MASTERY_MAX; l++) assert.deepEqual([masteryLevel(masteryXp(l)), masteryLevel(masteryXp(l) - 1)], [l, l - 1])
  const g = ascended({}, 5)
  const s = g.save
  sim.build(g, 4, 'archer')
  const dmg = () => sim.towerStats(s.towers[0], sim.getMods(g)).dmg
  const plain = dmg()
  s.mastery.archer = masteryXp(1) - 1
  sim.spawn(g, 'raider', 1, 1)
  const kill = () => sim.hit(g, g.enemies.at(-1)!, { ...sim.towerStats(s.towers[0], sim.getMods(g)), dmg: 1e9 }, sim.getMods(g), true, 'archer')
  kill()
  assert.ok(Math.abs(dmg() / plain - 1 - MASTERY_DMG) < 1e-9 && g.toasts.some((t) => t.text.includes('maestría 1')))
  const { archer } = parseSave(JSON.parse(JSON.stringify(s))).mastery
  assert.equal(archer, masteryXp(1))
  s.runMaxWave = 60
  sim.prestige(g)
  assert.equal(s.mastery.archer, masteryXp(1))
  s.daily = '2026-12-25'
  sim.spawn(g, 'raider', 1, 1)
  sim.hit(g, g.enemies.at(-1)!, { ...sim.towerStats({ slot: 0, type: 'archer', level: 1, branch: null } as never, sim.getMods(g)), dmg: 1e9 }, sim.getMods(g), true, 'archer')
  assert.equal(s.mastery.archer, masteryXp(1))
})

test('the hero goes where sent, fights there, and each one helps in their own way', () => {
  const g = ascended({}, 5)
  const s = g.save
  s.maxWaveEver = 11
  sim.sendHero(g, 100, 300)
  assert.ok(!sim.heroOf(s) && g.heroes[0].tx !== 100, 'nobody yet')
  s.maxWaveEver = 60
  sim.sendHero(g, -500, 300)
  run(g, 6)
  assert.deepEqual([g.heroes[0].x, g.heroes[0].y, g.heroes[0].walking], [20, 300, false])
  const foe = () => {
    sim.spawn(g, 'golem', 5, 100, 200)
    const e = g.enemies.at(-1)!
    sim.step(g, 0.001)
    Object.assign(g.heroes[0], { x: e.x, y: e.y, tx: e.x, ty: e.y, cool: 0 })
    return e
  }
  for (const id of HERO_IDS) {
    g.enemies = []
    sim.chooseHero(g, id)
    const e = foe()
    sim.step(g, 0.001)
    assert.ok(e.hp < e.maxHp, id)
    assert.equal(e.slowT > 0, id === 'archmage_lyra')
    e.hp = 0.0001
    s.gold = 0
    g.heroes[0].cool = 0
    sim.step(g, 0.001)
    assert.equal(Math.round(s.gold), id === 'chronicler_tomas' ? 150 : 100)
  }
  sim.chooseHero(g, 'alchemist_bram')
  s.gold = 1e6
  assert.ok(sim.build(g, 4, 'archer') && sim.callWave(g))
  s.lives = 3
  g.heroes[0].mendIn = 0.01
  sim.step(g, 0.02)
  assert.equal(s.lives, 4)
  assert.equal(parseSave(JSON.parse(JSON.stringify(s))).hero, 'alchemist_bram')
})

test('bosses drop gear for the hero, repeats level it up, and each piece does its thing', () => {
  const g = ascended({}, 5)
  const s = g.save
  const chest = () => (g.golden.push({ kind: 'chest', x: 1, y: 1, vx: 0, vy: 0, ttl: 9 }), sim.collectGolden(g, g.golden[0]))
  chest()
  assert.deepEqual(s.gear, {}, 'nobody to wear it yet')
  s.maxWaveEver = 60
  chest()
  const [first] = Object.keys(s.gear) as (keyof typeof GEAR)[]
  assert.equal(s.wearing[GEAR[first].slot], first)
  for (let i = 0; i < 100; i++) gainGear(s, g.rng)
  assert.ok(GEAR_IDS.every((id) => s.gear[id] === GEAR_MAX) && gainGear(s, g.rng) === null)
  assert.deepEqual(parseSave(JSON.parse(JSON.stringify(s))).gear, s.gear)
  assert.deepEqual(parseSave({ version: 1, gear: { boots: 99 }, wearing: { weapon: 'boots', charm: 'boots' } }).wearing, { weapon: null, charm: 'boots' })
  s.stats.playTime = 0
  sim.build(g, 4, 'archer')
  const fight = (weapon: typeof first | null, charm: typeof first | null, type: sim.Enemy['type'] = 'golem') => {
    Object.assign(s, { wearing: { weapon, charm }, gold: 0 })
    g.enemies = []
    for (const d of [200, 210]) sim.spawn(g, type, 30, 100, d)
    const e = g.enemies[0]
    e.hp = e.maxHp = 1e9
    e.armor = g.enemies[1].armor = 0
    sim.step(g, 0.001)
    Object.assign(g.heroes[0], { x: e.x, y: e.y - 60, tx: e.x, ty: e.y - 60, cool: 0 })
    g.save.hero = 'alchemist_bram'
    return e
  }
  const lost = (weapon: typeof first | null) => {
    const e = fight(weapon, null)
    const heavy = { ...e }
    sim.step(g, 0.001)
    return { dmg: heavy.hp - e.hp, moved: e.dist - heavy.dist }
  }
  assert.ok(lost('blade').dmg > lost(null).dmg * 1.3)
  assert.ok(lost('hammer').moved < -10)
  const e = fight('dagger', 'purse')
  e.hp = e.maxHp * 0.1
  sim.step(g, 0.001)
  assert.ok(e.hp <= 0 && s.gold >= 300)
  const boss = fight(null, 'bell', 'boss')
  boss.windup = 2
  sim.step(g, 0.001)
  assert.equal(boss.windup, 0)
  fight('torch', null)
  sim.step(g, 0.001)
  assert.ok(g.embers.length > 0)
})

test('every rebirth unlocks a skin, and locked ones cannot be worn', () => {
  const g = ascended({})
  assert.ok(sim.prestige(g))
  assert.equal(g.save.rebirths, 1)
  const wear = (over: object) => parseSave({ ...g.save, ...over }).skins
  assert.deepEqual(wear({ skins: { towers: 'frost', map: 'neon' } }), { towers: 'frost', map: 'classic' })
  assert.deepEqual(wear({ skins: { towers: 'candy' }, prestige: 6, rebirths: undefined }), { towers: 'candy', map: 'classic' }, 'older careers count')
  sim.newGamePlus(g)
  assert.equal(g.save.rebirths, 2)
  for (const { towers, land } of Object.values(SKINS)) for (const c of [towers ?? {}, land ?? {}].flatMap((x) => Object.values(x).flat() as string[])) assert.match(c, /^#[0-9a-f]{6}$/)
})

test('spells hit what they should, recharge, and stay locked until their wave', () => {
  const g = game()
  const s = g.save
  sim.build(g, 4, 'archer')
  sim.spawn(g, 'aegis', 1, 1, 700)
  sim.spawn(g, 'stalker', 1, 1, 2000)
  const [near, far] = g.enemies
  assert.equal(sim.cast(g, 'meteor', near.x, near.y), false, 'locked')
  s.maxWaveEver = 40
  assert.ok(sim.cast(g, 'frost'))
  const at = far.dist
  for (let i = 0; i < 40; i++) sim.step(g, 0.05)
  assert.equal(far.dist, at, 'frozen enemies neither walk nor jump')
  const hp = far.hp
  assert.ok(sim.cast(g, 'meteor', near.x, near.y))
  assert.equal(sim.cast(g, 'meteor', near.x, near.y), false, 'recharging')
  for (let i = 0; i < 12; i++) sim.step(g, 0.05)
  assert.ok(near.hp < near.maxHp * 0.71 && near.shield === 0 && far.hp === hp)
  const rate = () => sim.towerStats(s.towers[0], sim.getMods(g)).rate
  const before = rate()
  assert.ok(sim.cast(g, 'fury', 300, 200))
  assert.ok(Math.abs(rate() / before - 2) < 1e-9)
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
