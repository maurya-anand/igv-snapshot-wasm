import { useEffect, useLayoutEffect, useRef } from 'react'

const itemsOf = menu => [...menu.querySelectorAll('button, summary')].filter(item => item.checkVisibility())

export default function PopupMenu({ x, y, onClose, children }) {
  const box = useRef(null)
  const opener = useRef(null)

  useLayoutEffect(() => {
    const keepOnScreen = () => {
      const { offsetWidth, offsetHeight, style } = box.current
      style.left = `${Math.max(4, Math.min(x, window.innerWidth - offsetWidth - 4))}px`
      style.top = `${Math.max(4, Math.min(y, window.innerHeight - offsetHeight - 4))}px`
    }
    keepOnScreen()
    const resizing = new ResizeObserver(keepOnScreen)
    resizing.observe(box.current)
    return () => resizing.disconnect()
  }, [x, y])

  useEffect(() => {
    if (!box.current.contains(document.activeElement)) opener.current = document.activeElement
    itemsOf(box.current)[0].focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    const closeOutside = event => { if (!box.current.contains(event.target)) onClose() }
    const closeOnEscape = event => {
      if (event.key !== 'Escape') return
      opener.current.focus({ preventScroll: true })
      onClose()
    }
    window.addEventListener('pointerdown', closeOutside, true)
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      window.removeEventListener('pointerdown', closeOutside, true)
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [onClose])

  function moveFocus(event) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (!step) return
    event.preventDefault()
    event.stopPropagation()
    const items = itemsOf(box.current)
    items.at((items.indexOf(document.activeElement) + step) % items.length).focus()
  }

  return <div ref={box} className="popup-menu" role="menu" onKeyDown={moveFocus}>{children}</div>
}
