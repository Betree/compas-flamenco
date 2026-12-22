import { cells, gridOf, type Grid } from '../music/pattern'
import type { Palo, Variant } from '../music/palos'
import type sprite from './sprite.json'

export type SoundName = keyof typeof sprite.palmas | keyof typeof sprite.percu
export type Voice = 'palmas' | 'contras' | 'cajon' | 'nudillos'
export const VOICES: Voice[] = ['palmas', 'contras', 'cajon', 'nudillos']

export type Hit = {
  time: number
  voice: Voice
  sound: SoundName
  /** Force de la frappe, 0..1. */
  velocity: number
  rate: number
  pan: number
}

export type Step = {
  time: number
  duration: number
  /** Position dans le compás, en subdivisions. */
  step: number
  cycle: number
  weight: number
  muted: boolean
  paloId: string
  hits: Hit[]
}

export type Params = {
  palo: Palo
  variant: Variant
  bpm: number
  hands: 'clara' | 'sorda'
  /** 0 = placé à l'échantillon près, 1 = très libre. */
  human: number
  /** 0 = toujours le motif écrit, 1 = beaucoup de variations. */
  improv: number
  /** Nombre de compás muets sur 4. */
  mute: 0 | 1 | 2
  /** Temps par minute ajoutés tous les 4 compás. */
  speedUp: number
}

type Player = {
  pan: number
  /** Placement habituel par rapport au temps, en secondes. */
  lean: number
  /** Taille des mains, donc hauteur du son. */
  size: number
  /** Jeu de prises : chaque palmero a les siennes. */
  hands: 'a' | 'b'
  drift: number
}

/**
 * Le jeu humain n'est pas du bruit blanc : chaque musicien a son placement, et
 * flotte lentement autour. L'écart est toujours calculé depuis la grille, donc
 * le tempo ne dérive jamais.
 */
const DRIFT = 0.0045
const JITTER = 0.0028
const MAX_OFFSET = 0.022

const VELOCITY: Record<string, number> = { X: 1, D: 1, x: 0.7, o: 0.42, '?': 0.32 }
const CAJON: Record<string, [SoundName, number]> = {
  B: ['bass', 1],
  b: ['bass_soft', 0.6],
  S: ['slap', 0.92],
  s: ['slap', 0.5],
  t: ['tap', 0.34],
  '?': ['tap', 0.24],
}

export class Sequencer {
  bpm: number
  private grid: Grid
  private step = 0
  private cycle = 0
  private phraseHasFill = false
  private players: Record<'lead' | 'second' | 'contra' | 'cajon' | 'nudillos', Player> = {
    lead: { pan: -0.35, lean: 0, size: 1, hands: 'a', drift: 0 },
    second: { pan: 0.4, lean: 0.006, size: 0.95, hands: 'b', drift: 0 },
    contra: { pan: 0.3, lean: -0.002, size: 1.05, hands: 'b', drift: 0 },
    cajon: { pan: -0.05, lean: 0.002, size: 1, hands: 'a', drift: 0 },
    nudillos: { pan: 0.08, lean: 0.001, size: 1, hands: 'a', drift: 0 },
  }

  constructor(
    public params: Params,
    /** Instant de la prochaine subdivision, sur la grille. */
    public nextTime: number,
    private random: () => number = Math.random,
  ) {
    this.bpm = params.bpm
    this.grid = gridOf(params.palo, params.variant)
  }

  update(params: Params) {
    if (params.palo !== this.params.palo) {
      this.step = 0
      this.cycle = 0
    }
    if (params.bpm !== this.params.bpm) this.bpm = params.bpm
    this.params = params
    this.grid = gridOf(params.palo, params.variant)
  }

