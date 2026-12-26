// Procedural drawings shared by the battlefield and the UI icons. The only state is the skin in use.
import type { Trophy } from './nemesis.ts'
import { AMMOS, current, designCode, type Design } from './forge.ts'
import type { TownId } from './town.ts'
import { ENEMIES, FLOOD, bossIndex, pointAt, FIELDS, H, SLOTS, W, type Element, type EnemyId, type Field, type HeroId, type Point, type TowerId } from './content.ts'
import type { Enemy, Hero } from './sim.ts'
import { SKINS, type Land, type SkinId } from './skins.ts'

type Ctx = CanvasRenderingContext2D
export const EL_COLOR: Record<Element, string> = { phys: '#fff3d6', fire: '#ff8a3c', ice: '#7fdcff', bolt: '#ffe45c', arcane: '#d98cff', acid: '#a6f04a' }
const TAU = Math.PI * 2
/** Sprites are drawn oversized: the whole map has to read on a phone. */
export const TOWER_SCALE = 1.35
const ENEMY_SCALE = 1.3

// --- Skins: while a tower is drawn, the colors of its materials are swapped for those of the skin. ---
/** Every material color used by the towers, from dark to light. */
const MATERIALS: Record<'wood' | 'metal' | 'cloth', string[][]> = {
  wood: [['#53301c', '#7a4424', '#5e3a24'], ['#8d5029', '#8a5a2b', '#7a4a22', '#a5622f'], ['#a9713f', '#a8672f', '#c67f42']],
  metal: [['#2c2f38', '#33363f', '#3b4166', '#2b2f4a'], ['#474c59', '#525866']],
  cloth: [['#48632d', '#23704a'], ['#5b7a3a', '#3d9a5f', '#e8375a']],
}
const TRIM = ['#f0b340', '#ffcf4a', '#d9a441']
const INKS = Object.fromEntries(
  Object.entries(SKINS).map(([id, { towers }]) => [
    id,
    towers && Object.fromEntries([
      ...(['wood', 'metal', 'cloth'] as const).flatMap((k) => MATERIALS[k].flatMap((group, i) => group.map((color) => [color, towers[k][i]]))),
      ...TRIM.map((color) => [color, towers.trim]),
    ]),
  ]),
) as Record<SkinId, Record<string, string> | null>
let worn: SkinId = 'classic'
/** Chooses the look of every tower drawn from now on. */
export const wear = (id: SkinId) => void (worn = id)
let inks: Record<string, string> | null = null
const ink = (color: string) => inks?.[color] ?? color

const poly = (c: Ctx, color: string, ...p: number[]) => {
  c.fillStyle = ink(color)
  c.beginPath()
  c.moveTo(p[0], p[1])
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1])
  c.closePath()
  c.fill()
}
const disc = (c: Ctx, color: string, x: number, y: number, rx: number, ry = rx) => {
  c.fillStyle = ink(color)
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, TAU)
  c.fill()
}
const box = (c: Ctx, color: string, x: number, y: number, w: number, h: number, r = 0) => {
  c.fillStyle = ink(color)
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}
const line = (c: Ctx, color: string, width: number, ...p: number[]) => {
  c.strokeStyle = ink(color)
  c.lineWidth = width
  c.beginPath()
  c.moveTo(p[0], p[1])
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1])
  c.stroke()
}

const glows = new Map<string, HTMLCanvasElement>()
/** Soft light from a cached sprite: far cheaper than shadowBlur. */
export function glow(c: Ctx, color: string, x: number, y: number, r: number, alpha = 1) {
  let s = glows.get(color)
  if (!s) {
    s = document.createElement('canvas')
    s.width = s.height = 64
    const g = s.getContext('2d')!
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    grad.addColorStop(0, color)
    grad.addColorStop(0.4, color + '66')
    grad.addColorStop(1, color + '00')
    g.fillStyle = grad
    g.fillRect(0, 0, 64, 64)
    glows.set(color, s)
  }
  // By hand: this runs hundreds of times per frame and save() copies the whole state.
  const [mode, before] = [c.globalCompositeOperation, c.globalAlpha]
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha = before * alpha
  c.drawImage(s, x - r, y - r, r * 2, r * 2)
  c.globalCompositeOperation = mode
  c.globalAlpha = before
}

// --- Towers. Origin is the foot of the tower; `aim` turns the weapon. ---
const STONE = ['#8590b4', '#b3bddb', '#e2e8fb']
function stoneBase(c: Ctx, w: number, h: number, shades = STONE) {
  if (inks) shades = SKINS[worn].towers!.stone
  const g = c.createLinearGradient(-w, 0, w, 0)
  g.addColorStop(0, shades[1])
  g.addColorStop(0.35, shades[2])
  g.addColorStop(0.7, shades[1])
  g.addColorStop(1, shades[0])
  c.fillStyle = g
  c.beginPath()
  c.moveTo(-w * 0.82, -h)
  c.lineTo(w * 0.82, -h)
  c.lineTo(w, 4)
  c.quadraticCurveTo(0, 11, -w, 4)
  c.closePath()
  c.fill()
  c.fillStyle = '#1b244522'
  for (let y = -h + 8; y < 2; y += 8) for (let x = -1; x < 2; x++) c.fillRect(x * w * 0.55 + (y % 16 ? 2 : -3), y, w * 0.3, 1.6)
  for (const x of [-w * 0.88, -w * 0.22, w * 0.46]) box(c, shades[2], x, -h - 5, w * 0.42, 7, 1.5)
  box(c, '#1b244530', -w * 0.82, -h + 1.5, w * 1.64, 2)
}
const turned = (c: Ctx, y: number, aim: number, draw: () => void) => {
  c.save()
  c.translate(0, y)
  c.rotate(aim)
  if (Math.cos(aim) < 0) c.scale(1, -1)
  draw()
  c.restore()
}

/** What each skin adds around the foot of a tower; `t` moves it. */
const ORNAMENTS: Partial<Record<SkinId, (c: Ctx, t: number) => void>> = {
  frost(c, t) {
    for (const [x, w] of [[-14, 10], [2, 13], [16, 8]]) disc(c, '#ffffff', x, 6, w, 4)
    for (const [x, h] of [[-19, 15], [-14, 9], [19, 12]]) {
      poly(c, '#8fd8ff', x - 3.5, 6, x, 6 - h, x + 3.5, 6)
      poly(c, '#eafaff', x - 3.5, 6, x, 6 - h, x, 6)
    }
    for (let i = 0; i < 3; i++) disc(c, '#ffffffdd', Math.sin(t + i * 2.1) * 20, -48 + ((t * 13 + i * 19) % 52), 1.4)
  },
  blossom(c, t) {
    line(c, '#6b3a48', 2.4, -20, 7, -21, -8, -16, -17)
    for (const [x, y, r] of [[-22, -9, 5], [-15, -19, 6], [-23, -17, 4], [17, 5, 3.5]]) {
      disc(c, '#ff8cbc', x, y, r)
      disc(c, '#ffdcea', x - 1, y - 1.5, r * 0.5)
    }
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.22 + i / 4) % 1
      disc(c, '#ffc2dc', -16 + k * 42 + Math.sin(t * 2 + i) * 3, -40 + k * 46, 2.2, 1.3)
    }
  },
  dunes(c) {
    disc(c, '#e3b06a', 3, 7, 24, 4)
    line(c, '#2f8a56', 6, 20, 5, 20, -15)
    line(c, '#2f8a56', 4, 20, -2, 26, -3, 26, -9)
    line(c, '#6ac47f', 1.4, 19, 4, 19, -14)
    disc(c, '#ff6f9a', 20, -18, 3)
    poly(c, '#2ed0c8', -21, 6, -17, -5, -13, 6)
    poly(c, '#a8fff4', -21, 6, -17, -5, -17, 6)
  },
  abyss(c, t) {
    for (const [x, s, color] of [[-19, 1, '#ff6f7d'], [20, 0.8, '#ffb347']] as const) {
      line(c, color, 3.4, x, 7, x, -10 * s)
      line(c, color, 2.8, x, 0, x - 6 * s, -7 * s)
      line(c, color, 2.8, x, -3, x + 6 * s, -13 * s)
    }
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.3 + i / 4) % 1
      c.strokeStyle = '#dffcff'
      c.lineWidth = 1.2
      c.beginPath()
      c.arc(-17 + i * 11 + Math.sin(t * 2 + i) * 3, 4 - k * 58, 1.6 + i * 0.5, 0, TAU)
      c.stroke()
    }
  },
  ember(c, t) {
    for (const s of [-1, 1]) {
      c.fillStyle = '#f3dcc0'
      c.beginPath()
      c.moveTo(12 * s, 7)
      c.quadraticCurveTo(27 * s, 4, 23 * s, -17)
      c.quadraticCurveTo(19 * s, -4, 10 * s, -1)
      c.fill()
    }
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.5 + i / 4) % 1
      glow(c, '#ff6a1f', -15 + i * 10 + Math.sin(t * 3 + i) * 3, 4 - k * 42, 6 * (1 - k) + 1)
    }
  },
  candy(c, t) {
    line(c, '#ffffff', 2.4, 20, 7, 20, -14)
    disc(c, '#ff4f8f', 20, -18, 7.5)
    c.strokeStyle = '#ffffff'
    c.lineWidth = 2
    for (const r of [2.4, 5]) {
      c.beginPath()
      c.arc(20, -18, r, t, t + 4.2)
      c.stroke()
    }
    for (const [x, y, color] of [[-20, 3, '#ff5fa2'], [-13, 7, '#ffe066'], [-23, 8, '#5fd9c0'], [12, 8, '#a98cf5']] as const) disc(c, color, x, y, 3.6, 3)
  },
  neon(c, t) {
    const pulse = 0.65 + 0.35 * Math.sin(t * 3)
    for (const [color, rx, alpha] of [['#ff3fc0', 25, pulse], ['#38f2ff', 20, 1.3 - pulse]] as const) {
      c.globalAlpha = Math.min(1, alpha)
      c.strokeStyle = color
      c.lineWidth = 2.4
      c.beginPath()
      c.ellipse(0, 6, rx, rx * 0.4, 0, 0, TAU)
      c.stroke()
      c.globalAlpha = 1
    }
    glow(c, '#ff3fc0', -14, 4, 18, 0.5)
    glow(c, '#38f2ff', 14, 4, 18, 0.5)
  },
  eternal(c, t) {
    for (const [x, w] of [[-15, 9], [0, 12], [15, 9]]) disc(c, '#ffffffe0', x, 7, w, 5)
    c.strokeStyle = '#ffe27a'
    c.lineWidth = 3
    c.beginPath()
    c.ellipse(0, -60 + Math.sin(t * 2) * 1.5, 13, 4, 0, 0, TAU)
    c.stroke()
    glow(c, '#ffe27a', 0, -60, 18, 0.25)
  },
}

