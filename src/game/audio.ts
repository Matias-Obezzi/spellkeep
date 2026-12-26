import type { Line, VoiceProfile } from '../data/narrative.ts'
import { TOWERS, type AttackKind, type TowerId } from './content.ts'
import { startMusic, type Mood } from './music.ts'
import type { Fx } from './sim.ts'
import type { AudioPrefs } from './state.ts'

let ctx: AudioContext | null = null
let sfxBus: GainNode
let voBus: GainNode
let musicBus: GainNode
/** What the score follows. */
let mood: Mood | null = null
export const setMood = (m: Mood | null) => void (mood = m)
let analyser: AnalyserNode
let noiseBuf: AudioBuffer
let prefs: AudioPrefs = { sfxVolume: 0.5, voVolume: 0.9, musicVolume: 0.5, voEnabled: true, muted: false }
const clip = new Audio()

/** Must run inside a user gesture: browsers keep audio locked until then. */
export function unlockAudio() {
  if (!ctx) {
    ctx = new AudioContext()
    const limiter = ctx.createDynamicsCompressor()
    limiter.connect(ctx.destination)
    sfxBus = ctx.createGain()
    sfxBus.connect(limiter)
    voBus = ctx.createGain()
    voBus.connect(limiter)
    musicBus = ctx.createGain()
    musicBus.gain.value = 0
    musicBus.connect(limiter)
    analyser = ctx.createAnalyser()
    analyser.fftSize = 256
    ctx.createMediaElementSource(clip).connect(analyser)
    analyser.connect(voBus)
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const d = noiseBuf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    setAudioPrefs(prefs)
    startMusic(ctx, musicBus, () => {
      // Steps back while someone speaks.
      const volume = prefs.muted ? 0 : prefs.musicVolume ** 2 * (source === 'none' ? 1 : 0.35)
      musicBus.gain.setTargetAtTime(volume, ctx!.currentTime, 0.15)
      return volume ? mood : null
    })
  }
  void ctx.resume()
}
export function setAudioPrefs(p: AudioPrefs) {
  prefs = p
  if (!p.voEnabled || p.muted) stopVoice()
  if (!ctx) return
  sfxBus.gain.value = p.muted ? 0 : p.sfxVolume ** 2
  voBus.gain.value = p.muted ? 0 : p.voVolume
}

// --- Procedural SFX ---
function env(vol: number, dur: number, at: number) {
  const g = ctx!.createGain()
  g.gain.setValueAtTime(vol, at)
  g.gain.exponentialRampToValueAtTime(0.001, at + dur)
  g.connect(sfxBus)
  return g
}
function tone(from: number, to: number, dur: number, vol: number, type: OscillatorType = 'triangle', delay = 0) {
  const at = ctx!.currentTime + delay
  const o = ctx!.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(from, at)
  o.frequency.exponentialRampToValueAtTime(to, at + dur)
  o.connect(env(vol, dur, at))
  o.start(at)
  o.stop(at + dur)
}
function noise(dur: number, vol: number, freq: number, type: BiquadFilterType = 'lowpass') {
  const at = ctx!.currentTime
  const s = ctx!.createBufferSource()
  s.buffer = noiseBuf
  const f = ctx!.createBiquadFilter()
  f.type = type
  f.frequency.value = freq
  s.connect(f).connect(env(vol, dur, at))
  s.start(at, Math.random() * 0.5, dur)
}
const chord = (notes: number[], gap: number, dur: number, vol: number, type?: OscillatorType) =>
  notes.forEach((n, i) => tone(n, n, dur, vol, type, i * gap))

