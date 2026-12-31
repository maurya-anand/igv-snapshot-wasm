import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import FilesPanel from './FilesPanel.jsx'
import IntervalsPanel from './IntervalsPanel.jsx'
import NavigationBar from './NavigationBar.jsx'
import GeneMenu from './GeneMenu.jsx'
import ReadMenu from './ReadMenu.jsx'
import SettingsPanel from './SettingsPanel.jsx'
import { download, imageName, zipImages } from './download.js'
import { exampleSettings, fetchExample } from './example.js'
import { listenToGestures } from './gestures.js'
import { centerLocus, formatLocus, isWholeGenome, locusWidth, shiftLocus, zoomLocus, zoomToLevel, zoomedPoint } from './locus.js'
import { WHOLE_GENOME, findPlace, parseIntervals, wholeChromosome } from './positions.js'
import { findIndex, isAlignment, isIndex, openAlignment, openFasta } from './samtools.js'
import { DEFAULTS, settingChange } from './settings.js'
import { positionProblem, requestedLocus, saveSnapshot, showSnapshot } from './snapshot.js'
import { buildTrackIndex, needsTrackIndex } from './trackIndex.js'
import { HG38, chromosomeAt, chromosomeLength, isReady, visibleLocus } from './viewer.js'

const TYPED = 'typed'
const NO_POSITIONS = { source: '', note: '', positions: [] }

const isSameFile = (a, b) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified

const isTrackIndex = file => /\.(tbi|csi|idx)$/i.test(file.name)

const TYPING = 'input:not([type=checkbox]), select, textarea'

const without = (items, i) => Object.fromEntries(Object.entries(items).filter(([key]) => key !== String(i)))
const editSettings = (changes, edit) => Object.fromEntries(
  Object.entries(changes).map(([i, change]) => [i, { ...change, settings: edit(change.settings ?? {}) }]),
)
const isCustomized = change => Boolean(change?.view || change?.sortPos || Object.keys(change?.settings ?? {}).length)