export function drawTower(c: Ctx, type: TowerId, level: number, branch: 0 | 1 | null, aim: number, t: number, kick = 0) {
  disc(c, '#0004', 0, 7, 22, 8)
  inks = INKS[worn]
  const back = -kick * 5
  switch (type) {
    case 'archer':
      stoneBase(c, 14, 20)
      disc(c, '#5b7a3a', 0, -26, 6)
      disc(c, '#e8bf94', 0, -32, 4.5)
      poly(c, '#48632d', -5.5, -32, 0, -40, 5.5, -32)
      turned(c, -27, aim, () => {
        c.strokeStyle = ink('#8a5a2b')
        c.lineWidth = 2
        c.beginPath()
        c.arc(4 + back, 0, 9, -1.2, 1.2)
        c.stroke()
        line(c, '#f6e6c4', 1.3, 2 + back, 0, 16 + back, 0)
      })
      break
    case 'palisade':
      for (let i = -2; i <= 2; i++) {
        const x = i * 8
        const y = -18 - (i % 2 ? 0 : 4)
        poly(c, i % 2 ? '#a5622f' : '#c67f42', x - 4, 6, x - 4, y, x, y - 8, x + 4, y, x + 4, 6)
      }
      box(c, '#7a4424', -21, -10, 42, 4, 1)
      box(c, '#7a4424', -21, 0, 42, 4, 1)
      break
    case 'ballista':
      stoneBase(c, 15, 10)
      turned(c, -18, aim, () => {
        box(c, '#8d5029', -12 + back, -3, 28, 6, 2)
        c.strokeStyle = ink('#a9713f')
        c.lineWidth = 4
        c.beginPath()
        c.moveTo(4 + back, -15)
        c.quadraticCurveTo(14 + back, 0, 4 + back, 15)
        c.stroke()
        line(c, '#e8dcc0', 1.2, 4 + back, -15, -8 + back, 0, 4 + back, 15)
        line(c, '#dfe3ea', 2.6, -6 + back, 0, 22 + back, 0)
      })
      break
    case 'catapult':
      box(c, '#7a4424', -19, -7, 38, 8, 2)
      poly(c, '#a5622f', -10, -5, 0, -26, 10, -5)
      disc(c, '#53301c', -13, 3, 6)
      disc(c, '#53301c', 13, 3, 6)
      c.save()
      c.translate(0, -22)
      c.rotate(-0.9 + kick * 1.5)
      line(c, '#a9713f', 4, 0, 8, 0, -20)
      disc(c, '#8d5029', 0, -21, 6)
      if (kick < 0.2) disc(c, '#aab3d0', 0, -24, 5)
      c.restore()
      break
    case 'cannon':
      stoneBase(c, 17, 9)
      turned(c, -17, aim, () => {
        box(c, '#2c2f38', -12 + back, -8, 32, 16, 6)
        box(c, '#474c59', -12 + back, -8, 32, 6, 4)
        box(c, '#f0b340', 13 + back, -9, 5, 18, 2)
        box(c, '#f0b340', -8 + back, -9, 4, 18, 2)
      })
      break
    case 'greekfire':
      stoneBase(c, 15, 8)
      disc(c, '#7a4a22', 0, -16, 14, 11)
      disc(c, '#a8672f', -3, -18, 9, 7)
      box(c, '#f0b340', -9, -28, 18, 4, 2)
      for (let i = 0; i < 3; i++) {
        const h = 12 + Math.sin(t * 9 + i * 2) * 4
        poly(c, ['#ff6a1f', '#ffb13c', '#fff0a8'][i], -7 + i * 2.2, -27, 0, -27 - h + i * 3, 7 - i * 2.2, -27)
      }
      glow(c, '#ff7a2a', 0, -32, 24, 0.55)
      break
    case 'mortar':
      stoneBase(c, 18, 7)
      c.save()
      c.translate(0, -8)
      c.rotate(Math.cos(aim) * 0.35)
      box(c, '#33363f', -11, -22 + kick * 5, 22, 24, 6)
      box(c, '#525866', -11, -22 + kick * 5, 8, 24, 4)
      disc(c, '#14151a', 0, -21 + kick * 5, 9, 4)
      c.restore()
      box(c, '#f0b340', -14, -7, 28, 4, 2)
      break
    case 'mage': {
      stoneBase(c, 12, 14)
      const spark = branch === 1
      poly(c, '#33508c', -10, -12, -5, -30, 5, -30, 10, -12)
      disc(c, '#e8bf94', 0, -32, 4.5)
      poly(c, '#25407a', -8, -33, 1, -50, 8, -33)
      line(c, '#8a5a2b', 2.2, 11, -10, 13, -38)
      const orb = spark ? '#ffe66d' : '#8fd8ff'
      disc(c, orb, 13, -41, 4 + kick * 2)
      glow(c, orb, 13, -41, 16 + kick * 10, 0.8)
      break
    }
    case 'obelisk':
      stoneBase(c, 15, 6, ['#3d3552', '#544a70', '#74679a'])
      poly(c, '#4a3f69', -9, -6, -6, -44, 0, -52, 6, -44, 9, -6)
      poly(c, '#2f2747', 0, -6, 0, -52, 6, -44, 9, -6)
      for (let i = 0; i < 3; i++) box(c, `rgba(212,139,255,${0.55 + 0.4 * Math.sin(t * 3 + i)})`, -2, -16 - i * 10, 4, 6, 1)
      glow(c, '#d48bff', 0, -50, 16 + kick * 10, 0.8)
      break
    case 'storm':
      stoneBase(c, 13, 8, ['#2f4257', '#466180', '#6b8cb0'])
      poly(c, '#5b7c9f', -4, -8, -2, -44, 2, -44, 4, -8)
      c.strokeStyle = ink('#d9a441')
      c.lineWidth = 2.5
      for (let i = 0; i < 3; i++) {
        c.beginPath()
        c.ellipse(0, -18 - i * 9, 10 - i * 2, 3.5, 0, 0, TAU)
        c.stroke()
      }
      disc(c, '#fff7c2', 0, -47, 5)
      glow(c, '#ffe66d', 0, -47, 18 + kick * 12 + Math.sin(t * 13) * 2, 0.85)
      break
    case 'meteor':
      stoneBase(c, 18, 6, ['#4a2c34', '#6b3d45', '#93565c'])
      c.save()
      c.translate(0, -32)
      c.rotate(t * 0.8)
      c.strokeStyle = '#ff9a4a'
      c.lineWidth = 3
      for (let i = 0; i < 3; i++) {
        c.beginPath()
        c.arc(0, 0, 16, (i * TAU) / 3, (i * TAU) / 3 + 1.5)
        c.stroke()
      }
      c.restore()
      disc(c, '#2a0d20', 0, -32, 12)
      glow(c, '#ff5a2a', 0, -32, 26 + kick * 14, 0.8)
      break
    case 'prism': {
      stoneBase(c, 14, 6, ['#474368', '#625d8f', '#8b86bd'])
      const y = -34 + Math.sin(t * 2) * 2.5
      const hues = ['#ff8fa3', '#ffe08a', '#8ff0c0', '#8fd8ff', '#d48bff']
      for (let i = 0; i < 5; i++) {
        const a = t * 1.2 + (i * TAU) / 5
        disc(c, hues[i], Math.cos(a) * 16, y + Math.sin(a) * 5, 2.4)
      }
      poly(c, '#e9e4ff', 0, y - 17, 10, y, 0, y + 15, -10, y)
      poly(c, '#b7a8ff', 0, y - 17, 10, y, 0, y + 15)
      poly(c, '#ffffffaa', 0, y - 17, -4, y, 0, y + 15, -10, y)
      glow(c, '#c9b6ff', 0, y, 28 + kick * 8, 0.6)
      break
    }
  }
  const archer = (x: number, y: number, hood: string, dark: string) => {
    disc(c, hood, x, y + 6, 5.5)
    disc(c, '#f2c79b', x, y, 4.2)
    poly(c, dark, x - 5, y, x, y - 8, x + 5, y)
  }
  switch (type) {
    case 'banner':
      stoneBase(c, 13, 9)
      line(c, '#7a4424', 3, 0, -10, 0, -52)
      disc(c, '#ffcf4a', 0, -53, 3)
      c.fillStyle = ink('#e8375a')
      c.beginPath()
      c.moveTo(1, -50)
      for (let i = 0; i <= 5; i++) c.lineTo(1 + i * 5, -50 + Math.sin(t * 5 - i) * (i * 0.6))
      for (let i = 5; i >= 0; i--) c.lineTo(1 + i * 5, -30 + Math.sin(t * 5 - i) * (i * 0.6) - (i === 4 ? 5 : 0))
      c.fill()
      disc(c, '#ffcf4a', 11, -40, 4)
      glow(c, '#ff5a7a', 8, -40, 18 + kick * 10, 0.35)
      break
    case 'mint':
      stoneBase(c, 16, 8)
      box(c, '#a5622f', -14, -24, 28, 17, 3)
      box(c, '#c67f42', -15, -31, 30, 11, 5)
      box(c, '#ffcf4a', -3, -27, 6, 9, 1.5)
      for (const [x, y] of [[-9, -33], [-2, -36], [6, -33], [1, -32]]) disc(c, '#ffcf4a', x, y - Math.abs(Math.sin(t * 3 + x)) * 1.5, 4, 3)
      glow(c, '#ffcf4a', 0, -34, 20 + kick * 12, 0.5)
      break
    case 'alembic':
      stoneBase(c, 14, 7)
      disc(c, '#d9f7ff66', 0, -20, 13)
      disc(c, '#7ed321', 0, -17, 11, 9)
      disc(c, '#c8ff7a', -3 + Math.sin(t * 3) * 3, -20, 2.2)
      disc(c, '#c8ff7a', 4, -16 - ((t * 6) % 6), 1.6)
      box(c, '#d9f7ffaa', -4, -39, 8, 9, 2)
      line(c, '#f0b340', 3, 2, -37, 12, -42, 18, -30)
      glow(c, '#a6f04a', 0, -20, 24 + kick * 14, 0.6)
      break
    case 'bellows':
      stoneBase(c, 15, 10, ['#5f86a8', '#8fb8d8', '#d3ecff'])
      c.save()
      c.translate(0, -30)
      c.rotate(t * (2 + kick * 14))
      for (let i = 0; i < 4; i++) {
        c.rotate(TAU / 4)
        c.fillStyle = i % 2 ? '#eaf7ff' : '#7fc4f0'
        c.beginPath()
        c.moveTo(0, 0)
        c.quadraticCurveTo(12, -12, 20, -3)
        c.quadraticCurveTo(12, 3, 0, 0)
        c.fill()
      }
      c.restore()
      disc(c, '#f0b340', 0, -30, 4)
      break
    case 'watch':
      for (let i = -2; i <= 2; i++) poly(c, i % 2 ? '#a5622f' : '#c67f42', i * 8 - 4, 6, i * 8 - 4, -14, i * 8, -20, i * 8 + 4, -14, i * 8 + 4, 6)
      box(c, '#7a4424', -22, -8, 44, 4, 1)
      stoneBase(c, 13, 24)
      for (const x of [-9, 9, 0]) archer(x, x ? -34 : -38, '#3d9a5f', '#23704a')
      turned(c, -30, aim, () => line(c, '#fff3d6', 2, 4, 0, 18 - kick * 5, 0))
      break
    case 'mines':
      disc(c, '#2b2f4a', 0, 2, 26, 11)
      for (const [x, y, s] of [[-15, -1, 1], [14, 2, 1], [0, -7, 1.3], [-3, 6, 0.9]]) {
        for (let k = 0; k < 5; k++) line(c, '#8590b4', 2, x, y - 4 * s, x + Math.cos((k * TAU) / 5 - 1.57) * 9 * s, y - 4 * s + Math.sin((k * TAU) / 5 - 1.57) * 8 * s)
        disc(c, '#3b4166', x, y - 4 * s, 6 * s)
        disc(c, Math.sin(t * 6 + x) > 0 ? '#ff4d3d' : '#7a2230', x, y - 5 * s, 2.2 * s)
      }
      glow(c, '#ff5a2a', 0, -6, 24 + kick * 16, 0.35 + kick * 0.5)
      break
    case 'flame':
      stoneBase(c, 15, 18, ['#8d4b4b', '#c4756a', '#f0b09a'])
      archer(-6, -30, '#ff8a3c', '#d4472a')
      archer(6, -30, '#ff8a3c', '#d4472a')
      turned(c, -26, aim, () => {
        line(c, '#fff3d6', 2, 2, 0, 18 - kick * 5, 0)
        glow(c, '#ff7a2a', 19, 0, 13, 0.9)
      })
      glow(c, '#ff7a2a', 0, -30, 26, 0.4)
      break
    case 'caustic': {
      stoneBase(c, 15, 6, ['#2f6b4a', '#4c9a63', '#8fd88a'])
      const sway = Math.sin(t * 2.4) * 3
      c.strokeStyle = '#3f9a57'
      c.lineWidth = 10
      c.beginPath()
      c.moveTo(-4, -8)
      c.quadraticCurveTo(-16 + sway, -26, sway, -36)
      c.stroke()
      disc(c, '#57b86a', 3 + sway, -38, 10, 7)
      poly(c, '#2f6b4a', -4 + sway, -43, -9 + sway, -52, 1 + sway, -45)
      poly(c, '#2f6b4a', 3 + sway, -44, 3 + sway, -53, 8 + sway, -44)
      disc(c, '#fff06a', 6 + sway, -40, 2)
      glow(c, '#a6f04a', 13 + sway, -36, 20 + kick * 16 + Math.sin(t * 9) * 3, 0.9)
      break
    }
    case 'colossus':
      stoneBase(c, 20, 12)
      disc(c, '#53301c', -16, 3, 7)
      disc(c, '#53301c', 16, 3, 7)
      c.save()
      c.translate(0, -16)
      c.rotate(-0.8 + kick * 1.6)
      line(c, '#c67f42', 7, 0, 10, 0, -30)
      box(c, '#f0b340', -5, -12, 10, 4, 1)
      if (kick < 0.2) {
        disc(c, '#8590b4', 0, -36, 11)
        disc(c, '#b3bddb', -3, -39, 6)
      }
      c.restore()
      break
    case 'glacier':
      stoneBase(c, 15, 10, ['#4f7fb8', '#86b8e8', '#d8f2ff'])
      turned(c, -20, aim, () => {
        box(c, '#4a76b0', -12 + back, -3.5, 28, 7, 3)
        c.strokeStyle = '#bfeaff'
        c.lineWidth = 5
        c.beginPath()
        c.moveTo(3 + back, -18)
        c.quadraticCurveTo(17 + back, 0, 3 + back, 18)
        c.stroke()
        poly(c, '#ffffff', -4 + back, -3, 28 + back, 0, -4 + back, 3)
      })
      glow(c, '#7fdcff', 0, -20, 26 + kick * 12, 0.5)
      break
    case 'typhoon': {
      stoneBase(c, 14, 7, ['#3b4a8c', '#5f78c8', '#a9c4ff'])
      for (let i = 0; i < 5; i++) {
        const y = -14 - i * 8
        c.strokeStyle = i % 2 ? '#7fdcff' : '#e6f7ff'
        c.lineWidth = 4
        c.beginPath()
        c.ellipse(Math.sin(t * 4 + i) * 2, y, 6 + i * 3, 2.5 + i * 0.7, 0, t * 6 + i, t * 6 + i + 4.6)
        c.stroke()
      }
      glow(c, '#ffe45c', 0, -44, 20 + kick * 14 + Math.sin(t * 17) * 3, 0.8)
      break
    }
    case 'custom':
      drawForged(c, current, aim, t, kick)
      break
    case 'beacon':
      stoneBase(c, 16, 34, ['#7a63c0', '#b7a3f0', '#f1eaff'])
      box(c, '#ffcf4a', -11, -52, 22, 4, 1)
      box(c, '#ffffffcc', -8, -49, 16, 11, 2)
      poly(c, '#8a4bd8', -13, -52, 0, -66, 13, -52)
      c.save()
      c.translate(0, -44)
      c.rotate(t * 0.9)
      for (const s of [1, -1]) poly(c, '#fff6c42e', 0, 0, 46 * s, -12, 46 * s, 12)
      c.restore()
      glow(c, '#fff0a0', 0, -44, 36 + kick * 16, 0.9)
      break
  }
  inks = null
  ORNAMENTS[worn]?.(c, t)
  if (branch !== null) {
    // Pennant: which specialization this tower took.
    line(c, '#53301c', 1.6, -17, 4, -17, -16)
    poly(c, branch ? '#3f8fbf' : '#b8372f', -17, -16, -6, -12, -17, -8)
  }
  const pips = Math.min(5, Math.floor(level / 10))
  for (let i = 0; i < pips; i++) disc(c, '#ffd76a', (i - (pips - 1) / 2) * 6, 12, 2)
}

