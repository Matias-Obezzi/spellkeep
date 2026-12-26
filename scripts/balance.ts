// Headless greedy player: prints the pace of a career. Usage: npm run balance [prestiges] [map], or: npm run balance daily [date], or: npm run balance siege [week], or: npm run balance seal [breaks], or: npm run balance trip [level], or: npm run balance relay, or: npm run balance sortie, or: npm run balance sketch <map code>.
// SEED=n changes the luck.
import { CARDS, deckSize, rowOf, type CardId, type HandId } from '../src/game/cards.ts'
import { ASTRAL, GUILD, SEAL, MAP_IDS, SHOP_IDS, SLOTS, TOWERS, fieldOf, nodeCost, seals, MASTERS, MASTER_IDS, withWall, type TowerId } from '../src/game/content.ts'
import { newDaily, newDrawn } from '../src/game/daily.ts'
import { newTrip, stopOf, tripMap, tripPrize, waysOn, type StopId } from '../src/game/trip.ts'
import { canPass, firstRelay, newRelay, relayCode } from '../src/game/relay.ts'
import { newSortie, wavesOut } from '../src/game/sortie.ts'
import { newSiege, siegePrize } from '../src/game/siege.ts'
import { narrative } from '../src/data/narrative.ts'
import * as sim from '../src/game/sim.ts'
import { newSave, type Tower } from '../src/game/state.ts'

let seed = Number(process.env.SEED ?? 7)
const rng = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32
const daily = process.argv[2] === 'daily' ? (process.argv[3] ?? '2026-12-25') : null
const week = process.argv[2] === 'siege' ? (process.argv[3] ?? '2026-W52') : null
const trip = process.argv[2] === 'trip' ? `exp-${process.env.SEED ?? 7}` : null
const relay = process.argv[2] === 'relay'
const sketch = process.argv[2] === 'sketch' ? process.argv[3] : null
const sortie = process.argv[2] === 'sortie'
let g = sim.createGame(sortie ? newSortie(newSave(), rng) : sketch ? newDrawn(sketch, newSave()) : relay ? newRelay(firstRelay(rng), newSave()) : trip ? newTrip(trip, Number(process.argv[3] ?? 1), newSave()) : week ? newSiege(week, newSave()) : daily ? newDaily(daily, newSave()) : undefined, rng)
let s = g.save
const breaks = process.argv[2] === 'seal' ? Number(process.argv[3] ?? 2) : 0
const target = daily || week || trip || relay || sketch || sortie ? 1 : breaks ? Infinity : Number(process.argv[2] ?? 3)
if (!daily && !week && !trip && !relay && !sketch && !sortie) s.map = MAP_IDS.find((id) => id === process.argv[3]) ?? s.map

// MASTER=id starts as if just ascended with that master.
const master = MASTER_IDS.find((id) => id === process.env.MASTER)
if (master) {
  s.master = master
  for (const [i, type] of MASTERS[master].starts.entries()) s.towers.push({ type, slot: fieldOf(s).slots.filter((x) => rowOf(x) === 1)[i], level: 1, branch: null, spent: 0 })
}

/** Total strength of a board, so formations, banners and the deck count. */
function strength(towers = s.towers) {
  const real = s.towers
  s.towers = towers
  const m = sim.getMods(g)
  const total = towers.reduce((n, t) => n + sim.punch(sim.towerStats(t, m)), 0)
  s.towers = real
  return total || 1
}
const swapped = (t: Tower, change: Partial<Tower>, without?: Tower) => s.towers.filter((x) => x !== without).map((x) => (x === t ? { ...x, ...change } : x))

