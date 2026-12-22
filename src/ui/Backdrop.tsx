import { useEffect, useRef } from 'react'
import type { Palette } from '../music/palos'
import { css, mix, rgb, type RGB } from './color'
import { onPulse } from './pulses'
import { TURN } from './shape'

type Wave = { x: number; y: number; force: number; age: number }
type Petal = {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  angle: number
  spin: number
  flip: number
  flutter: number
  age: number
  life: number
  tint: number
}

const GAP = 46
const SPEED = 620
const MAX_PETALS = 110

/**
 * Le décor : un tissu à lunares qui ondule. Chaque accent y lance une onde et une
 * poignée de pétales. Tout reste dans deux tons proches pour laisser lire le texte.
 */
export function Backdrop({ palette }: { palette: Palette }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const target = useRef(palette)
  useEffect(() => {
    target.current = palette
  }, [palette])
  useEffect(() => paint(canvas.current!, () => target.current), [])
  return <canvas ref={canvas} className="backdrop" aria-hidden="true" />
}

function paint(canvas: HTMLCanvasElement, getPalette: () => Palette): () => void {
  const ctx = canvas.getContext('2d')!
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const initial = getPalette()
  const colors = { bg: rgb(initial.bg), petal: rgb(initial.petal), ink: rgb(initial.ink), accent: rgb(initial.accent) }
  let waves: Wave[] = []
  let petals: Petal[] = []
  let width = 0
  let height = 0
  let left = 0
  let top = 0
  let last = performance.now()
  let drop = 0
  /** Zone de l'horloge. Au-delà les pétales s'estompent, pour ne pas gêner le texte. */
  let stage = { y: 0, half: Infinity }
  let frame = 0

  const resize = new ResizeObserver(() => {
    const dpr = Math.min(2, devicePixelRatio || 1)
    const box = canvas.getBoundingClientRect()
    width = box.width
    height = box.height
    left = box.left
    top = box.top
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  })
  resize.observe(canvas)

  const toss = (x: number, y: number, vx: number, vy: number) => {
    if (petals.length >= MAX_PETALS) return
    petals.push({
      x,
      y,
      vx,
      vy,
      size: 7 + Math.random() * 9,
      angle: Math.random() * TURN,
      spin: (Math.random() - 0.5) * 5,
      flip: Math.random() * TURN,
      flutter: 3 + Math.random() * 4,
      age: 0,
      life: 1.7 + Math.random() * 1.1,
      tint: Math.random(),
    })
  }

  const off = onPulse((pulse) => {
    if (calm.matches || document.hidden) return
    const x = pulse.x - left
    const y = pulse.y - top
    waves.push({ x: pulse.cx - left, y: pulse.cy - top, force: pulse.force * (pulse.first ? 1.25 : 0.8), age: 0 })
    if (waves.length > 6) waves.shift()
    stage = { y: pulse.cy - top, half: Math.hypot(pulse.x - pulse.cx, pulse.y - pulse.cy) * 1.12 }
    if (pulse.force < 0.6) return
    const out = Math.atan2(pulse.y - pulse.cy, pulse.x - pulse.cx)
    const count = pulse.first ? 9 : 4
    for (let i = 0; i < count; i++) {
      const angle = out + (Math.random() - 0.5) * 1.7
      const speed = 90 + Math.random() * 230
      toss(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed - 70)
    }
  })

  const draw = (wall: number) => {
    frame = requestAnimationFrame(draw)
    const dt = Math.min(0.05, (wall - last) / 1000)
    last = wall
    if (!width) return
    const goal = getPalette()
    const ease = 1 - Math.exp(-dt / 0.13)
    for (const key of ['bg', 'petal', 'ink', 'accent'] as const) colors[key] = mix(colors[key], rgb(goal[key]), ease)
    const still = calm.matches
    const time = still ? 0 : wall / 1000

    ctx.clearRect(0, 0, width, height)
    for (const wave of waves) wave.age += dt
    waves = waves.filter((wave) => wave.age * SPEED < Math.hypot(width, height) + 200)

    // Trois teintes selon la hauteur de l'onde : un seul tracé par teinte.
    const bands = [new Path2D(), new Path2D(), new Path2D()]
    const rows = Math.ceil(height / (GAP * 0.87)) + 1
    const cols = Math.ceil(width / GAP) + 2
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        let x = (col - (row % 2 ? 0 : 0.5)) * GAP
        let y = row * GAP * 0.87
        // Le tissu respire en diagonale, même au repos.
        const sway = Math.sin(x * 0.011 + y * 0.008 - time * 1.15) * 0.5 + Math.sin(x * -0.006 + y * 0.013 - time * 0.7) * 0.5
        let lift = 0
        for (const wave of waves) {
          const dx = x - wave.x
          const dy = y - wave.y
          const far = Math.hypot(dx, dy) || 1
          const near = (far - wave.age * SPEED) / 62
          if (near > 2.5 || near < -2.5) continue
          const crest = wave.force * Math.exp(-near * near) * Math.exp(-wave.age * 1.15)
          lift += crest
          x += (dx / far) * crest * 9
          y += (dy / far) * crest * 9
        }
        const radius = 5.2 + sway * 2 + Math.min(1.3, lift) * 7.5
        const path = bands[lift > 0.42 ? 2 : lift > 0.12 ? 1 : 0]
        path.moveTo(x + radius, y)
        path.arc(x, y, radius, 0, TURN)
      }
    }
    bands.forEach((path, i) => {
      ctx.fillStyle = css(mix(colors.bg, colors.petal, [0.3, 0.52, 0.8][i]))
      ctx.fill(path)
    })

    if (still) return
    // Au repos, un pétale tombe de temps en temps.
    drop -= dt
    if (drop < 0) {
      drop = 0.7 + Math.random() * 0.9
      if (petals.length < 10) toss(Math.random() * width, -20, (Math.random() - 0.5) * 30, 40)
    }
    const drag = Math.exp(-dt * 1.5)
    petals = petals.filter((p) => (p.age += dt) < p.life * (p.vy > 30 ? 2.6 : 1.6) && p.y < height + 30)
    for (const p of petals) {
      p.vx = p.vx * drag + Math.sin(p.age * p.flutter) * 34 * dt
      p.vy = p.vy * drag + 118 * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.angle += p.spin * dt
      p.flip += p.flutter * dt
      const fade = Math.min(1, p.age * 8) * Math.min(1, Math.max(0, p.life * 1.6 - p.age) * 2)
      const away = 1 - 0.72 * Math.min(1, Math.max(0, (Math.abs(p.y - stage.y) - stage.half) / 40))
      drawPetal(ctx, p, css(tone(colors, p.tint), 0.92 * fade * away))
    }
  }
  frame = requestAnimationFrame(draw)
  return () => {
    cancelAnimationFrame(frame)
    resize.disconnect()
    off()
  }
}

const tone = (c: Record<keyof Palette, RGB>, tint: number): RGB =>
  tint < 0.5 ? mix(c.petal, c.accent, 0.25) : tint < 0.8 ? mix(c.petal, c.accent, 0.6) : mix(c.petal, c.ink, 0.75)

/** Un pétale d'œillet : pointe étroite, bord large et dentelé. */
function drawPetal(ctx: CanvasRenderingContext2D, p: Petal, color: string) {
  const s = p.size
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.rotate(p.angle)
  ctx.scale(0.25 + 0.75 * Math.abs(Math.cos(p.flip)), 1)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(0, s)
  ctx.bezierCurveTo(-s * 0.9, s * 0.35, -s * 0.95, -s * 0.5, -s * 0.62, -s * 0.72)
  ctx.lineTo(-s * 0.34, -s * 0.56)
  ctx.lineTo(-s * 0.08, -s * 0.86)
  ctx.lineTo(s * 0.2, -s * 0.6)
  ctx.lineTo(s * 0.6, -s * 0.74)
  ctx.bezierCurveTo(s * 0.95, -s * 0.5, s * 0.9, s * 0.35, 0, s)
  ctx.fill()
  ctx.restore()
}
