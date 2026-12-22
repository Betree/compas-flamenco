import { describe, expect, it } from 'vitest'
import { getPalo } from '../music/palos'
import { Sequencer, type Params, type Step } from './sequencer'

/** mulberry32, pour des tests reproductibles. */
const seeded = (a: number) => () => {
  a = (a + 0x6d2b79f5) | 0
  let t = Math.imul(a ^ (a >>> 15), 1 | a)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const params = (over: Partial<Params> = {}, id = 'bulerias'): Params => {
  const palo = getPalo(id)
  return {
    palo, variant: palo.variants[0], bpm: palo.tempo.start, hands: 'clara',
    human: 0.5, improv: 0.35, mute: 0, speedUp: 0, ...over,
  }
}
const take = (s: Sequencer, n: number): Step[] => Array.from({ length: n }, () => s.next())

describe('Sequencer', () => {
  it('reste sur la grille sans aucune humanisation', () => {
    const steps = take(new Sequencer(params({ human: 0, improv: 0, bpm: 200 }), 0, seeded(1)), 240)
    steps.forEach((s, i) => {
      expect(s.time).toBeCloseTo(i * 0.15, 9)
      for (const h of s.hits) expect(h.time).toBeCloseTo(s.time, 9)
    })
  })

  it('ne dérive pas après 500 compás très libres', () => {
    const seq = new Sequencer(params({ human: 1, improv: 1, bpm: 200 }), 0, seeded(2))
    take(seq, 24 * 500)
    expect(seq.nextTime).toBeCloseTo(24 * 500 * 0.15, 6)
  })

  it('garde les écarts humains dans des limites musicales', () => {
    const steps = take(new Sequencer(params(), 0, seeded(3)), 24 * 100)
    const offsets = steps.flatMap((s) => s.hits.filter((h) => h.voice === 'cajon').map((h) => h.time - s.time))
    const mean = offsets.reduce((a, b) => a + b, 0) / offsets.length
    const sd = Math.sqrt(offsets.reduce((a, b) => a + (b - mean) ** 2, 0) / offsets.length)
    expect(Math.max(...offsets.map(Math.abs))).toBeLessThanOrEqual(0.0221)
    expect(sd).toBeGreaterThan(0.003)
    expect(sd).toBeLessThan(0.008)
  })

  it('joue la même chose à chaque compás quand rien n’est improvisé', () => {
    const steps = take(new Sequencer(params({ improv: 0, human: 0 }), 0, seeded(4)), 24 * 8)
    const bar = (n: number) => steps.slice(n * 24, n * 24 + 24).map((s) => s.hits.map((h) => h.sound + h.velocity).join())
    for (let n = 1; n < 8; n++) expect(bar(n)).toEqual(bar(0))
  })

  it('fait claquer les accents par deux palmeros aux mains différentes', () => {
    const [first] = take(new Sequencer(params({ hands: 'sorda' }), 0, seeded(9)), 1)
    const claps = first.hits.filter((h) => h.voice === 'palmas')
    expect(claps.map((h) => h.sound)).toEqual(['sorda_a', 'sorda_b'])
    expect(claps[0].pan * claps[1].pan).toBeLessThan(0)
    expect(claps[1].velocity).toBeLessThan(claps[0].velocity)
  })

  it('tait le dernier compás sur 4 sans arrêter le temps', () => {
    const steps = take(new Sequencer(params({ mute: 1 }), 0, seeded(5)), 24 * 8)
    const loud = Array.from({ length: 8 }, (_, n) => steps.slice(n * 24, n * 24 + 24).some((s) => s.hits.length))
    expect(loud).toEqual([true, true, true, false, true, true, true, false])
  })

  it('accélère tous les 4 compás, jusqu’au maximum du palo', () => {
    const seq = new Sequencer(params({ speedUp: 5, bpm: 290 }), 0, seeded(6))
    take(seq, 24 * 4)
    expect(seq.bpm).toBe(290)
    take(seq, 24 * 4)
    expect(seq.bpm).toBe(295)
    take(seq, 24 * 40)
    expect(seq.bpm).toBe(300)
  })

  it('repart du premier temps quand on change de palo', () => {
    const seq = new Sequencer(params(), 0, seeded(7))
    take(seq, 31)
    seq.update(params({}, 'tangos'))
    expect(seq.next()).toMatchObject({ step: 0, cycle: 0, paloId: 'tangos' })
  })

  it('change de variante ou de tempo sans perdre sa place', () => {
    const seq = new Sequencer(params(), 0, seeded(8))
    take(seq, 5)
    seq.update(params({ bpm: 180, variant: getPalo('bulerias').variants[1] }))
    expect(seq.next().step).toBe(5)
    expect(seq.bpm).toBe(180)
  })
})
