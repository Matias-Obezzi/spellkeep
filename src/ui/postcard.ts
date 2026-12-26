import { TOWER_SCALE, drawScene, drawTower, enemyIcon, wear } from '../game/art.ts'
import { CARDS, type CardId, type Rarity } from '../game/cards.ts'
import { H, SLOTS, TOWERS, W, actOf, fieldOf, type TowerId } from '../game/content.ts'
import type { Shot } from '../game/sim.ts'
import { PATHS, type IconName } from './Icon.tsx'

export interface PostcardText {
  title: string
  line: string
  figures: [string, string][]
}
const [PW, PH] = [1080, 1440]
/** Where the battlefield goes, between the headline and the deck. */
const [TOP, BOTTOM] = [235, 1105]
/** The same colors as TINT, in Cards.tsx. */
const INK: Record<Rarity, [string, string]> = {
  common: ['#5aa2ff', '#3044c8'], rare: ['#ff6fb1', '#8a2be2'], legend: ['#ffe14d', '#ff5a1f'], curse: ['#86c06a', '#131b18'], evolved: ['#4fd8d0', '#1c5fae'],
}

/** The end of a run as a picture to send: the defense where it stood, the deck and the mark. */
export async function postcard(shot: Shot, { title, line, figures }: PostcardText): Promise<Blob> {
  await document.fonts.load('80px "Lilita One"')
  const cv = document.createElement('canvas')
  cv.width = PW
  cv.height = PH
  const c = cv.getContext('2d')!
  const field = fieldOf(shot)
  const k = Math.min(PW / (W + 30), (BOTTOM - TOP) / (H - field.top))
  const [x0, y0] = [(PW - W * k) / 2, TOP + (BOTTOM - TOP - (H - field.top) * k) / 2 - field.top * k]
  wear(shot.skins.towers)
  c.save()
  c.translate(x0, y0)
  c.scale(k, k)
  drawScene(c, { act: actOf(shot.wave), skin: shot.skins.map, field, flags: shot.storyFlags, hurt: false }, { x0: -x0 / k, y0: -y0 / k, x1: (PW - x0) / k, y1: (PH - y0) / k })
  c.lineCap = c.lineJoin = 'round'
  for (const t of [...shot.towers].sort((a, b) => SLOTS[a.slot][1] - SLOTS[b.slot][1])) {
    c.save()
    c.translate(...SLOTS[t.slot])
    c.scale(TOWER_SCALE, TOWER_SCALE)
    drawTower(c, t.type, t.level, t.branch, -0.5, 0.6)
    c.restore()
  }
  c.restore()

  const shade = (from: number, to: number, y: number, h: number) => {
    const g = c.createLinearGradient(0, from, 0, to)
    g.addColorStop(0, '#0d0a2cf2')
    g.addColorStop(0.62, '#0d0a2ccc')
    g.addColorStop(1, '#0d0a2c00')
    c.fillStyle = g
    c.fillRect(0, y, PW, h)
  }
  shade(0, 300, 0, 300)
  shade(PH, 1030, 1030, PH - 1030)
  /** Shrinks to fit: names can be long. */
  const write = (text: string, x: number, y: number, size: number, color: string, room = PW - 80, font = '"Lilita One"') => {
    c.textAlign = 'center'
    c.font = `800 ${size}px ${font}, sans-serif`
    c.font = `800 ${Math.min(size, (size * room) / c.measureText(text).width)}px ${font}, sans-serif`
    c.lineWidth = size * 0.16
    c.strokeStyle = '#0d0a2c'
    c.strokeText(text, x, y)
    c.fillStyle = color
    c.fillText(text, x, y)
  }
  const plain = '"Nunito Variable"'
  write('SPELLKEEP', PW / 2, 62, 42, '#ffd23f')
  write(title, PW / 2, 158, 98, '#ffffff')
  write(line, PW / 2, 212, 36, '#d9d4ff', PW - 80, plain)

  const n = shot.deck.length
  const w = Math.min(92, (PW - 60) / Math.max(1, n) - 10)
  for (const [i, id] of shot.deck.entries()) await card(c, id, PW / 2 + (i - (n - 1) / 2) * (w + 10), 1172, w)
  for (const [i, [name, value]] of figures.entries()) {
    const x = (PW / figures.length) * (i + 0.5)
    write(value, x, 1318, 62, '#ffd23f', PW / figures.length - 30)
    write(name, x, 1356, 30, '#d9d4ff', PW / figures.length - 30, plain)
  }
  write(location.host + location.pathname.replace(/\/$/, ''), PW / 2, 1414, 30, '#ffffff', PW - 80, plain)
  return new Promise((done, fail) => cv.toBlob((b) => (b ? done(b) : fail(new Error('no image'))), 'image/jpeg', 0.92))
}

async function card(c: CanvasRenderingContext2D, id: CardId, x: number, y: number, w: number) {
  const { face, rarity } = CARDS[id]
  const h = w * 1.33
  c.save()
  c.translate(x, y)
  const g = c.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2)
  INK[rarity].forEach((color, i) => g.addColorStop(i, color))
  c.fillStyle = g
  c.strokeStyle = '#ffffffb0'
  c.lineWidth = 3
  c.beginPath()
  c.roundRect(-w / 2, -h / 2, w, h, w * 0.14)
  c.fill()
  c.stroke()
  if (face === 'boss') {
    const img = new Image()
    img.src = enemyIcon('boss', 10)
    await img.decode()
    c.drawImage(img, -w * 0.48, -w * 0.48, w * 0.96, w * 0.96)
  } else if (face in TOWERS) {
    c.translate(0, w * 0.26)
    c.scale(w / 72, w / 72)
    drawTower(c, face as TowerId, 1, null, -0.5, 0.6)
  } else {
    c.scale(w / 34, w / 34)
    c.translate(-12, -12)
    c.fillStyle = '#ffffff'
    c.fill(new Path2D(PATHS[face as IconName]), 'evenodd')
  }
  c.restore()
}