/** Whose sound the player's own tower borrows. */
const KIN: Record<AttackKind, TowerId> = { shot: 'ballista', lob: 'mortar', chain: 'storm', beam: 'obelisk', aura: 'bellows' }
const SHOTS: Record<TowerId, () => void> = {
  archer: () => noise(0.06, 0.16, 3200, 'bandpass'),
  palisade: () => noise(0.05, 0.05, 900),
  ballista: () => (tone(210, 80, 0.12, 0.2), noise(0.08, 0.16, 2200, 'bandpass')),
  catapult: () => tone(130, 60, 0.22, 0.24),
  cannon: () => (noise(0.22, 0.4, 700), tone(110, 38, 0.25, 0.4, 'sine')),
  greekfire: () => noise(0.25, 0.09, 1100),
  mortar: () => (noise(0.28, 0.4, 420), tone(85, 32, 0.3, 0.42, 'sine')),
  mage: () => tone(880, 1500, 0.14, 0.09, 'sine'),
  obelisk: () => tone(520, 640, 0.12, 0.05, 'sawtooth'),
  storm: () => (noise(0.12, 0.2, 5200, 'highpass'), tone(1400, 180, 0.12, 0.07, 'square')),
  meteor: () => tone(700, 90, 0.5, 0.12, 'sawtooth'),
  prism: () => tone(990, 1180, 0.1, 0.04, 'sawtooth'),
  banner: () => tone(330, 440, 0.09, 0.08, 'square'),
  mint: () => tone(1800, 2400, 0.07, 0.07, 'sine'),
  alembic: () => (noise(0.18, 0.14, 1800, 'bandpass'), tone(300, 120, 0.2, 0.12, 'sine')),
  bellows: () => noise(0.4, 0.2, 700, 'bandpass'),
  watch: () => noise(0.07, 0.16, 3000, 'bandpass'),
  mines: () => (noise(0.2, 0.3, 600), tone(90, 40, 0.2, 0.3, 'sine')),
  flame: () => noise(0.14, 0.16, 2000, 'bandpass'),
  caustic: () => noise(0.25, 0.1, 1500, 'bandpass'),
  colossus: () => (noise(0.35, 0.4, 320), tone(70, 28, 0.35, 0.45, 'sine')),
  glacier: () => (tone(1400, 700, 0.14, 0.09, 'sine'), noise(0.08, 0.14, 4200, 'highpass')),
  typhoon: () => (noise(0.16, 0.2, 4600, 'highpass'), tone(1100, 220, 0.16, 0.07, 'square')),
  beacon: () => tone(740, 1480, 0.12, 0.05, 'sawtooth'),
  custom: () => SHOTS[KIN[TOWERS.custom.attack.kind]](),
}
const last = new Map<string, number>()
/** At most one sound of each kind per `gap` seconds, however many things happen at once. */
function limited(key: string, gap: number, play: () => void) {
  if (ctx!.currentTime - (last.get(key) ?? -9) < gap) return
  last.set(key, ctx!.currentTime)
  play()
}
export function playFx(fx: Fx[]) {
  if (!ctx || ctx.state !== 'running' || prefs.muted || !prefs.sfxVolume) return
  for (const f of fx) {
    if (f.k === 'shot') limited(f.type, 0.09, SHOTS[f.type])
    else if (f.k === 'boom') limited('boom', 0.1, () => (noise(0.3, Math.min(0.5, f.r / 200), 380), tone(70, 30, 0.3, 0.3, 'sine')))
    else if (f.k === 'hit' && f.crit) limited('crit', 0.12, () => tone(1250, 1900, 0.09, 0.07, 'square'))
    else if (f.k === 'die')
      if (f.boss) (noise(0.9, 0.6, 500), chord([196, 247, 294, 392], 0.1, 0.7, 0.2))
      else limited('die', 0.05, () => tone(1500 + Math.random() * 400, 2100, 0.06, 0.06, 'sine'))
    else if (f.k === 'build') limited('build', 0.05, () => (noise(0.09, 0.3, 1400), tone(260, 420, 0.14, 0.16)))
    else if (f.k === 'combo') chord([523, 659, 784, 1047], 0.07, 0.3, 0.05 + 0.05 * Math.min(2, f.power))
    else if (f.k === 'fuse') (noise(0.5, 0.3, 900), chord([330, 440, 554, 659, 880], 0.08, 0.6, 0.16))
    else if (f.k === 'leak') limited('leak', 0.2, () => tone(180, 70, 0.3, 0.3, 'square'))
    else if (f.k === 'wave') chord([294, 440], 0.12, 0.35, 0.16)
    else if (f.k === 'bossWave') chord([147, 139, 110], 0.28, 0.6, 0.24, 'sawtooth')
    else if (f.k === 'breach') (noise(1.2, 0.6, 300), chord([220, 175, 131], 0.25, 0.8, 0.22, 'sawtooth'))
    else if (f.k === 'windup') tone(90, 260, 0.9, 0.24, 'sawtooth')
    else if (f.k === 'power') (noise(0.5, 0.45, 600), tone(200, 60, 0.5, 0.26, 'sawtooth'))
    else if (f.k === 'cast')
      if (f.id === 'meteor') tone(900, 90, 0.45, 0.2, 'sawtooth')
      else if (f.id === 'frost') (noise(0.7, 0.25, 5200, 'highpass'), chord([1568, 1319, 1047, 784], 0.07, 0.5, 0.12, 'sine'))
      else if (f.id === 'salvo') (noise(0.6, 0.35, 500), tone(120, 50, 0.4, 0.24, 'sawtooth'))
      else if (f.id === 'roots') (noise(0.5, 0.15, 1400), chord([147, 220, 330, 440], 0.09, 0.5, 0.14, 'triangle'))
      else if (f.id === 'raise') chord([110, 131, 165, 208], 0.14, 0.9, 0.2, 'sawtooth')
      else chord([196, 294, 392, 587], 0.06, 0.4, 0.16, 'square')
    else if (f.k === 'golden') chord([784, 988, 1175, 1568], 0.06, 0.35, 0.15)
    else if (f.k === 'prestige') chord([262, 330, 392, 523, 659, 784], 0.13, 1.4, 0.16, 'sine')
  }
}

