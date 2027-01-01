import { useEffect, useRef, useState } from 'react'
import { FileButton, FileName } from './FileControls.jsx'

export default function IntervalsPanel({ source, note, intervals, problems, customized, current, disabled, onOpen, onPaste, onSelect, onClear }) {
  const list = useRef(null)
  const [text, setText] = useState('')

  useEffect(() => {
    const row = list.current?.querySelector('[aria-current=true]')
    if (!row) return
    const area = list.current.getBoundingClientRect()
    const { top, bottom } = row.getBoundingClientRect()
    if (top < area.top) list.current.scrollTop -= area.top - top
    else if (bottom > area.bottom) list.current.scrollTop += bottom - area.bottom
  }, [current, intervals])

  function addTyped() {
    onPaste(text)
    setText('')
  }

  return (
    <details className={source ? 'panel positions' : 'panel'} open>
      <summary>Snapshot intervals{source && ` (${intervals.length})`}</summary>
      {source && (
        <>
          <FileName name={source} disabled={disabled} onRemove={onClear} />
          {note && <p className="hint">{note}</p>}
          <ol ref={list}>
            {intervals.map((interval, i) => (
              <li key={i}>
                <button aria-current={i === current} disabled={disabled} title={problems[i] ?? interval.label} onClick={() => onSelect(i)}>
                  <span>{interval.name || interval.label}</span>
                  <i className={problems[i] ? 'failed' : ''}>{problems[i] ? 'failed' : customized[i] ? 'customized' : ''}</i>
                </button>
              </li>
            ))}
          </ol>
        </>
      )}
      {!source && <p className="hint">BED format, one snapshot per row</p>}
      <textarea
        rows={source ? 1 : 3}
        aria-label="Snapshot intervals"
        placeholder={source ? 'chr13 32340200 32340400' : 'chr17 43045600 43045800\nchr13 32340200 32340400 name'}
        disabled={disabled}
        value={text}
        onChange={event => setText(event.target.value)}
      />
      <div className="actions">
        <button disabled={disabled || !text.trim()} onClick={addTyped}>{source ? 'Add these' : 'Use these'}</button>
        <FileButton label="Open a BED file" text="Open a BED file" accept=".bed,.txt" disabled={disabled} onChoose={([file]) => onOpen(file)} />
      </div>
    </details>
  )
}
