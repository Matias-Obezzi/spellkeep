import { useState } from 'react'
import { enemyIcon, towerIcon } from '../game/art.ts'
import { CARDS, CARD_IDS, EVOLVED, FORMATIONS, FULL_ROW, GEMS, GEM_IDS, HAND_IDS, RARITY, activeCards, cardUnlocked, deckSize, evolutionOf, formations, type CardId, type GemId, type Rarity } from '../game/cards.ts'
import { FUSE_LEVEL, FUSION_IDS, SPELLS, SPELL_IDS, TOWERS, type TowerId } from '../game/content.ts'
import { fmt } from '../game/format.ts'
import { act, career, closeCards, game, openCards } from '../game/loop.ts'
import * as sim from '../game/sim.ts'
import { Dialogue } from './Dialogue.tsx'
import { Cost, Icon, type IconName } from './Icon.tsx'
import { Modal } from './Modals.tsx'
import { Tabs, type PanelProps } from './Panels.tsx'
import { SPELL_LOOK } from './Spells.tsx'

export const TINT: Record<Rarity, string> = {
  common: 'from-[#5aa2ff] to-[#3044c8]',
  rare: 'from-[#ff6fb1] to-[#8a2be2]',
  legend: 'from-[#ffe14d] to-[#ff5a1f]',
  curse: 'from-[#86c06a] to-[#131b18]',
  evolved: 'from-[#fff3c4] via-[#4fd8d0] to-[#1c5fae]',
}
const times = (n: number) => `×${+n.toFixed(2)}`

function Face({ id, className }: { id: CardId; className: string }) {
  const { face } = CARDS[id]
  if (face === 'boss' || face in TOWERS)
    return <img src={face === 'boss' ? enemyIcon('boss', 10) : towerIcon(face as TowerId)} alt="" className={`${className} scale-125 drop-shadow-[0_3px_3px_#0006]`} />
  return <Icon name={face as IconName} className={`${className} p-[12%] text-white drop-shadow-[0_3px_3px_#0005]`} />
}

const Gem = ({ id, className = 'size-5' }: { id: GemId; className?: string }) => (
  <span role="img" aria-label={GEMS[id].name} style={{ color: GEMS[id].color }} className="inline-grid drop-shadow-[0_0_2px_#fff]"><Icon name="gem" className={className} /></span>
)

/** A card face, or an empty space of the deck. */
function Mini({ id, on = false, onClick }: { id?: CardId; on?: boolean; onClick?: () => void }) {
  if (!id) return <div className="grid aspect-3/4 place-items-center rounded-xl border-2 border-dashed border-rule text-rule"><Icon name="cards" className="size-6" /></div>
  return (
    <button
      aria-pressed={on}
      aria-label={CARDS[id].name}
      onClick={onClick}
      className={`relative grid aspect-3/4 w-full place-items-center rounded-xl bg-linear-160 shadow-[inset_0_1px_0_#ffffff80,0_4px_10px_-2px_#0007] transition-transform ${TINT[CARDS[id].rarity]} ${on ? '-translate-y-2 ring-3 ring-white' : ''}`}
    >
      <Face id={id} className="w-4/5" />
      {game.save.cards.gems[id] && <span className="absolute -top-1.5 -right-1.5 grid size-6 place-items-center rounded-full bg-line"><Gem id={game.save.cards.gems[id]} className="size-4" /></span>}
    </button>
  )
}

/** Every space of the deck, on one line or two. */
function Spaces({ on, pick }: { on: (id: CardId) => boolean; pick: (id: CardId) => void }) {
  const size = deckSize(game.save)
  return (
    <div className={`grid ${size > 7 ? 'gap-1.5' : 'gap-2'}`} style={{ gridTemplateColumns: `repeat(${size > 7 ? Math.ceil(size / 2) : size}, minmax(0, 1fr))` }}>
      {Array.from({ length: size }, (_, i) => game.save.cards.deck[i]).map((x, i) => (
        <Mini key={x ?? i} id={x} on={x !== undefined && on(x)} onClick={() => pick(x)} />
      ))}
    </div>
  )
}

