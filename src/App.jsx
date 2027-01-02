import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import FilesPanel from './FilesPanel.jsx'
import IntervalsPanel from './IntervalsPanel.jsx'
import NavigationBar from './NavigationBar.jsx'
import ExampleMenu from './ExampleMenu.jsx'
import GeneMenu from './GeneMenu.jsx'
import ReadMenu from './ReadMenu.jsx'
import SaveMenu from './SaveMenu.jsx'
import SettingsPanel from './SettingsPanel.jsx'
import { download, imageName, zipImages } from './download.js'
import { exampleSettings, fetchExample } from './example.js'
import { listenToGestures } from './gestures.js'
import { centerLocus, formatLocus, isWholeGenome, locusWidth, shiftLocus, zoomLocus, zoomToLevel, zoomedPoint } from './locus.js'
import { WHOLE_GENOME, findPlace, joinIntervals, parseIntervals, wholeChromosome } from './positions.js'
import { findIndex, indexExtensions, isAlignment, isIndex, openAlignment, openFasta } from './samtools.js'
import { DEFAULTS, choicesOf, settingChange } from './settings.js'
import { positionProblem, requestedLocus, saveSnapshot, showSnapshot } from './snapshot.js'
import { buildTrackIndex, isGeneAnnotation, needsTrackIndex } from './trackIndex.js'
import { HG38, chromosomeAt, chromosomeLength, isReady, visibleLocus } from './viewer.js'

const TYPED = 'typed'
const NOTICE_TIME = 5000
const NO_GENOME = 'There is no genome. Add a FASTA file, or use hg38.'
const NO_POSITIONS = { source: '', positions: [] }

const isSameFile = (a, b) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified

const isTrackIndex = file => /\.(tbi|csi|idx)$/i.test(file.name)

const isGenome = file => /\.(fa|fasta|fna)(\.gz)?$/i.test(file.name)
const isGenomeIndex = file => /\.fai$/i.test(file.name)

const isOwnAnnotation = ({ name, file }) => isGeneAnnotation(name ?? file.name)

const TYPING = 'input:not([type=checkbox]), select, textarea'

const without = (items, i) => Object.fromEntries(Object.entries(items).filter(([key]) => key !== String(i)))
const editSettings = (changes, edit) => Object.fromEntries(
  Object.entries(changes).map(([i, change]) => [i, { ...change, settings: edit(change.settings ?? {}) }]),
)
const othersOf = (defaults, change) => Object.fromEntries(
  Object.entries(change?.settings ?? {}).filter(([key, value]) => value !== defaults[key]).map(([key]) => [key, defaults[key]]),
)
const overlaps = (a, b) => a.chr === b.chr && a.start <= b.end && a.end >= b.start
const markOf = change => (change?.view ? 'moved' : isCustomized(change) ? 'customized' : '')
const isCustomized = change => Boolean(change?.view || change?.sortPos || Object.keys(change?.settings ?? {}).length)

