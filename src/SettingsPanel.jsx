import { useState } from 'react'
import TypedField from './TypedField.jsx'
import { LEVELS, SETTING_GROUPS, valueName } from './settings.js'

function Setting({ setting, value, missing, others, canReset, onChange, onReset }) {
  const { key, label, type, choices } = setting
  const note = missing ?? setting.note
  const notes = (
    <>
      {note && <small>{note}</small>}
      {others !== undefined && <small className="own">This image only. Other images: {valueName(key, others)}</small>}
    </>
  )
  if (type === 'checkbox') {
    return (
      <label className={missing ? 'check unused' : 'check'} title={missing}>
        <input id={key} type="checkbox" checked={value} disabled={Boolean(missing)} onChange={event => onChange(event.target.checked)} />
        <span>{label}{notes}</span>
      </label>
    )
  }
  return (
    <div className={missing ? 'row unused' : 'row'} title={missing}>
      <span>
        <label htmlFor={key}>{label}</label>
        {notes}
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

function cueFor(setting, settings, isSinglePosition) {
  const reason = missingFor(setting, settings, isSinglePosition)
  return reason && `To use this, ${reason}.`
}

function Group({ group, settings, others, isSinglePosition, isChanged, onChange, onResetSetting }) {
  const groupMissing = missingFor(group, settings)
  return (
    <fieldset className="setting-group" disabled={Boolean(groupMissing)}>
      {groupMissing && <p className="hint">To use these, {groupMissing}.</p>}
      {group.settings.filter(({ visible }) => !visible || visible(settings)).map(setting => (
        <Setting
          key={setting.key}
          setting={setting}
          value={settings[setting.key]}
          others={others[setting.key]}
          missing={groupMissing ? undefined : cueFor(setting, settings, isSinglePosition)}
          canReset={setting.resettable && isChanged(setting.key)}
          onChange={value => onChange(setting.key, value)}
          onReset={() => onResetSetting(setting.key)}
        />
      ))}
    </fieldset>
  )
}

function Section({ title, groups, others, isOpen, isChanged, onToggle, children }) {
  const hasChanges = groups.some(group => group.settings.some(({ key }) => isChanged(key)))
  const isOwn = groups.some(group => group.settings.some(({ key }) => key in others))
  const toggle = event => {
    event.preventDefault()
    onToggle()
  }
  return (
    <details open={isOpen}>
      <summary onClick={toggle}>{title}{(hasChanges || isOwn) && <i>{isOwn ? 'this image' : 'changed'}</i>}</summary>
      {children}
    </details>
  )
}

function Level({ title, groups, others, isChanged, renderGroup }) {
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
          <Section key={tab} title={tab} groups={inTab} others={others} isOpen={openTabs.includes(tab)} isChanged={isChanged} onToggle={() => toggleTab(tab)}>
            {inTab.map(renderGroup)}
          </Section>
        )
      })}
    </section>
  )
}

export default function SettingsPanel({ settings, others, trackTypes, isSinglePosition, scope, canReset, isChanged, disabled, onScopeChange, onChange, onResetSetting, onReset }) {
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
            others={others}
            isChanged={isChanged}
            renderGroup={(group, i) => (
              <Group
                key={group.trackTypes?.[0] ?? i}
                group={group}
                settings={settings}
                others={others}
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
