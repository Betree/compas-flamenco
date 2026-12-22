import { KeepAwake } from '@capacitor-community/keep-awake'
import { App as NativeApp } from '@capacitor/app'
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { useCallback, useEffect, useRef, useState } from 'react'
import { isLight } from './color'

const native = Capacitor.isNativePlatform()

export function useMedia(query: string): boolean {
  const [matches, setMatches] = useState(() => matchMedia(query).matches)
  useEffect(() => {
    const media = matchMedia(query)
    const update = () => setMatches(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [query])
  return matches
}

/** Garde l'écran allumé pendant qu'on joue. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active) return
    if (native) {
      // La WebView d'Android ne connaît pas wakeLock.
      void KeepAwake.keepAwake()
      return () => void KeepAwake.allowSleep()
    }
    if (!('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | undefined
    let done = false
    const request = async () => {
      if (document.hidden) return
      try {
        const next = await navigator.wakeLock.request('screen')
        if (done) void next.release()
        else lock = next
      } catch {
        // Refusé (batterie faible, cadre intégré) : sans conséquence.
      }
    }
    void request()
    document.addEventListener('visibilitychange', request)
    return () => {
      done = true
      document.removeEventListener('visibilitychange', request)
      void lock?.release()
    }
  }, [active])
}

/** Bouton ou geste retour d'Android : ferme la feuille ouverte, sinon range l'app. */
export function useBackButton(onBack: () => boolean) {
  const handler = useRef(onBack)
  handler.current = onBack
  useEffect(() => {
    if (!native) return
    const listener = NativeApp.addListener('backButton', () => {
      if (!handler.current()) void NativeApp.minimizeApp()
    })
    return () => void listener.then((l) => l.remove())
  }, [])
}

/** Heure et icônes du système lisibles sur la couleur du palo. */
export function useSystemBars(background: string) {
  useEffect(() => {
    if (native) void SystemBars.setStyle({ style: isLight(background) ? SystemBarsStyle.Light : SystemBarsStyle.Dark })
  }, [background])
}

/** Tempo tapé : moyenne des derniers intervalles, remise à zéro après une pause. */
export function useTap(onTempo: (bpm: number) => void) {
  const taps = useRef<number[]>([])
  return useCallback(() => {
    const now = performance.now()
    const recent = taps.current.filter((time) => now - time < 9000)
    const previous = recent.at(-1)
    taps.current = previous !== undefined && now - previous < 2000 ? [...recent.slice(-6), now] : [now]
    const list = taps.current
    if (list.length > 1) onTempo(60000 / ((now - list[0]) / (list.length - 1)))
    return list.length
  }, [onTempo])
}