/** Pick one. The battle waits; leaving keeps the choice for later. */
export function OfferModal() {
  const c = game.save.cards
  const [chosen, setChosen] = useState<CardId | null>(null)
  const [out, setOut] = useState<CardId | undefined>()
  const id = chosen && c.offer.includes(chosen) ? chosen : null
  const full = c.deck.length >= deckSize(game.save)
  const reroll = sim.rerollCost(game.save)
  const keep = game.save.challenge === 'keep'
  const done = (fn: () => unknown) =>
    act(() => {
      fn()
      setChosen(null)
      setOut(undefined)
      openCards()
    })
  return (
    <Modal title="Elige una carta" onCancel={act(closeCards)} full>
      <Dialogue className="mb-4" />
      {c.pending > 1 && <p className="mb-2 font-bold text-soft">Quedan {c.pending} elecciones</p>}
      <div className={`grid gap-2 ${c.offer.length > 3 ? 'grid-cols-2 [@media(max-height:760px)]:grid-cols-4 [@media(max-height:760px)]:gap-1' : 'grid-cols-3'}`}>
        {c.offer.map((x, i) => {
          const { name, desc, rarity } = CARDS[x]
          const on = x === id
          return (
            <button
              key={x}
              aria-pressed={on}
              onClick={() => setChosen(x)}
              style={{ animationDelay: `${i * 90}ms` }}
              className={`flex animate-deal flex-col items-center rounded-2xl bg-linear-160 p-1.5 pb-2.5 text-center shadow-[inset_0_1px_0_#ffffff80,0_10px_24px_-4px_#000a] transition-[translate,box-shadow] ${TINT[rarity]} ${on ? '-translate-y-3 ring-4 ring-white' : ''}`}
            >
              <span className="mb-1.5 grid w-full place-items-center rounded-xl bg-black/20 py-2"><Face id={x} className="size-16 [@media(max-height:640px)]:size-11" /></span>
              <span className={`font-display leading-none text-white [text-shadow:0_1px_3px_#0007] ${c.offer.length > 3 ? 'text-base [@media(max-height:760px)]:text-[0.8rem]' : 'text-base'}`}>{name}</span>
              <span lang="es" className="my-1.5 flex-1 text-[clamp(0.72rem,3.4vw,0.8rem)] leading-tight font-bold hyphens-auto text-white [text-shadow:0_1px_2px_#0007]">{desc}</span>
              <span className="rounded-full bg-black/30 px-2 py-0.5 text-[0.7rem] leading-none font-extrabold text-white">{RARITY[rarity].name}</span>
            </button>
          )
        })}
      </div>

      <p className="mt-5 mb-3 font-bold">
        {full && keep ? 'Mazo lleno. El desafío no deja cambiar cartas' : full ? (out ? `Sale ${CARDS[out].name}: ${CARDS[out].desc.toLowerCase()}` : 'Mazo lleno: toca la carta que sale') : `Tu mazo, ${c.deck.length} de ${deckSize(game.save)}`}
      </p>
      <Spaces on={(x) => full && x === out} pick={(x) => !keep && setOut(x)} />

      <button className="btn-gold mt-5 min-h-14 text-xl" disabled={!id || (full && !out)} onClick={done(() => sim.takeCard(game, id!, full ? out : undefined))}>
        {id ? `Tomar ${CARDS[id].name}` : 'Toca una carta'}
      </button>
      {c.manuals.length > 0 && (
        <>
          <p className="mt-4 mb-2 font-bold">O estudia una formación en vez de tomar carta</p>
          <div className="grid grid-cols-2 gap-2">
            {c.manuals.map((x) => {
              const { name, hint, power, up } = FORMATIONS[x]
              const [level, rows] = [c.hands[x] ?? 0, formations(game.save).filter((r) => r.id === x).length]
              return (
                <button key={x} className="key bg-card px-2 py-2 text-left leading-tight" onClick={done(() => sim.study(game, x))}>
                  <span className="block text-base">{name}: <span className="text-gold">{times(power + up * level)} → {times(power + up * (level + 1))}</span></span>
                  <span className="text-sm font-medium text-soft">{hint}. {rows ? `La tienes en ${rows} ${rows > 1 ? 'filas' : 'fila'}` : 'No la tienes armada'}</span>
                </button>
              )
            })}
          </div>
        </>
      )}
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button className="btn-line px-2 leading-tight" disabled={game.save.gold < reroll} onClick={act(() => sim.rerollOffer(game))}>
          Cambiar todas <Cost value={fmt(reroll)} className="text-gold" />
        </button>
        <button className="btn-line px-2 leading-tight" onClick={done(() => sim.skipOffer(game))}>
          Pasar <Cost value={`+${fmt(sim.skipGold(game))}`} className="text-gold" />
        </button>
      </div>
      <button className="mt-1 min-h-11 font-bold text-soft" onClick={act(closeCards)}>Decidir después</button>
    </Modal>
  )
}

