import { useEffect, useState } from 'react'
import type { Mix } from '../audio/instrument'
import type { Params, Voice } from '../audio/sequencer'
import { getPalo, getVariant } from '../music/palos'

export type Settings = {
  palo: string
  /** Tempo et variante retenus séparément pour chaque palo. */
  bpm: Record<string, number>
  variant: Record<string, string>
  hands: 'auto' | 'clara' | 'sorda'
  mix: Mix
  silenced: Partial<Record<Voice, boolean>>
  human: number
  improv: number
  room: number
  mute: 0 | 1 | 2
  speedUp: number
}

const KEY = 'compas-flamenco:1'

const DEFAULTS: Settings = {
  palo: 'bulerias',
  bpm: {},
  variant: {},
  hands: 'auto',
  mix: { palmas: 0.9, contras: 0.75, cajon: 0.75, nudillos: 0.5 },
  silenced: {},
  human: 0.5,
  improv: 0.35,
  room: 0.35,
  mute: 0,
  speedUp: 0,
}

function load(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>
    return { ...DEFAULTS, ...saved, mix: { ...DEFAULTS.mix, ...saved.mix } }
  } catch {
    return DEFAULTS
  }
}

export function useSettings() {
  const [settings, setSettings] = useState(load)
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings))
    } catch {
      // Stockage indisponible (navigation privée) : l'app marche, sans mémoire.
    }
  }, [settings])
  return [settings, setSettings] as const
}

export const clampBpm = (paloId: string, bpm: number) => {
  const { min, max } = getPalo(paloId).tempo
  return Math.round(Math.min(max, Math.max(min, bpm)))
}

export const bpmOf = (s: Settings) => s.bpm[s.palo] ?? getPalo(s.palo).tempo.start

export function toParams(s: Settings): Params {
  const palo = getPalo(s.palo)
  return {
    palo,
    variant: getVariant(palo, s.variant[palo.id]),
    bpm: bpmOf(s),
    hands: s.hands === 'auto' ? palo.palmas : s.hands,
    human: s.human,
    improv: s.improv,
    mute: s.mute,
    speedUp: s.speedUp,
  }
}

export const toMix = (s: Settings): Mix => ({
  palmas: s.silenced.palmas ? 0 : s.mix.palmas,
  contras: s.silenced.contras ? 0 : s.mix.contras,
  cajon: s.silenced.cajon ? 0 : s.mix.cajon,
  nudillos: s.silenced.nudillos ? 0 : s.mix.nudillos,
})