function shop() {
  for (let i = 0; i < 40; i++) {
    const m = sim.getMods(g)
    const total = strength()
    const picks: { v: number; cost: number; go: () => unknown }[] = []
    // One candidate plot per row: which row matters for formations.
    let free = fieldOf(s).slots.map((i) => ({ i, row: rowOf(i) })).filter((x) => !sim.towerAt(s, x.i))
    // On the open field two walls come first, then whatever leaves the way as long.
    const wall = free.filter((x) => (x.row === 2 && SLOTS[x.i][0] < 525) || (x.row === 4 && SLOTS[x.i][0] > 75))
    if (s.map === 'maze') free = wall.length ? wall : free.filter((x) => !seals(s, x.i) && withWall(s, x.i).len >= fieldOf(s).len && x.row !== 5)
    const plots = free.filter((x, k) => free.findIndex((z) => z.row === x.row) === k)
    for (const type of SHOP_IDS.filter((t) => sim.isUnlocked(s, t))) {
      const cost = sim.buildCost(s, type, m)
      for (const { i: slot } of plots)
        picks.push({ cost, v: (strength([...s.towers, { type, slot, level: sim.startLevel(s), branch: null, spent: 0 }]) - total) / cost, go: () => sim.build(g, slot, type) })
    }
    for (const t of [...s.towers]) {
      if (t.level >= 10 && t.branch === null) sim.chooseBranch(g, t.slot, 0)
      const mut = sim.mutationPlan(s, t, m)
      if (mut && strength(swapped(t, { type: mut.to, level: mut.level, branch: null })) > 1.15 * total) {
        if (sim.mutate(g, t.slot)) return
      }
      for (const f of sim.fusionPlans(s, t, m))
        if (f.ready && strength(swapped(t, { type: f.to, level: f.level, branch: null }, f.partner)) > 1.05 * total && sim.fuse(g, t.slot, f.to)) return
      const p = sim.upgradePlan(t, m, 10 - (t.level % 10), 0)
      picks.push({ cost: p.cost, v: (strength(swapped(t, { level: t.level + p.levels })) - total) / p.cost, go: () => sim.upgrade(g, t.slot, p.levels) })
    }
    for (const n of GUILD) {
      const l = s.guild[n.id] ?? 0
      if (l >= n.max || (n.needs && (s.guild[n.needs[0]] ?? 0) < n.needs[1])) continue
      const cost = nodeCost(n, l)
      const worth = n.mod === 'dmg' || n.mod === 'rate' ? 1 : n.mod === 'gold' ? 1.3 : n.mod === 'lives' ? 0.04 : 0.4
      picks.push({ cost, v: (total * n.per * worth) / cost, go: () => sim.buyGuild(g, n.id) })
    }
    const reach = s.gold + s.goldRate * 45 // don't save up for things minutes away
    const best = picks.filter((p) => p.cost <= reach).sort((a, b) => b.v - a.v)[0]
    if (!best || best.cost > s.gold) return
    best.go()
  }
}
/** Takes the card that makes the board strongest, replacing the weakest if needed. */
function cards() {
  while (sim.openOffer(g)) {
    const c = s.cards
    const now = strength()
    let best = { v: now * 1.02, id: null as CardId | null, out: undefined as CardId | undefined }
    const real = c.deck
    for (const id of c.offer)
      for (const out of real.length < deckSize(s) ? [undefined] : real) {
        c.deck = out ? real.map((x) => (x === out ? id : x)) : [...real, id]
        const v = strength()
        if (v > best.v) best = { v, id, out }
      }
    c.deck = real
    // PLAIN=1 plays without gems or manuals, to see how much they are worth.
    const hand = process.env.PLAIN ? null : c.manuals.reduce<HandId | null>((top, id) => {
      const had = c.hands
      c.hands = { ...had, [id]: (had[id] ?? 0) + 1 }
      const v = strength()
      c.hands = had
      return v > best.v ? ((best.v = v), id) : top
    }, null)
    if (hand) sim.study(g, hand)
    else if (best.id) sim.takeCard(g, best.id, best.out)
    else if (c.deck.length < deckSize(s)) sim.takeCard(g, c.offer[0])
    else sim.skipOffer(g)
  }
}