/** The little fan next to the speed key. */
export function DeckButton({ onClick }: { onClick: () => void }) {
  const { deck, pending, loose } = game.save.cards
  if (!deck.length && !pending) return null
  const news = pending || (deck.length ? loose.length : 0)
  const fan = deck.slice(-3)
  return (
    <button
      onClick={pending ? act(openCards) : onClick}
      aria-label={pending ? `Elegir carta. Pendientes: ${pending}` : `Mazo, ${deck.length} de ${deckSize(game.save)} cartas${news ? `. Engastes sin poner: ${news}` : ''}`}
      className={`relative h-11 w-13 shrink-0 ${pending ? 'animate-beckon' : ''}`}
    >
      {(fan.length ? fan : [undefined]).map((id, i, all) => (
        <span
          key={id ?? i}
          style={{ rotate: `${(i - (all.length - 1) / 2) * 16}deg` }}
          className={`absolute inset-x-3 bottom-0 grid h-10 origin-[50%_130%] place-items-center rounded-md bg-linear-160 shadow-[inset_0_1px_0_#ffffff80,0_2px_6px_#0008] ${TINT[id ? CARDS[id].rarity : 'common']}`}
        >
          {id ? <Face id={id} className="w-full" /> : <Icon name="cards" />}
        </span>
      ))}
      {news > 0 && <span className={`absolute -top-2 -right-1 grid size-6 place-items-center rounded-full text-sm font-extrabold ${pending ? 'bg-accent text-on-accent' : 'bg-gold text-ember'}`}>{pending || <Icon name="gem" className="size-4" />}</span>}
    </button>
  )
}

const Title = ({ children }: { children: string }) => <h3 className="mt-6 mb-2 font-display text-xl leading-none first:mt-0">{children}</h3>

/** What is known about an evolution. */
const recipeText = (to: CardId) => {
  const { tower, level } = CARDS[to].from!
  return game.save.recipes.includes(to) ? `Con ${TOWERS[tower].name} de nivel ${level} se vuelve ${CARDS[to].name}` : 'Junto a cierta torre, se vuelve otra cosa'
}
/** Card + tower = evolved card. What was never made stays in the dark, except for the tower. */
function Recipes() {
  const { recipes } = career() ?? game.save
  return (
    <>
      <p className="mb-3 leading-snug text-soft">Algunas cartas evolucionan junto a la torre justa. Llevas {recipes.length} de {EVOLVED.length}.</p>
      <ul className="grid gap-2">
        {EVOLVED.map((to) => {
          const { card, tower, level } = CARDS[to].from!
          const made = recipes.includes(to)
          return (
            <li key={to} className="tile p-2.5 leading-tight">
              <div className="flex items-center gap-2">
                <span className={`grid h-14 w-11 shrink-0 place-items-center rounded-lg bg-linear-160 ${made ? TINT[CARDS[card as CardId].rarity] : 'from-card to-line'}`}>{made ? <Face id={card as CardId} className="w-4/5" /> : <span className="font-display text-2xl text-soft">?</span>}</span>
                <span aria-hidden className="text-soft">+</span>
                <span className="grid justify-items-center"><img src={towerIcon(tower)} alt={TOWERS[tower].name} className="size-11" /><span className="text-xs font-bold text-soft">{made ? `Nv. ${level}` : 'Nv. ?'}</span></span>
                <span aria-hidden className="text-soft">=</span>
                <span className={`grid h-14 w-11 shrink-0 place-items-center rounded-lg bg-linear-160 ${made ? TINT.evolved : 'from-card to-line'}`}>{made ? <Face id={to} className="w-4/5" /> : <Icon name="lock" className="size-5 text-soft" />}</span>
                <span className="min-w-0 flex-1 pl-1"><span className="block font-extrabold">{made ? CARDS[to].name : 'Sin descubrir'}</span><span className="text-sm text-soft">{made ? `${CARDS[card as CardId].name} y ${TOWERS[tower].name}` : `Falta una carta y ${TOWERS[tower].name}`}</span></span>
              </div>
              {made && <p className="mt-1.5 text-sm text-soft">{CARDS[to].desc}</p>}
            </li>
          )
        })}
      </ul>
    </>
  )
}

