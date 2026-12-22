import { useCallback, useEffect, useRef, useState } from 'react'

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
    if (!active || !('wakeLock' in navigator)) return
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
