import { useRef, useState } from 'react'
import { SETTING_GROUPS } from './settings.js'

const TYPING_PAUSE = 700

function TypedField({ setting, value, disabled, onChange }) {
  const [draft, setDraft] = useState(null)
  const timer = useRef()

  function commit(typed) {
    clearTimeout(timer.current)
    setDraft(null)
    if (typed === null) return
    if (setting.type !== 'number') return onChange(typed.trim())
    if (typed === '') return setting.value === '' ? onChange('') : undefined
    onChange(Math.max(setting.min ?? -Infinity, Number(typed)))
  }

  function type(typed) {
    setDraft(typed)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => commit(typed), TYPING_PAUSE)
  }

  return (
    <input
      id={setting.key}
      type={setting.type}
      min={setting.min}
      step="any"
      placeholder={setting.placeholder}
      value={draft ?? value}
      disabled={disabled}
      onChange={event => type(event.target.value)}
      onBlur={() => commit(draft)}
      onKeyDown={event => event.key === 'Enter' && commit(draft)}
    />
  )
}

function Setting({ setting, value, missing, canReset, onChange, onReset }) {
  const { key, label, type, choices } = setting
  if (type === 'checkbox') {
    return (
      <label className={missing ? 'check unused' : 'check'} title={missing}>
        <input id={key} type="checkbox" checked={value} disabled={Boolean(missing)} onChange={event => onChange(event.target.checked)} />
        <span>{label}{missing && <small>{missing}</small>}</span>
      </label>
    )
  }
  return (
    <div className={missing ? 'row unused' : 'row'} title={missing}>
      <span>
        <label htmlFor={key}>{label}</label>
        {(missing ?? setting.note) && <small>{missing ?? setting.note}</small>}
        {canReset && <button className="link" aria-label={`Reset ${label}`} onClick={onReset}>reset</button>}
      </span>
      {type === 'select' ? (
        <select id={key} value={value} disabled={Boolean(missing)} onChange={event => onChange(event.target.value)}>
          {Object.entries(choices).map(([choice, name]) => <option key={choice} value={choice}>{name}</option>)}
        </select>
      ) : (
        <TypedField setting={setting} value={value} disabled={Boolean(missing)} onChange={onChange} />
      )}
    </div>
  )
}

const missingFor = ({ needs = [] }, settings, isSinglePosition) => [needs].flat().find(({ test }) => !test(settings, isSinglePosition))?.reason

export default function SettingsPanel({ settings, isSinglePosition, scope, canReset, isChanged, disabled, onScopeChange, onChange, onResetSetting, onReset }) {
  return (
    <section className="settings">
      <div className="scope">
        <h2>Settings</h2>
        <label><input type="radio" checked={scope === 'all'} onChange={() => onScopeChange('all')} />All images</label>
        <label><input type="radio" checked={scope === 'one'} onChange={() => onScopeChange('one')} />This image</label>
        <button
          className="link"
          aria-label={scope === 'all' ? 'Reset all images to defaults' : 'Reset this image'}
          disabled={!canReset || disabled}
          onClick={onReset}
        >
          Reset
        </button>
      </div>
      <fieldset className="setting-groups" disabled={disabled}>
        {SETTING_GROUPS.map(group => {
          const groupMissing = missingFor(group, settings)
          return (
            <details key={group.title} open={group.open}>
              <summary>{group.title}</summary>
              {groupMissing && <p className="hint">{groupMissing} to use these.</p>}
              <fieldset className="setting-group" disabled={Boolean(groupMissing)}>
                {group.settings.filter(({ visible }) => !visible || visible(settings)).map(setting => (
                  <Setting
                    key={setting.key}
                    setting={setting}
                    value={settings[setting.key]}
                    missing={groupMissing ? undefined : missingFor(setting, settings, isSinglePosition)}
                    canReset={setting.resettable && isChanged(setting.key)}
                    onChange={value => onChange(setting.key, value)}
                    onReset={() => onResetSetting(setting.key)}
                  />
                ))}
              </fieldset>
            </details>
          )
        })}
      </fieldset>
    </section>
  )
}
