import { isWholeGenome, zoomLocus } from './locus.js'
import { chromosomeLength, dragTrackTo, dropTrack, isOnIdeogram, isOnRuler, isReady, pickUpTrack, positionAt, previewLocus, readAt, visibleLocus } from './viewer.js'

const LONG_PRESS = 550
const STILL = 6

const distance = ([a, b]) => Math.max(20, Math.abs(a.clientX - b.clientX))
const middle = ([a, b]) => ({ clientX: (a.clientX + b.clientX) / 2 })

export function listenToGestures(container, { onCenter, onMenu, onMove }) {
  const listening = new AbortController()
  let pressedAt
  let pinch
  let longPress
  let menuOpened = false
  let touching = new AbortController()
  let arranging

  const on = (type, handler) => container.addEventListener(type, event => { if (isReady()) handler(event) }, { capture: true, passive: false, signal: listening.signal })

  function stop(event) {
    event.preventDefault()
    event.stopPropagation()
  }

  on('contextmenu', event => {
    stop(event)
    if (!pinch) onMenu({ x: event.clientX, y: event.clientY, ...readAt(event) })
  })

  function stopArranging() {
    arranging.abort()
    arranging = undefined
    dropTrack()
  }

  on('pointerdown', event => {
    if (arranging || event.button || !pickUpTrack(event)) return
    arranging = new AbortController()
    const { signal } = arranging
    window.addEventListener('pointermove', dragTrackTo, { signal })
    window.addEventListener('pointerup', stopArranging, { signal })
    window.addEventListener('pointercancel', stopArranging, { signal })
  })

  on('mousedown', event => {
    if (arranging) return stop(event)
    pressedAt = event.clientX
  })

  on('click', event => {
    if (isWholeGenome(visibleLocus()) && (isOnRuler(event) || isOnIdeogram(event))) stop(event)
    if (isOnRuler(event) && Math.abs(event.clientX - pressedAt) < STILL) onCenter(positionAt(event))
  })

  on('wheel', event => {
    if (!event.ctrlKey) return
    stop(event)
    const locus = visibleLocus()
    onMove(zoomLocus(locus, Math.exp(event.deltaY / 100), chromosomeLength(), positionAt(event)))
  })

  function followTouch(target) {
    const options = { passive: false, signal: touching.signal }
    target.addEventListener('touchmove', moveTouch, options)
    target.addEventListener('touchend', endTouch, options)
    target.addEventListener('touchcancel', endTouch, options)
  }

  on('touchstart', event => {
    if (arranging) return stop(event)
    clearTimeout(longPress)
    if (event.touches.length === 1) {
      touching.abort()
      touching = new AbortController()
      pinch = undefined
      menuOpened = false
    }
    followTouch(event.composedPath()[0])
    if (event.touches.length === 1) {
      const [touch] = event.touches
      const read = readAt(touch, event)
      pressedAt = touch.clientX
      longPress = setTimeout(() => {
        menuOpened = true
        onMenu({ x: touch.clientX, y: touch.clientY, ...read })
      }, LONG_PRESS)
      return
    }
    stop(event)
    const fingers = [...event.touches]
    pinch = { from: visibleLocus(), distance: distance(fingers), anchor: positionAt(middle(fingers)) }
  })

  function moveTouch(event) {
    if (!pinch) {
      if (Math.abs(event.touches[0].clientX - pressedAt) > STILL) clearTimeout(longPress)
      return
    }
    stop(event)
    if (event.touches.length < 2) return
    pinch.to = zoomLocus(pinch.from, pinch.distance / distance([...event.touches]), chromosomeLength(), pinch.anchor)
    previewLocus(pinch.to)
  }

  function endTouch(event) {
    clearTimeout(longPress)
    if (menuOpened) event.preventDefault()
    if (!pinch) return
    stop(event)
    if (event.touches.length) return
    const { to } = pinch
    pinch = undefined
    if (to) onMove(to)
  }

  return () => {
    clearTimeout(longPress)
    arranging?.abort()
    touching.abort()
    listening.abort()
  }
}
