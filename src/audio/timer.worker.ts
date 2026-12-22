// Les minuteries d'un onglet en arrière-plan sont bridées à 1 s ; celles d'un worker non.
let id: ReturnType<typeof setInterval> | undefined

self.onmessage = (e: MessageEvent<boolean>) => {
  clearInterval(id)
  if (e.data) id = setInterval(() => self.postMessage(0), 25)
}
