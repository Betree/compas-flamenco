import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { t } from '../i18n'
import type { Palo } from '../music/palos'
import { Minus, Plus } from './icons'

type Props = { palo: Palo; bpm: number; onChange: (bpm: number) => void }

export function Tempo({ palo, bpm, onChange }: Props) {
  const { min, max, low, high } = palo.tempo
  const at = (v: number) => `${((v - min) / (max - min)) * 100}%`
  const usual = bpm >= low && bpm <= high
  return (
    <section className="tempo" aria-label={t.tempo}>
      <div className="tempo-row">
        <Stepper label={t.slower} by={-1} bpm={bpm} onChange={onChange}>
          <Minus />
        </Stepper>
        <label className="tempo-value">
          <BpmField bpm={bpm} onChange={onChange} />
          <span>{t.unit}</span>
        </label>
        <Stepper label={t.faster} by={1} bpm={bpm} onChange={onChange}>
          <Plus />
        </Stepper>
      </div>
      <input
        id="tempo"
        className="range usual"
        type="range"
        min={min}
        max={max}
        value={bpm}
        aria-label={t.tempo}
        aria-valuetext={usual ? `${bpm}, ${t.usual}` : String(bpm)}
        title={`${t.usual} : ${low}–${high}`}
        style={{ '--v': at(bpm), '--lo': at(low), '--hi': at(high) } as CSSProperties}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </section>
  )
}

function BpmField({ bpm, onChange }: { bpm: number; onChange: (bpm: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => {
    const value = Number(draft)
    if (draft && Number.isFinite(value) && value > 0) onChange(value)
    setDraft(null)
  }
  return (
    <input
      id="bpm"
      type="text"
      inputMode="numeric"
      autoComplete="off"
      maxLength={3}
      aria-label={`${t.tempo}, ${t.unit}`}
      value={draft ?? bpm}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setDraft(e.target.value.replace(/\D/g, ''))}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') setDraft(null)
      }}
    />
  )
}

/** Un appui change d'une unité, un appui long défile de plus en plus vite. */
function Stepper({ label, by, bpm, onChange, children }: { label: string; by: number; bpm: number; onChange: (bpm: number) => void; children: React.ReactNode }) {
  const live = useRef({ bpm, onChange })
  live.current = { bpm, onChange }
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const held = useRef(false)

  const stop = () => clearTimeout(timer.current)
  useEffect(() => stop, [])

  const repeat = (delay: number) => {
    timer.current = setTimeout(() => {
      held.current = true
      live.current.onChange(live.current.bpm + by)
      repeat(Math.max(28, Math.min(130, delay) * 0.93))
    }, delay)
  }

  return (
    <button
      className="round"
      aria-label={label}
      onPointerDown={() => {
        held.current = false
        repeat(380)
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        if (!held.current) onChange(bpm + by)
        held.current = false
      }}
    >
      {children}
    </button>
  )
}
