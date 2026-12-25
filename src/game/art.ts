// Procedural drawings shared by the battlefield and the UI icons. No state in here.
import { ENEMIES, H, PATH, SLOTS, W, type Element, type EnemyId, type TowerId } from './content.ts'
import type { Enemy } from './sim.ts'

type Ctx = CanvasRenderingContext2D
export const EL_COLOR: Record<Element, string> = { phys: '#f6e6c4', fire: '#ff8a3c', ice: '#8fd8ff', bolt: '#ffe66d', arcane: '#d48bff' }
const TAU = Math.PI * 2
/** Sprites are drawn oversized: the whole map has to read on a phone. */
export const TOWER_SCALE = 1.35
const ENEMY_SCALE = 1.3

const poly = (c: Ctx, color: string, ...p: number[]) => {
  c.fillStyle = color
  c.beginPath()
  c.moveTo(p[0], p[1])
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1])
  c.closePath()
  c.fill()
}
const disc = (c: Ctx, color: string, x: number, y: number, rx: number, ry = rx) => {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, TAU)
  c.fill()
}
const box = (c: Ctx, color: string, x: number, y: number, w: number, h: number, r = 0) => {
  c.fillStyle = color
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}
const line = (c: Ctx, color: string, width: number, ...p: number[]) => {
  c.strokeStyle = color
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
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha *= alpha
  c.drawImage(s, x - r, y - r, r * 2, r * 2)
  c.restore()
}

// --- Towers. Origin is the foot of the tower; `aim` turns the weapon. ---
const STONE = ['#6d6a72', '#8b8791', '#a9a5ad']
function stoneBase(c: Ctx, w: number, h: number, shades = STONE) {
  poly(c, shades[1], -w, 6, -w * 0.82, -h, w * 0.82, -h, w, 6)
  poly(c, shades[0], 0, 6, 0, -h, w * 0.82, -h, w, 6)
  c.fillStyle = '#0002'
  for (let y = -h + 7; y < 4; y += 7) c.fillRect(-w * 0.9, y, w * 1.8, 1.2)
  for (const x of [-w * 0.82, -w * 0.2, w * 0.42]) box(c, shades[2], x, -h - 5, w * 0.4, 6)
}
const turned = (c: Ctx, y: number, aim: number, draw: () => void) => {
  c.save()
  c.translate(0, y)
  c.rotate(aim)
  if (Math.cos(aim) < 0) c.scale(1, -1)
  draw()
  c.restore()
}

