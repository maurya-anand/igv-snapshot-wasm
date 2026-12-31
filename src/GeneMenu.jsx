import PopupMenu from './PopupMenu.jsx'
import { choicesOf } from './settings.js'

const CHOICES = { geneRows: 'Display mode', geneTranscripts: 'Annotation' }

export default function GeneMenu({ menu, settings, onChange, onClose }) {
  const pick = (key, value) => () => {
    onChange(key, value)
    onClose()
  }

  return (
    <PopupMenu x={menu.x} y={menu.y} onClose={onClose}>
      {Object.entries(CHOICES).map(([key, label]) => (
        <div key={key} role="group" aria-label={label}>
          <p>{label}</p>
          {Object.entries(choicesOf(key)).map(([value, name]) => (
            <button key={value} role="menuitemradio" aria-checked={settings[key] === value} onClick={pick(key, value)}>{name}</button>
          ))}
        </div>
      ))}
      <button role="menuitemcheckbox" aria-checked={settings.geneStrandColors} onClick={pick('geneStrandColors', !settings.geneStrandColors)}>Color by strand</button>
      <button role="menuitem" onClick={pick('showGenes', false)}>Hide gene annotation</button>
    </PopupMenu>
  )
}
