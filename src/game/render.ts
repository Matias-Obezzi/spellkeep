import { drawBlock, EL_COLOR, TOWER_SCALE, drawBoardTower, drawEnemy, drawHero, drawLabel, drawProjectile, drawScene, drawTower, glow, setDetail, wear, type Scene } from './art.ts'
import { brokenBridge, isNight, FIELDS, H, HEROES, HERO_AURA, METEOR_RADIUS, POWER_WINDUP, ROOTS, SLOTS, W, actOf, fieldOf, pointAt, withWall, withWalls, type Field, type HeroId, type SpellId, type TowerId } from './content.ts'
import { rowOf } from './cards.ts'
import { EMBER_RADIUS } from './gear.ts'
import { fmt } from './format.ts'
import { spotFor, type WallId } from './walls.ts'
import { getMods, maxLives, rowNear, squad, towerAt, towerStats, type Game } from './sim.ts'

interface Particle { x: number; y: number; vx: number; vy: number; g: number; r: number; life: number; max: number; color: string; lit: boolean }
interface Float { x: number; y: number; vx: number; text: string; color: string; size: number; life: number; max: number; crit: boolean }
interface Ray { pts: [number, number][]; color: string; life: number; jag: boolean }
interface Ring { x: number; y: number; r: number; color: string; life: number; max: number }

export interface View {
  selected: number | null
  placing: TowerId | null
  hover: number | null
  /** Spell or hero waiting for a place to go, and where the finger points. */
  casting: SpellId | 'hero' | null
  /** Which of the squad waits for orders. */
  who: number
  aim: [number, number] | null
  /** The piece of wall looking for a place, on the open field. */
  wall: { piece: WallId; turns: number } | null
}
/** CSS pixels the interface takes from each side. `cover*` is a panel that slides over the map. */
export interface Layout { top: number; left: number; bottom: number; coverRight: number; coverBottom: number }

const TAU = Math.PI * 2
const MAX_ZOOM = 1.5
/** A bigger map zooms out down to here; from there on, it scrolls. */
const READABLE_ZOOM = 0.5
const MAX_PARTICLES = 450
const MAX_FLOATS = 60

export class Renderer {
  private ctx: CanvasRenderingContext2D
  private bg = document.createElement('canvas')
  private bgKey = ''
  private particles: Particle[] = []
  private floats: Float[] = []
  private rays: Ray[] = []
  private rings: Ring[] = []
  private kick = SLOTS.map(() => 0)
  private shake = 0
  private flash = 0
  private flashColor = '#fff'
  private t = 0
  private calm = matchMedia('(prefers-reduced-motion: reduce)')
  private canvas: HTMLCanvasElement
  private layout: () => Layout
  private dpr = 1
  /** World to CSS pixels: `px = x + wx * k - pan`. The painted background is `over` wider than the screen so it can pan. */
  private cam = { k: 1, x: 0, y: 0, panX: 0, panY: 0, overX: 0, overY: 0 }
  /** How much of the map doesn't fit, and how far up from the castle the player scrolled. CSS pixels. */
  private hidden = 0
  private scroll = 0
  private followed: number | null = null
  private edges = [0, 0]

  constructor(canvas: HTMLCanvasElement, layout: () => Layout) {
    this.canvas = canvas
    this.layout = layout
    this.ctx = canvas.getContext('2d', { alpha: false })!
  }

