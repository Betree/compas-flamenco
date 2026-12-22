import { useEffect, useRef } from 'react'
import type { Engine } from '../audio/engine'
import { t } from '../i18n'
import { gridOf } from '../music/pattern'
import type { Palo, Palette, Variant } from '../music/palos'
import { css, mix, rgb, type RGB } from './color'
import { angleOf, arc, petals, POINTS, TURN } from './shape'

type Props = {
  engine: Engine
  palo: Palo
  variant: Variant
  playing: boolean
  onToggle: () => void
  onSwipe: (direction: 1 | -1) => void
}

type Scene = { palo: Palo; variant: Variant; lobes: Float32Array; colors: Record<keyof Palette, RGB> }

const WHITE: RGB = [255, 255, 255]

const sceneOf = (palo: Palo, variant: Variant): Scene => {
  const { bg, petal, ink, accent } = palo.palette
  return { palo, variant, lobes: petals(palo, variant), colors: { bg: rgb(bg), petal: rgb(petal), ink: rgb(ink), accent: rgb(accent) } }
}

export function Clock({ engine, palo, variant, playing, onToggle, onSwipe }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const scene = useRef<Scene>(null)
  scene.current ??= sceneOf(palo, variant)
  const down = useRef<{ x: number; y: number } | null>(null)
  const swiped = useRef(false)

  useEffect(() => {
    scene.current = sceneOf(palo, variant)
  }, [palo, variant])

  useEffect(() => paint(canvas.current!, engine, () => scene.current!), [engine])

  return (
    <button
      className="clock"
      aria-label={playing ? t.stop : t.play}
      onPointerDown={(e) => {
        down.current = { x: e.clientX, y: e.clientY }
        swiped.current = false
      }}
      onPointerUp={(e) => {
        const from = down.current
        down.current = null
        if (!from) return
        const dx = e.clientX - from.x
        if (Math.abs(dx) > 48 && Math.abs(dx) > 1.5 * Math.abs(e.clientY - from.y)) {
          swiped.current = true
          onSwipe(dx < 0 ? 1 : -1)
        }
      }}
      onClick={() => {
        if (!swiped.current) onToggle()
        swiped.current = false
      }}
    >
      <canvas ref={canvas} role="img" aria-label={`${t.clock}, ${palo.name}`} />
    </button>
  )
}