/** Puts each gem on the card where it does the most; the ones that do not change the attack go on the last card free. */
function gems() {
  const c = s.cards
  if (process.env.PLAIN) return
  for (const gem of [...c.loose]) {
    const free = c.deck.filter((id) => !c.gems[id])
    if (!free.length) return
    const had = c.gems
    const worth = free.map((id) => {
      c.gems = { ...had, [id]: gem }
      return strength()
    })
    c.gems = had
    sim.setGem(g, free[worth.lastIndexOf(Math.max(...worth))], gem)
  }
}

let t = 0
let next = 0
let runStart = 0
let best = 0
let bestAt = 0
/** When ascending would have paid the most fragments per minute: what a patient player does. */
let ripe = { wave: 0, gain: 0, min: 1 }
while (!g.over && s.prestige < target && (!breaks || s.breaks < breaks) && t < 3600 * 40) {
  if (g.decision) sim.decide(g, g.decision.options[0].id)
  sim.step(g, 1 / 20)
  g.fx.length = 0
  g.dialogue.length = 0
  t += 1 / 20
  if (g.over && relay && s.lives > 0 && canPass(s)) {
    // Every leg goes through a real link.
    const code = relayCode(s, `Bot ${s.relay!.legs.length + 1}`)
    console.log(`posta ${s.relay!.legs.length + 1}, ${s.map}: oleada ${s.runMaxWave} a los ${(t / 60).toFixed(1)} min, vidas ${s.lives}, enlace de ${encodeURIComponent(code).length}`)
    g = sim.createGame(newRelay(code, newSave()), rng)
    s = g.save
  }
  // Three taps a second, like someone who means it. TAPS=0 keeps the hands off.
  if (s.sortie && process.env.TAPS !== '0' && Math.floor(t * 3) !== Math.floor((t - 1 / 20) * 3) && g.enemies[0]) sim.poke(g, g.enemies[0].x, g.enemies[0].y, 1)
  if (t < next) continue
  next = t + 3 // a player shops every few seconds, not every frame
  cards()
  gems()
  shop()
  if (s.trip) {
    const wants: StopId[] = s.lives < 10 ? ['shop', 'visit', 'fight', 'elite'] : ['elite', 'fight', 'visit', 'shop']
    const floor = tripMap(s.daily!)[s.trip.path.length]
    const lane = waysOn(s).sort((a, b) => wants.indexOf(floor[a]!) - wants.indexOf(floor[b]!))[0]
    if (lane !== undefined && sim.goTo(g, lane)) console.log(`piso ${s.trip.path.length} ${stopOf(s)} oleada ${s.wave} ${(t / 60).toFixed(1)}min vidas ${s.lives} oro ${Math.round(s.gold)}`)
  }
  if (s.event) sim.takeDeal(g, sim.deals(g).findIndex((d) => d.ok))
  if (!g.fighting && !s.sortie) sim.callWave(g)
  const titan = g.enemies.find((e) => e.parts)
  if (titan) g.focus = (['shield', 'legs', 'horn'] as const).find((p) => titan.parts![p] > 0) ?? null
  const lead = titan ?? g.enemies[0]
  if (lead) {
    if (lead.type === 'boss' || g.enemies.length > 5) sim.cast(g, 'fury', lead.x, lead.y)
    if (lead.dist > fieldOf(s).len * 0.5) sim.cast(g, 'frost')
    sim.cast(g, 'meteor', lead.x, lead.y)
    if (s.master && g.enemies.length > 3) sim.cast(g, MASTERS[s.master].spell, lead.x, lead.y)
  }
  if (s.runMaxWave > best) {
    best = s.runMaxWave
    bestAt = t
    const now = { wave: best, gain: sim.prestigeGain(g), min: (t - runStart) / 60 }
    if (now.gain / now.min > ripe.gain / ripe.min) ripe = now
    if (best % 5 === 0) {
      const towers = Object.entries(Object.groupBy(s.towers, (x) => x.type))
        .map(([k, v]) => `${TOWERS[k as TowerId].name}×${v!.length}(${Math.max(...v!.map((x) => x.level))})`)
      console.log(`P${s.prestige} w${best} ${((t - runStart) / 60).toFixed(1)}min vidas ${s.lives} brechas ${s.breaches} | ${towers.join(' ')} | ${s.cards.deck.map((id) => CARDS[id].name).join(', ')}`)
    }
  }
  const gain = sim.prestigeGain(g)
  if (gain && t - bestAt > 360) {
    console.log(`== asciende desde ${s.runMaxWave} con ${gain} fragmentos tras ${((t - runStart) / 60).toFixed(0)} min a x1; lo mejor era en la ${ripe.wave}, ${ripe.gain} a los ${ripe.min.toFixed(0)} min`)
    ripe = { wave: 0, gain: 0, min: 1 }
    sim.prestige(g)
    const wanted = ASTRAL.filter((n) => ['might', 'fortune', 'haste', 'legacy', 'deck', 'estate'].includes(n.id))
    const spend = () => { for (let k = 0; k < 200; k++) sim.buyAstral(g, wanted[k % wanted.length].id) }
    spend()
    if (breaks) {
      // Its decisions may not lead to an ending; a player would have seen one by the second ascension.
      if (s.prestige >= 2 && !s.endingsUnlocked.length) s.endingsUnlocked.push(narrative.endings[0].id)
      if (sim.sealGain(s) >= 3 * (s.breaks + 1)) {
        console.log(`## rompe el Sello por ${sim.sealGain(s)} esquirlas a las ${(t / 3600).toFixed(1)} h simuladas, ${s.prestige} ascensiones`)
        sim.breakSeal(g)
        for (const { id } of [...SEAL].sort((a, b) => a.cost - b.cost)) sim.buySeal(g, id)
        console.log(`   compra ${JSON.stringify(s.seal)}, quedan ${s.shards}`)
      }
    }
    runStart = bestAt = t
    best = 0
  }
}
if (trip) console.log(`${trip} ${s.map} nivel ${s.trip!.level}: ${s.trip!.won ? 'GANADA' : 'perdida'} en el piso ${s.trip!.path.length}, vidas ${s.lives}, ${tripPrize(s.trip!)} fragmentos, ${(t / 60).toFixed(1)} min a x1, ${s.cards.deck.map((id) => CARDS[id].name).join(', ')}`)
else if (s.sortie) console.log(`salida en ${s.map}: ${wavesOut(s)} oleadas, ${s.lives > 0 ? 'aguantó' : `cayó con ${Math.round(s.sortie.left)} s por delante`}, muralla ${s.lives}, ${s.sortie.taps} a mano de ${s.run.kills}`)
else if (relay) console.log(`posta en ${s.map}: cayó en la oleada ${s.wave}, tramo ${s.relay!.legs.length + 1}, ${(t / 60).toFixed(1)} min a x1`)
else if (sketch) console.log(`mapa ${sketch}: oleada ${s.runMaxWave} en ${(t / 60).toFixed(1)} min a x1, camino de ${Math.round(fieldOf(s).len)}, ${fieldOf(s).slots.length} solares`)
else if (daily) console.log(`reto ${daily}, ${s.map}, ${s.challenge}: oleada ${s.runMaxWave} en ${(t / 60).toFixed(1)} min a x1`)
else if (week) console.log(`asedio ${week}, ${s.map}: puntaje ${s.run.score}, ${siegePrize(s.run.score)} fragmentos, en ${(t / 60).toFixed(1)} min a x1`)
else console.log('maestría', JSON.stringify(s.mastery)), console.log(`fin: ${s.prestige} ascensiones, ${(t / 3600).toFixed(1)} h simuladas a x1`)