export function DeckPanel({ go }: PanelProps) {
  const s = game.save
  const { deck, pending, gems, loose } = s.cards
  const [picked, setPicked] = useState<CardId | null>(null)
  const id = picked && deck.includes(picked) ? picked : deck[0]
  const at = deck.indexOf(id)
  const copied = id === 'mirror' || id === 'encore' ? activeCards(deck)[at] : null
  return (
    <>
      {pending > 0 && <button className="btn-gold mb-3 min-h-14 w-full text-lg" onClick={act(openCards)}>Elegir carta{pending > 1 && ` (${pending})`}</button>}
      <div className="pt-2"><Spaces on={(x) => x === id} pick={setPicked} /></div>
      {id ? (
        <div className="tile mt-3 p-3 leading-tight">
          <p className="text-lg font-extrabold">{CARDS[id].name} <span className="text-sm text-soft">{RARITY[CARDS[id].rarity].name}</span></p>
          <p className="text-soft">{CARDS[id].desc}{copied && (copied === id ? '. Ahora no copia nada' : `. Ahora juega ${CARDS[copied].name}`)}</p>
          {evolutionOf(id) && <p className="mt-1 text-sm font-bold text-gold">{recipeText(evolutionOf(id)!)}</p>}
          {gems[id] && <p className="mt-1 flex items-center gap-1.5 text-sm"><Gem id={gems[id]} /><span><strong>{GEMS[gems[id]].name}.</strong> {GEMS[gems[id]].desc}</span></p>}
          <div className="mt-3 grid grid-cols-[1fr_1fr_1fr] gap-2">
            <button className="btn-line px-1" disabled={at === 0} onClick={act(() => sim.moveCard(game, id, -1))}>← Mover</button>
            <button className="btn-line px-1" disabled={at === deck.length - 1} onClick={act(() => sim.moveCard(game, id, 1))}>Mover →</button>
            <button className="btn-line px-1" disabled={s.challenge === 'keep'} onClick={act(() => sim.dropCard(game, id))}>Descartar</button>
          </div>
        </div>
      ) : (
        <p className="mt-3 text-soft">Cada 5 oleadas eliges una carta. Cambian las reglas de tus torres hasta que asciendas.</p>
      )}
      {loose.length > 0 && (
        <>
          <Title>Engastes sin poner</Title>
          <ul className="grid gap-2">
            {GEM_IDS.filter((x) => loose.includes(x)).map((x) => {
              const n = loose.filter((y) => y === x).length
              return (
                <li key={x} className="tile flex items-center gap-3 p-2 pl-3 leading-tight">
                  <Gem id={x} className="size-7" />
                  <span className="min-w-0 flex-1"><span className="block font-extrabold">{GEMS[x].name}{n > 1 && ` ×${n}`}</span><span className="text-sm text-soft">{GEMS[x].desc}</span></span>
                  <button className="btn px-4" disabled={!id || !sim.canSet(s, id, x)} aria-label={id && `Poner ${GEMS[x].name} en ${CARDS[id].name}`} onClick={act(() => sim.setGem(game, id, x))}>Poner</button>
                </li>
              )
            })}
          </ul>
          <p className="mt-2 text-sm text-soft">{id ? `Va en ${CARDS[id].name}. ` : ''}Toca otra carta para cambiar. Si ya tiene uno, lo recuperas.</p>
        </>
      )}
      <p className="mt-3 text-sm text-soft">Juegan de izquierda a derecha: primero las que suman, después las que multiplican.</p>
      <button className="btn-line mt-3 w-full" onClick={() => go('guide')}>Ver todas las cartas y recetas</button>
    </>
  )
}