/** Boucle de dessin. Tout ce qui bouge glisse vers sa cible, jamais de saut. */
function paint(canvas: HTMLCanvasElement, engine: Engine, getScene: () => Scene): () => void {
  const ctx = canvas.getContext('2d')!
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const lobes = Float32Array.from(getScene().lobes)
  const energy = new Float32Array(POINTS)
  const wave = new Float32Array(POINTS)
  const colors = { ...getScene().colors }
  let glow: number[] = []
  let presence = 0
  let dim = 0
  let pop = 0
  let label = ''
  let strong = false
  let seen = ''
  let ripples: { angle: number; age: number }[] = []
  let size = 0
  let last = performance.now()
  let frame = 0

  const resize = new ResizeObserver(() => {
    const dpr = Math.min(3, devicePixelRatio || 1)
    size = canvas.clientWidth
    canvas.width = canvas.height = Math.round(size * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  })
  resize.observe(canvas)
  void document.fonts?.load('italic 500 80px "Bodoni Moda Variable"')
  void document.fonts?.load('650 14px "Hanken Grotesk Variable"')

  const draw = (wall: number) => {
    frame = requestAnimationFrame(draw)
    const dt = Math.min(0.05, (wall - last) / 1000)
    last = wall
    if (!size) return

    const { palo, variant, lobes: target, colors: goal } = getScene()
    const grid = gridOf(palo, variant)
    const ease = 1 - Math.exp(-dt / 0.13)
    for (const key of ['bg', 'petal', 'ink', 'accent'] as const) colors[key] = mix(colors[key], goal[key], ease)

    // Ce qu'on entend maintenant.
    const now = engine.now()
    const live = now && now.step.paloId === palo.id ? now : undefined
    if (live) {
      const id = `${palo.id}/${live.step.cycle}/${live.step.step}`
      if (id !== seen) {
        seen = id
        const { step, weight, muted } = live.step
        const angle = angleOf(palo, step)
        const force = muted ? 0 : Math.max(weight, ...live.step.hits.map((h) => h.velocity * 0.45), 0)
        const spread = Math.min(0.42, (TURN / grid.beats) * 0.55)
        for (let i = 0; i < POINTS; i++) energy[i] += force * Math.exp(-((arc((i / POINTS) * TURN, angle) / spread) ** 2))
        glow[step] = 1
        if (weight === 1 && !muted) ripples.push({ angle, age: 0 })
        const spoken = step % palo.sub === 0 ? palo.labels[step / palo.sub] : ''
        if (spoken) {
          label = spoken
          pop = weight ? 1 : 0.45
          strong = weight > 0.5
        }
      }
    } else {
      seen = ''
    }

    presence += ((live ? 1 : 0) - presence) * (1 - Math.exp(-dt / 0.12))
    dim += ((live?.step.muted ? 1 : 0) - dim) * (1 - Math.exp(-dt / 0.15))
    pop *= Math.exp(-dt / 0.11)
    for (let i = 0; i < POINTS; i++) {
      lobes[i] += (target[i] - lobes[i]) * ease
      energy[i] = Math.min(1.4, energy[i]) * Math.exp(-dt / 0.17)
      wave[i] += (energy[i] - wave[i]) * (1 - Math.exp(-dt / 0.09))
    }

    const c = size / 2
    const ring = size * 0.415
    const still = calm.matches
    ctx.clearRect(0, 0, size, size)

    // La fleur : trois volants superposés, du plus large au plus serré.
    const breath = still ? 0 : Math.sin(wall / 1900) * 0.012 * (1 - presence)
    const layers: [number, RGB, Float32Array, number][] = [
      [1, mix(colors.bg, colors.petal, 0.45), wave, 0.16],
      [0.79, colors.petal, energy, 0.12],
      [0.56, mix(colors.petal, WHITE, 0.09), wave, 0.08],
    ]
    layers.forEach(([scale, color, push, reach], depth) => {
      ctx.beginPath()
      for (let i = 0; i <= POINTS; i++) {
        const k = i % POINTS
        const theta = (k / POINTS) * TURN
        const frill = still ? 0 : 0.008 * Math.sin(theta * 30 + wall / 1400 + depth * 2) * (0.35 + lobes[k])
        const r =
          ring * scale * (0.47 + 0.4 * lobes[k] + breath * (depth + 1) + frill + (still ? 0 : push[k] * reach)) * (1 - dim * 0.16)
        const x = c + Math.sin(theta) * r
        const y = c - Math.cos(theta) * r
        if (i) ctx.lineTo(x, y)
        else ctx.moveTo(x, y)
      }
      ctx.fillStyle = css(mix(color, colors.bg, dim * 0.55))
      ctx.fill()
    })

    // L'anneau et l'aiguille.
    ctx.lineWidth = Math.max(1, size * 0.003)
    ctx.strokeStyle = css(mix(colors.bg, colors.ink, 0.28))
    ctx.beginPath()
    ctx.arc(c, c, ring, 0, TURN)
    ctx.stroke()

    if (live && presence > 0.02) {
      const head = angleOf(palo, live.step.step + live.progress) - Math.PI / 2
      const tail = Math.min(1.1, (TURN / grid.beats) * 1.3)
      ctx.lineWidth = size * 0.009
      for (let i = 0; i < 20; i++) {
        ctx.strokeStyle = css(colors.accent, presence * ((i + 1) / 20) ** 2 * (1 - dim * 0.5))
        ctx.beginPath()
        ctx.arc(c, c, ring, head - tail * (1 - i / 20), head - tail * (1 - (i + 1) / 20) + 0.004)
        ctx.stroke()
      }
    }

    ripples = ripples.filter((r) => (r.age += dt) < 0.55)
    if (!still) {
      for (const { angle, age } of ripples) {
        const k = age / 0.55
        ctx.strokeStyle = css(colors.accent, 0.7 * (1 - k) ** 2)
        ctx.lineWidth = size * 0.006 * (1 - k)
        ctx.beginPath()
        ctx.arc(c + Math.sin(angle) * ring, c - Math.cos(angle) * ring, size * (0.045 + 0.036 * (1 - (1 - k) ** 3)), 0, TURN)
        ctx.stroke()
      }
    }

    // Les lunares : un par temps, gros sur les accents.
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (let step = 0; step < grid.steps; step++) {
      const onBeat = step % palo.sub === 0
      const weight = grid.weights[step]
      if (!onBeat && !weight) continue
      glow[step] = (glow[step] ?? 0) * Math.exp(-dt / 0.2)
      const lit = glow[step]
      const angle = angleOf(palo, step)
      const x = c + Math.sin(angle) * ring
      const y = c - Math.cos(angle) * ring
      const big = weight > 0.5
      const base = big ? 0.026 + 0.017 * weight : weight ? 0.017 : 0.0125
      const radius = size * base * (1 + (still ? 0 : lit * (big ? 0.32 : 0.55)))
      const rest = big ? mix(colors.bg, colors.ink, 0.72 + 0.28 * weight) : mix(colors.bg, colors.ink, 0.62)
      ctx.beginPath()
      ctx.arc(x, y, radius, 0, TURN)
      ctx.fillStyle = css(mix(rest, colors.accent, Math.min(1, lit * 1.2)))
      ctx.fill()
      const text = onBeat ? palo.labels[step / palo.sub] : 'y'
      if (big && text) {
        ctx.fillStyle = css(colors.bg)
        ctx.font = `650 ${(size * 0.036 * (0.8 + 0.2 * weight)).toFixed(1)}px "Hanken Grotesk Variable", sans-serif`
        ctx.fillText(text, x, y + size * 0.002)
      }
    }

    // Au centre : le temps qu'on compte, ou l'invitation à jouer.
    if (presence < 0.98) {
      const s = size * 0.062
      ctx.fillStyle = css(colors.ink, 1 - presence)
      ctx.beginPath()
      ctx.moveTo(c - s * 0.62, c - s)
      ctx.lineTo(c + s * 1.06, c)
      ctx.lineTo(c - s * 0.62, c + s)
      ctx.closePath()
      ctx.fill()
    }
    if (presence > 0.02 && label) {
      const grow = 1 + (still ? 0 : pop * 0.16)
      ctx.fillStyle = css(mix(mix(colors.petal, colors.ink, strong ? 1 : 0.72), colors.bg, dim * 0.4), presence)
      ctx.font = `italic 500 ${(size * 0.215 * grow).toFixed(1)}px "Bodoni Moda Variable", "Bodoni 72", Didot, serif`
      ctx.textBaseline = 'alphabetic'
      const m = ctx.measureText(label)
      const lift = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2
      ctx.fillText(label, c + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, c + lift)
    }
  }
  frame = requestAnimationFrame(draw)
  return () => {
    cancelAnimationFrame(frame)
    resize.disconnect()
    glow = []
  }
}
