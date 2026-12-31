import PopupMenu from './PopupMenu.jsx'
import { choicesOf } from './settings.js'

const CHOICES = { groupBy: 'Group alignments by', sort: 'Sort alignments by', colorBy: 'Color alignments by', displayMode: 'Display mode' }
const SWITCHES = { viewAsPairs: 'View as pairs', showSoftClips: 'Show soft-clipped bases', showAllBases: 'Show all bases' }

export default function ReadMenu({ menu, settings, onChange, onSortAt, onMate, onClose }) {
  const { x, y, chr, position, mate } = menu
  const place = position && `${chr}:${position.toLocaleString('en')}`

  const pick = action => () => {
    action()
    onClose()
  }

  return (
    <PopupMenu x={x} y={y} onClose={onClose}>
      {place && <button role="menuitem" onClick={pick(() => onSortAt('sort', 'BASE', position))}>Sort by base at {place}</button>}
      {place && <button role="menuitem" onClick={pick(() => onSortAt('groupBy', 'base', position))}>Group by base at {place}</button>}
      {Object.entries(CHOICES).map(([key, label]) => (
        <details key={key} name="read-menu">
          <summary>{label}</summary>
          {Object.entries(choicesOf(key)).map(([value, name]) => (
            <button key={value} role="menuitemradio" aria-checked={settings[key] === value} onClick={pick(() => onChange(key, value))}>{name}</button>
          ))}
        </details>
      ))}
      {Object.entries(SWITCHES).map(([key, label]) => (
        <button key={key} role="menuitemcheckbox" aria-checked={settings[key]} onClick={pick(() => onChange(key, !settings[key]))}>{label}</button>
      ))}
      {mate && <button role="menuitem" onClick={pick(() => onMate(mate))}>Go to mate at {mate.chr}:{mate.position.toLocaleString('en')}</button>}
    </PopupMenu>
  )
}