/** The player's own tower: the base gives the shape, the ammo the color and the core what goes on top. */
function drawForged(c: Ctx, d: Design, aim: number, t: number, kick: number) {
  const color = EL_COLOR[AMMOS[d.ammo].set.element]
  const back = -kick * 5
  const glass = (x: number, y: number, r: number) => {
    disc(c, '#1c2238', x, y, r + 1.6)
    disc(c, color, x, y, r)
    disc(c, '#ffffffb0', x - r * 0.3, y - r * 0.35, r * 0.35)
  }
  stoneBase(c, 16, 12, ['#4a5578', '#7f8cb5', '#b4c0e0'])
  box(c, '#f0b340', -16, -14, 32, 4, 2)
  let top = -34
  switch (d.base) {
    case 'lathe':
      disc(c, '#5b6689', 0, -21, 11, 9)
      turned(c, -22, aim, () => {
        box(c, '#2c3350', -8 + back, -5, 32, 10, 4)
        box(c, color, 4 + back, -5, 4, 10)
        box(c, color, 13 + back, -5, 4, 10)
        box(c, '#f0b340', 21 + back, -7, 5, 14, 2)
      })
      break
    case 'tube':
      poly(c, '#2c3350', -11, -12, -8, -36 + kick * 5, 8, -36 + kick * 5, 11, -12)
      box(c, color, -10, -22, 20, 4, 1)
      disc(c, '#f0b340', 0, -36 + kick * 5, 10, 4)
      disc(c, '#12172b', 0, -36 + kick * 5, 7, 2.6)
      top = -46
      break
    case 'fan':
      disc(c, '#5b6689', 0, -20, 11, 9)
      for (const turn of [-0.45, 0.45, 0]) turned(c, -22, aim + turn, () => {
        box(c, '#2c3350', back, -3, 21, 6, 2)
        box(c, color, 17 + back, -4, 5, 8, 1)
      })
      break
    case 'coil':
      box(c, '#2c3350', -3, -44, 6, 34, 2)
      for (let i = 0; i < 4; i++) {
        c.strokeStyle = i % 2 ? '#f0b340' : color
        c.lineWidth = 3.4
        c.beginPath()
        c.ellipse(0, -16 - i * 7, 11 - i * 1.6, 3.6, 0, 0, TAU)
        c.stroke()
      }
      glass(0, -46, 5 + kick * 2)
      top = -56
      break
    case 'lens':
      box(c, '#2c3350', -9, -20, 18, 8, 2)
      c.strokeStyle = '#f0b340'
      c.lineWidth = 3.4
      c.beginPath()
      c.arc(0, -32, 11, 0, TAU)
      c.stroke()
      glass(0, -32, 8.5)
      top = -48
      break
    case 'bell':
      box(c, '#2c3350', -15, -38, 3.5, 28)
      box(c, '#2c3350', 11.5, -38, 3.5, 28)
      box(c, '#f0b340', -17, -41, 34, 4.5, 2)
      c.save()
      c.translate(0, -37)
      c.rotate(Math.sin(t * 5) * 0.12 + kick * 0.35)
      poly(c, color, -4, 0, 4, 0, 7, 11, 11, 17, -11, 17, -7, 11)
      disc(c, '#1c2238', 0, 18, 3)
      c.restore()
      top = -45
      break
  }
  glow(c, color, 0, -28, 22 + kick * 14, 0.45)
  c.save()
  c.translate(0, top + Math.sin(t * 2) * 1.2)
  switch (d.core) {
    case 'anvil':
      poly(c, '#dfe5f5', -8, -5, 9, -5, 5, 0, 3, 5, -3, 5, -4, 0)
      break
    case 'spring':
      line(c, '#dfe5f5', 2.4, -5, 5, 5, 2, -5, -1, 5, -4, -5, -7)
      break
    case 'eagle':
      disc(c, '#ffffff', 0, 0, 8, 5)
      disc(c, '#1c2238', 0, 0, 3.4)
      disc(c, color, 0, 0, 1.6)
      break
    case 'mirror':
      poly(c, '#eaf6ff', -6, 0, 0, -8, 6, 0, 0, 8)
      poly(c, color, 0, -8, 6, 0, 0, 8)
      break
    case 'ram':
      poly(c, '#dfe5f5', -7, -5, 1, -5, 8, 0, 1, 5, -7, 5, -2, 0)
      break
    case 'purse':
      disc(c, '#ffd23f', 0, 0, 6.5)
      disc(c, '#c98a14', 0, 0, 3.4)
      disc(c, '#ffe98a', -2, -2, 1.8)
      break
    case 'drum':
      box(c, '#c0392b', -7, -5, 14, 10, 2)
      disc(c, '#fff1d8', 0, -5, 7, 2.6)
      line(c, '#ffd23f', 1.4, -7, -2, -2, 4, 2, -2, 7, 4)
      break
  }
  c.restore()
}
/** A tower that may not be the one in use, for the workshop. */
export function designIcon(d: Design): string {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 256
  const c = cv.getContext('2d')!
  c.translate(128, 200)
  c.scale(2.9, 2.9)
  disc(c, '#0004', 0, 7, 22, 8)
  drawForged(c, d, -0.5, 0.6, 0)
  return cv.toDataURL()
}

const icons = new Map<string, string>()
export function towerIcon(type: TowerId, branch: 0 | 1 | null = null): string {
  const key = `${worn}/${type}${branch}${type === 'custom' ? designCode(current) : ''}`
  let url = icons.get(key)
  if (!url) {
    const cv = document.createElement('canvas')
    cv.width = cv.height = 128
    const c = cv.getContext('2d')!
    c.translate(64, 96)
    c.scale(1.6, 1.6)
    drawTower(c, type, 1, branch, -0.5, 0.6)
    url = cv.toDataURL()
    icons.set(key, url)
  }
  return url
}

export function enemyIcon(type: EnemyId, wave = 10, nemesis?: Trophy): string {
  const key = `${type}${type === 'boss' ? wave : ''}${nemesis ? `s${nemesis.scar}` : ''}`
  let url = icons.get(key)
  if (!url) {
    const cv = document.createElement('canvas')
    cv.width = cv.height = 96
    const c = cv.getContext('2d')!
    const k = 26 / (ENEMIES[type].radius * ENEMY_SCALE)
    c.translate(46, type === 'boss' ? 66 : 62)
    c.scale(k, k)
    enemyBody(c, { type, wave, nemesis } as Enemy, 0.4, 3.6 * ENEMIES[type].speed)
    url = cv.toDataURL()
    icons.set(key, url)
  }
  return url
}

