/* Flying on a phone: the whole screen, lying on its side. The browser only allows this
   right after a press. An iPhone never does; there the visitor is asked to turn it. */

export const phone = '(pointer: coarse) and (max-width: 640px), (pointer: coarse) and (max-height: 520px)'

let ours = false // this page asked for the whole screen, so it gives it back
export async function sideways() {
  if (!matchMedia(phone).matches || document.fullscreenElement) return
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    ours = true
    await screen.orientation.lock('landscape')
  } catch { /* it stays as it is */ }
}
export function upright() {
  if (!ours) return
  ours = false
  try { screen.orientation.unlock() } catch { /* never locked */ }
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
}
