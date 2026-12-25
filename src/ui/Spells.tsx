import type { CSSProperties } from 'react'
import { HEROES, SPELLS, SPELL_IDS, type SpellId } from '../game/content.ts'
import { game, ui } from '../game/loop.ts'
import * as sim from '../game/sim.ts'
import { Icon, type IconName } from './Icon.tsx'
import { Portrait } from './Portrait.tsx'

export const SPELL_LOOK: Record<SpellId, { icon: IconName; tint: string }> = {
  meteor: { icon: 'meteor', tint: 'from-[#ffab4a] to-[#d8302f]' },
  frost: { icon: 'snow', tint: 'from-[#8be4ff] to-[#2a6fe0]' },
  fury: { icon: 'rate', tint: 'from-[#ffe14d] to-[#ff6a1f]' },
}

/** Press, then tap where they should go. */
export function HeroButton({ lit, onSend }: { lit: boolean; onSend: () => void }) {
  const hero = sim.heroOf(game.save)
  if (!hero) return null
  const on = ui.view.casting === 'hero'
  return (
    <button
      aria-pressed={on}
      aria-label={`Mover a ${HEROES[hero].name}`}
      disabled={ui.paused}
      onClick={onSend}
      className={`size-12 shrink-0 overflow-hidden rounded-full border-3 bg-linear-160 from-[#6f86ff] to-[#2b2f8f] shadow-[0_3px_10px_#0008] transition-transform active:scale-92 disabled:opacity-75 ${on ? 'scale-115 border-white' : 'border-gold'} ${lit ? 'animate-beckon ring-4 ring-gold' : ''}`}
    >
      <Portrait who={hero} emotion="neutral" className="block w-full" />
    </button>
  )
}

/** One round key per spell, with its recharge as a ring. They float beside the castle, where nothing can be built. */
export function Spells({ lit, onCast }: { lit: boolean; onCast: (id: SpellId) => void }) {
  const s = game.save
  const open = SPELL_IDS.filter((id) => sim.spellOpen(s, id))
  if (!open.length || s.challenge === 'mute') return null
  return (
    <div className={`flex gap-2 transition-transform tall:absolute tall:right-2 tall:bottom-full tall:flex-col ${game.dialogue.length ? 'tall:-translate-y-32' : ''}`}>
      {open.map((id) => {
        const left = game.spellIn[id]
        const { icon, tint } = SPELL_LOOK[id]
        const on = ui.view.casting === id
        return (
          <button
            key={id}
            disabled={!sim.canCast(game, id) || ui.paused}
            aria-pressed={on}
            aria-label={`${SPELLS[id].name}. ${left ? `Listo en ${Math.ceil(left)} s` : SPELLS[id].desc(sim.spellPower(s))}`}
            onClick={() => onCast(id)}
            style={{ '--ready': `${(1 - left / sim.spellCooldown(s, id)) * 360}deg` } as CSSProperties}
            className={`relative grid size-12 place-items-center rounded-full bg-[conic-gradient(#fff_var(--ready),var(--line)_0)] shadow-[0_3px_10px_#0008] transition-transform enabled:active:scale-92 disabled:opacity-75 ${on ? 'scale-115' : ''} ${lit ? 'animate-beckon ring-4 ring-gold' : ''}`}
          >
            <span className={`absolute inset-[3px] grid place-items-center rounded-full bg-linear-160 text-white shadow-[inset_0_2px_0_#ffffff70] ${left ? 'from-card to-line' : tint}`}>
              {left ? <span className="font-display text-lg leading-none">{Math.ceil(left)}</span> : <Icon name={icon} className="size-7 drop-shadow-[0_2px_2px_#0006]" />}
            </span>
          </button>
        )
      })}
    </div>
  )
}