export function drawProjectile(c: Ctx, from: TowerId, el: Element, angle: number, k: number) {
  c.save()
  c.rotate(angle)
  if (from === 'mint') disc(c, '#ffcf4a', 0, 0, 5 * Math.abs(Math.cos(k * 14)) + 1, 5)
  else if (['archer', 'ballista', 'watch', 'flame', 'banner'].includes(from)) {
    const l = from === 'ballista' ? 14 : 9
    if (el === 'fire') glow(c, '#ff7a2a', l, 0, 12)
    line(c, '#f3dcae', from === 'ballista' ? 3 : 1.8, -l, 0, l - 3, 0)
    poly(c, '#eef1f6', l - 4, -3, l + 3, 0, l - 4, 3)
  } else if (from === 'meteor') {
    glow(c, '#ff5a2a', 0, 0, 34)
    disc(c, '#5a2a1c', 0, 0, 9)
    disc(c, '#ffb13c', 2, 0, 5)
  } else if (el === 'ice') {
    const l = from === 'glacier' ? 2 : 1
    glow(c, '#7fdcff', 0, 0, 15 * l)
    poly(c, '#e8f8ff', -8 * l, 0, 0, -4, 9 * l, 0, 0, 4)
  } else if (el === 'acid') {
    glow(c, '#a6f04a', 0, 0, 16)
    disc(c, '#d9ff8a', 0, 0, 6, 4.5)
  } else {
    disc(c, from === 'catapult' || from === 'colossus' ? '#aab3d0' : '#1c1d22', 0, 0, from === 'colossus' ? 12 : from === 'mortar' ? 7 : 5.5)
    if (el === 'fire') glow(c, '#ff8a3c', -4, 0, 11, 0.7 + 0.3 * Math.sin(k * 40))
  }
  c.restore()
}

// --- Sprites: a crowded map draws copies instead of dozens of paths per figure ---
/** Device pixels per map unit, so copies come out as sharp as the original. */
let detail = 0
const steps = new Map<string, HTMLCanvasElement>()
const labels = new Map<string, HTMLCanvasElement>()
const boards: { key: string; age: number; cv: HTMLCanvasElement }[] = []
export function setDetail(d: number) {
  if (d === detail) return
  detail = d
  steps.clear()
  labels.clear()
  boards.length = 0
}
function sprite(w: number, h: number, x: number, y: number, old?: HTMLCanvasElement) {
  const cv = old ?? document.createElement('canvas')
  const c = cv.getContext('2d')!
  if (old) {
    // Wiping is much cheaper than setting the size again, which asks for new memory.
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, cv.width, cv.height)
  } else {
    cv.width = Math.ceil(w * detail)
    cv.height = Math.ceil(h * detail)
  }
  c.setTransform(detail, 0, 0, detail, x * detail, y * detail)
  c.lineCap = c.lineJoin = 'round'
  return { cv, c }
}
/** Outlined text, painted once and copied while it lives. `pop` scales it around its base. */
export function drawLabel(c: Ctx, text: string, x: number, y: number, color: string, size: number, pop: number) {
  const key = `${text}|${color}|${size}`
  let cv = labels.get(key)
  if (!cv) {
    // Damage numbers rarely repeat: the oldest ones make room.
    if (labels.size > 150) labels.delete(labels.keys().next().value!)
    const font = `${size}px 'Lilita One', sans-serif`
    c.font = font
    const w = c.measureText(text).width + size
    const s = sprite(w, size * 1.8, w / 2, size * 1.25)
    s.c.font = font
    s.c.textAlign = 'center'
    s.c.lineWidth = Math.max(2.5, size / 5)
    s.c.strokeStyle = '#0b1330dd'
    s.c.strokeText(text, 0, 0)
    s.c.fillStyle = color
    s.c.fillText(text, 0, 0)
    labels.set(key, (cv = s.cv))
  }
  const [w, h] = [(cv.width / detail) * pop, (cv.height / detail) * pop]
  c.drawImage(cv, x - w / 2, y - size * 1.25 * pop, w, h)
}
const [TW, TUP, TDOWN] = [56 * TOWER_SCALE, 100 * TOWER_SCALE, 28 * TOWER_SCALE]
/** A tower at its plot, painted again only one frame out of three. */
export function drawBoardTower(c: Ctx, slot: number, ...tower: Parameters<typeof drawTower> extends [Ctx, ...infer T] ? T : never) {
  const key = `${worn}|${tower[0]}|${tower[1]}|${tower[2]}`
  const old = boards[slot]
  if (old?.key === key && old.age < 2) old.age++
  else {
    const s = sprite(TW * 2, TUP + TDOWN, TW, TUP, old?.cv)
    s.c.scale(TOWER_SCALE, TOWER_SCALE)
    drawTower(s.c, ...tower)
    // The first time each one starts at a different age, so they don't all repaint on the same frame.
    boards[slot] = { key, age: old ? 0 : slot % 3, cv: s.cv }
  }
  c.drawImage(boards[slot].cv, -TW, -TUP, TW * 2, TUP + TDOWN)
}
const STEPS = 12