  /** Fits the map in the free part of the screen, and slides it out from under an open panel. */
  resize(dt: number, selected: number | null, field: Field) {
    const { cam } = this
    const w = Math.max(1, this.canvas.clientWidth)
    const h = Math.max(1, this.canvas.clientHeight)
    const l = this.layout()
    const freeH = h - l.top - l.bottom
    this.edges = [l.top + 12, h - l.bottom - 12]
    const fit = (f: Field) => Math.min(MAX_ZOOM, (w - l.left) / W, freeH / (H - f.top))
    const k = Math.max(0.2, fit(field), Math.min(fit(FIELDS[field.map][0]), READABLE_ZOOM))
    const tall = (H - field.top) * k
    const hidden = Math.max(0, tall - freeH)
    const x = l.left + (w - l.left - W * k) / 2
    const y = l.top + Math.max(0, freeH - tall) / 2 - field.top * k
    const dpr = Math.min(2, devicePixelRatio)
    const [pw, ph] = [Math.round(w * dpr), Math.round(h * dpr)]
    if (this.canvas.width !== pw || this.canvas.height !== ph || cam.k !== k || cam.x !== x || cam.y !== y || this.hidden !== hidden) {
      if (this.canvas.width !== pw) this.canvas.width = pw
      if (this.canvas.height !== ph) this.canvas.height = ph
      this.dpr = dpr
      Object.assign(cam, { k, x, y, overX: w > h ? 260 : 0, overY: hidden + (w > h ? 0 : h * 0.45) })
      // Whatever was in sight stays in sight; a map seen for the first time starts at the castle.
      cam.panY = Math.max(0, cam.panY + hidden - this.hidden)
      this.hidden = hidden
      this.bgKey = ''
    }
    const wantX = l.coverRight ? x + W * k + 12 - (w - l.coverRight) : 0
    const center = (cover: number) => (selected === null ? 0 : y + SLOTS[selected][1] * k - (l.top + h - cover) / 2)
    if (selected !== this.followed) {
      this.followed = selected
      if (selected !== null) this.scroll = hidden - center(l.bottom)
    }
    this.scroll = Math.max(0, Math.min(hidden, this.scroll))
    const wantY = l.coverBottom && selected !== null ? center(l.coverBottom) : hidden - this.scroll
    const ease = this.calm.matches ? 1 : 1 - Math.exp(-dt * 12)
    const slide = (pan: number, want: number, over: number) => Math.min(over, pan + (Math.max(0, Math.min(over, want)) - pan) * ease)
    cam.panX = slide(cam.panX, wantX, cam.overX)
    cam.panY = slide(cam.panY, wantY, cam.overY)
  }
  /** Moves the map with the finger. */
  drag(dy: number) {
    this.scroll = Math.max(0, Math.min(this.hidden, this.scroll + dy))
    this.cam.panY = this.hidden - this.scroll
  }
  /** Map units per CSS pixel, for finger-sized targets. */
  get unit() {
    return 1 / this.cam.k
  }
  toWorld(clientX: number, clientY: number): [number, number] {
    const { k, x, y, panX, panY } = this.cam
    const r = this.canvas.getBoundingClientRect()
    return [(clientX - r.left - x + panX) / k, (clientY - r.top - y + panY) / k]
  }

