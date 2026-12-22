/** Une frappe visible, en pixels de la fenêtre. L'horloge les émet, le décor y réagit. */
export type Pulse = { x: number; y: number; cx: number; cy: number; force: number; first: boolean }

type Listener = (pulse: Pulse) => void
const listeners = new Set<Listener>()

export const emitPulse = (pulse: Pulse) => listeners.forEach((listen) => listen(pulse))

export function onPulse(listener: Listener): () => void {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
