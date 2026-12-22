import type { Palo, Pattern, Variant } from './palos'

const WEIGHT: Record<string, number> = { X: 1, D: 1, x: 0.66, o: 0.38 }

/** Une case par subdivision, sans les espaces de mise en page. */
export const cells = (pattern: Pattern): string[] => [...pattern.replace(/\s+/g, '')]

export type Grid = {
  /** Subdivisions dans un compás. */
  steps: number
  beats: number
  sub: number
  /** Poids 0..1 de chaque subdivision, pour le dessin et les nudillos. */
  weights: number[]
}

export function gridOf(palo: Palo, variant: Variant): Grid {
  const weights = cells(variant.accents).map((c) => WEIGHT[c] ?? 0)
  return { steps: palo.labels.length * palo.sub, beats: palo.labels.length, sub: palo.sub, weights }
}
