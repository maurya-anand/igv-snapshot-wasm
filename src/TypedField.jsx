import { useRef, useState } from 'react'

const TYPING_PAUSE = 700

export default function TypedField({ setting, value, disabled, onChange }) {
  const [draft, setDraft] = useState(null)
  const timer = useRef()

  function commit(typed) {
    clearTimeout(timer.current)
    setDraft(null)
    if (typed === null) return
    if (setting.type !== 'number') return onChange(typed.trim())
    if (typed === '') return setting.value === '' ? onChange('') : undefined
    const inRange = Math.min(setting.max ?? Infinity, Math.max(setting.min ?? -Infinity, Number(typed)))
    onChange(setting.step === 1 ? Math.round(inRange) : inRange)
  }

  function type(typed) {
    setDraft(typed)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => commit(typed), TYPING_PAUSE)
  }

  return (
    <input
      id={setting.key}
      aria-label={setting.description}
      title={setting.description}
      type={setting.type}
      min={setting.min}
      max={setting.max}
      step={setting.step ?? 'any'}
      placeholder={setting.placeholder}
      value={draft ?? value}
      disabled={disabled}
      onChange={event => type(event.target.value)}
      onBlur={() => commit(draft)}
      onKeyDown={event => event.key === 'Enter' && commit(draft)}
    />
  )
}