// --- Enemies ---
const sizeOf = (e: Enemy) => ENEMIES[e.type].radius * ENEMY_SCALE * (e.parts ? 1.55 : 1)
export function drawEnemy(c: Ctx, e: Enemy, t: number, facing: number) {
  const r = sizeOf(e)
  const phase = t * (e.parts ? 4 : 9) * ENEMIES[e.type].speed + e.lane
  c.save()
  c.translate(e.x, e.y)
  c.scale(facing, 1)
  if (e.type === 'boss' || !detail) enemyBody(c, e, t, phase)
  else {
    // Everyone of a kind shares the frames of its walk.
    const step = Math.floor((phase / (Math.PI * 2)) * STEPS) % STEPS
    const key = `${e.type}${step}${e.shield > 0}`
    let cv = steps.get(key)
    if (!cv) {
      const s = sprite(r * 5.4, r * 4.8, r * 2.7, r * 3.3)
      enemyBody(s.c, e, t, (step / STEPS) * Math.PI * 2)
      steps.set(key, (cv = s.cv))
    }
    c.drawImage(cv, -r * 2.7, -r * 3.3, r * 5.4, r * 4.8)
  }
  if (e.flash > 0) disc(c, '#ffffff66', 0, -r * 0.4, r * 1.05)
  c.restore()
  drawStatus(c, e, t, r)
}
/** Standing at the origin, facing right. Only bosses may use `t`: the rest repeats with `phase`. */
function enemyBody(c: Ctx, e: Enemy, t: number, phase: number) {
  const def = ENEMIES[e.type]
  const r = sizeOf(e)
  const bob = Math.abs(Math.sin(phase)) * r * 0.18
  disc(c, '#0005', 0, r * 0.75, r * 0.95, r * 0.35)
  c.translate(0, -bob)
  const legs = (color: string) => {
    const s = Math.sin(phase) * r * 0.35
    box(c, color, -r * 0.45 + s * 0.6, r * 0.15, r * 0.35, r * 0.65 + bob, 1)
    box(c, color, r * 0.1 - s * 0.6, r * 0.15, r * 0.35, r * 0.65 + bob, 1)
  }
  switch (e.type) {
    case 'wolf':
      for (const [x, s] of [[-0.7, 1], [-0.3, -1], [0.4, 1], [0.75, -1]]) box(c, '#3d424d', x * r + Math.sin(phase) * s * 3, 0, 2.5, r * 0.8 + bob, 1)
      disc(c, def.color, 0, -1, r * 1.15, r * 0.6)
      disc(c, '#7d8594', r, -r * 0.45, r * 0.5)
      poly(c, '#3d424d', r * 0.7, -r * 0.8, r * 0.85, -r * 1.35, r * 1.1, -r * 0.8)
      disc(c, '#ffcf4a', r * 1.15, -r * 0.5, 1.4)
      break
    case 'wraith':
      glow(c, '#7dd3c0', 0, -r * 0.4, r * 2, 0.5)
      c.globalAlpha = 0.85
      poly(c, '#2c5a57', -r * 0.9, r, -r * 0.7, -r * 0.6, 0, -r * 1.5, r * 0.7, -r * 0.6, r * 0.9, r, r * 0.4, r * 0.5, 0, r, -r * 0.4, r * 0.5)
      disc(c, '#0c1f22', r * 0.1, -r * 0.65, r * 0.42, r * 0.5)
      disc(c, '#c9fff2', -r * 0.05, -r * 0.7, 1.6)
      disc(c, '#c9fff2', r * 0.3, -r * 0.7, 1.6)
      c.globalAlpha = 1
      break
    case 'golem':
      legs('#3b3735')
      poly(c, def.color, -r, r * 0.3, -r * 0.85, -r * 0.8, -r * 0.2, -r * 1.1, r * 0.8, -r * 0.8, r, r * 0.2, r * 0.3, r * 0.5)
      poly(c, '#7a746e', -r * 0.85, -r * 0.8, -r * 0.2, -r * 1.1, 0, -r * 0.4, -r * 0.6, -r * 0.1)
      line(c, '#e879f9', 2, -r * 0.5, -r * 0.2, 0, -r * 0.4, r * 0.2, r * 0.1, r * 0.6, 0)
      disc(c, '#6b6560', r * 0.35, -r * 1.15, r * 0.36)
      disc(c, '#f5d0fe', r * 0.5, -r * 1.15, 2)
      glow(c, '#e879f9', 0, -r * 0.2, r, 0.35)
      break
    case 'ram':
      box(c, '#7a4424', -r * 1.1, -r * 0.7, r * 2, r * 1.1, 4)
      poly(c, '#c67f42', -r * 1.25, -r * 0.6, -r * 0.1, -r * 1.35, r * 1.05, -r * 0.6)
      line(c, '#5e3a24', r * 0.42, -r * 0.6, -r * 0.05, r * 1.3, -r * 0.05)
      disc(c, '#aab3d0', r * 1.4, -r * 0.05, r * 0.34)
      for (const x of [-0.65, 0.55]) {
        disc(c, '#3b2316', x * r, r * 0.55, r * 0.36)
        disc(c, '#f0b340', x * r + Math.cos(phase) * 2, r * 0.55 + Math.sin(phase) * 2, r * 0.1)
      }
      break
    case 'pod':
    case 'mite':
      for (let i = 0; i < 3; i++) line(c, '#8f2d55', r * 0.16, (i - 1) * r * 0.6, 0, (i - 1) * r * 0.75 + Math.sin(phase + i * 2) * 3, r * 0.8 + bob)
      disc(c, def.color, 0, -r * 0.2, r, r * 0.85 + Math.sin(phase) * r * 0.06)
      disc(c, '#ffd0de', -r * 0.3, -r * 0.55, r * 0.3, r * 0.18)
      if (e.type === 'pod') for (const [x, y] of [[-0.4, -0.1], [0.25, -0.45], [0.35, 0.15]]) disc(c, '#8f2d55', x * r, y * r, r * 0.2)
      else disc(c, '#3b0f22', r * 0.4, -r * 0.25, r * 0.2)
      break
    case 'bat': {
      const flap = Math.sin(phase) * r * 0.9
      const y = -r * 1.5
      for (const s of [-1, 1]) poly(c, '#8a78ea', 0, y, s * r * 1.1, y - r * 0.5 - flap, s * r * 2, y - flap * 0.6, s * r * 1.3, y + r * 0.3, s * r * 0.7, y + r * 0.1)
      disc(c, def.color, 0, y, r * 0.7, r * 0.8)
      poly(c, def.color, -r * 0.5, y - r * 0.5, -r * 0.35, y - r * 1.2, 0, y - r * 0.6, r * 0.35, y - r * 1.2, r * 0.5, y - r * 0.5)
      disc(c, '#ffe45c', r * 0.05, y - r * 0.15, 1.7)
      disc(c, '#ffe45c', r * 0.45, y - r * 0.15, 1.7)
      break
    }
    case 'stalker':
      glow(c, '#818cf8', 0, -r * 0.4, r * 2, 0.6)
      legs('#1e1b4b')
      poly(c, def.color, -r * 0.8, r * 0.6, -r * 0.6, -r * 0.8, 0, -r * 1.5, r * 0.7, -r * 0.7, r * 0.6, r * 0.5)
      disc(c, '#1e1b4b', r * 0.15, -r * 0.75, r * 0.4)
      box(c, '#a5f3fc', -r * 0.05, -r * 0.85, r * 0.5, 2.6, 1)
      line(c, '#a5f3fc', 2.4, r * 0.6, 0, r * 1.4, -r * 0.5)
      break
    case 'riftling': {
      const n = 8
      c.fillStyle = '#6b1477'
      c.beginPath()
      for (let i = 0; i < n * 2; i++) {
        // One spike further per cycle, so the loop doesn't show.
        const a = (i * Math.PI) / n + phase / n
        const d = i % 2 ? r * 0.75 : r * (1.25 + 0.15 * Math.sin(phase + i))
        c.lineTo(Math.cos(a) * d, Math.sin(a) * d - r * 0.2)
      }
      c.fill()
      disc(c, '#fdf4ff', 1, -r * 0.2, r * 0.45)
      disc(c, '#3b0764', 2.5, -r * 0.2, r * 0.22)
      break
    }
    case 'boss': {
      const who = bossIndex(e.nemesis?.wave ?? e.wave)
      const [armor, dark, light] = [['#6b2a24', '#3b1512', '#ffb13c'], ['#57504f', '#2b2627', '#ff6a1f'], ['#3f5a7c', '#1f2c42', '#8fd8ff'], ['#4d6b52', '#22352a', '#c8f56a'], ['#43246b', '#1f0f38', '#e879f9']][who]
      glow(c, light, 0, -r * 0.4, r * 2.1, 0.45 + 0.15 * Math.sin(t * 4))
      legs(dark)
      poly(c, dark, -r * 1.05, r * 0.7, -r * 0.7, -r * 0.7, r * 0.5, -r * 0.7, r * 0.3, r * 0.6)
      box(c, armor, -r * 0.65, -r * 0.75, r * 1.3, r * 1.15, r * 0.25)
      disc(c, armor, -r * 0.7, -r * 0.6, r * 0.36)
      disc(c, armor, r * 0.7, -r * 0.6, r * 0.36)
      box(c, light, -r * 0.1, -r * 0.6, r * 0.2, r * 0.7, 2)
      disc(c, dark, r * 0.05, -r * 1.1, r * 0.42)
      if (who === 0) {
        poly(c, '#e8dcc0', -r * 0.3, -r * 1.25, -r * 0.85, -r * 1.85, -r * 0.05, -r * 1.45)
        poly(c, '#e8dcc0', r * 0.35, -r * 1.25, r * 0.9, -r * 1.85, r * 0.15, -r * 1.45)
      } else if (who === 1) {
        // A hood, and embers around it.
        poly(c, armor, -r * 0.55, -r * 0.7, -r * 0.45, -r * 1.45, r * 0.1, -r * 1.8, r * 0.5, -r * 1.3, r * 0.1, -r * 1.35, -r * 0.15, -r * 0.9)
        for (let i = 0; i < 3; i++) glow(c, light, Math.cos(t * 1.5 + i * 2.1) * r, -r * 1.2 + Math.sin(t * 2 + i * 2.1) * r * 0.4, r * 0.35, 0.9)
      } else if (who === 2) {
        // A plume on the helmet.
        disc(c, '#aab3d0', r * 0.05, -r * 1.2, r * 0.42, r * 0.3)
        poly(c, '#d8433a', r * 0.15, -r * 1.35, -r * 0.2, -r * 2, -r * 0.95, -r * 1.7, -r * 0.4, -r * 1.35)
      } else if (who === 3) {
        // The Seal he kept, as a halo.
        c.strokeStyle = light
        c.lineWidth = r * 0.1
        c.beginPath()
        c.arc(r * 0.05, -r * 1.2, r * 0.7, 0, Math.PI * 2)
        c.stroke()
        for (let i = 0; i < 4; i++) disc(c, light, r * 0.05 + Math.cos(t + i * 1.57) * r * 0.7, -r * 1.2 + Math.sin(t + i * 1.57) * r * 0.7, r * 0.12)
      } else for (const x of [-0.42, -0.12, 0.18, 0.48]) poly(c, light, r * (x - 0.1), -r * 1.35, r * x * 1.6, -r * (x === -0.42 || x === 0.48 ? 1.75 : 2), r * (x + 0.12), -r * 1.35)
      box(c, light, -r * 0.12, -r * 1.15, r * 0.42, 3, 1)
      line(c, '#aab3d0', 5, r * 0.8, r * 0.4, r * 1.2, -r * 1.3)
      poly(c, '#c7ccd6', r * 0.9, -r * 1.5, r * 1.7, -r * 1.2, r * 1.1, -r * 0.75)
      if (e.nemesis) {
        // Stitches on the chest for all of them, and what each scar left.
        glow(c, '#ff2f4a', 0, -r * 0.5, r * 1.9, 0.5)
        line(c, '#ff5a6e', r * 0.12, -r * 0.5, -r * 0.5, r * 0.4, r * 0.2)
        for (const k of [0.2, 0.5, 0.8]) line(c, '#ff5a6e', r * 0.08, -r * 0.5 + r * 0.9 * k - r * 0.1, -r * 0.5 + r * 0.7 * k + r * 0.14, -r * 0.5 + r * 0.9 * k + r * 0.1, -r * 0.5 + r * 0.7 * k - r * 0.14)
        const { scar } = e.nemesis
        if (scar === 0) {
          disc(c, '#0b0a10', r * 0.2, -r * 1.1, r * 0.19)
          line(c, '#ff2f4a', r * 0.12, -r * 0.05, -r * 1.5, r * 0.42, -r * 0.75)
        } else if (scar === 1) {
          poly(c, '#d9542b', r * 0.05, -r * 1.5, r * 0.45, -r * 1.3, r * 0.46, -r * 0.9, r * 0.1, -r * 0.7, r * 0.18, -r * 1.05)
          glow(c, '#ff8a3c', r * 0.3, -r * 1.15, r * (0.6 + 0.08 * Math.sin(t * 7)), 0.9)
        } else if (scar === 2) {
          disc(c, '#5f6b80', -r * 0.75, -r * 0.55, r * 0.48)
          disc(c, '#c7ccd6', -r * 0.8, -r * 0.62, r * 0.34)
          for (const k of [-0.35, 0, 0.35]) poly(c, '#e8ecf8', -r * 1.05 + r * k * 0.5, -r * 0.9 + r * k * 0.4, -r * 1.4 + r * k, -r * 1.25 + r * k * 0.3, -r * 0.85 + r * k * 0.5, -r * 1.02 + r * k * 0.4)
        } else {
          poly(c, '#ffd23f', -r * 0.42, -r * 1.35, -r * 0.5, -r * 1.95, -r * 0.2, -r * 1.62, r * 0.02, -r * 2.05, r * 0.1, -r * 1.7, r * 0.2, -r * 1.42)
          disc(c, '#ff2f4a', -r * 0.12, -r * 1.55, r * 0.09)
        }
      }
      if (e.parts) {
        if (e.parts.legs > 0) for (const [x, k] of [[-0.45, 0.6], [0.1, -0.6]]) {
          const s = Math.sin(phase) * r * 0.35 * k
          box(c, '#ffcf4a', x * r + s - 2, r * 0.3, r * 0.42, r * 0.4 + bob, 3)
        }
        if (e.parts.horn > 0) {
          line(c, '#c98a1f', r * 0.16, -r * 0.75, -r * 0.2, -r * 1.2, -r * 0.7, -r * 1.15, -r * 1.35)
          disc(c, '#ffe08a', -r * 1.12, -r * 1.42, r * 0.26, r * 0.18)
        }
        if (e.parts.shield > 0) {
          poly(c, '#c98a1f', r * 0.2, -r * 0.95, r * 1.25, -r * 0.95, r * 1.25, r * 0.15, r * 0.72, r * 0.75, r * 0.2, r * 0.15)
          poly(c, '#ffe08a', r * 0.32, -r * 0.83, r * 1.13, -r * 0.83, r * 1.13, r * 0.1, r * 0.72, r * 0.58, r * 0.32, r * 0.1)
          box(c, '#c98a1f', r * 0.66, -r * 0.8, r * 0.13, r * 1.2, 2)
        }
      }
      break
    }
    default: {
      // Humanoids: raider, runner, brute, knight.
      const knight = e.type === 'knight' || e.type === 'aegis'
      legs(knight ? '#475569' : '#53301c')
      box(c, def.color, -r * 0.6, -r * 0.65, r * 1.2, r * 1.05, r * 0.3)
      box(c, '#0002', 0, -r * 0.65, r * 0.6, r * 1.05, r * 0.3)
      disc(c, knight ? '#cbd5e1' : '#d9a77c', r * 0.05, -r * 0.95, r * 0.42)
      if (knight) {
        box(c, '#0f172a', -r * 0.05, -r * 1.02, r * 0.5, 2.4)
        disc(c, '#64748b', -r * 0.45, -r * 0.1, r * 0.45, r * 0.55)
      } else poly(c, e.type === 'runner' ? '#6b4f1d' : '#4a2618', -r * 0.42, -r * 0.95, 0, -r * 1.6, r * 0.48, -r * 0.95)
      if (e.type === 'brute') {
        line(c, '#7a4424', 4, r * 0.6, r * 0.1, r * 1.1, -r)
        disc(c, '#aab3d0', r * 1.15, -r * 1.1, r * 0.32)
      } else if (e.type === 'shaman') {
        line(c, '#a5622f', 2.6, r * 0.7, r * 0.7, r * 0.8, -r * 1.3)
        disc(c, '#8dffb0', r * 0.8, -r * 1.5, r * 0.28)
        glow(c, '#5dff9a', r * 0.8, -r * 1.5, r * (1.1 + 0.2 * Math.sin(phase)), 0.9)
      } else line(c, '#e8ecf8', 2, r * 0.55, 0, r * 1.2, -r * 0.7)
      if (e.shield > 0 || (e.type === 'aegis' && e.shield === undefined)) {
        box(c, '#ffe08a', r * 0.35, -r * 1.05, r * 0.7, r * 1.75, r * 0.3)
        box(c, '#c98a1f', r * 0.5, -r * 0.85, r * 0.4, r * 1.35, r * 0.2)
        glow(c, '#ffe08a', r * 0.7, -r * 0.2, r * 1.3, 0.35)
      }
    }
  }
}
function drawStatus(c: Ctx, e: Enemy, t: number, r: number) {
  if (e.frozen > 0) {
    disc(c, '#d8f6ff99', e.x, e.y - r * 0.3, r * 1.25)
    poly(c, '#ffffffcc', e.x - r * 0.9, e.y + r * 0.6, e.x - r * 0.6, e.y - r * 1.2, e.x - r * 0.25, e.y + r * 0.7)
    poly(c, '#ffffffaa', e.x + r * 0.1, e.y + r * 0.7, e.x + r * 0.55, e.y - r * 0.9, e.x + r * 0.95, e.y + r * 0.6)
  } else if (e.slowT > 0) disc(c, '#8fd8ff44', e.x, e.y - r * 0.2, r * 1.15)
  if (e.ward > 0) {
    disc(c, '#ffe08a55', e.x, e.y - r * 0.4, r * 1.9)
    glow(c, '#ffe08a', e.x, e.y - r * 0.4, r * 2.4, 0.6 + 0.2 * Math.sin(t * 9))
  }
  // A plate of the color it stops.
  if (e.scale) {
    const y = e.y - r * 0.35
    poly(c, '#1a1512', e.x - r * 0.72, y - r * 0.6, e.x + r * 0.72, y - r * 0.6, e.x + r * 0.62, y + r * 0.35, e.x, y + r * 0.95, e.x - r * 0.62, y + r * 0.35)
    poly(c, EL_COLOR[e.scale], e.x - r * 0.52, y - r * 0.42, e.x + r * 0.52, y - r * 0.42, e.x + r * 0.44, y + r * 0.26, e.x, y + r * 0.7, e.x - r * 0.44, y + r * 0.26)
  }
  if (e.burnT > 0) glow(c, '#ff7a2a', e.x, e.y - r * 0.4, r * 1.5, 0.6 + 0.25 * Math.sin(t * 20 + e.lane))
  if (e.hp < e.maxHp) {
    const w = e.type === 'boss' ? 64 : r * 2.2
    const y = e.y - r * (e.type === 'boss' ? 2.2 : 1.9)
    box(c, '#0b0a10cc', e.x - w / 2 - 1, y - 1, w + 2, 6, 2)
    box(c, e.bleedT > 0 ? '#e0455a' : '#8fd05a', e.x - w / 2, y, w * Math.max(0, e.hp / e.maxHp), 4, 2)
  }
}