// --- Voice-over: recorded file -> speechSynthesis -> silence. Never throws, always calls `done` once. ---
let current = 0
let source: 'none' | 'clip' | 'synth' = 'none'
const synth: SpeechSynthesis | undefined = window.speechSynthesis
synth?.getVoices() // Chrome fills the list asynchronously after the first call.

export function stopVoice() {
  current++
  source = 'none'
  clip.pause()
  synth?.cancel()
}
const VOICE_NAMES = {
  m: /tom[aá]s|jorge|pablo|ra[uú]l|diego|[aá]lvaro|juan|carlos|\bmale/i,
  f: /helena|elena|laura|sabina|dalia|elvira|paulina|m[oó]nica|marisol|female/i,
}
function pickVoice(gender: VoiceProfile['gender']) {
  const score = (v: SpeechSynthesisVoice) =>
    (VOICE_NAMES[gender].test(v.name) ? 4 : 0) +
    (/^es.(AR|MX|US|419)/.test(v.lang) ? 2 : 0) +
    (/natural|online|google|premium|enhanced/i.test(v.name) ? 1 : 0)
  return synth?.getVoices().filter((v) => v.lang.startsWith('es')).sort((a, b) => score(b) - score(a))[0]
}
/** `done(spoke)`: spoke=false means nothing was heard, so the UI should allow reading time. */
export function speak(line: Line, profile: VoiceProfile, done: (spoke: boolean) => void) {
  stopVoice()
  const id = current
  let finished = false
  const finish = (spoke: boolean) => {
    if (id !== current || finished) return
    finished = true
    source = 'none'
    done(spoke)
  }
  if (!prefs.voEnabled || prefs.muted || !prefs.voVolume) return finish(false)
  const useSynth = () => {
    if (id !== current || source === 'synth') return
    const voice = pickVoice(profile.gender)
    if (!synth || !voice) return finish(false)
    const u = new SpeechSynthesisUtterance(line.text)
    u.voice = voice
    u.lang = voice.lang
    // Many devices only ship a female Spanish voice: lower it for the men.
    u.pitch = profile.gender === 'm' && !VOICE_NAMES.m.test(voice.name) ? 0.6 : profile.pitch
    u.rate = profile.rate
    u.volume = prefs.voVolume
    u.onend = () => finish(true)
    u.onerror = () => finish(false)
    source = 'synth'
    synth.speak(u)
    // Some engines never fire onend; don't leave the dialogue waiting for them.
    setTimeout(() => finish(true), 3000 + line.text.length * 110)
  }
  clip.onended = () => finish(true)
  clip.onerror = useSynth
  clip.src = import.meta.env.BASE_URL + line.audioUrl.replace(/^\//, '')
  source = 'clip'
  clip.play().catch(useSynth)
}

const wave = new Uint8Array(128)
/** Mouth opening 0..1: real loudness for recordings, a talking rhythm for speechSynthesis. */
export function mouthLevel(): number {
  if (source === 'synth') return 0.35 + 0.35 * Math.sin(performance.now() / 55) * Math.sin(performance.now() / 173)
  if (source !== 'clip' || !ctx) return 0
  analyser.getByteTimeDomainData(wave)
  let sum = 0
  for (const v of wave) sum += (v - 128) ** 2
  return Math.min(1, Math.sqrt(sum / wave.length) / 26)
}
