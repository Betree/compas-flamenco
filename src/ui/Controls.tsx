import type { CSSProperties, ReactNode } from 'react'
import { VOICES } from '../audio/sequencer'
import { t } from '../i18n'
import type { Settings } from '../state/settings'

type Option<T> = { value: T; label: string }

export function Segments<T extends string | number>({ name, legend, value, options, onChange }: { name: string; legend: string; value: T; options: Option<T>[]; onChange: (v: T) => void }) {
  return (
    <fieldset className="segments">
      <legend>{legend}</legend>
      <div>
        {options.map((o) => (
          <label key={o.value}>
            <input type="radio" name={name} id={`${name}-${o.value}`} checked={o.value === value} onChange={() => onChange(o.value)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function Fader({ id, label, value, onChange, low, high }: { id: string; label: ReactNode; value: number; onChange: (v: number) => void; low?: string; high?: string }) {
  return (
    <div className="fader">
      <div className="fader-label">{label}</div>
      <input
        id={id}
        className="range"
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={value}
        aria-labelledby={`${id}-label`}
        style={{ '--v': `${value * 100}%` } as CSSProperties}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {low && (
        <div className="ends" aria-hidden="true">
          <span>{low}</span>
          <span>{high}</span>
        </div>
      )}
    </div>
  )
}

export function Controls({ settings, set }: { settings: Settings; set: (patch: Partial<Settings>) => void }) {
  const s = settings
  return (
    <div className="controls">
      <section>
        <h3>{t.mix}</h3>
        {VOICES.map((voice) => {
          const off = !!s.silenced[voice]
          return (
            <div key={voice} className={off ? 'voice off' : 'voice'}>
              <Fader
                id={`mix-${voice}`}
                value={off ? 0 : s.mix[voice]}
                onChange={(v) => set({ mix: { ...s.mix, [voice]: v }, silenced: { ...s.silenced, [voice]: false } })}
                label={
                  <button className="toggle" aria-pressed={!off} onClick={() => set({ silenced: { ...s.silenced, [voice]: !off } })}>
                    <i />
                    <span id={`mix-${voice}-label`}>{t[voice]}</span>
                  </button>
                }
              />
            </div>
          )
        })}
        <Segments
          name="hands"
          legend={t.hands}
          value={s.hands}
          onChange={(hands) => set({ hands })}
          options={[
            { value: 'auto', label: t.auto },
            { value: 'clara', label: t.clara },
            { value: 'sorda', label: t.sorda },
          ]}
        />
      </section>
      <section>
        <h3>{t.character}</h3>
        <Fader id="human" label={<span id="human-label">{t.human}</span>} value={s.human} onChange={(human) => set({ human })} low={t.humanLow} high={t.humanHigh} />
        <Fader id="improv" label={<span id="improv-label">{t.improv}</span>} value={s.improv} onChange={(improv) => set({ improv })} low={t.improvLow} high={t.improvHigh} />
        <Fader id="room" label={<span id="room-label">{t.room}</span>} value={s.room} onChange={(room) => set({ room })} low={t.roomLow} high={t.roomHigh} />
      </section>
      <section>
        <h3>{t.practice}</h3>
        <Segments
          name="mute"
          legend={t.mute}
          value={s.mute}
          onChange={(mute) => set({ mute })}
          options={[
            { value: 0, label: t.off },
            { value: 1, label: t.mute1 },
            { value: 2, label: t.mute2 },
          ]}
        />
        <Segments
          name="speed"
          legend={t.speed}
          value={s.speedUp}
          onChange={(speedUp) => set({ speedUp })}
          options={[
            { value: 0, label: t.off },
            { value: 1, label: '+1' },
            { value: 2, label: '+2' },
            { value: 5, label: '+5' },
          ]}
        />
      </section>
    </div>
  )
}
