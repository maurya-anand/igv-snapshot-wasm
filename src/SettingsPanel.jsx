import { useState } from 'react'
import TypedField from './TypedField.jsx'
import { LEVELS, SETTING_GROUPS } from './settings.js'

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

function Group({ group, settings, isSinglePosition, isChanged, onChange, onResetSetting }) {
  const groupMissing = missingFor(group, settings)
  return (
    <fieldset className="setting-group" disabled={Boolean(groupMissing)}>
      {groupMissing && <p className="hint">{groupMissing} to use these.</p>}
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
  )
}

function Section({ title, groups, isOpen, isChanged, onToggle, children }) {
  const hasChanges = groups.some(group => group.settings.some(({ key }) => isChanged(key)))
  const toggle = event => {
    event.preventDefault()
    onToggle()
  }
  return (
    <details open={isOpen}>
      <summary onClick={toggle}>{title}{hasChanges && <i>changed</i>}</summary>
      {children}
    </details>
  )
}

function Level({ title, groups, isChanged, renderGroup }) {
  const [openTabs, setOpenTabs] = useState([])
  const tabs = [...new Set(groups.map(({ tab }) => tab))]
  const isExpanded = tabs.every(tab => openTabs.includes(tab))
  const action = isExpanded ? 'Collapse all' : 'Expand all'
  const toggleTab = tab => setOpenTabs(openTabs.includes(tab) ? openTabs.filter(open => open !== tab) : [...openTabs, tab])

  return (
    <section className="level">
      <header>
        <h3>{title}</h3>
        <button className="link" aria-label={`${action} ${title.toLowerCase()}`} onClick={() => setOpenTabs(isExpanded ? [] : tabs)}>{action}</button>
      </header>
      {tabs.map(tab => {
        const inTab = groups.filter(group => group.tab === tab)
        return (
          <Section key={tab} title={tab} groups={inTab} isOpen={openTabs.includes(tab)} isChanged={isChanged} onToggle={() => toggleTab(tab)}>
            {inTab.map(renderGroup)}
          </Section>
        )
      })}
    </section>
  )
}

export default function SettingsPanel({ settings, trackTypes, isSinglePosition, scope, canReset, isChanged, disabled, onScopeChange, onChange, onResetSetting, onReset }) {
  const groups = SETTING_GROUPS.filter(group => !group.trackTypes || group.trackTypes.some(type => trackTypes.includes(type)))
  return (
    <section className="settings">
      <header>
        <h2>Settings</h2>
        <button
          className="link"
          aria-label={scope === 'all' ? 'Reset all images to defaults' : 'Reset this image'}
          disabled={!canReset || disabled}
          onClick={onReset}
        >
          Reset
        </button>
      </header>
      <div className="scope">
        <span>Apply to</span>
        <label><input type="radio" checked={scope === 'all'} onChange={() => onScopeChange('all')} />All images</label>
        <label><input type="radio" checked={scope === 'one'} onChange={() => onScopeChange('one')} />This image</label>
      </div>
      <fieldset className="setting-groups" disabled={disabled}>
        {LEVELS.map(({ level, title }) => (
          <Level
            key={level}
            title={title}
            groups={groups.filter(group => group.level === level)}
            isChanged={isChanged}
            renderGroup={(group, i) => (
              <Group
                key={group.trackTypes?.[0] ?? i}
                group={group}
                settings={settings}
                isSinglePosition={isSinglePosition}
                isChanged={isChanged}
                onChange={onChange}
                onResetSetting={onResetSetting}
              />
            )}
          />
        ))}
      </fieldset>
    </section>
  )
}
