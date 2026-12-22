export type RGB = [number, number, number]

export const rgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB
export const mix = (a: RGB, b: RGB, k: number): RGB => a.map((v, i) => v + (b[i] - v) * k) as RGB
export const css = (c: RGB, alpha = 1) => `rgb(${c.map((v) => v.toFixed(1)).join(' ')} / ${alpha.toFixed(3)})`
