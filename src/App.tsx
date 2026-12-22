import { useCallback, useEffect, useRef, useState } from 'react'
import { Engine, type EngineState } from './audio/engine'
import { lang, t } from './i18n'
import { getPalo, getVariant, PALOS } from './music/palos'
import { bpmOf, clampBpm, toMix, toParams, useSettings, type Settings } from './state/settings'
import { Backdrop } from './ui/Backdrop'
import { Clock } from './ui/Clock'
import { Controls, Segments } from './ui/Controls'
import { useBackButton, useMedia, useSystemBars, useTap, useWakeLock } from './ui/hooks'
import { Chevron, PlayStop, Sliders } from './ui/icons'
import { Palos } from './ui/Palos'
import { Sheet } from './ui/Sheet'
import { Tempo } from './ui/Tempo'

export function App() {
  const [settings, setSettings] = useSettings()
  const [state, setState] = useState<EngineState>('stopped')
  const [sheet, setSheet] = useState<'palos' | 'controls' | null>(null)
  const [tapped, setTapped] = useState(0)
  const wide = useMedia('(min-width: 1080px) and (min-height: 600px)')
  const [engine] = useState(() => new Engine(toParams(settings), toMix(settings), settings.room))

  const palo = getPalo(settings.palo)
  const variant = getVariant(palo, settings.variant[palo.id])
  const bpm = bpmOf(settings)
  const playing = state === 'playing' || state === 'loading'

  const set = useCallback((patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch })), [setSettings])
  const setBpm = useCallback(
    (value: number) => setSettings((s) => ({ ...s, bpm: { ...s.bpm, [s.palo]: clampBpm(s.palo, value) } })),
    [setSettings],
  )
  const shiftPalo = useCallback(
    (by: 1 | -1) =>
      setSettings((s) => {
        const i = PALOS.findIndex((p) => p.id === s.palo)
        return { ...s, palo: PALOS[(i + by + PALOS.length) % PALOS.length].id }
      }),
    [setSettings],
  )
  const tap = useTap(setBpm)
  const toggle = useCallback(() => engine.toggle(), [engine])

  useEffect(() => {
    engine.onState = setState
    engine.onTempo = setBpm
    void engine.preload().catch(() => {})
  }, [engine, setBpm])
  useEffect(() => engine.setParams(toParams(settings)), [engine, settings])
  useEffect(() => engine.setMix(toMix(settings), settings.room), [engine, settings])
  useWakeLock(playing)
  useSystemBars(palo.palette.bg)
  useBackButton(() => {
    if (sheet) setSheet(null)
    return sheet !== null
  })

  useEffect(() => {
    const root = document.documentElement
    for (const [name, value] of Object.entries(palo.palette)) root.style.setProperty(`--${name}`, value)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', palo.palette.bg)
  }, [palo])

  const bpmRef = useRef(bpm)
  bpmRef.current = bpm
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return
      if (target.matches('input[type="text"]')) return
      const step = e.shiftKey ? 5 : 1
      if (e.key === ' ') toggle()
      else if (target.matches('input')) return
      else if (e.key === 'ArrowUp') setBpm(bpmRef.current + step)
      else if (e.key === 'ArrowDown') setBpm(bpmRef.current - step)
      else if (e.key === 'ArrowRight') shiftPalo(1)
      else if (e.key === 'ArrowLeft') shiftPalo(-1)
      else if (e.key.toLowerCase() === 't') tap()
      else return
      e.preventDefault()
    }
    // Un bouton qui a le focus réagit à Espace au relâchement : on garde Espace pour jouer.
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ' && (e.target as HTMLElement).matches('button') && !document.querySelector('dialog[open]')) e.preventDefault()
    }
    addEventListener('keydown', onKey)
    addEventListener('keyup', onKeyUp)
    return () => {
      removeEventListener('keydown', onKey)
      removeEventListener('keyup', onKeyUp)
    }
  }, [toggle, setBpm, shiftPalo, tap])

  const palos = (
    <Palos
      current={palo.id}
      onPick={(id) => {
        set({ palo: id })
        setSheet(null)
      }}
    />
  )
  const controls = <Controls settings={settings} set={set} />

  return (
    <div className="app">
      <Backdrop palette={palo.palette} />
      {wide && <aside className="left">{palos}</aside>}
      <main>
        <header className="title">
          <h1 className={palo.name.length > 14 ? 'long' : undefined}>
            {wide ? (
              palo.name
            ) : (
              <button onClick={() => setSheet('palos')} aria-label={`${palo.name}. ${t.choose}`}>
                {palo.name}
                <Chevron />
              </button>
            )}
          </h1>
          <p>{palo.about[lang]}</p>
          {palo.variants.length > 1 && (
            <Segments
              name="variant"
              legend={t.accents}
              value={variant.id}
              onChange={(id) => set({ variant: { ...settings.variant, [palo.id]: id } })}
              options={palo.variants.map((v) => ({ value: v.id, label: v.label }))}
            />
          )}
        </header>
        <div className="stage">
          <Clock engine={engine} palo={palo} variant={variant} playing={playing} onToggle={toggle} onSwipe={shiftPalo} />
        </div>
        <div className="dock">
          {state === 'error' && (
            <button className="error" onClick={toggle}>
              {t.loadError}
            </button>
          )}
          <Tempo palo={palo} bpm={bpm} onChange={setBpm} />
          <div className="actions">
            <button className="pill" onPointerDown={(e) => e.button === 0 && setTapped(tap())} onClick={(e) => e.detail === 0 && setTapped(tap())}>
              {tapped === 1 ? t.tapHint : t.tap}
            </button>
            <button className="play" aria-label={playing ? t.stop : t.play} aria-busy={state === 'loading'} onClick={toggle}>
              <PlayStop playing={playing} />
            </button>
            {wide ? (
              <p className="keys">{t.keys}</p>
            ) : (
              <button className="pill" onClick={() => setSheet('controls')}>
                <Sliders />
                {t.sound}
              </button>
            )}
          </div>
        </div>
      </main>
      {wide && <aside className="right">{controls}</aside>}
      {!wide && (
        <>
          <Sheet open={sheet === 'palos'} title={t.choose} onClose={() => setSheet(null)}>
            {palos}
          </Sheet>
          <Sheet open={sheet === 'controls'} title={t.sound} onClose={() => setSheet(null)}>
            {controls}
          </Sheet>
        </>
      )}
    </div>
  )
}