export default function App() {
  const view = useRef(null)
  const opening = useRef(0)
  const wanted = useRef(new Set())
  const nextTrackId = useRef(0)
  const exampleRequest = useRef(0)
  const [example, setExample] = useState(false)
  const [bams, setBams] = useState([])
  const [alignments, setAlignments] = useState([])
  const [indexing, setIndexing] = useState([])
  const [extras, setExtras] = useState([])
  const [preparing, setPreparing] = useState([])
  const [trackTypes, setTrackTypes] = useState([])
  const [heights, setHeights] = useState(new Map())
  const [order, setOrder] = useState([])
  const [reference, setReference] = useState(HG38)
  const [{ source, note, positions }, setPositionList] = useState(NO_POSITIONS)
  const [typed, setTyped] = useState(null)
  const [current, setCurrent] = useState(TYPED)
  const [lastListed, setLastListed] = useState(-1)
  const [menu, setMenu] = useState(null)
  const [defaults, setDefaults] = useState(DEFAULTS)
  const [changes, setChanges] = useState({})
  const [scope, setScope] = useState('all')
  const [failures, setFailures] = useState({})
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [warnings, setWarnings] = useState([])
  const [tooWide, setTooWide] = useState(false)
  const [saving, setSaving] = useState(false)

  const start = useMemo(() => (reference === HG38 ? WHOLE_GENOME : wholeChromosome(reference.firstChromosome)), [reference])
  const position = positions[current] ?? typed ?? start
  const listIndex = current === TYPED ? lastListed : current
  const change = changes[current]
  const settings = useMemo(() => ({ ...defaults, ...change?.settings }), [defaults, change?.settings])
  const problems = positions.map((item, i) => positionProblem(item, bams) ?? failures[i])
  const problem = positionProblem(position, bams)
  const currentProblem = problem ?? failures[current]

  function requestFor(i, item) {
    return {
      container: view.current,
      bams,
      reference,
      position: item,
      settings: { ...defaults, ...changes[i]?.settings },
      view: changes[i]?.view,
      sortPos: changes[i]?.sortPos,
      extras,
      heights,
      order,
      handleOrder: setOrder,
      handleMove: moved => showAt(i, item, moved),
    }
  }

  function fail(i, reason) {
    setFailures(all => ({ ...all, [i]: reason }))
  }

  const handleMove = useEffectEvent(moved => showAt(current, position, moved))

  useEffect(() => {
    if (problem || saving) return
    let superseded = false
    const showing = setTimeout(() => setStatus('Drawing…'), 300)
    showSnapshot({
      container: view.current,
      bams,
      reference,
      position,
      settings,
      view: change?.view,
      sortPos: change?.sortPos,
      extras,
      heights,
      order,
      handleOrder: setOrder,
      handleMove: moved => handleMove(moved),
    }).then(result => {
      if (superseded || !result) return
      setWarnings(result.warnings)
      setTrackTypes(result.trackTypes)
      setTooWide(result.tooWide)
      setFailures(all => without(all, current))
    }, reason => {
      if (!superseded) setFailures(all => ({ ...all, [current]: reason.message }))
    }).finally(() => {
      clearTimeout(showing)
      if (!superseded) setStatus('')
    })
    return () => {
      superseded = true
      clearTimeout(showing)
    }
  }, [bams, reference, position, current, settings, change?.view, change?.sortPos, extras, heights, order, problem, saving])

  function showAt(i, item, locus) {
    if (isWholeGenome(locus)) return
    if (!item.wholeGenome) return setChanges(all => ({ ...all, [i]: { ...all[i], view: locus } }))
    setTyped(wholeChromosome(locus.chr))
    setCurrent(TYPED)
    setChanges(all => ({ ...all, [TYPED]: { ...all[TYPED], view: locus } }))
  }

  function moveTo(locus) {
    if (!isWholeGenome(locus)) return showAt(current, position, locus)
    const genomeLength = chromosomeLength('all')
    if (locusWidth(locus) < genomeLength) openChromosome(zoomedPoint(locus, genomeLength), locusWidth(locus))
  }

  function openChromosome(place, width) {
    const { chr, position: center } = chromosomeAt(place)
    showAt(current, position, centerLocus({ chr, start: 1, end: width }, center, chromosomeLength(chr)))
  }

  const wantedLocus = () => requestedLocus({ bams, position, settings, view: change?.view }) ?? visibleLocus()
  const canMove = () => isReady() && !saving && !currentProblem
  function moveWanted(move) {
    if (!canMove()) return
    const locus = wantedLocus()
    moveTo(move(locus, chromosomeLength(locus.chr)))
  }
  const zoom = factor => moveWanted((locus, length) => zoomLocus(locus, factor, length))
  const zoomTo = (level, from) => moveWanted((locus, length) => zoomToLevel(from?.chr === locus.chr ? from : locus, level, length))
  const shift = fraction => moveWanted((locus, length) => shiftLocus(locus, fraction, length))

  function step(by) {
    const next = listIndex + by
    if (!saving && next >= 0 && next < positions.length) goTo(next)
  }

  function goTo(i) {
    setCurrent(i)
    setLastListed(i)
  }

  const handleKey = useEffectEvent(event => {
    if (event.altKey || event.metaKey || event.target.closest?.(TYPING)) return
    const actions = {
      f: () => step(1),
      b: () => step(-1),
      ...(event.ctrlKey ? {} : {
        ArrowLeft: () => shift(-0.1),
        ArrowRight: () => shift(0.1),
        Home: () => shift(-1),
        End: () => shift(1),
        '+': () => zoom(0.5),
        '=': () => zoom(0.5),
        '-': () => zoom(2),
      }),
    }
    const action = actions[event.key]
    if (!action) return
    event.preventDefault()
    setMenu(null)
    action()
  })

  const handleCenter = useEffectEvent(place => {
    if (!canMove()) return
    if (position.wholeGenome) openChromosome(place, chromosomeLength('all'))
    else moveWanted((locus, length) => centerLocus(locus, place, length))
  })
  const handleGesture = useEffectEvent(locus => { if (canMove()) moveTo(locus) })
  const handleMenu = useEffectEvent(opened => { if (canMove() && opened.chr && (opened.onGenes || !isWholeGenome(opened))) setMenu(opened) })

  useEffect(() => {
    const press = event => handleKey(event)
    window.addEventListener('keydown', press)
    const stopListening = listenToGestures(view.current, {
      onCenter: place => handleCenter(place),
      onMove: locus => handleGesture(locus),
      onMenu: opened => handleMenu(opened),
    })
    return () => {
      window.removeEventListener('keydown', press)
      stopListening()
    }
  }, [])

  function leaveExample() {
    exampleRequest.current++
    if (!example) return
    opening.current++
    setExample(false)
    setBams([])
    setAlignments([])
    setExtras([])
    listPositions(NO_POSITIONS)
  }

  function loadExample() {
    for (const { build } of preparing) build.abort()
    const id = ++exampleRequest.current
    return load('Loading the example…', async () => {
      const { alignments: entries, positions: file, tracks } = await fetchExample()
      const [text, ...opened] = await Promise.all([file.text(), ...entries.map(entry => openAlignment(entry))])
      if (id !== exampleRequest.current) return
      opening.current++
      wanted.current = new Set(entries)
      setExample(true)
      setReference(HG38)
      setAlignments(entries)
      setIndexing([])
      setBams(opened)
      setExtras(tracks.map(track => ({ id: nextTrackId.current++, file: track })))
      const list = parseIntervals(text, file.name)
      listPositions(list)
      setChanges(exampleSettings(list.positions))
    })
  }

  async function load(message, task) {
    setError('')
    setStatus(message)
    try {
      await task()
    } catch (reason) {
      setError(reason.message)
    } finally {
      setStatus('')
    }
  }

  function addFiles(files) {
    const companions = files.filter(file => isIndex(file) || isTrackIndex(file))
    const reads = files.filter(isAlignment)
    const others = files.filter(file => !isAlignment(file) && !companions.includes(file))
    const updated = example ? [] : [...alignments]
    const added = reads
      .filter(file => !updated.some(alignment => isSameFile(alignment.file, file)))
      .map(file => ({ file, index: findIndex(file, companions) }))
    const tracks = others.map(file => ({
      id: nextTrackId.current++,
      file,
      index: companions.find(({ name }) => name.replace(/\.\w+$/, '') === file.name),
    }))
    const unmatched = []
    let indexed = false
    for (const index of companions.filter(file => ![...added, ...tracks].some(item => item.index === file))) {
      const matches = updated.filter(({ file }) => findIndex(file, [index]))
      const match = matches.find(alignment => !alignment.index) ?? matches.at(-1)
      if (match) {
        updated[updated.indexOf(match)] = { file: match.file, index }
        indexed = true
      } else {
        unmatched.push(index)
      }
    }
    if (added.length || tracks.length) leaveExample()
    setError('')
    const ready = tracks.filter(track => !needsTrackIndex(track))
    if (ready.length) setExtras(all => [...all, ...ready])
    tracks.filter(needsTrackIndex).forEach(prepareTrack)
    if (added.length || indexed) openAlignments([...updated, ...added])
    if (unmatched.length) {
      setError(`${unmatched[0].name} has no matching file. Add the index together with its file, with matching names such as sample.bam and sample.bam.bai.`)
    }
  }

  async function prepareTrack({ id, file }) {
    const build = new AbortController()
    setPreparing(all => [...all, { id, file, build, step: '' }])
    try {
      const built = await buildTrackIndex(file, {
        signal: build.signal,
        onStep: step => setPreparing(all => all.map(track => (track.id === id ? { ...track, step } : track))),
      })
      setExtras(all => [...all, { id, name: file.name, ...built }])
    } catch (reason) {
      if (!build.signal.aborted) setError(reason.message)
    }
    setPreparing(all => all.filter(track => track.id !== id))
  }

  function chooseIndex(chosen, index) {
    openAlignments(alignments.map(alignment => (alignment === chosen ? { file: alignment.file, index } : alignment)))
  }

  function removeAlignment(removed) {
    openAlignments(alignments.filter(alignment => alignment !== removed))
  }

  function removeIndex(chosen) {
    chooseIndex(chosen, undefined)
  }

  async function openAlignments(list) {
    const id = ++opening.current
    const isCurrent = () => id === opening.current
    const opened = new Map()
    const waiting = new Set(list.filter(({ index }) => !index))
    const problemsFound = []
    wanted.current = new Set(list)
    setError('')
    setAlignments(list)
    setIndexing([...waiting])
    if (!list.length) setBams([])
    await Promise.all(list.map(async alignment => {
      try {
        opened.set(alignment, await openAlignment(alignment, () => wanted.current.has(alignment)))
      } catch (reason) {
        problemsFound.push(reason.message)
        if (isCurrent()) setAlignments(all => all.filter(other => other !== alignment))
      }
      waiting.delete(alignment)
      if (!isCurrent()) return
      setIndexing([...waiting])
      setBams(list.filter(item => opened.has(item)).map(item => opened.get(item)))
      setFailures({})
      if (problemsFound.length) setError(problemsFound.join(' '))
    }))
  }

  function chooseReference(files) {
    if (!files) {
      setReference(HG38)
      setFailures({})
      return
    }
    const fasta = files.find(file => /\.(fa|fasta|fna)$/i.test(file.name))
    const index = files.find(file => /\.fai$/i.test(file.name))
    if (!fasta) return setError('Choose an uncompressed .fa or .fasta file.')
    leaveExample()
    setTyped(place => (place?.wholeGenome ? null : place))
    return load(index ? 'Opening the reference…' : 'Indexing the reference…', async () => {
      setReference({ id: `${fasta.name}:${fasta.size}:${fasta.lastModified}`, ...await openFasta(fasta, index) })
      setFailures({})
    })
  }

  function listPositions(list) {
    setPositionList(list)
    setCurrent(list.positions.length ? 0 : TYPED)
    setLastListed(list.positions.length ? 0 : -1)
    setChanges({})
    setFailures({})
  }

  function openIntervals(file) {
    return load('Reading the intervals…', async () => {
      const list = parseIntervals(await file.text(), file.name)
      if (!list.positions.length) throw new Error(`${file.name} has no BED intervals.`)
      leaveExample()
      listPositions(list)
    })
  }

  function search(text) {
    return load('Looking it up…', async () => {
      setTyped(await findPlace(text, bams, reference === HG38))
      setCurrent(TYPED)
      setChanges(all => without(all, TYPED))
      setFailures(all => without(all, TYPED))
    })
  }

  function pasteIntervals(text) {
    leaveExample()
    listPositions(parseIntervals(text, 'Pasted intervals'))
  }

  function changeSetting(key, value) {
    const changed = settingChange(key, value, settings)
    if (scope === 'all') {
      setDefaults(all => ({ ...all, ...changed }))
      setChanges(all => editSettings(all, own => Object.keys(changed).reduce(without, own)))
      if (key === 'window') setChanges(all => ({ ...all, [TYPED]: { ...all[TYPED], view: undefined } }))
      return
    }
    setChanges(all => {
      const before = all[current]
      return { ...all, [current]: { ...before, settings: { ...before?.settings, ...changed }, view: key === 'window' ? undefined : before?.view } }
    })
  }

  function sortAt(key, value, sortPos) {
    changeSetting(key, value)
    setChanges(all => ({ ...all, [current]: { ...all[current], sortPos } }))
  }

  function goToMate({ chr, position: place }) {
    const width = locusWidth(wantedLocus())
    const start = Math.max(1, Math.round(place - width / 2))
    search(formatLocus({ chr, start, end: start + width - 1 }))
  }

  function resetSetting(key) {
    if (scope === 'all') return changeSetting(key, DEFAULTS[key])
    setChanges(all => ({ ...all, [current]: { ...all[current], settings: without(all[current].settings, key) } }))
  }

  function reset() {
    if (scope === 'one') return setChanges(all => without(all, current))
    setDefaults(DEFAULTS)
    setChanges(all => editSettings(all, () => ({})))
  }

  async function saveOne() {
    setSaving(true)
    await load('Saving the image…', async () => {
      const image = await saveSnapshot(requestFor(current, position))
      download(image, imageName(position, image))
    })
    setSaving(false)
  }

  async function saveAll() {
    setSaving(true)
    const images = []
    const failed = []
    await load('Saving…', async () => {
      for (const [i, item] of positions.entries()) {
        setCurrent(i)
        setStatus(`Saving ${i + 1} of ${positions.length}…`)
        const known = positionProblem(item, bams)
        try {
          if (known) throw new Error(known)
          images.push({ position: item, blob: await saveSnapshot(requestFor(i, item)) })
        } catch (reason) {
          failed.push({ position: item, reason: reason.message })
          if (!known) fail(i, reason.message)
        }
      }
      setCurrent(current)
      if (!images.length) throw new Error('No image could be made. The reasons are shown in the list of intervals.')
      download(await zipImages(images, failed), 'igv_snapshots.zip')
      if (failed.length) setError(`${images.length} images were saved and ${failed.length} failed. The reasons are in the list and in failed_intervals.txt.`)
    })
    setSaving(false)
  }

  const changesForAll = Object.keys(DEFAULTS).some(key => defaults[key] !== DEFAULTS[key])
    || Object.values(changes).some(({ settings: own }) => Object.keys(own ?? {}).length)
  const canReset = scope === 'all' ? changesForAll : isCustomized(change)
  const isChanged = key => (scope === 'all' ? defaults[key] !== DEFAULTS[key] : key in (change?.settings ?? {}))
  const messages = [error, currentProblem, ...(currentProblem ? [] : warnings)].filter(Boolean)

  return (
    <>
      <aside>
        <header className="brand">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="32" height="32" />
          <h1>IGV snapshots</h1>
          <a href="https://github.com/maurya-anand/igv-snapshot-wasm" target="_blank" rel="noreferrer">GitHub</a>
          <p>Batch IGV snapshots from a BED file. Your files stay in the browser.</p>
        </header>
        <FilesPanel
          example={example && (alignments.length > 0 || extras.length > 0 || positions.length > 0)}
          reference={reference}
          alignments={alignments}
          indexing={indexing}
          extras={extras}
          preparing={preparing}
          heights={heights}
          disabled={saving}
          onExample={loadExample}
          onReference={chooseReference}
          onAdd={addFiles}
          onHeight={(file, height) => setHeights(all => new Map([...all, [file, height]]))}
          onChooseIndex={chooseIndex}
          onRemoveAlignment={removeAlignment}
          onRemoveIndex={removeIndex}
          onRemoveTrack={removed => setExtras(all => all.filter(extra => extra !== removed))}
        />
        <IntervalsPanel
          source={source}
          note={note}
          intervals={positions}
          problems={problems}
          customized={positions.map((_, i) => isCustomized(changes[i]))}
          current={current}
          disabled={saving}
          onOpen={openIntervals}
          onPaste={pasteIntervals}
          onSelect={goTo}
          onClear={() => listPositions(NO_POSITIONS)}
        />
        <SettingsPanel
          settings={settings}
          trackTypes={reference === HG38 ? ['genes', ...trackTypes] : trackTypes}
          isSinglePosition={position.start === position.end && !position.exact && !position.wholeGenome && !position.wholeChromosome}
          scope={scope}
          canReset={canReset}
          isChanged={isChanged}
          disabled={saving}
          onScopeChange={setScope}
          onChange={changeSetting}
          onResetSetting={resetSetting}
          onReset={reset}
        />
      </aside>
      <main>
        <header>
          <button disabled={saving || listIndex < 1} onClick={() => step(-1)}>Previous</button>
          <button disabled={saving || listIndex >= positions.length - 1} onClick={() => step(1)}>Next</button>
          <NavigationBar disabled={saving} usesHg38={reference === HG38} onSearch={search} onZoom={zoom} onZoomTo={zoomTo} />
          <button disabled={!bams.length || saving || preparing.length > 0 || position.wholeGenome || Boolean(currentProblem)} onClick={saveOne}>Save this image</button>
          <button className="main" disabled={!bams.length || !positions.length || saving || preparing.length > 0} onClick={saveAll}>
            {positions.length > 1 ? `Save all ${positions.length} as ZIP` : 'Save all as ZIP'}
          </button>
          <span className="status" role="status">{status}</span>
        </header>
        {messages.map(message => <p key={message} className="message" role="alert">{message}</p>)}
        {!bams.length && <p className="start">Add a BAM or CRAM file to see reads. Your files stay on this computer.</p>}
        {bams.length > 0 && tooWide && !currentProblem && (
          <p className="start">The region is too wide to draw the reads. Zoom in with +, or drag across the ruler.</p>
        )}
        <div ref={view} className={failures[current] ? 'view blank' : 'view'} hidden={Boolean(problem)} />
        {menu?.onGenes && <GeneMenu menu={menu} settings={settings} onChange={changeSetting} onClose={() => setMenu(null)} />}
        {menu && !menu.onGenes && (
          <ReadMenu
            menu={menu}
            settings={settings}
            onChange={changeSetting}
            onSortAt={sortAt}
            onMate={goToMate}
            onClose={() => setMenu(null)}
          />
        )}
      </main>
    </>
  )
}
