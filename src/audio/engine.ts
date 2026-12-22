import { Instrument, type Banks, type Mix } from './instrument'
import { Sequencer, type Params, type Step } from './sequencer'
import TimerWorker from './timer.worker?worker&inline'

/** Avance de programmation. Courte, pour que les réglages s'entendent tout de suite. */
const AHEAD = 0.14
const AHEAD_HIDDEN = 1.4
/** Retard fixe du limiteur et de l'attaque des sons, mesuré hors ligne : l'image l'attend. */
const CHAIN_DELAY = 0.0084

export type EngineState = 'stopped' | 'loading' | 'playing' | 'error'

export class Engine {
  state: EngineState = 'stopped'
  onState: (state: EngineState) => void = () => {}
  onTempo: (bpm: number) => void = () => {}

  private ctx?: AudioContext
  private banks?: Banks
  private raw?: Promise<ArrayBuffer[]>
  private instrument?: Instrument
  private sequencer?: Sequencer
  private timer?: Worker
  private steps: Step[] = []
  private pending = new Set<AudioScheduledSourceNode>()
  private clock = { audio: 0, wall: 0 }
  private run = 0

  constructor(
    private params: Params,
    private mix: Mix,
    private room: number,
  ) {
    document.addEventListener('visibilitychange', () => {
      if (this.state === 'playing' && !document.hidden) void this.ctx?.resume()
    })
  }

  /** À appeler tôt : le premier appui sur Jouer n'attend alors plus le réseau. */
  preload(): Promise<ArrayBuffer[]> {
    this.raw ??= Promise.all([download('palmas'), download('percu')])
    this.raw.catch(() => (this.raw = undefined))
    return this.raw
  }

  setParams(params: Params) {
    this.params = params
    this.sequencer?.update(params)
  }

  setMix(mix: Mix, room: number) {
    this.mix = mix
    this.room = room
    this.instrument?.setMix(mix, room)
  }

  async start() {
    if (this.state === 'playing' || this.state === 'loading') return
    const run = ++this.run
    // Le contexte doit naître pendant le geste de l'utilisateur, sinon iOS le garde muet.
    const ctx = (this.ctx ??= createContext())
    const resumed = ctx.resume()
    this.setState('loading')
    try {
      if (!this.banks) {
        const files = await this.preload()
        const [palmas, percu] = await Promise.all(files.map((file) => ctx.decodeAudioData(file.slice(0))))
        this.banks = { palmas, percu }
      }
      await resumed
    } catch (error) {
      console.error(error)
      if (run === this.run) this.setState('error')
      return
    }
    if (run !== this.run) return

    this.instrument ??= new Instrument(ctx, this.banks)
    this.instrument.output.gain.cancelScheduledValues(ctx.currentTime)
    this.instrument.output.gain.setValueAtTime(1, ctx.currentTime)
    this.instrument.setMix(this.mix, this.room)
    this.steps = []
    this.sequencer = new Sequencer(this.params, ctx.currentTime + 0.12)
    if (!this.timer) {
      this.timer = new TimerWorker()
      this.timer.onmessage = () => this.schedule()
    }
    this.setState('playing')
    this.schedule()
    this.timer.postMessage(true)
  }

  stop() {
    this.run++
    this.timer?.postMessage(false)
    if (this.ctx && this.instrument) {
      const now = this.ctx.currentTime
      this.instrument.output.gain.setTargetAtTime(0, now, 0.03)
      for (const source of this.pending) source.stop(now + 0.12)
      this.pending.clear()
    }
    this.sequencer = undefined
    this.steps = []
    this.setState('stopped')
  }

  toggle() {
    if (this.state === 'playing' || this.state === 'loading') this.stop()
    else void this.start()
  }

  /** Subdivision qu'on entend en ce moment, avec sa progression 0..1. */
  now(): { step: Step; progress: number } | undefined {
    if (this.state !== 'playing' || !this.ctx) return
    const time = this.smoothTime() - (this.ctx.outputLatency || this.ctx.baseLatency || 0) - CHAIN_DELAY
    let i = this.steps.length - 1
    while (i >= 0 && this.steps[i].time > time) i--
    if (i < 0) return
    if (i > 8) {
      this.steps.splice(0, i - 8)
      i = 8
    }
    const step = this.steps[i]
    const end = this.steps[i + 1]?.time ?? step.time + step.duration
    return { step, progress: Math.min(1, (time - step.time) / (end - step.time)) }
  }

  private schedule() {
    const { ctx, sequencer, instrument } = this
    if (this.state !== 'playing' || !ctx || !sequencer || !instrument) return
    const horizon = ctx.currentTime + (document.hidden ? AHEAD_HIDDEN : AHEAD)
    while (sequencer.nextTime < horizon) {
      const before = sequencer.bpm
      const step = sequencer.next()
      this.steps.push(step)
      if (sequencer.bpm !== before) this.onTempo(sequencer.bpm)
      // Après une coupure du système on saute les frappes manquées, sans perdre la grille.
      if (step.time < ctx.currentTime - 0.03) continue
      for (const hit of step.hits) {
        const source = instrument.play(hit)
        this.pending.add(source)
        source.addEventListener('ended', () => this.pending.delete(source))
      }
    }
  }

  /** ctx.currentTime avance par paliers sur certains téléphones ; on le lisse pour l'image. */
  private smoothTime(): number {
    const wall = performance.now() / 1000
    const audio = this.ctx!.currentTime
    const guess = this.clock.audio + (wall - this.clock.wall)
    const error = audio - guess
    const value = Math.abs(error) > 0.06 ? audio : guess + error * 0.08
    this.clock = { audio: value, wall }
    return value
  }

  private setState(state: EngineState) {
    this.state = state
    this.onState(state)
  }
}

async function download(bank: string): Promise<ArrayBuffer> {
  const response = await fetch(`${import.meta.env.BASE_URL}audio/${bank}.wav`)
  if (!response.ok) throw new Error(`${bank}: ${response.status}`)
  return response.arrayBuffer()
}

function createContext(): AudioContext {
  // iOS 17+ : joue même si l'interrupteur silencieux est activé, comme une app de musique.
  const session = (navigator as { audioSession?: { type: string } }).audioSession
  if (session) session.type = 'playback'
  return new AudioContext({ latencyHint: 'interactive' })
}