/** Heroes: same build as the enemies, larger, over a gold ring so the eye finds them. `kick` swings the arm. */
export function drawHero(c: Ctx, id: HeroId, { x, y, face, walking }: Hero, t: number, kick: number) {
  const r = 17
  const phase = walking ? t * 13 : 0
  const bob = walking ? Math.abs(Math.sin(phase)) * 3 : Math.sin(t * 2.4) * 0.8
  const [cloth, dark, trim, hair, skin] = {
    captain_mara: ['#9aa6bf', '#5d6880', '#d8433a', '#43261c', '#d99a6c'],
    alchemist_bram: ['#c8b48a', '#6b4424', '#6b4424', '#a85a2c', '#e0a883'],
    archmage_lyra: ['#6d3fd0', '#3b1d86', '#e07bff', '#eef0ff', '#f0c9ae'],
    chronicler_tomas: ['#4f7a6b', '#2c4a41', '#ffd23f', '#d8d3c8', '#c98d64'],
  }[id]
  c.save()
  c.translate(x, y)
  disc(c, '#0005', 0, r * 0.75, r * 1.1, r * 0.42)
  c.strokeStyle = '#ffd23f'
  c.lineWidth = 2.5
  c.beginPath()
  c.ellipse(0, r * 0.75, r * 1.25, r * 0.5, 0, 0, Math.PI * 2)
  c.stroke()
  c.scale(face, 1)
  c.translate(0, -bob)
  const s = Math.sin(phase) * r * 0.35
  box(c, '#2b2536', -r * 0.45 + s * 0.6, r * 0.2, r * 0.36, r * 0.6 + bob, 1)
  box(c, '#2b2536', r * 0.1 - s * 0.6, r * 0.2, r * 0.36, r * 0.6 + bob, 1)
  // Cape, body and belt. Lyra and Tomás wear long robes.
  const robe = id === 'archmage_lyra' || id === 'chronicler_tomas'
  poly(c, id === 'captain_mara' ? trim : dark, -r * 0.3, -r * 0.7, -r * 1.15 - s * 0.4, r * 0.65, -r * 0.2, r * 0.45)
  if (robe) poly(c, cloth, -r * 0.55, -r * 0.7, r * 0.55, -r * 0.7, r * 0.8, r * 0.7, -r * 0.8, r * 0.7)
  else box(c, cloth, -r * 0.62, -r * 0.7, r * 1.24, r * 1.1, r * 0.3)
  box(c, '#0002', 0, -r * 0.65, r * 0.55, r * 1.05, r * 0.2)
  box(c, trim, -r * 0.6, 0, r * 1.2, r * 0.2, 1)
  disc(c, hair, -r * 0.08, -r * 1.18, r * 0.58)
  disc(c, skin, r * 0.12, -r * 1.08, r * 0.45)
  disc(c, '#140d0a', r * 0.3, -r * 1.12, 1.6)
  if (id === 'captain_mara') poly(c, hair, -r * 0.6, -r * 1.25, -r * 0.1, -r * 1.8, r * 0.6, -r * 1.4, r * 0.1, -r * 1.3)
  if (id === 'alchemist_bram') {
    poly(c, hair, -r * 0.3, -r * 0.95, r * 0.6, -r * 0.95, r * 0.25, -r * 0.35)
    box(c, '#3f2a18', -r * 0.6, -r * 1.5, r * 1.15, 3)
    disc(c, '#8fd8ff', r * 0.32, -r * 1.42, r * 0.2)
  }
  if (id === 'archmage_lyra') {
    poly(c, dark, -r * 0.85, -r * 1.4, r * 0.8, -r * 1.4, -r * 0.35, -r * 2.5)
    box(c, trim, -r * 0.55, -r * 1.55, r * 1.05, 3)
  }
  if (id === 'chronicler_tomas') disc(c, cloth, -r * 0.22, -r * 1.35, r * 0.5, r * 0.36)
  // The arm: raised at rest, swung forward by `kick`.
  c.translate(r * 0.5, -r * 0.3)
  c.rotate(kick * 1.5)
  if (id === 'captain_mara') {
    line(c, '#f4f7ff', 4, r * 0.1, 0, r * 0.75, -r * 1.5)
    line(c, '#ffd23f', 3.5, -r * 0.05, -r * 0.5, r * 0.55, -r * 0.2)
  } else if (id === 'alchemist_bram') {
    disc(c, '#ff8a3c', r * 0.4, -r * 0.4, r * 0.3)
    box(c, '#e8f6ff', r * 0.3, -r * 0.9, r * 0.2, r * 0.3)
    glow(c, '#ff8a3c', r * 0.4, -r * 0.4, r * 0.7, 0.6)
  } else if (id === 'archmage_lyra') {
    line(c, '#a5622f', 3, r * 0.2, r * 0.9, r * 0.45, -r * 1.3)
    disc(c, '#f3c8ff', r * 0.48, -r * 1.5, r * 0.24)
    glow(c, '#e07bff', r * 0.48, -r * 1.5, r * (1.1 + 0.15 * Math.sin(t * 5)), 0.9)
  } else {
    box(c, '#7a2f3a', 0, -r * 0.35, r * 0.75, r * 0.6, 2)
    box(c, '#fff4d8', r * 0.08, -r * 0.28, r * 0.6, r * 0.46, 1)
    poly(c, '#ffffff', r * 0.5, -r * 0.3, r * 0.75, -r * 1.2, r * 1, -r * 1.05)
  }
  c.restore()
}

// --- Battlefield background ---
export interface Scene {
  act: number
  skin: SkinId
  field: Field
  flags: string[]
  hurt: boolean
  night?: boolean
  /** Road whose bridge fell, or -1. */
  down?: number
}
/** Where the road of each side crosses the gully. */
const BRIDGES: Point[] = [[435, 110], [165, 110]]
const PALETTE = {
  1: { grass: ['#86cf5e', '#3fa267'], tuft: '#b2e878', road: '#f0cf95', edge: '#b98652', leaf: ['#1f7a55', '#35a566', '#7fd673'], trunk: '#7a4a2c', shade: '#0b3b4a' },
  2: { grass: ['#6f8f7c', '#35506b'], tuft: '#9dbd93', road: '#e3a877', edge: '#8a5560', leaf: ['#a63d4e', '#e0633f', '#ffab52'], trunk: '#54323f', shade: '#1f1840' },
  3: { grass: ['#5746ad', '#1d1b58'], tuft: '#8a78e6', road: '#a893ea', edge: '#5a44b0', leaf: ['#5a2fb8', '#9145ee', '#e07bff'], trunk: '#33226b', shade: '#0a0630' },
} as Record<number, Land>

const mix = (a: string, b: string, k: number) =>
  '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')
/** The land of the skin, stained by the corruption of the current act. */
function landOf({ act, skin }: Scene): Land {
  const base = PALETTE[act]
  const { land } = SKINS[skin]
  if (!land) return base
  const k = [0, 0, 0.18, 0.36][act]
  const all = (a: string[], b: string[]) => a.map((x, i) => mix(x, b[i], k))
  return {
    grass: all(land.grass, base.grass), leaf: all(land.leaf, base.leaf), tuft: mix(land.tuft, base.tuft, k), road: mix(land.road, base.road, k),
    edge: mix(land.edge, base.edge, k), trunk: land.trunk, shade: land.shade,
  }
}

/** The roads as drawn: prolonged past the edge of any screen. */
const drawnRoads = ({ roads }: Field) =>
  roads.map(({ path: [a, b, ...rest] }): Point[] => {
    const k = 3000 / Math.hypot(a[0] - b[0], a[1] - b[1])
    return [[a[0] + (a[0] - b[0]) * k, a[1] + (a[1] - b[1]) * k], b, ...rest]
  })
const roadDistance = (roads: Point[][], x: number, y: number) =>
  Math.min(...roads.flatMap((path) => path.slice(1).map((b, i) => {
    const a = path[i]
    const cx = Math.max(Math.min(a[0], b[0]), Math.min(Math.max(a[0], b[0]), x))
    const cy = Math.max(Math.min(a[1], b[1]), Math.min(Math.max(a[1], b[1]), y))
    return Math.hypot(x - cx, y - cy)
  })))

function house(c: Ctx, x: number, y: number, s: number, burnt: boolean, dark: boolean) {
  c.save()
  c.translate(x, y)
  c.scale(s, s)
  disc(c, '#0003', 0, 1, 20, 5)
  if (burnt) {
    poly(c, '#2b2420', -14, 0, -14, -12, -8, -8, -3, -16, 3, -7, 10, -11, 14, 0)
    line(c, '#1a1512', 3, -12, -12, 6, -22)
    disc(c, '#ff6a1f88', 2, -3, 3)
  } else {
    box(c, '#fff0d0', -14, -16, 28, 16)
    poly(c, '#e5533d', -18, -15, 0, -30, 18, -15)
    box(c, '#7a4424', -4, -9, 8, 9)
    box(c, dark ? '#ffd76a' : '#6b5a45', 7, -12, 5, 5)
    box(c, dark ? '#ffd76a' : '#6b5a45', -12, -12, 5, 5)
    if (dark) glow(c, '#ffd76a', 9, -9, 12, 0.7)
  }
  c.restore()
}

