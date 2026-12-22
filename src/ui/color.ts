export type RGB = [number, number, number]

export const rgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB
export const mix = (a: RGB, b: RGB, k: number): RGB => a.map((v, i) => v + (b[i] - v) * k) as RGB
export const css = (c: RGB, alpha = 1) => `rgb(${c.map((v) => v.toFixed(1)).join(' ')} / ${alpha.toFixed(3)})`

/** Vrai si un texte noir se lit mieux qu'un texte blanc sur ce fond (luminance WCAG). */
export function isLight(hex: string): boolean {
  const [r, g, b] = rgb(hex).map((v) => ((v / 255 + 0.055) / 1.055) ** 2.4)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18
}
