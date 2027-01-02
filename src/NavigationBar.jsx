import { useEffect, useRef, useState } from 'react'
import { suggestGenes } from './genes.js'
import { formatLocus, locusWidth, maxZoomLevel, zoomLevel } from './locus.js'
import { chromosomeLength, watchLocus } from './viewer.js'

export default function NavigationBar({ disabled, invalid, canFindGenes, onSearch, onZoom, onZoomTo }) {
  const slidingFrom = useRef(null)
  const lookup = useRef('')
  const [locus, setLocus] = useState(null)
  const [length, setLength] = useState(0)
  const [level, setLevel] = useState(0)
  const [typed, setTyped] = useState(null)
  const [genes, setGenes] = useState([])
  const [marked, setMarked] = useState(-1)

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

  function suggest(text) {
    lookup.current = text
    setGenes([])
    setMarked(-1)
    if (!canFindGenes || !/^[a-z][\w.-]+$/i.test(text)) return
    suggestGenes(text).then(found => { if (lookup.current === text) setGenes(found) }, () => {})
  }

  function type(event) {
    setTyped(event.target.value)
    suggest(event.target.value.trim())
  }

  function leave() {
    setTyped(null)
    suggest('')
  }

  function goTo(place) {
    if (place) onSearch(place)
    leave()
    document.activeElement.blur()
  }

  function search(event) {
    event.preventDefault()
    goTo(genes[marked]?.symbol ?? typed?.trim())
  }

  function pressKey(event) {
    if (!genes.length) return
    if (event.key === 'Escape') suggest('')
    else if (event.key === 'ArrowDown') setMarked((marked + 1) % genes.length)
    else if (event.key === 'ArrowUp') setMarked(marked > 0 ? marked - 1 : genes.length - 1)
    else return
    event.preventDefault()
  }

  return (
    <form className="navigation" onSubmit={search}>
      <div className="search">
        <input
          type="text"
          role="combobox"
          aria-label="Position or gene"
          aria-expanded={genes.length > 0}
          aria-controls="gene-suggestions"
          aria-activedescendant={genes[marked] && `gene-${marked}`}
          aria-autocomplete="list"
          placeholder="Position or gene, e.g. BRCA1"
          autoComplete="off"
          spellCheck="false"
          disabled={disabled}
          value={typed ?? invalid ?? (locus ? formatLocus(locus) : '')}
          onFocus={event => event.target.select()}
          onChange={type}
          onKeyDown={pressKey}
          onBlur={event => { if (!event.relatedTarget?.closest('.navigation')) leave() }}
        />
        {genes.length > 0 && (
          <ul id="gene-suggestions" className="suggestions" role="listbox" aria-label="Genes" onMouseDown={event => event.preventDefault()}>
            {genes.map(({ symbol, chr, start, end }, i) => (
              <li key={symbol} id={`gene-${i}`} role="option" aria-selected={i === marked} onClick={() => goTo(symbol)}>
                <b>{symbol}</b>
                <span>{formatLocus({ chr, start, end })}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <button disabled={disabled}>Go</button>
      <output>{locus && !invalid && `${locusWidth(locus).toLocaleString('en')} bp`}</output>
      <button type="button" aria-label="Zoom out" title="Zoom out (-)" disabled={disabled || Boolean(invalid)} onClick={() => onZoom(2)}>−</button>
      <input
        type="range"
        aria-label="Zoom"
        title="Zoom"
        min="0"
        max={length ? maxZoomLevel(length) : 0}
        disabled={disabled || !locus || Boolean(invalid)}
        value={level}
        onPointerDown={() => { slidingFrom.current = locus }}
        onPointerUp={release}
        onPointerCancel={release}
        onChange={slide}
      />
      <button type="button" aria-label="Zoom in" title="Zoom in (+)" disabled={disabled || Boolean(invalid)} onClick={() => onZoom(0.5)}>+</button>
    </form>
  )
}
