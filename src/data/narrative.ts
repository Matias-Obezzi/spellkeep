import raw from './narrative.json' with { type: 'json' }

export type Emotion = 'neutral' | 'alert' | 'serious' | 'euphoric' | 'tired'
export type DoctrineKey = 'orderVsAmbition' | 'peopleVsPower' | 'sealVsAscend'
export type Doctrine = Record<DoctrineKey, number>
export type SpeakerId = 'captain_mara' | 'alchemist_bram' | 'archmage_lyra' | 'chronicler_tomas'

export interface VoiceProfile {
  engine: 'piper' | 'kokoro'
  voiceId: string
  /** Picks the browser voice when the recording fails to load. */
  gender: 'f' | 'm'
  pitch: number
  rate: number
}
export interface Character {
  name: string
  role: string
  spriteSet: string
  voiceProfile: VoiceProfile
}
export interface Line {
  id: string
  speaker: SpeakerId
  emotion: Emotion
  text: string
  audioUrl: string
  requiresFlag?: string
}
export type Effects = Partial<
  Doctrine & Record<'goldBonus' | 'damageMult' | 'goldMult' | 'rateMult' | 'astralBonus' | 'livesBonus', number>
>
export interface DecisionOption {
  id: string
  label: string
  effects: Effects
  flag: string
}
export interface Decision {
  id: string
  triggerWave?: number
  triggerPrestige?: number
  title: string
  prompt: string
  options: DecisionOption[]
}
export interface Ending {
  id: string
  title: string
  epilogue: string
  conditions: {
    minPrestige?: number
    minBreaches?: number
    requiredFlags?: string[]
    peopleVsPowerGte?: number
    sealVsAscendGte?: number
    orderVsAmbitionLte?: number
    sealVsAscendLte?: number
  }
}

export const narrative = raw as unknown as {
  version: number
  characters: Record<SpeakerId, Character>
  decisions: Decision[]
  dialogues: Record<string, Line[]>
  endings: Ending[]
}

export interface Career {
  prestige: number
  breaches: number
  storyFlags: string[]
  doctrineScore: Doctrine
}

export const DOCTRINE_LABELS: Record<DoctrineKey, [string, string]> = {
  orderVsAmbition: ['Ambición', 'Orden'],
  peopleVsPower: ['Poder', 'Pueblo'],
  sealVsAscend: ['Ascenso', 'Sello'],
}

const flagLabel = (flag: string) => {
  const d = narrative.decisions.find((d) => d.options.some((o) => o.flag === flag))
  return d ? `«${d.options.find((o) => o.flag === flag)!.label}»` : flag
}

/** Every requirement of an ending with whether the career meets it. */
export function endingChecks(e: Ending, c: Career): { label: string; ok: boolean }[] {
  const k = e.conditions
  const d = c.doctrineScore
  const out: { label: string; ok: boolean }[] = []
  if (k.minPrestige) out.push({ label: `Ascensiones: ${c.prestige}/${k.minPrestige}`, ok: c.prestige >= k.minPrestige })
  if (k.minBreaches) out.push({ label: `Brechas sufridas: ${c.breaches}/${k.minBreaches}`, ok: c.breaches >= k.minBreaches })
  if (k.peopleVsPowerGte !== undefined)
    out.push({ label: `Pueblo ${d.peopleVsPower} (mínimo ${k.peopleVsPowerGte})`, ok: d.peopleVsPower >= k.peopleVsPowerGte })
  if (k.sealVsAscendGte !== undefined)
    out.push({ label: `Sello ${d.sealVsAscend} (mínimo ${k.sealVsAscendGte})`, ok: d.sealVsAscend >= k.sealVsAscendGte })
  if (k.orderVsAmbitionLte !== undefined)
    out.push({ label: `Ambición ${-d.orderVsAmbition} (mínimo ${-k.orderVsAmbitionLte})`, ok: d.orderVsAmbition <= k.orderVsAmbitionLte })
  if (k.sealVsAscendLte !== undefined)
    out.push({ label: `Ascenso ${-d.sealVsAscend} (mínimo ${-k.sealVsAscendLte})`, ok: d.sealVsAscend <= k.sealVsAscendLte })
  for (const f of k.requiredFlags ?? []) out.push({ label: flagLabel(f), ok: c.storyFlags.includes(f) })
  return out
}

export const endingReady = (e: Ending, c: Career) => endingChecks(e, c).every((x) => x.ok)
