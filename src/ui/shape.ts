import { gridOf } from '../music/pattern'
import type { Palo, Variant } from '../music/palos'

export const POINTS = 180
export const TURN = Math.PI * 2

/** Écart le plus court entre deux angles. */
export const arc = (a: number, b: number) => {
  const d = Math.abs(a - b) % TURN
  return d > Math.PI ? TURN - d : d
}

/** Angle d'une subdivision sur l'horloge, 0 en haut, sens horaire. */
export const angleOf = (palo: Palo, step: number) => ((step / palo.sub + palo.origin) / palo.labels.length) * TURN

/** La fleur du palo : un pétale par accent, 0..1 sur POINTS rayons depuis midi. */
export function petals(palo: Palo, variant: Variant): Float32Array {
  const { weights, beats } = gridOf(palo, variant)
  const width = Math.min(0.5, (TURN / beats) * 0.58)
  const out = new Float32Array(POINTS)
  weights.forEach((weight, step) => {
    if (!weight) return
    const angle = angleOf(palo, step)
    for (let i = 0; i < POINTS; i++) {
      const lobe = weight ** 1.4 * Math.exp(-((arc((i / POINTS) * TURN, angle) / width) ** 2))
      out[i] = Math.max(out[i], lobe) * 0.75 + Math.min(1, out[i] + lobe) * 0.25
    }
  })
  return out
}

/** Contour fermé lisse (Catmull-Rom vers Bézier) pour les vignettes SVG. */
export function flowerPath(palo: Palo, variant: Variant, size: number): string {
  const lobes = petals(palo, variant)
  const n = 60
  const at = (i: number) => {
    const k = ((i % n) + n) % n
    const angle = (k / n) * TURN - Math.PI / 2
    const r = (size / 2) * (0.42 + 0.56 * lobes[(k * POINTS) / n])
    return [size / 2 + Math.cos(angle) * r, size / 2 + Math.sin(angle) * r]
  }
  let d = `M${at(0).map((v) => v.toFixed(1))}`
  for (let i = 0; i < n; i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    d += `C${[b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]].map((v) => v.toFixed(1))}`
  }
  return `${d}Z`
}