const GUIDE = { cards: 'Cartas', recipes: 'Recetas', towers: 'Torres', spells: 'Hechizos' }
/** Everything there is to look up, away from what is in play. */
export function GuidePanel() {
  const s = game.save
  const [view, setView] = useState<keyof typeof GUIDE>('cards')
  return (
    <>
      <Tabs views={GUIDE} view={view} set={setView} />
      {view === 'recipes' && <Recipes />}
      {view === 'spells' && (
      <ul className="grid gap-2">
        {SPELL_IDS.map((x) => {
          const open = sim.spellOpen(s, x)
          return (
            <li key={x} className="flex items-center gap-3 leading-tight">
              <span className={`grid size-12 shrink-0 place-items-center rounded-full bg-linear-160 text-white ${open ? SPELL_LOOK[x].tint : 'from-card to-line'}`}>
                <Icon name={open ? SPELL_LOOK[x].icon : 'lock'} className={open ? 'size-7' : 'size-5 text-soft'} />
              </span>
              <span>
                <span className="block font-extrabold">{SPELLS[x].name}</span>
                <span className="text-sm text-soft">{open ? `${SPELLS[x].desc(sim.spellPower(s))}. Recarga: ${Math.round(sim.spellCooldown(s, x))} s` : `Llega a la oleada ${SPELLS[x].unlockWave}`}</span>
              </span>
            </li>
          )
        })}
      </ul>
      )}
      {view === 'towers' && <>
      <Title>Formaciones</Title>
      <p className="mb-2 text-soft">Cada fila de torres puntúa como una mano. Con la fila completa suma {FULL_ROW} más. Los manuales, que aparecen al elegir carta, las suben hasta que asciendas.</p>
      <ul className="grid grid-cols-2 gap-2">
        {HAND_IDS.map((x) => ({ ...FORMATIONS[x], more: sim.studied(s, x) })).map((f) => (
          <li key={f.name} className="tile flex items-center gap-2 px-3 py-2 leading-tight">
            <span className="min-w-0 flex-1"><span className="block font-extrabold">{f.name}</span><span className="text-sm text-soft">{f.hint}</span></span>
            <span className="font-display text-lg text-gold">{times(f.power + f.more)}</span>
          </li>
        ))}
      </ul>

      <Title>Fusiones</Title>
      <p className="mb-2 text-soft">Dos torres de nivel {FUSE_LEVEL} o más se funden en una y liberan un solar. Selecciona cualquiera de las dos.</p>
      <ul className="grid gap-2">
        {FUSION_IDS.map((to) => {
          const [a, b] = TOWERS[to].fusion!
          const made = s.fused.includes(to)
          return (
            <li key={to} className="tile flex items-center gap-1 p-2 leading-tight">
              <img src={towerIcon(a)} alt={TOWERS[a].name} className="size-11" />
              <span aria-hidden className="text-soft">+</span>
              <img src={towerIcon(b)} alt={TOWERS[b].name} className="size-11" />
              <span aria-hidden className="text-soft">=</span>
              <img src={towerIcon(to)} alt="" className={`size-14 ${made ? '' : 'brightness-0'}`} />
              <span className="min-w-0 flex-1 pl-1"><span className="block font-extrabold">{made ? TOWERS[to].name : 'Sin descubrir'}</span><span className="text-sm text-soft">{made ? TOWERS[to].desc : `${TOWERS[a].name} y ${TOWERS[b].name}`}</span></span>
            </li>
          )
        })}
      </ul>
      </>}
      {view === 'cards' && <>
      <Title>Engastes</Title>
      <p className="mb-2 text-soft">Cada jefe suelta uno. Se ponen en una carta desde el mazo y duran hasta que asciendas.</p>
      <ul className="grid grid-cols-2 gap-2">
        {GEM_IDS.map((x) => <li key={x} className="tile flex items-center gap-2 px-2 py-2 leading-tight"><Gem id={x} className="size-6" /><span className="min-w-0"><span className="block font-extrabold">{GEMS[x].name}</span><span className="text-sm text-soft">{GEMS[x].desc}</span></span></li>)}
      </ul>
      <Title>Cartas</Title>
      <ul className="grid gap-2">
        {CARD_IDS.filter((x) => !CARDS[x].from).map((x) => {
          const open = cardUnlocked(s, x)
          return (
            <li key={x} className="flex items-center gap-3 leading-tight">
              <span className={`grid h-14 w-11 shrink-0 place-items-center rounded-lg bg-linear-160 ${open ? TINT[CARDS[x].rarity] : 'from-card to-line'}`}>
                {open ? <Face id={x} className="w-4/5" /> : <Icon name="lock" className="size-5 text-soft" />}
              </span>
              <span><span className="block font-extrabold">{CARDS[x].name}</span><span className="text-sm text-soft">{open ? CARDS[x].desc : CARDS[x].needs!.text}</span></span>
            </li>
          )
        })}
      </ul>
      </>}
    </>
  )
}
