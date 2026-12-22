import sprite from './sprite.json'
import { VOICES, type Hit, type SoundName, type Voice } from './sequencer'

export type Bank = keyof typeof sprite
export type Banks = Record<Bank, AudioBuffer>

const SOUNDS = Object.fromEntries(
  Object.entries(sprite).flatMap(([bank, sounds]) =>
    Object.entries(sounds).map(([name, takes]) => [name, { bank, takes }]),
  ),
) as unknown as Record<SoundName, { bank: Bank; takes: [number, number][] }>

export type Mix = Record<Voice, number>

const TRIM: Mix = { palmas: 1.5, contras: 1.25, cajon: 0.88, nudillos: 0.45 }
/** Les palmas ont déjà la pièce de leur enregistrement : elles en demandent moins. */
const WET: Mix = { palmas: 0.4, contras: 0.45, cajon: 0.9, nudillos: 0.9 }

/** Petite salle au plancher de bois : premières réflexions, puis une queue qui s'assombrit. */
function roomImpulse(ctx: BaseAudioContext): AudioBuffer {
  const sr = ctx.sampleRate
  const length = Math.floor(sr * 1.1)
  const buffer = ctx.createBuffer(2, length, sr)
  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch)
    for (const [ms, gain] of [[7, 0.5], [11.5, 0.42], [17, 0.36], [23.5, 0.28], [31, 0.24], [42, 0.18]]) {
      const at = Math.floor(((ms * (ch ? 1.09 : 1)) / 1000) * sr)
      for (let i = 0; i < 40; i++) out[at + i] += gain * Math.exp(-i / 9) * (Math.random() * 2 - 1)
    }
    let low = 0
    for (let i = Math.floor(sr * 0.012); i < length; i++) {
      const time = i / sr
      const smooth = 0.25 + 0.6 * Math.min(1, time / 0.5)
      low = low * smooth + (Math.random() * 2 - 1) * (1 - smooth)
      out[i] += low * 0.34 * Math.exp(-time / 0.13)
    }
  }
  return buffer
}

/** Un WaveShaper n'accepte que -1..1 : on réduit avant, la courbe couvre ±2. */
const CEILING_RANGE = 2

/** Transparent jusqu'à 0,75, puis arrondit au lieu d'écrêter. */
function softCeiling() {
  const knee = 0.75
  const curve = new Float32Array(4097)
  for (let i = 0; i < curve.length; i++) {
    const x = (i / 2048 - 1) * CEILING_RANGE
    const over = Math.max(0, Math.abs(x) - knee)
    curve[i] = Math.sign(x) * (Math.min(Math.abs(x), knee) + (1 - knee) * Math.tanh(over / (1 - knee)))
  }
  return curve
}

/** Transforme des frappes en son. Fonctionne aussi avec un OfflineAudioContext. */
export class Instrument {
  readonly output: GainNode
  private buses: Record<Voice, GainNode>
  private send: GainNode
  private last = new Map<SoundName, number>()

  constructor(
    private ctx: BaseAudioContext,
    private banks: Banks,
  ) {
    this.output = ctx.createGain()
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -12
    limiter.knee.value = 10
    limiter.ratio.value = 5
    limiter.attack.value = 0.002
    limiter.release.value = 0.14
    const ceiling = ctx.createWaveShaper()
    ceiling.curve = softCeiling()
    const fit = ctx.createGain()
    fit.gain.value = 1 / CEILING_RANGE
    this.output.connect(limiter).connect(fit).connect(ceiling).connect(ctx.destination)

    const room = ctx.createConvolver()
    room.normalize = false
    room.buffer = roomImpulse(ctx)
    this.send = ctx.createGain()
    this.send.connect(room).connect(this.output)

    this.buses = {} as Record<Voice, GainNode>
    for (const voice of VOICES) {
      const bus = ctx.createGain()
      bus.connect(this.output)
      const wet = ctx.createGain()
      wet.gain.value = WET[voice]
      bus.connect(wet).connect(this.send)
      this.buses[voice] = bus
    }
  }

  setMix(mix: Mix, room: number) {
    const now = this.ctx.currentTime
    for (const voice of VOICES) this.buses[voice].gain.setTargetAtTime(mix[voice] ** 1.6 * TRIM[voice], now, 0.02)
    this.send.gain.setTargetAtTime(room * 0.9, now, 0.05)
  }

  play(hit: Hit): AudioScheduledSourceNode {
    const { ctx } = this
    const { bank, takes } = SOUNDS[hit.sound]
    // Jamais deux fois de suite la même prise.
    const previous = this.last.get(hit.sound) ?? -1
    let index = Math.floor(Math.random() * (takes.length - (previous >= 0 ? 1 : 0)))
    if (previous >= 0 && index >= previous) index++
    this.last.set(hit.sound, index)
    const [offset, duration] = takes[index]

    const source = ctx.createBufferSource()
    source.buffer = this.banks[bank]
    source.playbackRate.value = hit.rate

    // Une frappe douce est aussi plus sombre, pas seulement moins forte.
    const tone = ctx.createBiquadFilter()
    tone.type = 'lowpass'
    tone.Q.value = 0.3
    tone.frequency.value = Math.min(ctx.sampleRate * 0.45, 1800 + 15000 * hit.velocity ** 1.5)

    const gain = ctx.createGain()
    gain.gain.value = hit.velocity ** 1.4

    const pan = ctx.createStereoPanner()
    pan.pan.value = hit.pan

    source.connect(tone).connect(gain).connect(pan).connect(this.buses[hit.voice])
    source.start(Math.max(ctx.currentTime, hit.time), offset, duration)
    source.onended = () => pan.disconnect()
    return source
  }
}
