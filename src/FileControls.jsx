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

export function FileName({ name, disabled, onRemove, children }) {
  return (
    <div className="file-name">
      <span title={name}>{name}</span>
      {children}
      <button aria-label={`Remove ${name}`} disabled={disabled} onClick={onRemove}>×</button>
    </div>
  )
}

export function TrackHeight({ name, min, value = '', disabled, onChange }) {
  return (
    <TypedField
      setting={{ type: 'number', min, value: '', placeholder: 'auto', description: `Height of ${name} (px)` }}
      value={value}
      disabled={disabled}
      onChange={onChange}
    />
  )
}
