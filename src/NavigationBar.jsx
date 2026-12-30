import { useEffect, useRef, useState } from 'react'
import { formatLocus, locusWidth, maxZoomLevel, zoomLevel } from './locus.js'
import { chromosomeLength, watchLocus } from './viewer.js'

export default function NavigationBar({ disabled, onSearch, onZoom, onZoomTo }) {
  const slidingFrom = useRef(null)
  const [locus, setLocus] = useState(null)
  const [length, setLength] = useState(0)
  const [level, setLevel] = useState(0)
  const [typed, setTyped] = useState(null)

  useEffect(() => watchLocus(shown => {
    const shownLength = chromosomeLength()
    setLocus(shown)
    setLength(shownLength)
    if (!slidingFrom.current) setLevel(zoomLevel(shown, shownLength))
  }), [])

  function slide(event) {
    const chosen = Number(event.target.value)
    setLevel(chosen)
    onZoomTo(chosen, slidingFrom.current ?? undefined)
  }

  function release(event) {
    slidingFrom.current = null
    event.target.blur()
  }

  function search(event) {
    event.preventDefault()
    if (typed?.trim()) onSearch(typed.trim())
    setTyped(null)
    document.activeElement.blur()
  }

  return (
    <form className="navigation" onSubmit={search}>
      <input
        type="text"
        aria-label="Position or gene"
        placeholder="Position or gene, e.g. BRCA1"
        autoComplete="off"
        spellCheck="false"
        disabled={disabled}
        value={typed ?? (locus ? formatLocus(locus) : '')}
        onFocus={event => event.target.select()}
        onChange={event => setTyped(event.target.value)}
        onBlur={event => { if (!event.relatedTarget?.closest('.navigation')) setTyped(null) }}
      />
      <button disabled={disabled}>Go</button>
      <output>{locus && `${locusWidth(locus).toLocaleString('en')} bp`}</output>
      <button type="button" aria-label="Zoom out" title="Zoom out (-)" disabled={disabled} onClick={() => onZoom(2)}>−</button>
      <input
        type="range"
        aria-label="Zoom"
        title="Zoom"
        min="0"
        max={length ? maxZoomLevel(length) : 0}
        disabled={disabled || !locus}
        value={level}
        onPointerDown={() => { slidingFrom.current = locus }}
        onPointerUp={release}
        onPointerCancel={release}
        onChange={slide}
      />
      <button type="button" aria-label="Zoom in" title="Zoom in (+)" disabled={disabled} onClick={() => onZoom(0.5)}>+</button>
    </form>
  )
}
