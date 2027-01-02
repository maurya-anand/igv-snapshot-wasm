import PopupMenu from './PopupMenu.jsx'

const FORMATS = { png: 'Save as PNG', svg: 'Save as SVG', pdf: 'Save as PDF' }

export default function SaveMenu({ menu, onSave, onClose }) {
  const pick = format => () => {
    onSave(format)
    onClose()
  }

  return (
    <PopupMenu x={menu.x} y={menu.y} onClose={onClose}>
      {Object.entries(FORMATS).map(([format, label]) => (
        <button key={format} role="menuitem" onClick={pick(format)}>{label}</button>
      ))}
    </PopupMenu>
  )
}