  private burst(x: number, y: number, n: number, color: string, speed: number, r: number, life: number, lit = false, g = 220) {
    for (let i = 0; i < n && this.particles.length < MAX_PARTICLES; i++) {
      const a = Math.random() * TAU
      const v = speed * (0.3 + Math.random() * 0.7)
      const max = life * (0.6 + Math.random() * 0.4)
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.4, g, r: r * (0.5 + Math.random() * 0.7), life: max, max, color, lit })
    }
  }
  private float(x: number, y: number, text: string, color: string, size: number, crit = false, max = 0.8) {
    if (this.floats.length >= MAX_FLOATS && !crit) return
    this.floats.push({ x: x + (Math.random() - 0.5) * 14, y, vx: (Math.random() - 0.5) * 24, text, color, size, life: max, max, crit })
    if (this.floats.length > MAX_FLOATS * 1.5) this.floats.shift()
  }
  private bump(v: number) {
    if (this.calm.matches) return
    this.shake = Math.min(9, Math.max(this.shake, v))
    if (v >= 4) navigator.vibrate?.(v * 5)
  }

  consume(g: Game) {
    for (const f of g.fx) {
      switch (f.k) {
        case 'hit':
          if (f.crit) this.float(f.x, f.y, fmt(f.dmg) + '!', '#ffdf5a', 14, true, 0.95)
          else if (this.floats.length < 28 * Math.min(1, this.cam.k)) this.float(f.x, f.y, fmt(f.dmg), EL_COLOR[f.el], 11)
          this.burst(f.x, f.y + 8, f.crit ? 6 : 2, EL_COLOR[f.el], 90, 2, 0.35, f.el !== 'phys')
          break
        case 'boom':
          this.rings.push({ x: f.x, y: f.y, r: f.r, color: EL_COLOR[f.el], life: 0.3, max: 0.3 })
          this.burst(f.x, f.y, 10, EL_COLOR[f.el], 150, 4, 0.5, f.el !== 'phys')
          if (f.r > 60) this.bump(f.r / 45)
          break
        case 'aura':
          if (f.el === 'fire')
            for (let i = 0; i < 5; i++) {
              const a = Math.random() * TAU
              const d = Math.random() * f.r
              this.burst(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, 1, '#ff8a3c', 30, 5, 0.5, true, -120)
            }
          if (f.el === 'acid' || f.el === 'ice') this.rings.push({ x: f.x, y: f.y, r: f.r, color: EL_COLOR[f.el], life: 0.35, max: 0.35 })
          break
        case 'blink':
          this.burst(f.x, f.y, 8, '#a5b4fc', 90, 3, 0.4, true, 0)
          break
        case 'combo': {
          const row = g.save.towers.filter((x) => rowOf(x.slot) === f.row).map((x) => SLOTS[x.slot])
          // Sold or lost with the run before this frame.
          if (!row.length) break
          const x = Math.max(150, Math.min(W - 150, row.reduce((n, p) => n + p[0], 0) / row.length))
          for (const p of row) {
            this.rings.push({ x: p[0], y: p[1], r: 60, color: '#ffd23f', life: 0.6, max: 0.6 })
            this.burst(p[0], p[1], 10, '#ffd23f', 170, 3, 0.7, true)
          }
          const line = 32 * Math.max(1, Math.min(1.7, this.unit))
          // The top row celebrates below its towers, clear of the header.
          const y = row[0][1] < fieldOf(g.save).top + 90 ? row[0][1] + 60 + line : row[0][1] - 30
          this.float(x, y - line, f.name, '#ffffff', 26, true, 1.7)
          this.float(x, y, `×${+f.power.toFixed(2)}`, '#ffd23f', 34, true, 1.7)
          this.bump(3 + f.power)
          break
        }
        case 'cast':
          if (f.id === 'frost') {
            this.flash = 0.5
            this.flashColor = '#bdeeff'
            for (const e of g.enemies) {
              this.burst(e.x, e.y, 8, '#d8f6ff', 120, 3, 0.7, true, 60)
              this.rings.push({ x: e.x, y: e.y, r: 40, color: '#9fe6ff', life: 0.5, max: 0.5 })
            }
          } else if (f.id === 'fury')
            for (const t of g.save.towers) {
              if (rowOf(t.slot) !== f.row) continue
              const [x, y] = SLOTS[t.slot]
              this.burst(x, y, 14, '#ff8a3c', 190, 4, 0.7, true, -60)
              this.rings.push({ x, y, r: 60, color: '#ff8a3c', life: 0.5, max: 0.5 })
            }
          else if (f.id === 'raise') for (const a of g.allies) this.burst(a.x, a.y, 10, '#7dffb0', 130, 4, 0.8, true, -90)
          this.bump(4)
          break
        case 'power': {
          const color = f.id === 'ward' ? '#ffe08a' : f.id === 'hush' ? '#a78bfa' : '#ff5a4a'
          this.rings.push({ x: f.x, y: f.y, r: 130, color, life: 0.5, max: 0.5 })
          this.burst(f.x, f.y, 26, color, 240, 4, 0.7, true)
          this.bump(7)
          break
        }
        case 'fuse': {
          const [from, to] = [SLOTS[f.from], SLOTS[f.slot]]
          this.rays.push({ pts: [from, to], color: '#e07bff', life: 0.45, jag: true })
          this.burst(...to, 40, '#e07bff', 260, 5, 0.9, true)
          this.rings.push({ x: to[0], y: to[1], r: 120, color: '#ffffff', life: 0.6, max: 0.6 })
          const half = Math.max(150, f.name.length * 11)
          this.float(Math.max(half, Math.min(W - half, to[0])), to[1] + 62, f.name, '#ffd23f', 26, true, 1.8)
          this.flash = 0.4
          this.flashColor = '#f0d0ff'
          this.bump(7)
          break
        }
        case 'beam':
        case 'chain':
          this.rays.push({ pts: f.pts, color: EL_COLOR[f.el], life: f.k === 'beam' ? 0.13 : 0.2, jag: f.k === 'chain' })
          break
        case 'die':
          this.burst(f.x, f.y, f.boss ? 50 : 9, f.color, f.boss ? 260 : 120, f.boss ? 6 : 3.5, f.boss ? 1.1 : 0.5)
          this.burst(f.x, f.y, f.boss ? 30 : 2, '#ffd23f', 150, 2.6, 0.7, true)
          if (f.boss) {
            this.float(f.x, f.y - 40, `+${fmt(f.gold)} oro`, '#ffd23f', 20, true, 1.6)
            this.bump(9)
            this.flash = 0.35
            this.flashColor = '#ffe9b0'
          }
          break
        case 'text':
          this.float(f.x, f.y, f.text, f.color, 13, false, 1.2)
          break
        case 'build':
          this.burst(f.x, f.y, 14, '#e8dcc0', 110, 3, 0.5)
          this.rings.push({ x: f.x, y: f.y, r: 34, color: '#ffd23f', life: 0.35, max: 0.35 })
          break
        case 'leak':
          this.bump(4)
          this.burst(...fieldOf(g.save).roads[0].path.at(-1)!, 10, '#ff5a5a', 130, 3, 0.5)
          break
        case 'breach':
          this.bump(9)
          this.flash = 0.6
          this.flashColor = '#c0182a'
          break
        case 'prestige':
          this.flash = 1
          this.flashColor = '#d9b8ff'
          break
        case 'shot':
          this.kick[f.slot] = 1
          break
      }
    }
  }

  /** `dt` is real time: effects keep their pace at x3. `hint` is a plot the guide points at. */
  draw(g: Game, dt: number, view: View, hint?: number) {
    this.t += dt
    const { ctx: c, t } = this
    const s = g.save
    wear(s.skins.towers)
    const { cam, dpr } = this
    setDetail(cam.k * dpr)
    const m = getMods(g)
    const hurt = s.lives < maxLives(m) * 0.5
    const field = fieldOf(s)
    const scene: Scene = { act: actOf(s.wave), skin: s.skins.map, field, flags: s.storyFlags, hurt, night: isNight(s), down: brokenBridge(s) }
    const key = `${scene.act}|${scene.skin}|${field.map}|${field.slots.length}|${scene.flags}|${hurt}|${scene.night}|${scene.down}|${field.flow ? field.roads[0].path.join() : ''}|${field.blocks?.map((b) => `${b.level}:${b.cells}`).join('/')}`
    if (key !== this.bgKey) {
      this.bgKey = key
      this.bg.width = this.canvas.width + cam.overX * dpr
      this.bg.height = this.canvas.height + cam.overY * dpr
      const b = this.bg.getContext('2d')!
      b.setTransform(cam.k * dpr, 0, 0, cam.k * dpr, cam.x * dpr, cam.y * dpr)
      drawScene(b, scene, {
        x0: -cam.x / cam.k, y0: -cam.y / cam.k,
        x1: (this.bg.width / dpr - cam.x) / cam.k, y1: (this.bg.height / dpr - cam.y) / cam.k,
      })
    }
    this.shake = Math.max(0, this.shake - dt * 22)
    const ox = (Math.random() - 0.5) * this.shake
    const oy = (Math.random() - 0.5) * this.shake
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.drawImage(this.bg, -cam.panX * dpr, -cam.panY * dpr)
    if (this.shake) c.drawImage(this.bg, (ox - cam.panX) * dpr, (oy - cam.panY) * dpr)
    c.setTransform(cam.k * dpr, 0, 0, cam.k * dpr, (cam.x - cam.panX + ox) * dpr, (cam.y - cam.panY + oy) * dpr)
    c.lineCap = c.lineJoin = 'round'

    this.drawSelection(g, view, m)
    this.drawFormations(s, m, false)
    if (g.fury.left > 0) this.band(s, g.fury.row, '#ff6a2b', 0.6 + 0.2 * Math.sin(t * 14))
    if (g.hushed.left > 0) this.band(s, g.hushed.row, '#1b1030', 0.75)
    for (const e of g.enemies) {
      if (e.windup <= 0) continue
      // The ring closes as the power gets ready.
      const pulse = 0.6 + 0.4 * Math.sin(t * 16)
      if (e.row >= 0) this.band(s, e.row, '#a78bfa', pulse)
      c.strokeStyle = '#ff5a4a'
      c.lineWidth = 5
      c.globalAlpha = pulse
      c.beginPath()
      c.arc(e.x, e.y - 8, 34 + (e.windup / POWER_WINDUP) * 60, 0, TAU)
      c.stroke()
      c.globalAlpha = 1
    }
    if (view.casting && view.aim) this.drawAim(s, view.casting, view.aim, squad(s)[view.who])
    if (view.casting === 'hero') {
      c.strokeStyle = '#ffd23f'
      c.lineWidth = 3
      c.setLineDash([8, 8])
      c.beginPath()
      c.arc(g.heroes[view.who].x, g.heroes[view.who].y, HERO_AURA, 0, TAU)
      c.stroke()
      c.setLineDash([])
    }

    for (const f of g.embers) {
      const k = Math.min(1, f.left)
      glow(c, '#ff7a2a', f.x, f.y, EMBER_RADIUS * (0.8 + 0.1 * Math.sin(t * 12 + f.x)), 0.55 * k)
      if (Math.random() < dt * 5) this.burst(f.x, f.y, 1, '#ffb13c', 24, 4, 0.5, true, -110)
    }

    if (g.roots) {
      const { x, y, left } = g.roots
      c.globalAlpha = Math.min(1, left)
      c.fillStyle = '#1d5a2a66'
      c.beginPath()
      c.ellipse(x, y, ROOTS.radius, ROOTS.radius * 0.72, 0, 0, TAU)
      c.fill()
      for (let i = 0; i < 16; i++) {
        const [a, far] = [i * 2.4, ROOTS.radius * Math.sqrt((i + 0.5) / 16)]
        const [px, py] = [x + Math.cos(a) * far, y + Math.sin(a) * far * 0.72]
        const lean = Math.sin(t * 2 + i) * 5
        c.strokeStyle = i % 3 ? '#3f9a45' : '#7a5230'
        c.lineWidth = 5
        c.beginPath()
        c.moveTo(px - 13, py + 5)
        c.bezierCurveTo(px - 10, py - 20, px + 10 + lean, py - 22, px + 9 + lean, py - 4)
        c.stroke()
        c.fillStyle = '#8fe06a'
        for (const [lx, ly] of [[-9, -10], [6 + lean, -16]]) (c.beginPath(), c.ellipse(px + lx, py + ly, 6, 3.4, lx, 0, TAU), c.fill())
      }
      c.globalAlpha = 1
    }

    // Painter's order by foot position, so towers and enemies overlap correctly.
    const things: { y: number; draw: () => void }[] = []
    for (const tw of s.towers) {
      const [x, y] = SLOTS[tw.slot]
      this.kick[tw.slot] = Math.max(0, this.kick[tw.slot] - dt * 6)
      things.push({
        y,
        draw: () => {
          c.save()
          c.translate(x, y)
          const look = [tw.type, tw.level, tw.branch, g.aim[tw.slot], t + tw.slot, this.kick[tw.slot]] as const
          if (s.towers.length > 12) drawBoardTower(c, tw.slot, ...look)
          else {
            c.scale(TOWER_SCALE, TOWER_SCALE)
            drawTower(c, ...look)
          }
          c.restore()
        },
      })
    }
    for (const e of g.enemies) {
      const [ax] = pointAt(field, e.dist, e.road)
      const [bx] = pointAt(field, Math.min(field.len, e.dist + 12), e.road)
      things.push({ y: e.y, draw: () => drawEnemy(c, e, t, bx < ax ? -1 : 1) })
      if (e.burnT > 0 && Math.random() < dt * 6) this.burst(e.x, e.y - 8, 1, '#ff8a3c', 20, 3, 0.4, true, -90)
      if (e.bleedT > 0 && Math.random() < dt * 5) this.burst(e.x, e.y, 1, '#c0243a', 25, 2, 0.4)
    }
    for (const a of g.allies) {
      const [bx] = pointAt(field, a.dist - 12, a.road)
      things.push({ y: a.y, draw: () => {
        glow(c, '#5dffa8', a.x, a.y - 6, 30, 0.8)
        c.strokeStyle = '#7dffb0'
        c.lineWidth = 3
        c.beginPath()
        c.ellipse(a.x, a.y + 6, 15, 7, 0, 0, TAU)
        c.stroke()
        c.globalAlpha = 0.8
        drawEnemy(c, a, t, bx < a.x - a.lane ? -1 : 1)
        c.globalAlpha = 1
      } })
    }
    for (const [i, id] of squad(s).entries()) {
      const h = g.heroes[i]
      things.push({ y: h.y, draw: () => drawHero(c, id, h, t, Math.max(0, 1 - (1 / HEROES[id].attack.rate - h.cool) * 5)) })
    }
    things.sort((a, b) => a.y - b.y).forEach((x) => x.draw())
    this.drawFormations(s, m, true)
    if (hint !== undefined && view.selected === null) {
      const [x, y] = SLOTS[hint]
      const top = y - 78 + Math.sin(t * 6) * 6
      c.fillStyle = '#ffd23f'
      c.strokeStyle = '#4a2500'
      c.lineWidth = 3
      c.beginPath()
      c.moveTo(x - 15, top - 16)
      c.lineTo(x + 15, top - 16)
      c.lineTo(x, top + 6)
      c.closePath()
      c.stroke()
      c.fill()
    }
    if (g.hushed.left > 0) {
      const [a, b, y] = this.span(s, g.hushed.row)
      if (a <= b) this.text(`Apagada ${Math.ceil(g.hushed.left)} s`, (a + b) / 2, y - 6, '#d6c8ff', 15)
    }

    for (const p of g.shots) {
      const k = p.t / p.dur
      const lob = p.atk.kind === 'lob'
      const sky = p.from === 'meteor'
      // The cliffs' own: straight down, and big enough to see it coming.
      const rock = p.from === 'catapult' && !!p.strike
      const h = rock ? 0 : sky ? (1 - k) * 380 : lob ? Math.sin(k * Math.PI) * 55 : 0
      const x = sky ? p.tx - (1 - k) * 130 : p.x
      const y = (sky ? p.ty : p.y) - h
      const angle = sky ? 1.24 : lob ? Math.atan2(p.ty - p.sy - Math.cos(k * Math.PI) * 170, p.tx - p.sx) : Math.atan2(p.ty - p.sy, p.tx - p.sx)
      if (lob) {
        const falls = sky || rock
        c.fillStyle = rock ? '#0006' : '#0003'
        c.beginPath()
        c.ellipse(falls ? p.tx : p.x, falls ? p.ty : p.y + 12, falls ? 4 + k * 14 : 6, falls ? 2 + k * 6 : 3, 0, 0, TAU)
        c.fill()
      }
      if ((p.from === 'archer' || p.from === 'flame') && p.atk.splash) {
        for (const [dx, dy] of [[0, 0], [-16, 7], [14, -9], [-9, -13], [18, 10]]) {
          c.save()
          c.translate(x + dx, y + dy)
          drawProjectile(c, p.from, p.atk.element, angle, k)
          c.restore()
        }
        continue
      }
      c.save()
      c.translate(x, y)
      if (rock) c.scale(3.2, 3.2)
      drawProjectile(c, p.from, p.atk.element, angle, k)
      c.restore()
      if (sky || p.atk.element !== 'phys') this.burst(x, y, 1, EL_COLOR[p.atk.element], 18, sky ? 5 : 2.4, 0.3, true, -30)
    }

    this.drawEffects(c, dt)

    for (const item of g.golden) {
      glow(c, '#ffd23f', item.x, item.y, 46 + Math.sin(t * 6) * 6, 0.8)
      c.save()
      c.translate(item.x, item.y + Math.sin(t * 4) * 3)
      if (item.kind === 'chest') {
        c.fillStyle = '#7c5230'
        c.fillRect(-17, -8, 34, 20)
        c.fillStyle = '#94643c'
        c.beginPath()
        c.roundRect(-18, -18, 36, 13, [9, 9, 0, 0])
        c.fill()
        c.fillStyle = '#ffd23f'
        c.fillRect(-18, -7, 36, 3)
        c.fillRect(-4, -11, 8, 11)
      } else {
        c.rotate(t * 2)
        c.fillStyle = '#ffd23f'
        c.beginPath()
        for (let i = 0; i < 10; i++) c.lineTo(Math.cos((i * Math.PI) / 5) * (i % 2 ? 7 : 16), Math.sin((i * Math.PI) / 5) * (i % 2 ? 7 : 16))
        c.fill()
        this.burst(item.x, item.y, 1, '#ffd23f', 30, 3, 0.5, true, 40)
      }
      c.restore()
    }

    if (s.prestige > 0)
      for (let i = 0; i < Math.min(12, 4 + s.prestige * 2); i++) {
        const x = (i * 197 + t * 9) % W
        glow(c, i % 2 ? '#8fd8ff' : '#d48bff', x, H - ((t * 14 + i * 83) % H), 5 + (i % 3) * 2, 0.7)
      }

    // Screen-wide tints.
    const [w, h] = [this.canvas.width, this.canvas.height]
    c.setTransform(1, 0, 0, 1, 0, 0)
    // More map this way.
    for (const [more, y, dir] of [[cam.panY, this.edges[0], -1], [this.hidden - cam.panY, this.edges[1], 1]]) {
      if (more < 12) continue
      const at = (y + dir * Math.sin(t * 4) * 3) * dpr
      c.lineWidth = 4 * dpr
      c.strokeStyle = '#ffffffcc'
      c.beginPath()
      c.moveTo(w / 2 - 11 * dpr, at - dir * 7 * dpr)
      c.lineTo(w / 2, at)
      c.lineTo(w / 2 + 11 * dpr, at - dir * 7 * dpr)
      c.stroke()
    }
    if (hurt) {
      const v = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.4, w / 2, h / 2, Math.hypot(w, h) / 2)
      v.addColorStop(0, '#c0182a00')
      v.addColorStop(1, '#c0182a')
      c.globalAlpha = 0.4 + 0.12 * Math.sin(t * 3)
      c.fillStyle = v
      c.fillRect(0, 0, w, h)
      c.globalAlpha = 1
    }
    if (this.flash > 0) {
      this.flash -= dt * 1.4
      c.globalAlpha = Math.max(0, Math.min(this.calm.matches ? 0.25 : 0.8, this.flash))
      c.fillStyle = this.flashColor
      c.fillRect(0, 0, w, h)
      c.globalAlpha = 1
    }
  }

  /** A lit band under every row that scores; in a second pass, over the towers, its multiplier. */
  private drawFormations(s: Game['save'], m: ReturnType<typeof getMods>, labels: boolean) {
    for (const [row, f] of m.rows.entries()) {
      if (!f.name) continue
      const [a, b, y] = this.span(s, row)
      if (labels) this.text(`${f.name} ×${+f.power.toFixed(2)}`, (a + b) / 2, y + 30, '#ffe58a', 10)
      else this.band(s, row, '#ffd23f', 0.32 + 0.06 * Math.sin(this.t * 3 + row))
    }
  }
  /** First and last x, and y, of the towers in a row. */
  private span(s: Game['save'], row: number) {
    const spots = s.towers.filter((x) => rowOf(x.slot) === row).map((x) => SLOTS[x.slot])
    const xs = spots.map((p) => p[0])
    return [Math.min(...xs), Math.max(...xs), spots[0]?.[1] ?? 0]
  }
  private band(s: Game['save'], row: number, color: string, alpha: number) {
    const c = this.ctx
    const [a, b, y] = this.span(s, row)
    if (a > b) return
    c.strokeStyle = color
    c.globalAlpha = alpha
    c.lineWidth = 30
    c.beginPath()
    c.moveTo(a - 8, y + 4)
    c.lineTo(b + 8, y + 4)
    c.stroke()
    c.globalAlpha = 1
  }
  private drawAim(s: Game['save'], id: SpellId | 'hero', [x, y]: [number, number], who: HeroId | undefined) {
    if (id === 'fury') return this.band(s, rowNear(s, x, y), '#ff8a3c', 0.75)
    const c = this.ctx
    const hero = id === 'hero' && who
    c.fillStyle = hero ? '#ffd23f30' : '#ff5a2a40'
    c.strokeStyle = '#ffb13c'
    c.lineWidth = 3
    c.beginPath()
    c.arc(x, y, hero ? HEROES[hero].attack.range : id === 'roots' ? ROOTS.radius : METEOR_RADIUS, 0, TAU)
    c.fill()
    c.stroke()
  }

  /** Where they would walk with something new in the way. */
  private drawWay({ flow, roads: [{ path }] }: Field) {
    if (!flow || flow.shut) return
    const { ctx: c, t } = this
    c.strokeStyle = '#ffd23f'
    c.lineWidth = 6
    c.setLineDash([2, 16])
    c.lineDashOffset = -t * 40
    c.beginPath()
    for (const p of path) c.lineTo(...p)
    c.stroke()
    c.setLineDash([])
  }
  private drawSelection(g: Game, view: View, m: ReturnType<typeof getMods>) {
    const { ctx: c, t } = this
    const at = view.wall && (view.selected ?? view.hover)
    if (view.wall && at !== null) {
      const { cells, no } = spotFor(g.save, view.wall.piece, view.wall.turns, at)
      c.globalAlpha = 0.75
      drawBlock(c, cells.map((i) => SLOTS[i]), 1, no ? '#d9483c' : undefined)
      c.globalAlpha = 1
      if (!no) this.drawWay(withWalls(g.save, cells))
      return
    }
    for (const i of fieldOf(g.save).slots) {
      const [x, y] = SLOTS[i]
      const free = !towerAt(g.save, i)
      const on = i === view.selected || i === view.hover
      const invite = free && (view.placing || view.wall || !g.save.towers.length)
      if (!on && !invite) continue
      c.strokeStyle = on ? '#ffd23f' : '#ffffff99'
      c.lineWidth = on ? 3 : 2
      c.globalAlpha = on ? 1 : 0.5 + 0.3 * Math.sin(t * 4 + i)
      c.beginPath()
      c.ellipse(x, y + 3, 32, 15, 0, 0, TAU)
      c.stroke()
      c.globalAlpha = 1
      const tower = towerAt(g.save, i) ?? (view.placing && on ? { type: view.placing, slot: i, level: 1, branch: null, spent: 0 } : null)
      // Where they would walk if a tower went here.
      const after = on && free && withWall(g.save, i)
      if (after) this.drawWay(after)
      if (after && after.flow?.shut) {
        c.strokeStyle = '#ff5a4a'
        c.lineWidth = 6
        c.beginPath()
        c.ellipse(x, y + 3, 40, 21, 0, 0, TAU)
        c.stroke()
      }
      if (!on || !tower) continue
      c.fillStyle = '#ffd23f14'
      c.strokeStyle = '#ffd23f88'
      c.lineWidth = 1.5
      c.beginPath()
      c.arc(x, y, towerStats(tower, m).range, 0, TAU)
      c.fill()
      c.stroke()
      if (free) {
        c.save()
        c.globalAlpha = 0.6
        c.translate(x, y)
        c.scale(TOWER_SCALE, TOWER_SCALE)
        drawTower(c, tower.type, 1, null, -0.5, t)
        c.restore()
      }
    }
  }

  private drawEffects(c: CanvasRenderingContext2D, dt: number) {
    this.rings = this.rings.filter((r) => (r.life -= dt) > 0)
    for (const r of this.rings) {
      const k = 1 - r.life / r.max
      c.globalAlpha = 1 - k
      c.strokeStyle = r.color
      c.lineWidth = 5 * (1 - k) + 1
      c.beginPath()
      c.ellipse(r.x, r.y, r.r * (0.3 + 0.7 * k), r.r * (0.3 + 0.7 * k) * 0.75, 0, 0, TAU)
      c.stroke()
    }
    c.globalAlpha = 1
    this.rays = this.rays.filter((r) => (r.life -= dt) > 0)
    c.globalCompositeOperation = 'lighter'
    for (const r of this.rays) {
      c.beginPath()
      c.moveTo(...r.pts[0])
      for (let i = 1; i < r.pts.length; i++) {
        const [ax, ay] = r.pts[i - 1]
        const [bx, by] = r.pts[i]
        if (r.jag) for (let k = 0.25; k < 1; k += 0.25) c.lineTo(ax + (bx - ax) * k + (Math.random() - 0.5) * 16, ay + (by - ay) * k + (Math.random() - 0.5) * 16)
        c.lineTo(bx, by)
      }
      c.globalAlpha = Math.min(1, r.life * 9)
      c.strokeStyle = r.color + '55'
      c.lineWidth = 9
      c.stroke()
      c.strokeStyle = '#fff'
      c.lineWidth = 2
      c.stroke()
    }
    c.globalCompositeOperation = 'source-over'
    c.globalAlpha = 1

    this.particles = this.particles.filter((p) => (p.life -= dt) > 0)
    for (const p of this.particles) {
      p.vy += p.g * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      const k = p.life / p.max
      if (p.lit) glow(c, p.color, p.x, p.y, p.r * 2.6 * k + 1, k)
      else {
        c.globalAlpha = k
        c.fillStyle = p.color
        c.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r)
      }
    }
    c.globalAlpha = 1

    this.floats = this.floats.filter((f) => (f.life -= dt) > 0)
    for (const f of this.floats) {
      const age = f.max - f.life
      f.x += f.vx * dt
      // Crits pop oversized, then settle with a damped bounce.
      const pop = f.crit ? 1 + Math.exp(-age * 9) * Math.cos(age * 24) * 0.9 : 1
      c.globalAlpha = Math.min(1, f.life * 3)
      this.text(f.text, f.x, f.y - age * 34, f.color, f.size, pop)
    }
    c.globalAlpha = 1
  }

  private text(text: string, x: number, y: number, color: string, size: number, pop = 1) {
    // Bigger on a phone, so it stays readable.
    drawLabel(this.ctx, text, x, y, color, size * Math.max(1, Math.min(1.7, this.unit)), pop)
  }
}