export interface Bounds { x0: number; y0: number; x1: number; y1: number }
const BLOCK_TOP = ['#a9a3b5', '#b8b0a0', '#c9b98a', '#e0c56a', '#ffd76a']
/** A wall of the open field, seen from above with a bit of its front. */
export function drawBlock(c: Ctx, cells: Point[], level: number, color = BLOCK_TOP[level - 1]) {
  const shape = (grow: number, drop: number) => {
    c.beginPath()
    for (const [x, y] of cells) {
      c.roundRect(x - 31 - grow, y - 29 - grow + drop, 62 + 2 * grow, 58 + 2 * grow, 9)
      // Where two of them meet.
      if (cells.some(([a, b]) => a === x + 75 && b === y)) c.rect(x, y - 29 - grow + drop, 75, 58 + 2 * grow)
      if (cells.some(([a, b]) => a === x && b === y + 75)) c.rect(x - 31 - grow, y + drop, 62 + 2 * grow, 75)
    }
    c.fill()
  }
  for (const [paint, grow, drop] of [['#00000040', 4, 11], ['#4a4458', 2, 7], ['#2c2838', 2, 0], [color, 0, 0]] as const) {
    c.fillStyle = paint
    shape(grow, drop)
  }
  for (const [x, y] of cells) {
    line(c, '#0000001f', 2, x - 31, y - 9, x + 31, y - 9)
    line(c, '#0000001f', 2, x - 31, y + 12, x + 31, y + 12)
    for (const [px, py] of [[-8, -29], [12, -9], [-14, 12]]) line(c, '#0000001f', 2, x + px, y + py, x + px, y + py + 20)
  }
}
/** Paints the battlefield plus as much countryside as the screen shows around it. */
export function drawScene(c: Ctx, scene: Scene, b: Bounds) {
  const p = landOf(scene)
  const slots = scene.field.slots.map((i) => SLOTS[i])
  const roads = drawnRoads(scene.field)
  const distToRoad = (x: number, y: number) => roadDistance(roads, x, y)
  const stone = SKINS[scene.skin].towers?.stone
  const has = (f: string) => scene.flags.includes(f)
  let seed = 42
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32

  const bw = b.x1 - b.x0
  const bh = b.y1 - b.y0
  const g = c.createLinearGradient(0, b.y0, 0, b.y1)
  g.addColorStop(0, p.grass[0])
  g.addColorStop(1, p.grass[1])
  c.fillStyle = g
  c.fillRect(b.x0, b.y0, bw, bh)
  /** Visits a fixed world grid with its own seed per cell, so scenery stays put on any screen size. */
  const scatter = (cell: number, salt: number, put: (x: number, y: number) => void) => {
    for (let i = Math.floor(b.x0 / cell) - 1; i <= b.x1 / cell; i++)
      for (let j = Math.floor(b.y0 / cell) - 1; j <= b.y1 / cell + 1; j++) {
        seed = ((i * 73856093) ^ (j * 19349663) ^ (salt * 83492791)) >>> 0
        rnd()
        rnd()
        put((i + rnd()) * cell, (j + rnd()) * cell)
      }
  }
  scatter(130, 1, (x, y) => {
    c.globalAlpha = 0.13
    disc(c, rnd() < 0.5 ? p.shade : '#fff', x, y, 40 + rnd() * 70, 20 + rnd() * 35)
    c.globalAlpha = 1
  })
  scatter(34, 2, (x, y) => {
    line(c, p.tuft, 1.4, x - 2, y, x - 3, y - 5)
    line(c, p.tuft, 1.4, x, y, x + 1, y - 6)
  })

  // Road, prolonged to the edge of the screen
  c.lineJoin = c.lineCap = 'round'
  /** One stroke for all of them, so they blend where they meet. */
  const pave = (color: string, w: number) => {
    c.strokeStyle = color
    c.lineWidth = w
    c.beginPath()
    for (const [a, ...rest] of roads) {
      c.moveTo(...a)
      for (const q of rest) c.lineTo(...q)
    }
    c.stroke()
  }
  for (const [color, w] of [[p.shade + '30', 64], [p.edge, 54], [p.road, 45], ['#ffffff24', 26]] as const) pave(color, w)
  scatter(15, 3, (x, y) => {
    if (distToRoad(x, y) < 19) disc(c, rnd() < 0.5 ? '#0000001c' : '#ffffff20', x, y, 1 + rnd() * 3.5, 1 + rnd() * 2)
  })
  if (scene.act === 3) {
    c.setLineDash([3, 26])
    pave('#e879f999', 4)
    c.setLineDash([])
  }

  if (scene.field.map === 'valley') {
    const { len } = scene.field
    const ford = Array.from({ length: 9 }, (_, i) => pointAt(scene.field, len - FLOOD[0] - ((FLOOD[1] - FLOOD[0]) * i) / 8))
    for (const [color, grow] of [['#0b3b4a55', 4], ['#3f9fd0', 0], ['#7cd0f0', -9]] as const)
      for (const [i, [x, y]] of ford.entries()) disc(c, color, x, y, 24 + grow, 25 + (i % 2) * 5 + grow)
    for (const [i, [x, y]] of ford.entries()) line(c, '#e6fbff', 2, x - 9, y - 12 + (i % 3) * 11, x + 5, y - 12 + (i % 3) * 11)
  }
  if (scene.field.map === 'gates')
    for (const [i, [x, y]] of BRIDGES.entries()) {
      poly(c, '#1c2433', x - 20, y - 40, x + 14, y - 34, x + 22, y + 36, x - 12, y + 42)
      poly(c, '#2f7fb8', x - 11, y - 38, x + 6, y - 34, x + 13, y + 36, x - 3, y + 40)
      const fallen = scene.down === i
      for (let k = -3; k <= 3; k++) if (!fallen || Math.abs(k) === 3) box(c, k % 2 ? '#a5622f' : '#c67f42', x + k * 9 - 4, y - 25, 8, 50, 1)
      if (fallen) {
        line(c, '#a5622f', 7, x - 14, y + 20, x + 8, y + 6)
        line(c, '#c67f42', 7, x - 6, y - 18, x + 10, y - 4)
      } else for (const side of [-26, 26]) line(c, '#7a4424', 4, x - 32, y + side, x + 32, y + side)
    }

  // Corruption: cracks in Act II, open rifts in Act III.
  if (scene.act > 1)
    scatter(scene.act === 2 ? 210 : 140, 4, (x, y) => {
      if (distToRoad(x, y) < 40 || slots.some((q) => Math.hypot(q[0] - x - 25, q[1] - y) < 48)) return
      const pts = [x, y]
      for (let k = 0; k < 5; k++) pts.push((x += 6 + rnd() * 10), (y += (rnd() - 0.5) * 20))
      line(c, '#120a1c', scene.act * 2.5, ...pts)
      line(c, scene.act === 2 ? '#ff7a2a88' : '#e879f9', 1.8, ...pts)
      if (scene.act === 3) glow(c, '#c026d3', pts[4], pts[5], 36, 0.45)
    })

  // Trees, away from the road, the build plots and the buildings. Denser outside the battlefield.
  scatter(46, 5, (x, y) => {
    const out = x < -10 || x > W + 10 || y < scene.field.top - 6 || y > H + 20
    const s = 0.8 + rnd() * 0.6
    if (rnd() > (out ? 0.8 : 0.45)) return
    if (distToRoad(x, y) < 46 || slots.some((q) => Math.abs(q[0] - x) < 42 && y > q[1] - 58 && y < q[1] + 52)) return
    if ((x > 30 && x < 335 && y > -20 && y < 95) || (x > 385 && x < 605 && y > 520 && y < 775)) return
    disc(c, p.shade + '40', x + 3, y + 2, 15 * s, 6 * s)
    box(c, p.trunk, x - 2.2 * s, y - 12 * s, 4.4 * s, 14 * s, 1)
    if (rnd() < 0.55) {
      disc(c, p.leaf[0], x, y - 20 * s, 14 * s, 13 * s)
      disc(c, p.leaf[1], x - 1.5 * s, y - 23 * s, 12 * s, 11 * s)
      disc(c, p.leaf[2], x - 4 * s, y - 27 * s, 6 * s, 5 * s)
    } else {
      poly(c, p.leaf[0], x - 13 * s, y - 7 * s, x, y - 32 * s, x + 13 * s, y - 7 * s)
      poly(c, p.leaf[1], x - 10.5 * s, y - 17 * s, x, y - 41 * s, x + 10.5 * s, y - 17 * s)
      poly(c, p.leaf[2], x - 7 * s, y - 28 * s, x, y - 47 * s, x + 2 * s, y - 28 * s)
    }
  })
  seed = 42

  // The suburb: its fate is the first decision.
  const burnt = has('scorched_bridge')
  if (burnt) {
    disc(c, '#1a1512aa', 180, 40, 150, 42)
    disc(c, '#0c0a09', 180, 42, 52, 19)
    for (let i = 0; i < 7; i++) glow(c, '#8fd8ff', 135 + rnd() * 90, 28 + rnd() * 30, 10, 0.9)
  }
  for (const [x, y, s] of [[66, 36, 1.1], [122, 24, 1], [180, 34, 1.15], [240, 22, 1], [296, 36, 1.1], [92, 72, 1.1], [152, 76, 1.05], [214, 74, 1.1], [270, 76, 1.05]])
    if (!burnt || x !== 180) house(c, x, y, s, burnt, scene.act > 1 || has('saved_suburb'))

  // The vein under the graveyard.
  if (scene.act > 1 || has('vein_open') || has('vein_sealed')) {
    for (let i = 0; i < 8; i++) box(c, '#aab3d0', 440 + (i % 4) * 38, 716 + Math.floor(i / 4) * 24, 10, 14, 4)
    if (has('vein_open'))
      for (let i = 0; i < 9; i++) {
        const x = 432 + rnd() * 145
        const y = 728 + rnd() * 28
        poly(c, '#7be3ff', x - 5, y, x, y - 20 - rnd() * 12, x + 5, y)
        glow(c, '#38bdf8', x, y - 8, 22, 0.6)
      }
    if (has('vein_sealed')) {
      c.strokeStyle = '#ffd76a'
      c.lineWidth = 2.5
      for (const r of [22, 30]) {
        c.beginPath()
        c.ellipse(502, 732, r * 2, r * 0.8, 0, 0, TAU)
        c.stroke()
      }
    }
  }
  // Refugees camped by the walls.
  if (has('gates_open'))
    for (const [x, y] of [[566, 560], [588, 592], [560, 616], [586, 648], [564, 680]]) {
      disc(c, '#0003', x, y + 1, 17, 5)
      poly(c, '#c9b184', x - 15, y, x, y - 22, x + 15, y)
      poly(c, '#7a6440', x - 4, y, x, y - 13, x + 4, y)
    }
  if (has('gates_shut')) for (let i = 0; i < 8; i++) poly(c, '#5e3a24', 398 + i * 17, 712, 403 + i * 17, 680, 408 + i * 17, 712)

  // The keep
  c.save()
  c.translate(478, 634)
  disc(c, '#0004', 0, 62, 78, 20)
  const wall = stone ? [stone[1], stone[0], stone[2]] : scene.act === 3 ? ['#a393e6', '#7461bd', '#d6cbff'] : ['#c3cbe4', '#929dc0', '#eef2ff']
  const banner = has('crown_taken') ? '#7a1fa0' : has('crown_refused') ? '#2f8fe0' : '#f0453a'
  for (const [x, w, h] of [[-46, 26, 92], [46, 26, 92], [0, 46, 128]]) {
    box(c, wall[0], x - w / 2, 58 - h, w, h)
    box(c, wall[1], x, 58 - h, w / 2, h)
    for (let i = 0; i < 3; i++) box(c, wall[2], x - w / 2 - 3 + i * (w / 2 - 1), 50 - h, w / 4 + 4, 10)
    poly(c, banner, x - w / 2 + 2, 48 - h, x, 48 - h - w * 1.05, x + w / 2 - 2, 48 - h)
    line(c, '#53301c', 1.5, x, 48 - h - w, x, 32 - h - w)
    poly(c, has('crown_taken') ? '#ffd76a' : banner, x, 32 - h - w, x + 15, 37 - h - w, x, 42 - h - w)
  }
  box(c, wall[0], -60, 8, 120, 52)
  for (let i = 0; i < 8; i++) box(c, wall[2], -62 + i * 16, 1, 10, 10)
  c.fillStyle = '#0002'
  for (let y = 18; y < 58; y += 9) c.fillRect(-60, y, 120, 1.4)
  box(c, '#2b1a10', -46, 0, 26, 40, 13)
  box(c, '#7a4424', -43, 6, 20, 34, 10)
  for (const [x, y] of [[-46, -8], [46, -8], [-8, -40], [8, -40]]) box(c, scene.act > 1 ? '#ffd76a' : '#3a3540', x - 3, y, 6, 11, 3)
  if (scene.hurt) {
    line(c, '#1a1512', 3, 20, 10, 28, 24, 22, 36, 34, 56)
    line(c, '#1a1512', 2.5, -4, -30, 4, -14, -2, 2)
    poly(c, '#4a4550', 40, 60, 48, 46, 60, 52, 66, 60)
  }
  if (has('seal_warden')) glow(c, '#6fb7ff', 0, 10, 92, 0.45)
  if (has('rift_syphon')) {
    glow(c, '#e879f9', 0, -20, 105, 0.6)
    line(c, '#f5d0fe88', 5, 0, -120, 0, -262)
  }
  c.restore()

  for (const { cells, level } of scene.field.blocks ?? []) drawBlock(c, cells.map((i) => SLOTS[i]), level)
  for (const [x, y] of slots) {
    disc(c, '#0003', x, y + 6, 30, 14)
    disc(c, stone?.[0] ?? (scene.act === 3 ? '#5b5380' : '#8a7a5e'), x, y + 4, 28, 13)
    disc(c, stone?.[1] ?? (scene.act === 3 ? '#746ba0' : '#a89676'), x, y + 2, 24, 10.5)
  }

  const mx = (b.x0 + b.x1) / 2
  const my = (b.y0 + b.y1) / 2
  const far = Math.hypot(bw, bh) / 2
  const v = c.createRadialGradient(mx, my, far * 0.45, mx, my, far)
  v.addColorStop(0, '#0000')
  v.addColorStop(1, p.shade + 'b0')
  c.fillStyle = v
  c.fillRect(b.x0, b.y0, bw, bh)
  if (scene.night) {
    c.fillStyle = '#070b3a80'
    c.fillRect(b.x0, b.y0, bw, bh)
    // Lamps at the castle and in the suburb.
    for (const [x, y, r] of [[478, 600, 90], [445, 660, 45], [120, 40, 60], [230, 50, 60]]) glow(c, '#ffd76a', x, y, r, 0.55)
  }
}

