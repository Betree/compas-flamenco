import { useEffect, useRef } from 'react'
import type { Engine } from '../audio/engine'
import { t } from '../i18n'
import { gridOf } from '../music/pattern'
import type { Palo, Palette, Variant } from '../music/palos'
import { css, mix, rgb, type RGB } from './color'
import { emitPulse } from './pulses'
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

const BLACK: RGB = [0, 0, 0]
/** Rayon de l'anneau, en fraction de la largeur du canvas. */
const RING = 0.415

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

/** Volants de la fleur, du bord vers le cœur. */
const FLOUNCES = 5
/** Fronces par volant. */
const PLEATS = [30, 26, 22, 18, 14]
/** Points du contour d'un volant. */
const OUTLINE = 360

/** Valeur d'un profil à un angle quelconque, interpolée entre deux points. */
function at(profile: Float32Array, theta: number): number {
  const place = (theta / TURN) * POINTS
  const i = Math.floor(place)
  const a = profile[i % POINTS]
  return a + (profile[(i + 1) % POINTS] - a) * (place - i)
}

/** Boucle de dessin. Tout ce qui bouge glisse vers sa cible, jamais de saut. */
function paint(canvas: HTMLCanvasElement, engine: Engine, getScene: () => Scene): () => void {
  const ctx = canvas.getContext('2d')!
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const lobes = Float32Array.from(getScene().lobes)
  // L'énergie d'une frappe naît au cœur et gagne chaque volant avec un peu de retard.
  const push = Array.from({ length: FLOUNCES }, () => new Float32Array(POINTS))
  const colors = { ...getScene().colors }
  const glow: number[] = []
  const outline = new Float32Array(OUTLINE * 2)
  let sparks: { angle: number; age: number; force: number }[] = []
  let ripples: { angle: number; age: number }[] = []
  let twirl = 0
  let twirlSpeed = 0
  let presence = 0
  let dim = 0
  let pop = 0
  let label = ''
  let strong = false
  let seen = ''
  let idle = 0
  let size = 0
  let last = performance.now()
  let frame = 0

  const resize = new ResizeObserver(() => {
    const dpr = Math.min(2.5, devicePixelRatio || 1)
    size = canvas.clientWidth
    canvas.width = canvas.height = Math.round(size * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  })
  resize.observe(canvas)
  void document.fonts?.load('italic 500 80px "Bodoni Moda Variable"')
  void document.fonts?.load('650 14px "Hanken Grotesk Variable"')

  const strike = (angle: number, force: number, beats: number) => {
    const spread = Math.min(0.42, (TURN / beats) * 0.55)
    const core = push[FLOUNCES - 1]
    for (let i = 0; i < POINTS; i++) core[i] += force * Math.exp(-((arc((i / POINTS) * TURN, angle) / spread) ** 2))
  }
  const announce = (angle: number, force: number, first: boolean) => {
    const box = canvas.getBoundingClientRect()
    const cx = box.left + box.width / 2
    const cy = box.top + box.height / 2
    const ring = box.width * RING
    emitPulse({ x: cx + Math.sin(angle) * ring, y: cy - Math.cos(angle) * ring, cx, cy, force, first })
  }

  const draw = (wall: number) => {
    frame = requestAnimationFrame(draw)
    const dt = Math.min(0.05, (wall - last) / 1000)
    last = wall
    if (!size) return

    const { palo, variant, lobes: target, colors: goal } = getScene()
    const grid = gridOf(palo, variant)
    const ease = 1 - Math.exp(-dt / 0.13)
    for (const key of ['bg', 'petal', 'ink', 'accent'] as const) colors[key] = mix(colors[key], goal[key], ease)
    const still = calm.matches

    // Ce qu'on entend maintenant.
    const now = engine.now()
    const live = now && now.step.paloId === palo.id ? now : undefined
    if (live) {
      const id = `${palo.id}/${live.step.cycle}/${live.step.step}`
      if (id !== seen) {
        seen = id
        const { step, weight, muted, hits } = live.step
        const angle = angleOf(palo, step)
        const loudest = Math.max(0, ...hits.map((h) => h.velocity))
        strike(angle, muted ? 0 : Math.max(weight, loudest * 0.5), grid.beats)
        glow[step] = 1
        if (!muted) {
          const contra = hits.find((h) => h.voice === 'contras')
          if (contra) sparks.push({ angle, age: 0, force: contra.velocity })
          if (weight > 0.6) {
            ripples.push({ angle, age: 0 })
            // La jupe tourne d'un côté puis de l'autre, comme sur un remate.
            twirlSpeed += (step === 0 ? 1.7 : 0.8) * weight * (twirl > 0 ? -1 : 1)
            announce(angle, weight, step === 0)
          }
        }
        const spoken = step % palo.sub === 0 ? palo.labels[step / palo.sub] : ''
        if (spoken) {
          label = spoken
          pop = weight ? 1 : 0.45
          strong = weight > 0.5
        }
      }
    } else {
      seen = ''
      // Au repos, l'horloge fait défiler le compás en silence, au ralenti.
      if (!still && !now) {
        const before = Math.floor(idle)
        idle = (idle + dt * palo.sub * 1.7) % grid.steps
        const step = Math.floor(idle)
        if (step !== before && grid.weights[step]) {
          const weight = grid.weights[step]
          strike(angleOf(palo, step), weight * 0.62, grid.beats)
          glow[step] = weight * 0.55
          twirlSpeed += 0.35 * weight * (twirl > 0 ? -1 : 1)
          announce(angleOf(palo, step), weight * 0.45, false)
        }
      }
    }

    presence += ((live ? 1 : 0) - presence) * (1 - Math.exp(-dt / 0.12))
    dim += ((live?.step.muted ? 1 : 0) - dim) * (1 - Math.exp(-dt / 0.15))
    pop *= Math.exp(-dt / 0.11)
    twirlSpeed += (-twirl * 62 - twirlSpeed * 5.5) * dt
    twirl += twirlSpeed * dt
    const fall = Math.exp(-dt / 0.16)
    const follow = 1 - Math.exp(-dt / 0.032)
    for (let i = 0; i < POINTS; i++) {
      lobes[i] += (target[i] - lobes[i]) * ease
      push[FLOUNCES - 1][i] = Math.min(1.35, push[FLOUNCES - 1][i]) * fall
      for (let k = FLOUNCES - 2; k >= 0; k--) push[k][i] += (push[k + 1][i] - push[k][i]) * follow
    }

    const c = size / 2
    const ring = size * RING
    ctx.clearRect(0, 0, size, size)
    ctx.lineJoin = 'round'

    for (let k = 0; k < FLOUNCES; k++) drawFlounce(k, c, ring, wall, still)

    // L'anneau.
    ctx.lineWidth = Math.max(1, size * 0.003)
    ctx.strokeStyle = css(mix(colors.bg, colors.ink, 0.34))
    ctx.beginPath()
    ctx.arc(c, c, ring, 0, TURN)
    ctx.stroke()

    // Les contretemps : un éclat bref, à l'extérieur.
    sparks = sparks.filter((s) => (s.age += dt) < 0.28)
    ctx.lineCap = 'round'
    for (const { angle, age, force } of sparks) {
      const k = age / 0.28
      ctx.strokeStyle = css(colors.accent, (1 - k) * presence)
      ctx.lineWidth = size * 0.007 * (1 - k * 0.6)
      ctx.beginPath()
      for (const side of [-0.055, 0, 0.055]) {
        const [sin, cos] = [Math.sin(angle + side), Math.cos(angle + side)]
        const from = ring + size * (0.018 + 0.026 * k)
        const to = from + size * (0.014 + 0.022 * force) * (side ? 0.7 : 1)
        ctx.moveTo(c + sin * from, c - cos * from)
        ctx.lineTo(c + sin * to, c - cos * to)
      }
      ctx.stroke()
    }

    // L'aiguille : une comète.
    if (live && presence > 0.02) {
      const head = angleOf(palo, live.step.step + live.progress) - Math.PI / 2
      const tail = Math.min(1.5, (TURN / grid.beats) * 1.9)
      ctx.lineCap = 'butt'
      for (let i = 0; i < 26; i++) {
        const k = (i + 1) / 26
        ctx.strokeStyle = css(colors.accent, presence * k ** 2 * (1 - dim * 0.5))
        ctx.lineWidth = size * (0.003 + 0.011 * k)
        ctx.beginPath()
        ctx.arc(c, c, ring, head - tail * (1 - i / 26), head - tail * (1 - k) + 0.006)
        ctx.stroke()
      }
      ctx.fillStyle = css(colors.accent, presence)
      ctx.beginPath()
      ctx.arc(c + Math.cos(head) * ring, c + Math.sin(head) * ring, size * 0.0125, 0, TURN)
      ctx.fill()
    }

    ripples = ripples.filter((r) => (r.age += dt) < 0.55)
    if (!still) {
      for (const { angle, age } of ripples) {
        const k = age / 0.55
        ctx.strokeStyle = css(colors.accent, 0.8 * (1 - k) ** 2)
        ctx.lineWidth = size * 0.009 * (1 - k)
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
      const s = size * 0.056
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
      ctx.fillStyle = css(mix(colors.bg, colors.ink, (strong ? 1 : 0.8) * (1 - dim * 0.4)), presence)
      ctx.font = `italic 500 ${(size * 0.185 * grow).toFixed(1)}px "Bodoni Moda Variable", "Bodoni 72", Didot, serif`
      ctx.textBaseline = 'alphabetic'
      const m = ctx.measureText(label)
      const lift = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2
      ctx.fillText(label, c + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, c + lift)
    }
  }

  /** Un volant : l'ombre dessous, le tissu froncé, son galon et ses plis. */
  function drawFlounce(k: number, c: number, ring: number, wall: number, still: boolean) {
    const heart = k === FLOUNCES - 1
    const pleats = PLEATS[k]
    const energy = push[k]
    const depth = k / (FLOUNCES - 1)
    // Les volants du bord tournent plus et plus tard : le tissu a du poids.
    const turn = still ? 0 : twirl * (1 - depth * 0.8) + 0.05 * Math.sin(wall / 1700 - k * 0.7)
    const slide = still ? k : wall / 5200 + k * 1.3

    const edge = (theta: number) => {
      const petal = at(lobes, theta)
      const push = still ? 0 : at(energy, theta)
      const lobe = petal * (1 - depth * 0.72)
      const swell = push * (0.19 - depth * 0.09)
      // Fronces : bord rond, creux pincés.
      const scallop = Math.abs(Math.sin((theta * pleats) / 2 + slide)) ** 0.7 - 0.6
      const full = 0.05 + 0.02 * petal + push * 0.03
      return ring * (0.545 - depth * 0.27 + 0.3 * lobe + swell) * (1 - dim * 0.16) * (1 + full * scallop)
    }

    // Le même contour sert à l'ombre, au galon et au tissu : on ne le calcule qu'une fois.
    for (let j = 0; j < OUTLINE; j++) {
      const theta = (j / OUTLINE) * TURN
      const r = edge(theta)
      outline[j * 2] = Math.sin(theta + turn) * r
      outline[j * 2 + 1] = -Math.cos(theta + turn) * r
    }
    const contour = (scale: number, shift: number) => {
      ctx.beginPath()
      for (let j = 0; j < OUTLINE; j++) ctx.lineTo(c + outline[j * 2] * scale, c + outline[j * 2 + 1] * scale + shift)
      ctx.closePath()
      ctx.fill()
    }

    const cloth = mix(mix(colors.petal, colors.bg, depth * 0.62), colors.bg, dim * 0.5)
    const trim = mix(cloth, mix(colors.accent, colors.ink, 0.35), 0.72 - depth * 0.25)
    const shade = mix(colors.bg, BLACK, 0.24)

    ctx.fillStyle = css(shade, 0.55)
    contour(1.015, size * 0.012)
    if (heart) {
      ctx.fillStyle = css(mix(colors.bg, BLACK, 0.1))
      contour(1, 0)
      return
    }
    ctx.fillStyle = css(trim)
    contour(1, 0)
    ctx.fillStyle = css(cloth)
    contour(0.968, 0)

    // Un pli en pointe au creux de chaque fronce.
    ctx.beginPath()
    for (let p = 0; p < pleats; p++) {
      const theta = ((((p * Math.PI - slide) * 2) / pleats) % TURN + TURN) % TURN
      const r = edge(theta) * 0.968
      const inner = r - ring * (0.12 + 0.13 * at(lobes, theta) * (1 - depth) + 0.06 * at(energy, theta))
      const half = (TURN / pleats) * 0.15
      ctx.moveTo(c + Math.sin(theta + turn - half) * r, c - Math.cos(theta + turn - half) * r)
      ctx.lineTo(c + Math.sin(theta + turn * 0.9) * inner, c - Math.cos(theta + turn * 0.9) * inner)
      ctx.lineTo(c + Math.sin(theta + turn + half) * r, c - Math.cos(theta + turn + half) * r)
    }
    ctx.fillStyle = css(mix(cloth, shade, 0.42))
    ctx.fill()
  }

  frame = requestAnimationFrame(draw)
  return () => {
    cancelAnimationFrame(frame)
    resize.disconnect()
  }
}