export default function App() {
  const view = useRef(null)
  const opening = useRef(0)
  const wanted = useRef(new Set())
  const nextTrackId = useRef(0)
  const session = useRef(0)
  const running = useRef([])
  const hasOwnData = useRef(false)
  const isCanceled = useRef(false)
  const noticeTimer = useRef()
  const genomeRequest = useRef(0)
  const [timesCleared, setTimesCleared] = useState(0)
  const [bams, setBams] = useState([])
  const [alignments, setAlignments] = useState([])
  const [indexing, setIndexing] = useState([])
  const [extras, setExtras] = useState([])
  const [preparing, setPreparing] = useState([])
  const [trackTypes, setTrackTypes] = useState([])
  const [heights, setHeights] = useState(new Map())
  const [names, setNames] = useState(new Map())
  const [order, setOrder] = useState([])
  const [reference, setReference] = useState(HG38)
  const [openingGenome, setOpeningGenome] = useState('')
  const [{ source, positions }, setPositionList] = useState(NO_POSITIONS)
  const [typed, setTyped] = useState(null)
  const [current, setCurrent] = useState(TYPED)
  const [lastListed, setLastListed] = useState(-1)
  const [menu, setMenu] = useState(null)
  const [saveMenu, setSaveMenu] = useState(null)
  const [exampleMenu, setExampleMenu] = useState(null)
  const [defaults, setDefaults] = useState(DEFAULTS)
  const [changes, setChanges] = useState({})
  const [scope, setScope] = useState('all')
  const [failures, setFailures] = useState({})
  const [status, setStatus] = useState('')
  const [notice, setNotice] = useState('')
  const [isDrawing, setIsDrawing] = useState(false)
  const [error, setError] = useState('')
  const [warnings, setWarnings] = useState([])
  const [tooWide, setTooWide] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savingAll, setSavingAll] = useState(false)

  const start = useMemo(() => (!reference || reference === HG38 ? WHOLE_GENOME : wholeChromosome(reference.firstChromosome)), [reference])
  const position = positions[current] ?? typed ?? start
  const listIndex = current === TYPED ? lastListed : current
  const change = changes[current]
  const settings = useMemo(() => ({ ...defaults, ...change?.settings }), [defaults, change?.settings])
  const problems = positions.map((item, i) => positionProblem(item, bams) ?? failures[i])
  const problem = reference ? positionProblem(position, bams) : NO_GENOME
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
      names,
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
    const showing = setTimeout(() => setIsDrawing(true), 300)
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
      names,
      order,
      handleOrder: setOrder,
      handleMove: moved => handleMove(moved),
      handleWarning: warning => { if (!superseded) setWarnings(all => [...all, warning]) },
    }).then(result => {
      if (superseded || !result) return
      setWarnings(result.warnings)
      setTrackTypes(result.trackTypes)
      if (result.unreadable.length) {
        setExtras(all => all.filter(track => !result.unreadable.some(({ extra }) => extra === track)))
        setError(result.unreadable.map(({ problem: reason }) => reason).join(' '))
      }
      setTooWide(result.tooWide)
      setFailures(all => without(all, current))
    }, reason => {
      if (!superseded) setFailures(all => ({ ...all, [current]: reason.message }))
    }).finally(() => {
      clearTimeout(showing)
      if (!superseded) setIsDrawing(false)
    })
    return () => {
      superseded = true
      clearTimeout(showing)
    }
  }, [bams, reference, position, current, settings, change?.view, change?.sortPos, extras, heights, names, order, problem, saving])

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

  function selectInterval(i) {
    setChanges(all => (all[i]?.view ? { ...all, [i]: { ...all[i], view: undefined } } : all))
    goTo(i)
  }

  function clearData() {
    if (hasOwnData.current && !window.confirm('This removes your files, intervals and settings from the page. Clear them?')) return
    session.current++
    hasOwnData.current = false
    opening.current++
    for (const { build } of preparing) build.abort()
    wanted.current = new Set()
    chooseGenome(HG38)
    setAlignments([])
    setIndexing([])
    setBams([])
    setExtras([])
    setHeights(new Map())
    setNames(new Map())
    setOrder([])
    setDefaults(DEFAULTS)
    setScope('all')
    setTyped(null)
    setError('')
    setTimesCleared(times => times + 1)
    listPositions(NO_POSITIONS)
  }

  function loadExample(example) {
    if (hasOwnData.current && !window.confirm('The example replaces your files, intervals and settings. Load it?')) return
    for (const { build } of preparing) build.abort()
    const id = ++session.current
    return load('Loading the example…', async () => {
      const { alignments: entries, names: exampleNames, positions: file, tracks } = await fetchExample(example)
      const [text, ...opened] = await Promise.all([file.text(), ...entries.map(entry => openAlignment(entry))])
      if (id !== session.current) return
      opening.current++
      hasOwnData.current = false
      wanted.current = new Set(entries)
      chooseGenome(HG38)
      setAlignments(entries)
      setIndexing([])
      setBams(opened)
      setNames(exampleNames)
      setDefaults(DEFAULTS)
      setScope('all')
      setExtras(tracks.map(track => ({ id: nextTrackId.current++, file: track })))
      const list = parseIntervals(text, file.name)
      listPositions(list)
      setChanges(exampleSettings(example, list.positions))
    })
  }

  async function load(message, task) {
    const entry = { message }
    running.current = [...running.current, entry]
    setError('')
    setStatus(message)
    try {
      await task()
    } catch (reason) {
      setError(reason.message)
    } finally {
      running.current = running.current.filter(other => other !== entry)
      setStatus(running.current.at(-1)?.message ?? '')
    }
  }

  function addFiles(files) {
    hasOwnData.current = true
    const genome = files.find(isGenome)
    const companions = files.filter(file => isIndex(file) || isTrackIndex(file) || isGenomeIndex(file))
    const genomeIndex = genome && findIndex(genome, companions)
    const reads = files.filter(isAlignment)
    const others = files.filter(file => !isAlignment(file) && !isGenome(file) && !companions.includes(file))
    const updated = [...alignments]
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
    for (const index of companions.filter(file => file !== genomeIndex && ![...added, ...tracks].some(item => item.index === file))) {
      const matches = updated.filter(({ file }) => findIndex(file, [index]))
      const match = matches.find(alignment => !alignment.index) ?? matches.at(-1)
      if (match) {
        updated[updated.indexOf(match)] = { file: match.file, index }
        indexed = true
      } else {
        unmatched.push(index)
      }
    }
    if (added.length || tracks.length) session.current++
    setError('')
    if (genome && /\.gz$/i.test(genome.name)) setError(`${genome.name} is compressed. Add the uncompressed FASTA file.`)
    else if (genome) openGenome(genome, genomeIndex)
    const ready = tracks.filter(track => !needsTrackIndex(track))
    if (ready.length) setExtras(all => [...all, ...ready])
    if (ready.some(isOwnAnnotation)) showRefSeq(false)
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
      if (isGeneAnnotation(file.name)) showRefSeq(false)
    } catch (reason) {
      if (!build.signal.aborted) setError(reason.message)
    }
    setPreparing(all => all.filter(track => track.id !== id))
  }

  function removeTrack(removed) {
    const left = extras.filter(extra => extra !== removed)
    setExtras(left)
    if (isOwnAnnotation(removed) && !left.some(isOwnAnnotation)) showRefSeq(true)
  }

  function showRefSeq(showGenes) {
    setDefaults(all => ({ ...all, showGenes }))
    setChanges(all => editSettings(all, own => without(own, 'showGenes')))
  }

  function chooseIndex(chosen, index) {
    const extensions = indexExtensions(chosen.file)
    if (!extensions.some(extension => index.name.toLowerCase().endsWith(extension))) {
      setError(`${index.name} cannot be the index of ${chosen.file.name}. Choose a ${extensions.join(' or ')} file.`)
      return
    }
    replaceIndex(chosen, index)
  }

  function replaceIndex(chosen, index) {
    openAlignments(alignments.map(alignment => (alignment === chosen ? { file: alignment.file, index } : alignment)))
  }

  function removeAlignment(removed) {
    openAlignments(alignments.filter(alignment => alignment !== removed))
  }

  function removeIndex(chosen) {
    replaceIndex(chosen, undefined)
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

  function chooseGenome(genome) {
    genomeRequest.current++
    setOpeningGenome('')
    setReference(genome)
    setTyped(place => (place?.wholeGenome ? null : place))
    setFailures({})
  }

  async function openGenome(fasta, index) {
    session.current++
    const id = ++genomeRequest.current
    const isCurrent = () => id === genomeRequest.current
    setOpeningGenome(fasta.name)
    try {
      const opened = await openFasta(fasta, index)
      if (isCurrent()) chooseGenome(opened)
    } catch (reason) {
      if (!isCurrent()) return
      setOpeningGenome('')
      setError(reason.message)
    }
  }

  function listPositions(list) {
    setPositionList(list)
    setCurrent(list.positions.length ? 0 : TYPED)
    setLastListed(list.positions.length ? 0 : -1)
    setChanges({})
    setFailures({})
  }

  function addIntervals(added) {
    session.current++
    hasOwnData.current = true
    if (!positions.length) return listPositions(added)
    const list = joinIntervals({ source, positions }, added)
    setPositionList(list)
    goTo(Math.min(positions.length, list.positions.length - 1))
  }

  function openIntervals(file) {
    return load('Reading the intervals…', async () => {
      const list = parseIntervals(await file.text(), file.name)
      if (!list.positions.length) throw new Error(`${file.name} has no BED intervals.`)
      addIntervals(list)
    })
  }

  function search(text) {
    return load('Looking it up…', async () => {
      const place = await findPlace(text, bams, reference)
      const kept = overlaps(place, position) ? change?.settings : undefined
      setTyped(place)
      setCurrent(TYPED)
      setChanges(all => (kept ? { ...all, [TYPED]: { settings: kept } } : without(all, TYPED)))
      setFailures(all => without(all, TYPED))
    })
  }

  function pasteIntervals(text) {
    addIntervals(parseIntervals(text, 'Pasted intervals'))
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
    setChanges({})
  }

  function placeBelow(event) {
    const { left, bottom } = event.currentTarget.getBoundingClientRect()
    return { x: left, y: bottom + 4 }
  }

  function announce(text) {
    clearTimeout(noticeTimer.current)
    setNotice(text)
    noticeTimer.current = setTimeout(() => setNotice(''), NOTICE_TIME)
  }

  async function saveOne(format) {
    setSaving(true)
    await load('', async () => {
      const { position: drawn, blobs: [image] } = await saveSnapshot(requestFor(current, position), [format])
      download(image, imageName(drawn, image))
    })
    setSaving(false)
  }

  async function saveAll() {
    setSaving(true)
    setSavingAll(true)
    isCanceled.current = false
    setNotice('')
    const images = []
    const failed = []
    let warned = 0
    await load('Saving…', async () => {
      for (const [i, item] of positions.entries()) {
        if (isCanceled.current) break
        setCurrent(i)
        setStatus(`Saving ${i + 1} of ${positions.length}…`)
        const known = positionProblem(item, bams)
        try {
          if (known) throw new Error(known)
          const { position: drawn, blobs, problem: incomplete, hasWarnings } = await saveSnapshot(requestFor(i, item), ['png', 'svg', 'pdf'])
          images.push({ position: drawn, blobs })
          if (hasWarnings) warned++
          if (incomplete) failed.push({ position: item, reason: incomplete })
        } catch (reason) {
          failed.push({ position: item, reason: reason.message })
          if (!known) fail(i, reason.message)
        }
      }
      setCurrent(current)
      if (isCanceled.current) return
      if (!images.length) throw new Error('No image could be made. The reasons are shown in the list of intervals.')
      const zip = await zipImages(images, failed)
      if (isCanceled.current) return
      download(zip, 'igv_snapshots.zip')
      if (failed.length) setError(`${positions.length - failed.length} of ${positions.length} intervals were saved completely. The reasons for the others are in failed_intervals.txt.`)
      else announce(`Saved ${positions.length} ${positions.length === 1 ? 'interval' : 'intervals'}${warned ? `, ${warned} with warnings on the image` : ''}`)
    })
    setSaving(false)
    setSavingAll(false)
  }

  function cancelSaving() {
    isCanceled.current = true
    setStatus('Canceling…')
  }

  const changesForAll = Object.keys(DEFAULTS).some(key => defaults[key] !== DEFAULTS[key])
    || Object.values(changes).some(isCustomized)
  const canReset = scope === 'all' ? changesForAll : isCustomized(change)
  const isChanged = key => (scope === 'all' ? defaults[key] !== DEFAULTS[key] : key in (change?.settings ?? {}))
  const isOpening = alignments.some(alignment => !bams.some(bam => bam.alignment === alignment))
  const isLoading = Boolean(status) || isOpening || preparing.length > 0 || Boolean(openingGenome)
  const busy = status || (isDrawing && !problem && !saving && 'Drawing…')
  const viewClass = ['view', currentProblem && 'blank', (busy || saving) && 'busy', busy && !saving && 'faded'].filter(Boolean).join(' ')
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
          reference={reference}
          alignments={alignments}
          indexing={indexing}
          extras={extras}
          preparing={preparing}
          heights={heights}
          names={names}
          disabled={saving}
          onExample={event => setExampleMenu(placeBelow(event))}
          onClearData={clearData}
          openingGenome={openingGenome}
          onUseHg38={() => chooseGenome(HG38)}
          onRemoveGenome={() => chooseGenome(null)}
          onCancelGenome={() => chooseGenome(reference)}
          onAdd={addFiles}
          onHeight={(file, height) => setHeights(all => new Map([...all, [file, height]]))}
          onName={(file, name) => setNames(all => new Map([...all, [file, name]]))}
          onChooseIndex={chooseIndex}
          onRemoveAlignment={removeAlignment}
          onRemoveIndex={removeIndex}
          onRemoveTrack={removeTrack}
          refSeq={{ name: choicesOf('geneTranscripts')[defaults.geneTranscripts], isShown: defaults.showGenes }}
          onShowRefSeq={showRefSeq}
        />
        <IntervalsPanel
          key={timesCleared}
          source={source}
          intervals={positions}
          problems={problems}
          marks={positions.map((_, i) => markOf(changes[i]))}
          current={current}
          disabled={saving}
          onOpen={openIntervals}
          onPaste={pasteIntervals}
          onSelect={selectInterval}
          onClear={() => listPositions(NO_POSITIONS)}
        />
        <SettingsPanel
          settings={settings}
          others={scope === 'all' ? othersOf(defaults, change) : {}}
          trackTypes={reference?.isGrch38 ? ['genes', ...trackTypes] : trackTypes}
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
          <NavigationBar disabled={saving} invalid={currentProblem && position.label} canFindGenes={Boolean(reference?.isGrch38)} onSearch={search} onZoom={zoom} onZoomTo={zoomTo} />
          <button disabled={!bams.length || saving || isLoading || position.wholeGenome || Boolean(currentProblem)} aria-haspopup="menu" onClick={event => setSaveMenu(placeBelow(event))}>
            {saving && !savingAll ? <><i className="spinner" />Saving image…</> : 'Save this image'}
          </button>
          <button className="main" disabled={!bams.length || !positions.length || !reference || saving || isLoading} onClick={saveAll}>
            {positions.length > 1 ? `Save all ${positions.length} as ZIP` : 'Save all as ZIP'}
          </button>
        </header>
        {messages.map(message => <p key={message} className="message" role="alert">{message}</p>)}
        {!bams.length && reference && <p className="start">Add a BAM or CRAM file to see reads. Your files stay on this computer.</p>}
        {bams.length > 0 && tooWide && !currentProblem && (
          <p className="start">The region is too wide to draw the reads. Zoom in with +, or drag across the ruler.</p>
        )}
        <div className="tracks-area">
          <div ref={view} className={viewClass} />
          <div className="busy-label" hidden={!busy && !notice}>
            {busy && <i className="spinner" />}
            <span className="status" role="status">{busy || notice}</span>
            {savingAll && <button onClick={cancelSaving}>Cancel</button>}
          </div>
        </div>
        {exampleMenu && <ExampleMenu menu={exampleMenu} onLoad={loadExample} onClose={() => setExampleMenu(null)} />}
        {saveMenu && <SaveMenu menu={saveMenu} onSave={saveOne} onClose={() => setSaveMenu(null)} />}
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
