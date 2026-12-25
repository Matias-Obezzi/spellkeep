import { endingReady, narrative } from '../data/narrative.ts'
import { drawEvent } from '../game/events.ts'
import { act, game, replaceSave } from '../game/loop.ts'
import * as sim from '../game/sim.ts'
import { DEBUG, newSave } from '../game/state.ts'

// Console access: spellkeep.game, spellkeep.sim
if (DEBUG) Object.assign(window, { spellkeep: { game, sim } })

/** Starts a career that satisfies an ending (trying every combination of decisions) and plays it. */
function takeRoute(id: string) {
  const e = narrative.endings.find((e) => e.id === id)!
  for (let mask = 0; mask < 2 ** narrative.decisions.length; mask++) {
    const { audioPrefs, seenDialogues, endingsUnlocked } = game.save
    const save = {
      ...newSave(), audioPrefs, seenDialogues, endingsUnlocked,
      prestige: e.conditions.minPrestige ?? 0, breaches: e.conditions.minBreaches ?? 0,
    }
    const g = sim.createGame(save)
    sim.debugJump(g, 50)
    for (let i = 0; g.decision; i++) sim.decide(g, g.decision.options[(mask >> i) & 1].id)
    if (!endingReady(e, save)) continue
    replaceSave(save)
    sim.conclude(game, id)
    return
  }
}

const Btn = ({ label, run }: { label: string; run: () => unknown }) => <button className="key min-h-10 bg-card px-2 text-left" onClick={act(run)}>{label}</button>

/** Only with ?debug=1, which also uses a separate save slot. */
export function DebugPanel() {
  return (
    <details className="fixed top-16 right-2 z-20 max-h-[70dvh] max-w-64 overflow-y-auto rounded-xl border border-edge bg-panel p-2 text-sm">
      <summary className="cursor-pointer font-bold text-gold">Debug</summary>
      <div className="mt-2 flex flex-wrap gap-1">
        <Btn label="Oro" run={() => (game.save.gold = Math.max(1e6, game.save.gold * 100))} />
        <Btn label="+100 ✦" run={() => (game.save.fragments += 100)} />
        <Btn label="Carta" run={() => game.save.cards.pending++} />
        <Btn label="Visita" run={() => (game.save.event = { id: drawEvent(game.save, Math.random, game.save.lastEvent ?? undefined), left: 3 })} />
        <Btn label="Intentos" run={() => (game.save.sieges.used = 0)} />
        <Btn label="Equipo" run={() => sim.foundGear(game)} />
        <Btn label="Meteorito" run={() => (game.goldenIn = 0)} />
        <Btn label="Brecha" run={() => (game.save.lives = 0)} />
        <Btn
          label="Ascender"
          run={() => {
            game.save.runMaxWave = Math.max(50, game.save.runMaxWave)
            sim.prestige(game)
          }}
        />
      </div>
      <p className="mt-2 mb-1">Ir a la oleada</p>
      <div className="flex flex-wrap gap-1">
        {[10, 15, 25, 35, 50].map((w) => <Btn key={w} label={String(w)} run={() => sim.debugJump(game, w)} />)}
      </div>
      <p className="mt-2 mb-1">Ver final (reemplaza la partida debug)</p>
      <div className="grid gap-1">{narrative.endings.map((e) => <Btn key={e.id} label={e.title} run={() => takeRoute(e.id)} />)}</div>
    </details>
  )
}