export function drawTower(c: Ctx, type: TowerId, level: number, branch: 0 | 1 | null, aim: number, t: number, kick = 0) {
  disc(c, '#0004', 0, 7, 22, 8)
  const back = -kick * 5
  switch (type) {
    case 'archer':
      stoneBase(c, 14, 20)
      disc(c, '#5b7a3a', 0, -26, 6)
      disc(c, '#e8bf94', 0, -32, 4.5)
      poly(c, '#48632d', -5.5, -32, 0, -40, 5.5, -32)
      turned(c, -27, aim, () => {
        c.strokeStyle = '#8a5a2b'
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
        poly(c, i % 2 ? '#7c5230' : '#94643c', x - 4, 6, x - 4, y, x, y - 8, x + 4, y, x + 4, 6)
      }
      box(c, '#5d3c22', -21, -10, 42, 4, 1)
      box(c, '#5d3c22', -21, 0, 42, 4, 1)
      break
    case 'ballista':
      stoneBase(c, 15, 10)
      turned(c, -18, aim, () => {
        box(c, '#6b4424', -12 + back, -3, 28, 6, 2)
        c.strokeStyle = '#a9713f'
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
      box(c, '#5d3c22', -19, -7, 38, 8, 2)
      poly(c, '#7c5230', -10, -5, 0, -26, 10, -5)
      disc(c, '#3f2a18', -13, 3, 6)
      disc(c, '#3f2a18', 13, 3, 6)
      c.save()
      c.translate(0, -22)
      c.rotate(-0.9 + kick * 1.5)
      line(c, '#a9713f', 4, 0, 8, 0, -20)
      disc(c, '#6b4424', 0, -21, 6)
      if (kick < 0.2) disc(c, '#8b8791', 0, -24, 5)
      c.restore()
      break
    case 'cannon':
      stoneBase(c, 17, 9)
      turned(c, -17, aim, () => {
        box(c, '#2c2f38', -12 + back, -8, 32, 16, 6)
        box(c, '#474c59', -12 + back, -8, 32, 6, 4)
        box(c, '#c9973f', 13 + back, -9, 5, 18, 2)
        box(c, '#c9973f', -8 + back, -9, 4, 18, 2)
      })
      break
    case 'greekfire':
      stoneBase(c, 15, 8)
      disc(c, '#7a4a22', 0, -16, 14, 11)
      disc(c, '#a8672f', -3, -18, 9, 7)
      box(c, '#c9973f', -9, -28, 18, 4, 2)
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
      box(c, '#c9973f', -14, -7, 28, 4, 2)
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
      c.strokeStyle = '#d9a441'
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
  if (branch !== null) {
    // Pennant: which specialization this tower took.
    line(c, '#3f2a18', 1.6, -17, 4, -17, -16)
    poly(c, branch ? '#3f8fbf' : '#b8372f', -17, -16, -6, -12, -17, -8)
  }
  const pips = Math.min(5, Math.floor(level / 10))
  for (let i = 0; i < pips; i++) disc(c, '#ffd76a', (i - (pips - 1) / 2) * 6, 12, 2)
}

const icons = new Map<string, string>()
export function towerIcon(type: TowerId, branch: 0 | 1 | null = null): string {
  const key = type + branch
  let url = icons.get(key)
  if (!url) {
    const cv = document.createElement('canvas')
    cv.width = cv.height = 128
    const c = cv.getContext('2d')!
    c.translate(64, 92)
    c.scale(1.75, 1.75)
    drawTower(c, type, 1, branch, -0.5, 0.6)
    url = cv.toDataURL()
    icons.set(key, url)
  }
  return url
}

export function enemyIcon(type: EnemyId, wave = 10): string {
  const key = `${type}${type === 'boss' ? wave : ''}`
  let url = icons.get(key)
  if (!url) {
    const cv = document.createElement('canvas')
    cv.width = cv.height = 96
    const c = cv.getContext('2d')!
    const k = 26 / (ENEMIES[type].radius * ENEMY_SCALE)
    c.translate(46, type === 'boss' ? 66 : 62)
    c.scale(k, k)
    drawEnemy(c, { type, wave, hp: 1, maxHp: 1, x: 0, y: 0, lane: 0, flash: 0, slowT: 0, burnT: 0, bleedT: 0 } as Enemy, 0.4, 1)
    url = cv.toDataURL()
    icons.set(key, url)
  }
  return url
}

export function drawProjectile(c: Ctx, from: TowerId, el: Element, angle: number, k: number) {
  c.save()
  c.rotate(angle)
  if (from === 'archer' || from === 'ballista') {
    const l = from === 'archer' ? 9 : 14
    line(c, '#d8c39a', from === 'archer' ? 1.8 : 3, -l, 0, l - 3, 0)
    poly(c, '#eef1f6', l - 4, -3, l + 3, 0, l - 4, 3)
  } else if (from === 'meteor') {
    glow(c, '#ff5a2a', 0, 0, 34)
    disc(c, '#5a2a1c', 0, 0, 9)
    disc(c, '#ffb13c', 2, 0, 5)
  } else if (el === 'ice') {
    glow(c, '#8fd8ff', 0, 0, 15)
    poly(c, '#e8f8ff', -8, 0, 0, -4, 9, 0, 0, 4)
  } else {
    disc(c, from === 'catapult' ? '#8b8791' : '#1c1d22', 0, 0, from === 'mortar' ? 7 : 5.5)
    if (el === 'fire') glow(c, '#ff8a3c', -4, 0, 11, 0.7 + 0.3 * Math.sin(k * 40))
  }
  c.restore()
}

// --- Enemies ---
export function drawEnemy(c: Ctx, e: Enemy, t: number, facing: number) {
  const def = ENEMIES[e.type]
  const r = def.radius * ENEMY_SCALE
  const phase = t * 9 * def.speed + e.lane
  const bob = Math.abs(Math.sin(phase)) * r * 0.18
  c.save()
  c.translate(e.x, e.y)
  disc(c, '#0005', 0, r * 0.75, r * 0.95, r * 0.35)
  c.scale(facing, 1)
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
    case 'riftling': {
      const n = 8
      c.fillStyle = '#6b1477'
      c.beginPath()
      for (let i = 0; i < n * 2; i++) {
        const a = (i * Math.PI) / n + t * 1.5
        const d = i % 2 ? r * 0.75 : r * (1.25 + 0.15 * Math.sin(t * 10 + i))
        c.lineTo(Math.cos(a) * d, Math.sin(a) * d - r * 0.2)
      }
      c.fill()
      disc(c, '#fdf4ff', 1, -r * 0.2, r * 0.45)
      disc(c, '#3b0764', 2.5, -r * 0.2, r * 0.22)
      break
    }
    case 'boss': {
      const act = e.wave >= 35 ? 2 : e.wave >= 15 ? 1 : 0
      const [armor, dark, light] = [['#6b2a24', '#3b1512', '#ffb13c'], ['#3f4a5c', '#1f2733', '#ff6a1f'], ['#43246b', '#1f0f38', '#e879f9']][act]
      glow(c, light, 0, -r * 0.4, r * 2.1, 0.45 + 0.15 * Math.sin(t * 4))
      legs(dark)
      poly(c, dark, -r * 1.05, r * 0.7, -r * 0.7, -r * 0.7, r * 0.5, -r * 0.7, r * 0.3, r * 0.6)
      box(c, armor, -r * 0.65, -r * 0.75, r * 1.3, r * 1.15, r * 0.25)
      disc(c, armor, -r * 0.7, -r * 0.6, r * 0.36)
      disc(c, armor, r * 0.7, -r * 0.6, r * 0.36)
      box(c, light, -r * 0.1, -r * 0.6, r * 0.2, r * 0.7, 2)
      disc(c, dark, r * 0.05, -r * 1.1, r * 0.42)
      poly(c, '#e8dcc0', -r * 0.3, -r * 1.25, -r * 0.85, -r * 1.85, -r * 0.05, -r * 1.45)
      poly(c, '#e8dcc0', r * 0.35, -r * 1.25, r * 0.9, -r * 1.85, r * 0.15, -r * 1.45)
      box(c, light, -r * 0.12, -r * 1.15, r * 0.42, 3, 1)
      line(c, '#8b8791', 5, r * 0.8, r * 0.4, r * 1.2, -r * 1.3)
      poly(c, '#c7ccd6', r * 0.9, -r * 1.5, r * 1.7, -r * 1.2, r * 1.1, -r * 0.75)
      break
    }
    default: {
      // Humanoids: raider, runner, brute, knight.
      const knight = e.type === 'knight'
      legs(knight ? '#475569' : '#3f2a18')
      box(c, def.color, -r * 0.6, -r * 0.65, r * 1.2, r * 1.05, r * 0.3)
      box(c, '#0002', 0, -r * 0.65, r * 0.6, r * 1.05, r * 0.3)
      disc(c, knight ? '#cbd5e1' : '#d9a77c', r * 0.05, -r * 0.95, r * 0.42)
      if (knight) {
        box(c, '#0f172a', -r * 0.05, -r * 1.02, r * 0.5, 2.4)
        disc(c, '#64748b', -r * 0.45, -r * 0.1, r * 0.45, r * 0.55)
      } else poly(c, e.type === 'runner' ? '#6b4f1d' : '#4a2618', -r * 0.42, -r * 0.95, 0, -r * 1.6, r * 0.48, -r * 0.95)
      if (e.type === 'brute') {
        line(c, '#5d3c22', 4, r * 0.6, r * 0.1, r * 1.1, -r)
        disc(c, '#8b8791', r * 1.15, -r * 1.1, r * 0.32)
      } else line(c, '#dfe3ea', 2, r * 0.55, 0, r * 1.2, -r * 0.7)
    }
  }
  if (e.flash > 0) disc(c, '#ffffff66', 0, -r * 0.3, r * 1.05)
  c.restore()
  if (e.slowT > 0) disc(c, '#8fd8ff44', e.x, e.y - r * 0.2, r * 1.15)
  if (e.burnT > 0) glow(c, '#ff7a2a', e.x, e.y - r * 0.4, r * 1.5, 0.6 + 0.25 * Math.sin(t * 20 + e.lane))
  if (e.hp < e.maxHp) {
    const w = e.type === 'boss' ? 64 : r * 2.2
    const y = e.y - r * (e.type === 'boss' ? 2.2 : 1.9)
    box(c, '#0b0a10cc', e.x - w / 2 - 1, y - 1, w + 2, 6, 2)
    box(c, e.bleedT > 0 ? '#e0455a' : '#8fd05a', e.x - w / 2, y, w * Math.max(0, e.hp / e.maxHp), 4, 2)
  }
}

// --- Battlefield background ---
export interface Scene {
  act: number
  flags: string[]
  hurt: boolean
}
const PALETTE = {
  1: { grass: ['#5f8a45', '#3f6a38'], tuft: '#79a556', road: '#b8925e', edge: '#7d5f3a', leaf: ['#2f5a33', '#41753f'], trunk: '#4a3220' },
  2: { grass: ['#6f7045', '#4a4a35'], tuft: '#8b8a55', road: '#a07f5c', edge: '#5f4a37', leaf: ['#5a4a2a', '#7c6432'], trunk: '#35271d' },
  3: { grass: ['#3f3a62', '#262043'], tuft: '#5d5590', road: '#7d6f97', edge: '#3c3259', leaf: ['#5b3a8a', '#8257b8'], trunk: '#241a38' },
} as Record<number, { grass: string[]; tuft: string; road: string; edge: string; leaf: string[]; trunk: string }>

const distToRoad = (x: number, y: number) =>
  Math.min(...PATH.slice(1).map((b, i) => {
    const a = PATH[i]
    const cx = Math.max(Math.min(a[0], b[0]), Math.min(Math.max(a[0], b[0]), x))
    const cy = Math.max(Math.min(a[1], b[1]), Math.min(Math.max(a[1], b[1]), y))
    return Math.hypot(x - cx, y - cy)
  }))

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
    box(c, '#d9c39c', -14, -16, 28, 16)
    poly(c, '#8f3f2c', -18, -15, 0, -30, 18, -15)
    box(c, '#5d3c22', -4, -9, 8, 9)
    box(c, dark ? '#ffd76a' : '#6b5a45', 7, -12, 5, 5)
    box(c, dark ? '#ffd76a' : '#6b5a45', -12, -12, 5, 5)
    if (dark) glow(c, '#ffd76a', 9, -9, 12, 0.7)
  }
  c.restore()
}

export interface Bounds { x0: number; y0: number; x1: number; y1: number }
/** Paints the battlefield plus as much countryside as the screen shows around it. */
export function drawScene(c: Ctx, scene: Scene, b: Bounds) {
  const p = PALETTE[scene.act]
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
    disc(c, rnd() < 0.5 ? '#000' : p.tuft, x, y, 40 + rnd() * 70, 20 + rnd() * 35)
    c.globalAlpha = 1
  })
  scatter(34, 2, (x, y) => {
    line(c, p.tuft, 1.4, x - 2, y, x - 3, y - 5)
    line(c, p.tuft, 1.4, x, y, x + 1, y - 6)
  })

  // Road, prolonged to the edge of the screen
  const road = [PATH[0][0], b.y0 - 60, ...PATH.flat()]
  c.lineJoin = c.lineCap = 'round'
  for (const [color, w] of [['#0003', 60], [p.edge, 54], [p.road, 45]] as const) line(c, color, w, ...road)
  scatter(15, 3, (x, y) => {
    if (distToRoad(x, y) < 19) disc(c, rnd() < 0.5 ? '#0000001c' : '#ffffff20', x, y, 1 + rnd() * 3.5, 1 + rnd() * 2)
  })
  if (scene.act === 3) {
    c.setLineDash([3, 26])
    line(c, '#e879f999', 4, ...road)
    c.setLineDash([])
  }

  // Corruption: cracks in Act II, open rifts in Act III.
  if (scene.act > 1)
    scatter(scene.act === 2 ? 210 : 140, 4, (x, y) => {
      if (distToRoad(x, y) < 40 || SLOTS.some((q) => Math.hypot(q[0] - x - 25, q[1] - y) < 48)) return
      const pts = [x, y]
      for (let k = 0; k < 5; k++) pts.push((x += 6 + rnd() * 10), (y += (rnd() - 0.5) * 20))
      line(c, '#120a1c', scene.act * 2.5, ...pts)
      line(c, scene.act === 2 ? '#ff7a2a88' : '#e879f9', 1.8, ...pts)
      if (scene.act === 3) glow(c, '#c026d3', pts[4], pts[5], 36, 0.45)
    })

  // Trees, away from the road, the build plots and the buildings. Denser outside the battlefield.
  scatter(46, 5, (x, y) => {
    const out = x < -10 || x > W + 10 || y < -20 || y > H + 20
    const s = 0.8 + rnd() * 0.6
    const bare = rnd() < 0.3
    if (rnd() > (out ? 0.8 : 0.45)) return
    if (Math.abs(x - PATH[0][0]) < 48 && y < 110) return
    if (distToRoad(x, y) < 46 || SLOTS.some((q) => Math.abs(q[0] - x) < 42 && y > q[1] - 58 && y < q[1] + 52)) return
    if ((x > 30 && x < 335 && y > -20 && y < 95) || (x > 385 && x < 605 && y > 520 && y < 775)) return
    disc(c, '#0003', x, y + 2, 13 * s, 5 * s)
    box(c, p.trunk, x - 2 * s, y - 10 * s, 4 * s, 12 * s)
    if (scene.act === 2 && bare) line(c, p.trunk, 2.4, x, y - 8, x - 7, y - 22, x, y - 12, x + 7, y - 24)
    else {
      poly(c, p.leaf[0], x - 13 * s, y - 7 * s, x, y - 36 * s, x + 13 * s, y - 7 * s)
      poly(c, p.leaf[1], x - 10 * s, y - 18 * s, x, y - 42 * s, x + 4 * s, y - 18 * s)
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
    for (let i = 0; i < 8; i++) box(c, '#8b8791', 440 + (i % 4) * 38, 716 + Math.floor(i / 4) * 24, 10, 14, 4)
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
  if (has('gates_shut')) for (let i = 0; i < 8; i++) poly(c, '#4a3220', 398 + i * 17, 712, 403 + i * 17, 680, 408 + i * 17, 712)

  // The keep
  c.save()
  c.translate(478, 634)
  disc(c, '#0004', 0, 62, 78, 20)
  const wall = scene.act === 3 ? ['#6f6790', '#554d78', '#8f86b4'] : ['#9a95a0', '#77727d', '#bab5bf']
  const banner = has('crown_taken') ? '#7a1fa0' : has('crown_refused') ? '#2f6f9f' : '#b8372f'
  for (const [x, w, h] of [[-46, 26, 92], [46, 26, 92], [0, 46, 128]]) {
    box(c, wall[0], x - w / 2, 58 - h, w, h)
    box(c, wall[1], x, 58 - h, w / 2, h)
    for (let i = 0; i < 3; i++) box(c, wall[2], x - w / 2 - 3 + i * (w / 2 - 1), 50 - h, w / 4 + 4, 10)
    poly(c, banner, x - w / 2 + 2, 48 - h, x, 48 - h - w * 1.05, x + w / 2 - 2, 48 - h)
    line(c, '#3f2a18', 1.5, x, 48 - h - w, x, 32 - h - w)
    poly(c, has('crown_taken') ? '#ffd76a' : banner, x, 32 - h - w, x + 15, 37 - h - w, x, 42 - h - w)
  }
  box(c, wall[0], -60, 8, 120, 52)
  for (let i = 0; i < 8; i++) box(c, wall[2], -62 + i * 16, 1, 10, 10)
  c.fillStyle = '#0002'
  for (let y = 18; y < 58; y += 9) c.fillRect(-60, y, 120, 1.4)
  box(c, '#2b1a10', -46, 0, 26, 40, 13)
  box(c, '#5d3c22', -43, 6, 20, 34, 10)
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

  for (const [x, y] of SLOTS) {
    disc(c, '#0003', x, y + 6, 30, 14)
    disc(c, scene.act === 3 ? '#5b5380' : '#8a7a5e', x, y + 4, 28, 13)
    disc(c, scene.act === 3 ? '#746ba0' : '#a89676', x, y + 2, 24, 10.5)
  }

  const mx = (b.x0 + b.x1) / 2
  const my = (b.y0 + b.y1) / 2
  const far = Math.hypot(bw, bh) / 2
  const v = c.createRadialGradient(mx, my, far * 0.45, mx, my, far)
  v.addColorStop(0, '#0000')
  v.addColorStop(1, scene.act === 3 ? '#0d0620c0' : '#0a0a0a90')
  c.fillStyle = v
  c.fillRect(b.x0, b.y0, bw, bh)
}
