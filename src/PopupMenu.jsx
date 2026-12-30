import { useEffect, useLayoutEffect, useRef } from 'react'

export default function PopupMenu({ x, y, onClose, children }) {
  const box = useRef(null)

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
    const closeOutside = event => { if (!box.current.contains(event.target)) onClose() }
    const closeOnEscape = event => { if (event.key === 'Escape') onClose() }
    window.addEventListener('pointerdown', closeOutside, true)
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      window.removeEventListener('pointerdown', closeOutside, true)
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [onClose])

  return <div ref={box} className="popup-menu" role="menu">{children}</div>
}
