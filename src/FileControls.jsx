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

export function FileName({ name, disabled, onRemove }) {
  return (
    <div className="file-name">
      <span title={name}>{name}</span>
      <button aria-label={`Remove ${name}`} disabled={disabled} onClick={onRemove}>×</button>
    </div>
  )
}
