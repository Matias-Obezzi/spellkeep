/*
 * The score, composed on the fly: the act picks the chords and the battle adds layers.
 * Nothing to download, and it never loops the same way twice.
 */
export interface Mood {
  act: number
  /** 0 calm, 1 battle, 2 boss. */
  level: 0 | 1 | 2
}

/** One chord per bar, as MIDI notes from bass to top. */
const TUNES: Record<number, { bpm: number; chords: number[][] }> = {
  1: { bpm: 84, chords: [[50, 57, 62, 65], [48, 55, 60, 64], [46, 53, 58, 62], [45, 52, 57, 61]] },
  2: { bpm: 90, chords: [[45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59], [40, 47, 52, 56]] },
  3: { bpm: 94, chords: [[40, 47, 52, 55], [43, 50, 55, 59], [45, 52, 57, 61], [48, 55, 60, 64]] },
}
const STEPS = 8
const ARPEGGIO = [0, 2, 3, 2, 1, 2, 3, 2]
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12)
export const stepTime = ({ act, level }: Mood) => 30 / (TUNES[act].bpm * (level === 2 ? 1.25 : 1))

function voice(ctx: BaseAudioContext, out: AudioNode, type: OscillatorType, freq: number, at: number, attack: number, dur: number, vol: number, cutoff = 0) {
  const o = ctx.createOscillator()
  o.type = type
  o.frequency.value = freq
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, at)
  g.gain.linearRampToValueAtTime(vol, at + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  if (cutoff) {
    const f = ctx.createBiquadFilter()
    f.frequency.value = cutoff
    o.connect(f).connect(g)
  } else o.connect(g)
  g.connect(out)
  o.start(at)
  o.stop(at + dur)
  return o
}

let tune = 2
/** Writes eighth note number `n` at time `at`. */
export function playStep(ctx: BaseAudioContext, out: AudioNode, mood: Mood, n: number, at: number) {
  const { chords } = TUNES[mood.act]
  const i = n % STEPS
  const chord = chords[Math.floor(n / STEPS) % chords.length]
  const beat = stepTime(mood)
  if (i === 0) for (const note of chord.slice(1)) for (const off of [-3, 3]) voice(ctx, out, 'triangle', hz(note) * 2 ** (off / 1200), at, beat * 2, beat * STEPS * 1.15, 0.05)
  if (mood.level === 0) {
    // A lonely tune that wanders by neighbouring notes of the chord.
    if (i % 3 === 0 && Math.random() < 0.6) {
      tune = Math.max(0, Math.min(7, tune + Math.floor(Math.random() * 3) - 1))
      voice(ctx, out, 'sine', hz(chord[tune % 4] + 12 * (1 + Math.floor(tune / 4))), at, 0.01, beat * 5, 0.13)
    }
    if (i === 0) voice(ctx, out, 'triangle', hz(chord[0]), at, 0.02, beat * 6, 0.14)
    return
  }
  voice(ctx, out, 'triangle', hz(chord[ARPEGGIO[i]] + 12), at, 0.005, beat * 2.2, i % 4 ? 0.09 : 0.14)
  if (mood.level === 1) {
    if (i % 4 === 0) voice(ctx, out, 'triangle', hz(chord[0]), at, 0.01, beat * 3.6, 0.22)
    if (i === 6 && Math.random() < 0.5) voice(ctx, out, 'sine', hz(chord[3] + 12), at, 0.01, beat * 4, 0.1)
    return
  }
  voice(ctx, out, 'sawtooth', hz(chord[0] + (i === 7 ? 1 : 0)), at, 0.005, beat * 0.95, 0.2, 700)
  if (i % 4 === 0) voice(ctx, out, 'sine', 120, at, 0.004, 0.22, 0.5).frequency.exponentialRampToValueAtTime(42, at + 0.16)
  if (i % 8 === 4) voice(ctx, out, 'square', 190, at, 0.002, 0.09, 0.06, 900)
}

/** Keeps a little music written ahead of the clock. `mood` returns null for silence. */
export function startMusic(ctx: AudioContext, out: AudioNode, mood: () => Mood | null) {
  let at = 0
  let n = 0
  setInterval(() => {
    const m = document.hidden ? null : mood()
    if (!m) return
    at = Math.max(at, ctx.currentTime + 0.05)
    while (at < ctx.currentTime + 0.4) {
      playStep(ctx, out, m, n++, at)
      at += stepTime(m)
    }
  }, 120)
}
