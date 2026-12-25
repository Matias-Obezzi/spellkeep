import { EL_COLOR, drawEnemy, drawProjectile, drawScene, drawTower, glow, type Scene } from './art.ts'
import { H, PATH_LEN, SLOTS, W, actOf, bossName, pointAt, type TowerId } from './content.ts'
import { fmt } from './format.ts'
import { getMods, maxLives, towerAt, towerStats, type Fx, type Game } from './sim.ts'

interface Particle { x: number; y: number; vx: number; vy: number; g: number; r: number; life: number; max: number; color: string; lit: boolean }
interface Float { x: number; y: number; vx: number; text: string; color: string; size: number; life: number; max: number; crit: boolean }
interface Ray { pts: [number, number][]; color: string; life: number; jag: boolean }
interface Ring { x: number; y: number; r: number; color: string; life: number; max: number }

export interface View {
  selected: number | null
  placing: TowerId | null
  hover: number | null
}
const TAU = Math.PI * 2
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

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d', { alpha: false })!
  }

  /** Matches the backing store to the displayed size, capped at 2x density. */
  resize() {
    const w = Math.max(1, Math.round(this.canvas.clientWidth * Math.min(2, devicePixelRatio)))
    if (this.canvas.width !== w) {
      this.canvas.width = w
      this.canvas.height = Math.round((w * H) / W)
      this.bgKey = ''
    }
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
    if (!this.calm.matches) this.shake = Math.min(9, Math.max(this.shake, v))
  }

  consume(fx: Fx[]) {
    for (const f of fx) {
      switch (f.k) {
        case 'hit':
          if (f.crit) this.float(f.x, f.y, fmt(f.dmg) + '!', '#ffdf5a', 17, true, 0.95)
          else if (this.floats.length < 28) this.float(f.x, f.y, fmt(f.dmg), EL_COLOR[f.el], 11)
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
          break
        case 'beam':
        case 'chain':
          this.rays.push({ pts: f.pts, color: EL_COLOR[f.el], life: f.k === 'beam' ? 0.13 : 0.2, jag: f.k === 'chain' })
          break
        case 'die':
          this.burst(f.x, f.y, f.boss ? 50 : 9, f.color, f.boss ? 260 : 120, f.boss ? 6 : 3.5, f.boss ? 1.1 : 0.5)
          this.burst(f.x, f.y, f.boss ? 30 : 2, '#ffd76a', 150, 2.6, 0.7, true)
          if (f.boss) {
            this.float(f.x, f.y - 40, `+${fmt(f.gold)} oro`, '#ffd76a', 20, true, 1.6)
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
          this.rings.push({ x: f.x, y: f.y, r: 34, color: '#ffd76a', life: 0.35, max: 0.35 })
          break
        case 'leak':
          this.bump(4)
          this.burst(870, 270, 10, '#ff5a5a', 130, 3, 0.5)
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

  /** `dt` is real time: effects keep their pace at x3. */
  draw(g: Game, dt: number, view: View) {
    this.t += dt
    const { ctx: c, t } = this
    const s = g.save
    const scale = this.canvas.width / W
    const m = getMods(g)
    const hurt = s.lives < maxLives(m) * 0.5
    const scene: Scene = { act: actOf(s.wave), flags: s.storyFlags, hurt }
    const key = `${scene.act}|${scene.flags}|${hurt}|${this.canvas.width}`
    if (key !== this.bgKey) {
      this.bgKey = key
      this.bg.width = this.canvas.width
      this.bg.height = this.canvas.height
      const b = this.bg.getContext('2d')!
      b.scale(scale, scale)
      drawScene(b, scene)
    }
    this.shake = Math.max(0, this.shake - dt * 22)
    const ox = (Math.random() - 0.5) * this.shake
    const oy = (Math.random() - 0.5) * this.shake
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.drawImage(this.bg, 0, 0)
    c.setTransform(scale, 0, 0, scale, ox * scale, oy * scale)
    if (this.shake) c.drawImage(this.bg, 0, 0, W, H)
    c.lineCap = c.lineJoin = 'round'

    this.drawSelection(g, view, m)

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
          drawTower(c, tw.type, tw.level, tw.branch, g.aim[tw.slot], t + tw.slot, this.kick[tw.slot])
          c.restore()
        },
      })
    }
    for (const e of g.enemies) {
      const [ax] = pointAt(e.dist)
      const [bx] = pointAt(Math.min(PATH_LEN, e.dist + 12))
      things.push({ y: e.y, draw: () => drawEnemy(c, e, t, bx < ax ? -1 : 1) })
      if (e.burnT > 0 && Math.random() < dt * 6) this.burst(e.x, e.y - 8, 1, '#ff8a3c', 20, 3, 0.4, true, -90)
      if (e.bleedT > 0 && Math.random() < dt * 5) this.burst(e.x, e.y, 1, '#c0243a', 25, 2, 0.4)
    }
    things.sort((a, b) => a.y - b.y).forEach((x) => x.draw())

    for (const p of g.shots) {
      const k = p.t / p.dur
      const lob = p.atk.kind === 'lob'
      const sky = p.from === 'meteor'
      const h = sky ? (1 - k) * 380 : lob ? Math.sin(k * Math.PI) * 55 : 0
      const x = sky ? p.tx - (1 - k) * 130 : p.x
      const y = (sky ? p.ty : p.y) - h
      const angle = sky ? 1.24 : lob ? Math.atan2(p.ty - p.sy - Math.cos(k * Math.PI) * 170, p.tx - p.sx) : Math.atan2(p.ty - p.sy, p.tx - p.sx)
      if (lob) {
        c.fillStyle = '#0003'
        c.beginPath()
        c.ellipse(sky ? p.tx : p.x, sky ? p.ty : p.y + 12, sky ? 4 + k * 14 : 6, sky ? 2 + k * 6 : 3, 0, 0, TAU)
        c.fill()
      }
      if (p.from === 'archer' && p.atk.splash) {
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
      drawProjectile(c, p.from, p.atk.element, angle, k)
      c.restore()
      if (sky || p.atk.element !== 'phys') this.burst(x, y, 1, EL_COLOR[p.atk.element], 18, sky ? 5 : 2.4, 0.3, true, -30)
    }

    this.drawEffects(c, dt)

    for (const item of g.golden) {
      glow(c, '#ffd76a', item.x, item.y, 46 + Math.sin(t * 6) * 6, 0.8)
      c.save()
      c.translate(item.x, item.y + Math.sin(t * 4) * 3)
      if (item.kind === 'chest') {
        c.fillStyle = '#7c5230'
        c.fillRect(-17, -8, 34, 20)
        c.fillStyle = '#94643c'
        c.beginPath()
        c.roundRect(-18, -18, 36, 13, [9, 9, 0, 0])
        c.fill()
        c.fillStyle = '#ffd76a'
        c.fillRect(-18, -7, 36, 3)
        c.fillRect(-4, -11, 8, 11)
      } else {
        c.rotate(t * 2)
        c.fillStyle = '#ffd76a'
        c.beginPath()
        for (let i = 0; i < 10; i++) c.lineTo(Math.cos((i * Math.PI) / 5) * (i % 2 ? 7 : 16), Math.sin((i * Math.PI) / 5) * (i % 2 ? 7 : 16))
        c.fill()
        this.burst(item.x, item.y, 1, '#ffd76a', 30, 3, 0.5, true, 40)
      }
      c.restore()
    }

    if (s.prestige > 0)
      for (let i = 0; i < Math.min(12, 4 + s.prestige * 2); i++) {
        const x = (i * 197 + t * 9) % W
        glow(c, i % 2 ? '#8fd8ff' : '#d48bff', x, H - ((t * 14 + i * 83) % H), 5 + (i % 3) * 2, 0.7)
      }

    const boss = g.enemies.find((e) => e.type === 'boss')
    if (boss) {
      c.fillStyle = '#0b0a10cc'
      c.fillRect(W / 2 - 202, 16, 404, 20)
      c.fillStyle = boss.hp < boss.maxHp * 0.3 ? '#ff5a3c' : '#c0243a'
      c.fillRect(W / 2 - 200, 18, 400 * Math.max(0, boss.hp / boss.maxHp), 16)
      this.text(bossName(boss.wave), W / 2, 31, '#fff3d6', 14)
    }
    if (hurt) {
      const v = c.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.62)
      v.addColorStop(0, '#c0182a00')
      v.addColorStop(1, '#c0182a')
      c.globalAlpha = 0.3 + 0.1 * Math.sin(t * 3)
      c.fillStyle = v
      c.fillRect(0, 0, W, H)
      c.globalAlpha = 1
    }
    if (this.flash > 0) {
      this.flash -= dt * 1.4
      c.globalAlpha = Math.max(0, Math.min(this.calm.matches ? 0.25 : 0.8, this.flash))
      c.fillStyle = this.flashColor
      c.fillRect(-20, -20, W + 40, H + 40)
      c.globalAlpha = 1
    }
  }

  private drawSelection(g: Game, view: View, m: ReturnType<typeof getMods>) {
    const { ctx: c, t } = this
    for (const [i, [x, y]] of SLOTS.entries()) {
      const free = !towerAt(g.save, i)
      const on = i === view.selected || i === view.hover
      const invite = free && (view.placing || !g.save.towers.length)
      if (!on && !invite) continue
      c.strokeStyle = on ? '#ffd76a' : '#ffffff99'
      c.lineWidth = on ? 3 : 2
      c.globalAlpha = on ? 1 : 0.5 + 0.3 * Math.sin(t * 4 + i)
      c.beginPath()
      c.ellipse(x, y + 2, 24, 12, 0, 0, TAU)
      c.stroke()
      c.globalAlpha = 1
      const tower = towerAt(g.save, i) ?? (view.placing && on ? { type: view.placing, slot: i, level: 1, branch: null, spent: 0 } : null)
      if (!on || !tower) continue
      c.fillStyle = '#ffd76a14'
      c.strokeStyle = '#ffd76a88'
      c.lineWidth = 1.5
      c.beginPath()
      c.arc(x, y, towerStats(tower, m).range, 0, TAU)
      c.fill()
      c.stroke()
      if (free) {
        c.save()
        c.globalAlpha = 0.6
        c.translate(x, y)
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
      this.text(f.text, f.x, f.y - age * 34, f.color, f.size * pop)
    }
    c.globalAlpha = 1
  }

  private text(text: string, x: number, y: number, color: string, size: number) {
    const c = this.ctx
    c.font = `800 ${size}px 'Alegreya Sans', sans-serif`
    c.textAlign = 'center'
    c.lineWidth = Math.max(2.5, size / 5)
    c.strokeStyle = '#140d0acc'
    c.strokeText(text, x, y)
    c.fillStyle = color
    c.fillText(text, x, y)
  }
}
