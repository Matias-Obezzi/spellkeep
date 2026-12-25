// Headless greedy player: prints the pace of a career. Usage: npm run balance [prestiges]
import { ASTRAL, GUILD, SLOTS, TOWERS, TOWER_IDS, nodeCost, type TowerId } from '../src/game/content.ts'
import * as sim from '../src/game/sim.ts'

let seed = 7
const rng = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32
const g = sim.createGame(undefined, rng)
const s = g.save
const target = Number(process.argv[2] ?? 3)

const dps = (a: ReturnType<typeof sim.towerStats>) =>
  a.dmg * a.rate * (1 + a.crit) * (1 + a.bleed + a.burn) * (a.range / 150) *
  (a.kind === 'aura' ? 3 : a.splash ? 1 + a.splash / 30 : Math.min(a.targets, 4) + a.jumps * 0.6)

function shop() {
  for (let i = 0; i < 40; i++) {
    const m = sim.getMods(g)
    const total = s.towers.reduce((n, t) => n + dps(sim.towerStats(t, m)), 0) || 1
    const picks: { v: number; cost: number; go: () => unknown }[] = []
    const slot = SLOTS.map((p, i) => ({ i, d: Math.hypot(p[0] - 300, p[1] - 330) }))
      .filter((x) => !sim.towerAt(s, x.i))
      .sort((a, b) => a.d - b.d)[0]?.i
    if (slot !== undefined)
      for (const type of TOWER_IDS.filter((t) => sim.isUnlocked(s, t))) {
        const cost = sim.buildCost(s, type, m)
        picks.push({ cost, v: dps(sim.towerStats({ type, slot, level: 1, branch: null, spent: 0 }, m)) / cost, go: () => sim.build(g, slot, type) })
      }
    for (const t of s.towers) {
      if (t.level >= 10 && t.branch === null) sim.chooseBranch(g, t.slot, 0)
      const now = dps(sim.towerStats(t, m))
      const mut = sim.mutationPlan(s, t, m)
      if (mut && dps(sim.towerStats({ ...t, type: mut.to, level: mut.level, branch: null }, m)) > 1.5 * now) sim.mutate(g, t.slot)
      const p = sim.upgradePlan(t, m, 10 - (t.level % 10), 0)
      picks.push({ cost: p.cost, v: (dps(sim.towerStats({ ...t, level: t.level + p.levels }, m)) - now) / p.cost, go: () => sim.upgrade(g, t.slot, p.levels) })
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

let t = 0
let next = 0
let runStart = 0
let best = 0
let bestAt = 0
while (s.prestige < target && t < 3600 * 40) {
  if (g.decision) sim.decide(g, g.decision.options[0].id)
  sim.step(g, 1 / 20)
  g.fx.length = 0
  g.dialogue.length = 0
  t += 1 / 20
  if (t < next) continue
  next = t + 3 // a player shops every few seconds, not every frame
  shop()
  if (!g.fighting) sim.callWave(g)
  if (s.runMaxWave > best) {
    best = s.runMaxWave
    bestAt = t
    if (best % 5 === 0) {
      const towers = Object.entries(Object.groupBy(s.towers, (x) => x.type))
        .map(([k, v]) => `${TOWERS[k as TowerId].name}×${v!.length}(${Math.max(...v!.map((x) => x.level))})`)
      console.log(`P${s.prestige} w${best} ${((t - runStart) / 60).toFixed(1)}min vidas ${s.lives} brechas ${s.breaches} | ${towers.join(' ')}`)
    }
  }
  const gain = sim.prestigeGain(g)
  if (gain && t - bestAt > 360) {
    console.log(`== asciende desde ${s.runMaxWave} con ${gain} fragmentos tras ${((t - runStart) / 60).toFixed(0)} min a x1`)
    sim.prestige(g)
    const wanted = ASTRAL.filter((n) => ['might', 'fortune', 'haste', 'legacy'].includes(n.id))
    for (let k = 0; k < 80; k++) sim.buyAstral(g, wanted[k % wanted.length].id)
    runStart = bestAt = t
    best = 0
  }
}
console.log(`fin: ${s.prestige} ascensiones, ${(t / 3600).toFixed(1)} h simuladas a x1`)