/** A map being drawn, over the whole canvas. */
export function paintField(cv: HTMLCanvasElement, field: Field, skin: SkinId) {
  const k = cv.width / W
  const c = cv.getContext('2d')!
  c.setTransform(k, 0, 0, k, 0, -field.top * k)
  drawScene(c, { act: 1, skin, field, flags: [], hurt: false }, { x0: 0, y0: field.top, x1: W, y1: H })
}
/** A corner of the map with the first tower on it, to choose a skin by eye. */
export function skinPreview(skin: SkinId): string {
  const key = `skin/${skin}`
  let url = icons.get(key)
  if (!url) {
    const cv = document.createElement('canvas')
    cv.width = 480
    cv.height = 270
    const c = cv.getContext('2d')!
    const b = { x0: 78, y0: 95, x1: 398, y1: 275 }
    c.scale(1.5, 1.5)
    c.translate(-b.x0, -b.y0)
    drawScene(c, { act: 1, skin, field: FIELDS.valley[0], flags: [], hurt: false }, b)
    const before = worn
    worn = skin
    for (const [i, type] of (['ballista', 'archer', 'banner'] as const).entries()) {
      c.save()
      c.translate(...SLOTS[i + 2])
      c.scale(TOWER_SCALE, TOWER_SCALE)
      drawTower(c, type, 1, null, -0.5, i)
      c.restore()
    }
    worn = before
    url = cv.toDataURL('image/jpeg', 0.85)
    icons.set(key, url)
  }
  return url
}

// --- The town behind the wall ---
export const TOWN_VIEW = [380, 230] as const
const HOME_SPOTS: Point[] = [[34, 212], [84, 216], [134, 211], [346, 214], [126, 158], [254, 158], [58, 184], [318, 190], [16, 172], [366, 178]]
/** Everything the player built with the people saved, and some of them going about. */
export function drawTown(c: Ctx, { town, people, dark }: { town: Partial<Record<TownId, number>>; people: number; dark: boolean }, t: number) {
  const [w, h] = TOWN_VIEW
  const sky = c.createLinearGradient(0, 0, 0, 100)
  sky.addColorStop(0, dark ? '#2b2558' : '#58b4f0')
  sky.addColorStop(1, dark ? '#c0628a' : '#ffe2b0')
  c.fillStyle = sky
  c.fillRect(0, 0, w, h)
  disc(c, dark ? '#5a3f78' : '#8fcf8a', 70, 92, 120, 34)
  disc(c, dark ? '#4a3468' : '#79c07c', 300, 94, 130, 38)
  // The wall and the castle, from the inside.
  const [stone, shade, light] = dark ? ['#8d84b8', '#6a6296', '#b3abdc'] : ['#c3cbe4', '#929dc0', '#eef2ff']
  for (const [x, top] of [[160, 34], [220, 34], [190, 14]]) {
    box(c, stone, x - 14, top, 28, 80)
    box(c, shade, x - 14, top, 11, 80)
    poly(c, '#f0453a', x - 17, top, x, top - 26, x + 17, top)
  }
  box(c, stone, 0, 74, w, 38)
  box(c, shade, 0, 100, w, 12)
  for (let x = 2; x < w; x += 18) box(c, light, x, 67, 11, 9)
  box(c, '#7a4424', 178, 84, 24, 28, 11)
  const ground = c.createLinearGradient(0, 110, 0, h)
  ground.addColorStop(0, dark ? '#4f5a4a' : '#7ec46a')
  ground.addColorStop(1, dark ? '#37453b' : '#4c9c52')
  c.fillStyle = ground
  c.fillRect(0, 110, w, h)
  c.strokeStyle = dark ? '#8a7360' : '#e0c088'
  c.lineWidth = 17
  c.beginPath()
  c.moveTo(190, 112)
  c.quadraticCurveTo(188, 170, 200, h + 10)
  c.moveTo(-10, 194)
  c.quadraticCurveTo(190, 168, w + 10, 200)
  c.stroke()

  const things: { y: number; draw: () => void }[] = []
  const put = (id: TownId, x: number, y: number, draw: () => void) => {
    const level = town[id] ?? 0
    things.push({ y, draw: () => {
      c.save()
      c.translate(x, y)
      if (level) {
        c.scale(0.86 + level * 0.035, 0.86 + level * 0.035)
        disc(c, '#0003', 0, 1, 32, 7)
        draw()
      } else {
        // An empty plot, waiting.
        c.strokeStyle = '#ffffff90'
        c.lineWidth = 2
        c.setLineDash([6, 5])
        c.beginPath()
        c.ellipse(0, -3, 27, 9, 0, 0, TAU)
        c.stroke()
        c.setLineDash([])
        box(c, '#7a4424', -1.5, -20, 3, 17)
        box(c, '#c67f42', -10, -24, 20, 10, 2)
      }
      c.restore()
    } })
  }
  const lit = (x: number, y: number) => {
    box(c, '#ffd76a', x, y, 6, 7, 1)
    glow(c, '#ffd76a', x + 3, y + 3, 12, 0.5)
  }
  put('barracks', 62, 146, () => {
    box(c, stone, -26, -32, 52, 32)
    box(c, shade, -26, -32, 18, 32)
    for (let i = 0; i < 4; i++) box(c, light, -27 + i * 14.5, -38, 9, 8)
    box(c, '#4a2f1c', -7, -18, 14, 18, 7)
    line(c, '#53301c', 2, 18, -36, 18, -62)
    poly(c, '#2f8fe0', 18, -62, 38 + Math.sin(t * 3) * 2, -56, 18, -49)
    disc(c, '#f0b340', -18, -18, 5)
  })
  put('temple', 190, 150, () => {
    box(c, light, -30, -5, 60, 5)
    for (let i = 0; i < 4; i++) box(c, i % 2 ? stone : light, -24 + i * 14, -30, 6, 25)
    box(c, stone, -29, -36, 58, 7)
    poly(c, '#ffe9a8', -31, -36, 0, -54, 31, -36)
    glow(c, '#c98bff', 0, -42, 18 + Math.sin(t * 2) * 3, 0.9)
    poly(c, '#d9a6ff', -4, -43, 0, -51, 4, -43, 0, -36)
  })
  put('smithy', 318, 148, () => {
    box(c, '#8a7a6a', -26, -26, 52, 26)
    poly(c, '#5b4a6a', -31, -25, -20, -42, 22, -42, 31, -25)
    box(c, '#5d5048', 12, -56, 11, 24)
    for (let i = 0; i < 3; i++) {
      const up = (t * 0.35 + i / 3) % 1
      c.globalAlpha = 0.5 * (1 - up)
      disc(c, '#e8e4f0', 18 + Math.sin(up * 6 + i) * 4, -58 - up * 30, 4 + up * 6)
      c.globalAlpha = 1
    }
    box(c, '#2b1a14', -20, -19, 20, 19, 3)
    glow(c, '#ff7a2a', -10, -7, 15 + Math.sin(t * 9) * 2, 0.95)
    poly(c, '#cfd6ea', 6, -9, 24, -9, 19, -5, 18, 0, 11, 0, 11, -5)
  })
  put('tavern', 254, 214, () => {
    box(c, '#f3dcae', -30, -28, 60, 28)
    for (const x of [-30, -11, 8, 27]) box(c, '#7a4424', x, -28, 3, 28)
    poly(c, '#b5533a', -36, -27, -24, -48, 24, -48, 36, -27)
    box(c, '#5e3a24', -5, -17, 11, 17, 5)
    lit(-22, -19)
    lit(15, -19)
    line(c, '#53301c', 2, 30, -26, 42, -26)
    box(c, '#f0b340', 35, -24, 12, 11, 2)
    box(c, '#ffffff', 37, -23, 8, 3, 1)
  })
  for (const [x, y] of HOME_SPOTS.slice(0, town.homes ?? 0)) things.push({ y, draw: () => house(c, x, y, 0.95, false, true) })

  const crowd = Math.min(26, Math.round(1.6 * Math.sqrt(people)))
  for (let i = 0; i < crowd; i++) {
    const y = 166 + ((i * 37) % 58)
    const pace = 0.12 + (i % 5) * 0.03
    const x = 190 + Math.sin(t * pace + i * 2.4) * (60 + ((i * 53) % 120))
    const hop = Math.abs(Math.sin(t * 6 * (0.7 + pace) + i)) * 1.6
    things.push({ y, draw: () => {
      disc(c, '#0003', x, y, 5, 2)
      poly(c, ['#e5533d', '#2f8fe0', '#f0b340', '#4fae6a', '#a35bd0'][i % 5], x - 4, y - hop, x - 2.5, y - 9 - hop, x + 2.5, y - 9 - hop, x + 4, y - hop)
      disc(c, ['#f0c49a', '#c98d62', '#8d5a3a'][i % 3], x, y - 12 - hop, 3.4)
      disc(c, ['#43261c', '#a85a2c', '#2b2430', '#d9b36a'][i % 4], x, y - 13.6 - hop, 3.3, 2)
    } })
  }
  things.sort((a, b) => a.y - b.y).forEach((x) => x.draw())
}