  next(): Step {
    const { palo, variant, mute, speedUp, improv } = this.params
    const { steps, sub, weights } = this.grid
    const phrase = steps / sub >= 12 ? 4 : 8

    if (this.step === 0) {
      if (this.cycle % phrase === 0) this.phraseHasFill = this.random() < improv * 1.8
      if (speedUp && this.cycle > 0 && this.cycle % 4 === 0) {
        this.bpm = Math.min(palo.tempo.max, this.bpm + speedUp)
      }
    }

    const duration = 60 / this.bpm / sub
    const muted = mute > 0 && this.cycle % 4 >= 4 - mute
    const swung = sub === 2 && this.step % 2 === 1 ? palo.swing * duration * Math.min(1, this.params.human * 2.5) : 0
    const time = this.nextTime + swung
    const hits: Hit[] = []

    if (!muted) {
      const char = (voice: 'palmas' | 'contras' | 'cajon') => this.cell(variant, voice, phrase)
      this.clap(hits, 'palmas', char('palmas'), time, duration)
      this.clap(hits, 'contras', char('contras'), time, duration)
      this.box(hits, char('cajon'), time)
      this.knock(hits, weights[this.step], this.step % sub === 0, time)
    }

    const event: Step = {
      time,
      duration,
      step: this.step,
      cycle: this.cycle,
      weight: weights[this.step],
      muted,
      paloId: palo.id,
      hits,
    }
    this.nextTime += duration
    this.step += 1
    if (this.step >= steps) {
      this.step = 0
      this.cycle += 1
    }
    return event
  }

  private cell(variant: Variant, voice: 'palmas' | 'contras' | 'cajon', phrase: number): string {
    const { steps } = this.grid
    const fill = variant.fill?.[voice]
    if (fill && this.phraseHasFill) {
      const row = cells(fill)
      const span = row.length / steps
      const into = (this.cycle % phrase) - (phrase - span)
      if (into >= 0) return row[into * steps + this.step]
    }
    const row = cells(variant[voice])
    return row[(this.cycle % (row.length / steps)) * steps + this.step]
  }

  private clap(hits: Hit[], voice: 'palmas' | 'contras', char: string, time: number, duration: number) {
    const { improv, hands } = this.params
    if (char === '.') return
    if (char === '?' && this.random() > improv * 0.75) return
    if (char === 'o' && this.random() < improv * 0.12) return

    const strength = VELOCITY[char]
    const strike = (player: Player, at: number, force: number) =>
      hits.push(this.hit(player, voice, `${hands}_${player.hands}`, at, force))
    const player = voice === 'palmas' ? this.players.lead : this.players.contra
    strike(player, time, strength)

    // Un second palmero marque les accents et suit le reste quand il en a envie.
    if (voice === 'palmas' && (strength === 1 || (char === 'x' && this.random() < improv))) {
      strike(this.players.second, time, strength * 0.7)
    }
    if (char === 'D' && duration / 2 >= 0.058) {
      strike(player, time + duration / 2, strength * 0.72)
    }
  }

  private box(hits: Hit[], char: string, time: number) {
    if (char === '.') return
    if (char === '?' && this.random() > this.params.improv * 0.8) return
    const [sound, strength] = CAJON[char]
    hits.push(this.hit(this.players.cajon, 'cajon', sound, time, strength))
  }

  private knock(hits: Hit[], weight: number, onBeat: boolean, time: number) {
    if (!weight && !onBeat) return
    hits.push(this.hit(this.players.nudillos, 'nudillos', 'nudillo', time, weight ? 0.45 + weight * 0.55 : 0.3))
  }

  private hit(player: Player, voice: Voice, sound: SoundName, time: number, strength: number): Hit {
    const h = this.params.human
    player.drift = player.drift * 0.82 + this.gauss() * 0.57
    const offset = 2 * h * (player.lean + player.drift * DRIFT + this.gauss() * JITTER)
    const limit = Math.min(MAX_OFFSET, (60 / this.bpm / this.grid.sub) * 0.16)
    const swell = 1 + 0.08 * h * Math.sin((Math.PI * this.step) / this.grid.steps)
    return {
      time: time + Math.max(-limit, Math.min(limit, offset)),
      voice,
      sound,
      velocity: Math.max(0.08, Math.min(1, strength * swell * (1 + this.gauss() * 0.16 * h))),
      rate: player.size * (1 + this.gauss() * 0.025 * h),
      pan: player.pan,
    }
  }

  private gauss(): number {
    const u = 1 - this.random()
    const n = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * this.random())
    return Math.max(-2.5, Math.min(2.5, n))
  }
}
