import TypedField from './TypedField.jsx'

export function FileButton({ label, text, className = 'button', accept, multiple, disabled, onChoose }) {
  return (
    <label className={className}>
      {text}
      <input
        type="file"
        aria-label={label}
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        onChange={event => {
          const files = [...event.target.files]
          event.target.value = ''
          if (files.length) onChoose(files)
        }}
      />
    </label>
  )
}

export function FileName({ name, shownName = name, disabled, onRename, onRemove, children }) {
  return (
    <div className="file-name">
      {onRename
        ? <TypedField setting={{ type: 'text', placeholder: name, description: `Track name of ${name}` }} value={shownName} disabled={disabled} onChange={onRename} />
        : <span title={name}>{name}</span>}
      {children}
      <button aria-label={`Remove ${name}`} disabled={disabled} onClick={onRemove}>×</button>
    </div>
  )
}

export function TrackHeight({ name, value = '', disabled, onChange }) {
  return (
    <>
      {value !== '' && <button className="link" aria-label={`Reset the height of ${name}`} disabled={disabled} onClick={() => onChange('')}>reset</button>}
      <TypedField
        setting={{ type: 'number', min: 10, value: '', placeholder: 'auto', description: `Height of ${name} (px)` }}
        value={value}
        disabled={disabled}
        onChange={onChange}
      />
    </>
  )
}
