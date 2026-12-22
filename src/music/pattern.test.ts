import { describe, expect, it } from 'vitest'
import { PALOS } from './palos'
import { cells, gridOf } from './pattern'

const CLAPS = /^[Xxo?D.]+$/
const BOX = /^[BbSst?.]+$/

describe.each(PALOS.flatMap((p) => p.variants.map((v) => [`${p.name} / ${v.id}`, p, v] as const)))('%s', (_, palo, variant) => {
  const { steps } = gridOf(palo, variant)

  it('a des accents pour exactement un compás', () => {
    expect(cells(variant.accents)).toHaveLength(steps)
  })

  it('a des motifs qui tombent juste', () => {
    for (const [voice, pattern] of [
      ['palmas', variant.palmas],
      ['contras', variant.contras],
      ['cajon', variant.cajon],
      ...Object.entries(variant.fill ?? {}),
    ]) {
      const row = cells(pattern)
      expect(row.length % steps, `${voice}: ${pattern}`).toBe(0)
      expect(row.join('')).toMatch(voice === 'cajon' ? BOX : CLAPS)
    }
  })

  it('démarre dans sa zone habituelle', () => {
    const { min, low, start, high, max } = palo.tempo
    expect([min, low, start, high, max]).toEqual([min, low, start, high, max].toSorted((a, b) => a - b))
  })
})

const accentLabels = (id: string, variant = 0) => {
  const palo = PALOS.find((p) => p.id === id)!
  const { weights, sub } = gridOf(palo, palo.variants[variant])
  return weights.flatMap((w, i) => (w === 1 ? [palo.labels[i / sub]] : []))
}

describe('accents de référence', () => {
  it.each([
    ['solea', 0, ['3', '6', '8', '10', '12']],
    ['solea', 1, ['3', '7', '8', '10', '12']],
    ['bulerias', 0, ['12', '3', '6', '8', '10']],
    ['bulerias', 1, ['12', '3', '7', '8', '10']],
    ['alegrias', 0, ['12', '3', '6', '8', '10']],
    ['guajira', 0, ['12', '3', '6', '8', '10']],
    ['seguiriya', 0, ['1', '2', '3', '4', '5']],
    ['fandangos-huelva', 0, ['3', '5', '3', '5']],
    ['verdiales', 0, ['2', '2']],
  ])('%s %i', (id, variant, expected) => {
    expect(accentLabels(id, variant)).toEqual(expected)
  })

  it('la seguiriya tombe sur les mêmes points de l’horloge que la soleá', () => {
    const points = (id: string) => {
      const p = PALOS.find((x) => x.id === id)!
      const { weights, sub } = gridOf(p, p.variants[0])
      return weights.flatMap((w, i) => (w === 1 ? [(i / sub + p.origin) % 12] : [])).sort((a, b) => a - b)
    }
    expect(points('seguiriya')).toEqual(points('solea'))
    expect(points('bulerias')).toEqual(points('solea'))
  })
})
