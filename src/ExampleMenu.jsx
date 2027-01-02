import PopupMenu from './PopupMenu.jsx'
import { EXAMPLES } from './example.js'

export default function ExampleMenu({ menu, onLoad, onClose }) {
  return (
    <PopupMenu x={menu.x} y={menu.y} onClose={onClose}>
      {EXAMPLES.map(example => (
        <button
          key={example.title}
          role="menuitem"
          onClick={() => {
            onLoad(example)
            onClose()
          }}
        >
          {example.title}
          <span className="hint">{example.description}</span>
        </button>
      ))}
    </PopupMenu>
  )
}
