import igv from 'igv'
import { alleleFrequencyColors, copyNumberColors, genotypeColors, junctionColors, readColors, tagColors } from './colorKey.js'
import { composeImage, nameMargin, pixelWidth } from './image.js'
import { formatLocus, locusWidth } from './locus.js'
import { changedTrackOptions, choicesOf, groupLabel, junctionSettings, trackSettings } from './settings.js'

const NO_RULER = { track: { height: 0 }, setTrackHeight() {} }
const BROWSER_SETTINGS = ['showTrackLabels', 'showRuler', 'showSequence', 'showIdeogram', 'showCytobandNames', 'showCenterGuide']
const TOUCH_MARGIN = 14
const SEQUENCE = 'sequence'
const GENE_TRACK = 'genes'
const readsTrack = id => `reads-${id}`
const junctionTrack = id => `junctions-${id}`
const extraTrack = id => `extra-${id}`
const MIN_TRACK_HEIGHT = 100
const MIN_COVERAGE_HEIGHT = 20
const MIN_GENE_HEIGHT = 45
const MAX_GENE_HEIGHT = 300
const TRACK_GAP = 5
const MIN_ROW_HEIGHT = 2
const MAX_ROW_HEIGHT = 24
const LABELED_ROW_HEIGHT = 12
const NAMED_SAMPLE_HEIGHT = 10

let browser
let browserKey
let tracks = []
let junctionTracks = []
let viewElement
let fitted
let isExporting = false
let drawing = false
let touched = false
let pressed = false
let onMove = () => {}
let hasCursorLine = false
let popupObserver
let genes
let geneHeight = MIN_GENE_HEIGHT
let ranks = new Map()
let onArrange = () => {}
let dragged
const locusListeners = new Set()
const extraTracks = new Map()
const tagColorTables = new Map()

export const HG38 = {
  id: 'hg38',
  name: 'hg38',
  isGrch38: true,
  firstChromosome: 'chr1',
  twoBitURL: 'https://hgdownload.soe.ucsc.edu/goldenPath/hg38/bigZips/hg38.2bit',
  chromSizesURL: 'https://hgdownload.soe.ucsc.edu/goldenPath/hg38/bigZips/hg38.chrom.sizes',
  chromosomeOrder: [...Array.from({ length: 22 }, (_, i) => `chr${i + 1}`), 'chrX', 'chrY'],
}
const HG38_CYTOBANDS = 'https://hgdownload.soe.ucsc.edu/goldenPath/hg38/database/cytoBandIdeo.txt.gz'

const GENES = {
  id: GENE_TRACK,
  type: 'annotation',
  format: 'refgene',
  indexed: false,
}

const intervalWindow = ({ row, start, end }) => (row ? Math.ceil((end - start + 1) * 1.01) : 0)
export const readWindow = (settings, position) => Math.max(settings.visibilityWindow * 1000, intervalWindow(position))

export const isReady = () => Boolean(browserKey)

const frame = () => browser.referenceFrameList[0]
const viewportOf = type => browser.trackViews.find(({ track }) => track.type === type)?.viewports[0]
const firstViewport = () => browser.trackViews.find(({ track }) => track.type !== 'ideogram').viewports[0]

export function visibleLocus() {
  const { chr, start, end } = frame()
  return { chr, start: Math.floor(start) + 1, end: Math.floor(end) }
}

export function chromosomeLength(chr = frame().chr) {
  const { genome } = browser
  return (genome.getChromosome(chr) ?? genome.getChromosome(frame().chr)).bpLength
}

export const chromosomeAt = place => browser.genome.getChromosomeCoordinate(place)

export function positionAt({ clientX }) {
  const { left } = firstViewport().viewportElement.getBoundingClientRect()
  return Math.floor(frame().start + (clientX - left) * frame().bpPerPixel) + 1
}

const isOn = (type, event) => event.composedPath().includes(viewportOf(type)?.viewportElement)
export const isOnRuler = event => isOn('ruler', event)
export const isOnIdeogram = event => isOn('ideogram', event)

export function readAt(point, event = point) {
  const isTouched = ({ trackView }) => event.composedPath().includes(trackView.viewports[0].viewportElement)
  if (genes && isTouched(genes.track)) return { chr: frame().chr, onGenes: true }
  const track = tracks.find(isTouched)
  if (!track) return {}
  const state = track.trackView.viewports[0].createClickState(point)
  const read = state && track.alignmentTrack.getClickedObject(state)
  const mate = read?.mate?.chr && read.isMateMapped?.() ? { chr: read.mate.chr, position: read.mate.position + 1 } : undefined
  return { chr: frame().chr, position: positionAt(point), mate }
}

export function previewLocus({ start, end }) {
  drawing = true
  const { viewportElement } = firstViewport()
  Object.assign(frame(), { start: start - 1, end, bpPerPixel: (end - start + 1) / viewportElement.clientWidth })
  browser.updateViews()
  drawing = false
  announceLocus()
}

export async function showLocus({ chr, start, end }) {
  drawing = true
  try {
    await browser.search(`${chr}:${start}-${end}`)
  } finally {
    drawing = false
  }
}

function announceLocus() {
  const locus = visibleLocus()
  locusListeners.forEach(listener => listener(locus))
}

export function watchLocus(listener) {
  locusListeners.add(listener)
  return () => locusListeners.delete(listener)
}

function reportMove() {
  if (!drawing && touched) onMove(visibleLocus())
}

function keepPopupsOnScreen(container) {
  popupObserver = new MutationObserver(changes => {
    for (const popup of changes.flatMap(({ addedNodes }) => [...addedNodes])) {
      if (!popup.classList?.contains('igv-ui-popover')) continue
      const area = container.getBoundingClientRect()
      const content = popup.lastElementChild
      content.style.maxHeight = `${area.height - 60}px`
      content.style.overflowY = 'auto'
      const { bottom } = popup.getBoundingClientRect()
      const limit = Math.min(area.bottom, window.innerHeight) - 8
      if (bottom > limit) popup.style.top = `${parseFloat(popup.style.top) - (bottom - limit)}px`
    }
  })
  popupObserver.observe(container.shadowRoot, { childList: true, subtree: true })
}

function showCursorLine(isShown) {
  if (!browser) return
  const { horizontalGuide, verticalGuide } = browser.cursorGuide
  browser.doShowCursorGuide = isShown
  browser.setCursorGuideVisibility(isShown)
  horizontalGuide.style.display = 'none'
  verticalGuide.style.borderLeft = '1px solid #000'
}

function followMouse(event) {
  if (!browser || event.pointerType !== 'mouse' || event.composedPath()[0].tagName !== 'CANVAS') return
  const { left } = browser.columnContainer.getBoundingClientRect()
  browser.cursorGuide.verticalGuide.style.left = `${event.clientX - left}px`
  showCursorLine(hasCursorLine)
}

window.addEventListener('pointerup', () => { pressed = false })

function closeBrowser() {
  igv.removeBrowser(browser)
  document.removeEventListener('keyup', browser.keyUpHandler)
  popupObserver.disconnect()
}

function ignoreSoftMasking(genome) {
  const find = genome.getSequenceInterval.bind(genome)
  genome.getSequenceInterval = (...place) => {
    const interval = find(...place)
    return interval && {
      hasSequence: (start, end) => interval.hasSequence(start, end),
      getSequence: (start, end) => interval.getSequence(start, end)?.toUpperCase(),
    }
  }
}

async function openBrowser(container, reference, settings) {
  const key = JSON.stringify([reference.id, ...BROWSER_SETTINGS.map(name => settings[name])])
  if (key === browserKey) return
  if (browser) closeBrowser()
  browser = browserKey = undefined
  tracks = []
  junctionTracks = []
  genes = undefined
  extraTracks.clear()
  container.replaceChildren()
  viewElement = container
  heightChanges.disconnect()
  heightChanges.observe(container)
  container.onpointerdown = () => { touched = pressed = true }
  container.onpointermove = followMouse
  container.onpointerleave = () => showCursorLine(false)
  const showIdeogram = settings.showIdeogram && reference === HG38
  browser = await igv.createBrowser(container, {
    ...Object.fromEntries(BROWSER_SETTINGS.map(name => [name, settings[name]])),
    showIdeogram,
    loadDefaultGenomes: false,
    search: false,
    showNavigation: false,
    showGearColumn: false,
    reference: { ...reference, cytobandURL: showIdeogram ? HG38_CYTOBANDS : undefined },
  })
  ignoreSoftMasking(browser.genome)
  Object.defineProperty(browser, 'rulerTrackView', { get: () => browser?.getRulerTrackView() ?? NO_RULER })
  keepPopupsOnScreen(container)
  heightChanges.observe(browser.columnContainer)
  browserKey = key
  browser.on('locuschange', () => {
    announceLocus()
    if (!pressed) reportMove()
  })
  browser.on('trackdragend', reportMove)
}

function sortReads(track, settings, position) {
  if (!settings.sort) return
  const { coverageMap } = track.trackView.viewports[0].cachedFeatures ?? {}
  const covered = coverageMap?.coverage[position.sortPos - 1 - coverageMap.bpStart]
  if (settings.sort === 'BASE' && !covered) return
  track.sort({
    chr: position.chr,
    position: position.sortPos,
    option: settings.sort,
    tag: settings.sortTag,
    direction: settings.reverseSort ? 'DESC' : 'ASC',
    sortAsPairs: settings.viewAsPairs,
  })
}

function keepSorted(track) {
  const reads = track.alignmentTrack
  const repack = reads.repackAlignments
  reads.repackAlignments = () => {
    repack.call(reads)
    if (!track.sortObject) return
    reads.getCachedAlignmentContainers().forEach(container => container.sortRows(track.sortObject))
    track.trackView.repaintViews()
  }
}

function shareTagColors({ alignmentTrack, trackView }, { colorBy, colorTag, tagColorPallete }) {
  if (colorBy !== 'tag') return
  const key = `${colorTag} ${tagColorPallete}`
  Object.defineProperty(alignmentTrack, 'colorTable', {
    get: () => tagColorTables.get(key),
    set(table) {
      table.getColor(1)
      table.getColor(2)
      tagColorTables.set(key, table)
    },
  })
  trackView.repaintViews()
}

function measureReads(track, largestRow) {
  const { alignmentTrack, trackView } = track
  const container = trackView.viewports[0].cachedFeatures
  if (!container?.packedGroups) return { rows: 0, spacing: 0, needed: 0 }
  const { start, end } = frame()
  const isInView = read => read.start < end && read.start + read.lengthOnRef > start
  const rowHeight = alignmentTrack.displayMode === 'SQUISHED' ? alignmentTrack.squishedRowHeight : alignmentTrack.alignmentRowHeight
  let total = 0
  let rows = 0
  if (track.showAlignments) {
    for (const group of container.packedGroups.values()) {
      const last = group.rows.findLastIndex(row => row.alignments.some(isInView))
      if (last >= 0) rows = total + last + 1
      total += group.rows.length
    }
  }
  const spacing = track.computePixelHeight(container) - total * rowHeight
  return { rows, spacing, needed: Math.ceil(spacing + rows * (largestRow ?? rowHeight)) }
}

function shareHeight(needs, available, smallest) {
  const heights = []
  const smallestFirst = needs.map((_, i) => i).sort((a, b) => needs[a] - needs[b])
  smallestFirst.forEach((i, done) => {
    const share = Math.floor(available / (needs.length - done))
    heights[i] = Math.max(smallest, Math.min(needs[i], share))
    available -= heights[i]
  })
  return heights
}

export function fitTracks(request = fitted) {
  fitted = request
  if (!request || !tracks.length) return
  const { settings, bams, heights: ownHeights } = request
  const wanted = tracks.map(track => ownHeights.get(bams.find(({ id }) => readsTrack(id) === track.id)?.file) || settings.readsHeight)
  const fitsRows = settings.displayMode === 'FIT'
  const measured = tracks.map(track => measureReads(track, fitsRows ? MAX_ROW_HEIGHT : undefined))
  const columns = browser.columnContainer.getBoundingClientRect()
  const top = columns.top - viewElement.getBoundingClientRect().top + viewElement.scrollTop
  const otherTracks = columns.height - tracks.reduce((sum, { height }) => sum + height, 0)
  const awaitedGenes = wantsGenes(request) && !genes ? geneHeight + TRACK_GAP : 0
  const free = Math.floor(viewElement.clientHeight - top - otherTracks - awaitedGenes)
  const automatic = measured.filter((_, i) => !wanted[i])
  const left = free - wanted.reduce((sum, height) => sum + Number(height), 0)
  const shared = shareHeight(automatic.map(({ needed }) => needed), left, settings.showAlignments ? MIN_TRACK_HEIGHT : MIN_COVERAGE_HEIGHT)
  const heights = measured.map((track, i) => wanted[i] || shared[automatic.indexOf(track)])
  tracks.forEach((track, i) => {
    const { rows, spacing } = measured[i]
    const reads = track.alignmentTrack
    const rowHeight = fitsRows && rows ? Math.min(MAX_ROW_HEIGHT, Math.max(MIN_ROW_HEIGHT, (heights[i] - spacing) / rows)) : reads.alignmentRowHeight
    const drawnHeight = reads.displayMode === 'SQUISHED' ? reads.squishedRowHeight : rowHeight
    const hidesLabels = drawnHeight < LABELED_ROW_HEIGHT && (reads.showDeletionText || reads.showInsertionText)
    reads.showDeletionText = settings.showDeletionText && drawnHeight >= LABELED_ROW_HEIGHT
    reads.showInsertionText = settings.showInsertionText && drawnHeight >= LABELED_ROW_HEIGHT
    if (track.height === heights[i] && reads.alignmentRowHeight === rowHeight && !hidesLabels) return
    reads.alignmentRowHeight = rowHeight
    track.trackView.setTrackHeight(heights[i], true)
    track.trackView.checkContentHeight()
    track.trackView.repaintViews()
  })
}

const heightChanges = new ResizeObserver(() => requestAnimationFrame(() => { if (!isExporting) fitTracks() }))

function arrange(ids, order) {
  const arranged = order.filter(id => ids.includes(id))
  ids.forEach((id, i) => {
    if (!arranged.includes(id)) arranged.splice(i ? arranged.indexOf(ids[i - 1]) + 1 : 0, 0, id)
  })
  return arranged
}

const movableViews = () => browser.trackViews.filter(({ track }) => ranks.has(track.id))

function rankTracks(ids) {
  ranks = new Map(ids.map((id, i) => [id, i + 1]))
  const views = movableViews()
  views.forEach(({ track }) => { track.order = ranks.get(track.id) })
  if (views.some(({ track }, i) => i && track.order < views[i - 1].track.order)) browser.reorderTracks()
}

export function nameTracks({ bams, names }) {
  const rename = (track, file, fileName) => {
    const name = names.get(file) || fileName
    if (track && track.name !== name) track.name = name
  }
  for (const { id, file, name } of bams) {
    rename(tracks.find(track => track.id === readsTrack(id)), file, name)
    const junctions = junctionTracks.find(track => track.id === junctionTrack(id))
    if (junctions) junctions.name = `${names.get(file) || name} junctions`
  }
  for (const [{ file, name }, { track }] of extraTracks) rename(track, file, name ?? file.name)
}

export function placeTracks({ bams, extras, settings, order, handleOrder }) {
  onArrange = handleOrder
  const ids = [SEQUENCE, ...bams.flatMap(({ id }) => (settings.showJunctions ? [junctionTrack(id), readsTrack(id)] : [readsTrack(id)])), ...extras.map(({ id }) => extraTrack(id)), GENE_TRACK]
  rankTracks(arrange(ids, order))
}

export function pickUpTrack({ clientX, clientY, pointerType }) {
  const margin = pointerType === 'touch' ? TOUCH_MARGIN : 0
  dragged = movableViews().find(({ dragHandle }) => {
    const { left, right, top, bottom } = dragHandle.getBoundingClientRect()
    return clientX >= left - margin && clientX <= right + margin && clientY >= top && clientY <= bottom
  })
  dragged?.viewports[0].viewportElement.style.setProperty('opacity', 0.5)
  return Boolean(dragged)
}

export function dragTrackTo({ clientY }) {
  const views = movableViews()
  const from = views.indexOf(dragged)
  const { height } = dragged.dragHandle.getBoundingClientRect()
  const to = views.findIndex(({ dragHandle }, i) => {
    const { top, bottom } = dragHandle.getBoundingClientRect()
    if (i === from || clientY < top || clientY > bottom) return false
    return i < from ? clientY < top + height : clientY > bottom - height
  })
  if (to < 0) return
  const { id } = dragged.track
  const ids = [...ranks.keys()].filter(other => other !== id)
  ids.splice(ids.indexOf(views[to].track.id) + (to > from ? 1 : 0), 0, id)
  rankTracks(ids)
}

export function dropTrack() {
  dragged.viewports[0].viewportElement.style.removeProperty('opacity')
  dragged = undefined
  onArrange([...ranks.keys()])
}

async function loadExtraTrack({ id, name, file, index }) {
  try {
    const track = await browser.loadTrack({ id: extraTrack(id), order: ranks.get(extraTrack(id)), name: name ?? file.name, url: file, indexURL: index, indexed: Boolean(index) })
    if (track.type === 'interact') prepareInteractions(track)
    if (track.type === 'annotation') prepareFeatures(track)
    return { track, visibilityWindow: track.visibilityWindow, original: {}, styled: '{}' }
  } catch (reason) {
    const [message] = reason.message.split('\n')
    return { problem: message.includes('Unrecognized track') ? `igv.js does not know the file type of ${file.name}.` : message }
  }
}

function prepareInteractions(track) {
  Object.assign(track, { hasValue: true, valueColumn: track.valueColumn ?? 'score' })
  Object.defineProperty(track, 'useScore', {
    get: () => track.config.useScore,
    set: value => { track.config.useScore = value },
  })
}

function prepareFeatures(track) {
  const colorOf = track.getColorForFeature
  track.getColorForFeature = feature => {
    delete (feature._f ?? feature).alpha
    return colorOf.call(track, feature)
  }
}

async function sortSamples(track, settings, { chr, start, end, wholeGenome }) {
  if (track.type !== 'variant' || !track.sampleKeys) return
  track.sampleKeys = [...(track.header.sampleNameMap?.keys() ?? [])]
  if (settings.variantSort && track.sampleKeys.length && !wholeGenome) await track.sortSamplesByGenotype({ chr, start: start - 1, end, direction: 1 })
  track.trackView.repaintViews()
}

function setScale(track, { max, min, sameScale }) {
  track.autoscaleGroup = sameScale ? track.type : undefined
  if (max === undefined) return
  track.autoscale = false
  track.dataRange = { min: Number(min ?? 0), max }
}

export async function styleExtraTracks({ settings, heights }, position) {
  await showWholeInterval(position)
  const changed = [...extraTracks].filter(([{ file }, extra]) => {
    const { track, styled } = extra
    if (!track) return false
    const ownHeight = heights.get(file)
    const options = { ...changedTrackOptions(track.type, settings), ...(ownHeight && { height: ownHeight }) }
    extra.styled = JSON.stringify(options)
    if (extra.styled === styled) return false
    Object.assign(track, extra.original)
    const { height, max, min, sameScale, sortSamples: _, ...direct } = options
    const names = ['height', 'autoscale', 'dataRange', 'color', 'altColor', ...Object.keys(direct), 'colorBy']
    extra.original = { ...Object.fromEntries(names.map(name => [name, track[name]])), ...extra.original }
    Object.assign(track, direct)
    if (track.type === 'annotation' && direct.colorBy) Object.assign(track, { color: undefined, altColor: undefined })
    if (track.painter) track.painter.flipAxis = track.arcOrientation === 'DOWN'
    setScale(track, { max, min, sameScale })
    track.trackView.setTrackHeight(height ?? extra.original.height, true)
    track.trackView.clearCachedFeatures()
    return true
  })
  if (changed.length) await browser.updateViews()
  changed.forEach(([, { track }]) => {
    track.trackView.checkContentHeight()
    track.trackView.repaintViews()
  })
  for (const { track } of extraTracks.values()) {
    if (track) await sortSamples(track, settings, position)
  }
}

async function showWholeInterval(position) {
  for (const { track, visibilityWindow } of extraTracks.values()) {
    const wanted = Math.max(visibilityWindow, intervalWindow(position))
    if (!(visibilityWindow > 0) || track.visibilityWindow === wanted) continue
    track.visibilityWindow = wanted
    await track.trackView.updateViews()
  }
}

export const unreadableTracks = () => [...extraTracks].filter(([, { problem }]) => problem).map(([extra, { problem }]) => ({ extra, problem }))

export const loadedTrackTypes = () => [...extraTracks.values()].flatMap(({ track }) => track?.type ?? [])

async function showExtraTracks(request, position) {
  const wanted = request.extras
  for (const [extra, { track }] of extraTracks) {
    if (wanted.includes(extra)) continue
    if (track) browser.removeTrack(track)
    extraTracks.delete(extra)
  }
  for (const extra of wanted) {
    if (!extraTracks.has(extra)) extraTracks.set(extra, await loadExtraTrack(extra))
  }
  await styleExtraTracks(request, position)
  return [...extraTracks.values()].map(({ problem }) => problem).filter(Boolean)
}

const wantsGenes = ({ reference, settings }) => settings.showGenes && reference.isGrch38

export const needsGenes = request => wantsGenes(request) && genes?.table !== request.settings.geneTranscripts

function genesInView(track) {
  const { start, end } = frame()
  const features = track.trackView.viewports[0].cachedFeatures ?? []
  return features.filter(gene => gene.start < end && gene.end > start)
}

export function styleGenes(request) {
  if (!genes) return
  const { table, track } = genes
  const { settings } = request
  if (!wantsGenes(request) || table !== settings.geneTranscripts) {
    browser.removeTrack(track)
    genes = undefined
    return
  }
  track.displayMode = request.position.wholeGenome ? 'COLLAPSED' : settings.geneRows
  track.color = settings.geneColor
  track.altColor = settings.geneStrandColors ? settings.geneReverseColor : undefined
  const needed = track.computePixelHeight(genesInView(track))
  geneHeight = settings.geneHeight || Math.min(MAX_GENE_HEIGHT, Math.max(MIN_GENE_HEIGHT, needed))
  track.trackView.setTrackHeight(geneHeight, true)
  track.trackView.checkContentHeight()
  track.trackView.repaintViews()
}

export async function addGenes(request, file) {
  if (!needsGenes(request)) return
  if (genes) browser.removeTrack(genes.track)
  genes = undefined
  const table = request.settings.geneTranscripts
  const track = await browser.loadTrack({ ...GENES, name: choicesOf('geneTranscripts')[table], url: file, order: ranks.get(GENE_TRACK) })
  genes = { table, track }
  styleGenes(request)
  fitTracks(request)
}

export async function draw(request) {
  const { container, reference, settings, position, locus, samples, handleMove } = request
  drawing = true
  touched = false
  fitted = request
  try {
    await openBrowser(container, reference, settings)
    const lastHeights = new Map(tracks.map(({ id, height }) => [id, height]))
    for (const track of [...tracks, ...junctionTracks]) browser.removeTrack(track)
    tracks = []
    junctionTracks = []
    placeTracks(request)
    const chromosome = await browser.genome.loadChromosome(position.chr)
    if (!chromosome) throw new Error(`${position.chr} is not in ${reference.name}.`)
    if (position.start > chromosome.bpLength) throw new Error(`Past the end of ${position.chr} in ${reference.name}.`)
    await browser.search(locus ? `${locus.chr}:${locus.start}-${locus.end}` : position.chr)
    for (const { id, name, file, junctions } of samples) {
      if (junctions) {
        junctionTracks.push(await browser.loadTrack({
          ...junctionSettings(settings),
          id: junctionTrack(id),
          order: ranks.get(junctionTrack(id)),
          type: 'junctions',
          name: `${name} junctions`,
          features: junctions,
          searchable: false,
          visibilityWindow: readWindow(settings, position),
        }))
      }
      const track = await browser.loadTrack({
        ...trackSettings(settings, position),
        id: readsTrack(id),
        order: ranks.get(readsTrack(id)),
        type: 'alignment',
        format: 'bam',
        name,
        url: file,
        indexed: false,
        height: lastHeights.get(readsTrack(id)) ?? MIN_TRACK_HEIGHT,
        minHeight: 20,
        autoHeight: false,
        visibilityWindow: readWindow(settings, position),
      })
      tracks.push(track)
      if (!position.wholeGenome) sortReads(track, settings, position)
      keepSorted(track)
      shareTagColors(track, settings)
    }
    const trackProblems = await showExtraTracks(request, position)
    browser.doShowCenterLine = settings.showCenterGuide && !position.wholeGenome
    browser.setCenterLineVisibility(browser.doShowCenterLine)
    hasCursorLine = settings.showCursorLine && !position.wholeGenome
    onMove = handleMove
    announceLocus()
    return {
      chromosomeLength: chromosome.bpLength,
      trackProblems,
      downsampled: tracks.map(track => Boolean(track.trackView.viewports[0].cachedFeatures?.downsampledIntervals?.length)),
    }
  } finally {
    drawing = false
  }
}

function growTracks() {
  const cutOff = movableViews()
    .map(view => ({ view, height: view.track.height, needed: tracks.includes(view.track) ? measureReads(view.track).needed : view.maxViewportContentHeight() }))
    .filter(({ view, height, needed }) => view.track.id !== SEQUENCE && needed > height)
  cutOff.forEach(({ view, needed }) => {
    view.setTop(0)
    view.setTrackHeight(needed, true)
  })
  return () => {
    cutOff.forEach(({ view, height }) => {
      view.setTrackHeight(height, true)
      view.checkContentHeight()
    })
  }
}

async function resizeColumns(width) {
  const locus = visibleLocus()
  browser.columnContainer.style.width = width
  drawing = true
  await browser.boundWindowResizeHandler()
  await showLocus(locus)
}

function centerLines(columns) {
  const line = columns.querySelector('.igv-center-line')
  if (!line || line.style.display === 'none') return []
  const area = columns.getBoundingClientRect()
  const { left, width } = line.getBoundingClientRect()
  return (width > 1 ? [left, left + width] : [left]).map(x => x - area.left)
}

function sampleNames(track, top, bottom) {
  const hasRows = track.type === 'seg' || (track.type === 'variant' && track.showGenotypes)
  if (!hasRows || !(track.sampleHeight >= NAMED_SAMPLE_HEIGHT)) return []
  return (track.sampleKeys ?? [])
    .map((text, i) => ({ text, center: top + (track.sampleYOffset ?? 0) + (i + 0.5) * track.sampleHeight, isSample: true }))
    .filter(({ center }) => center < bottom)
}

export function visibleReads(track) {
  const { start, end } = visibleLocus()
  return (track.trackView.viewports[0].cachedFeatures?.allAlignments() ?? [])
    .flatMap(read => (read.firstAlignment ? [read.firstAlignment, read.secondAlignment].filter(Boolean) : [read]))
    .filter(read => read.start < end && read.start + read.lengthOnRef >= start)
}

export function alleleCounts(track) {
  const { start, end } = visibleLocus()
  const { coverageMap } = track.trackView.viewports[0].cachedFeatures ?? {}
  const variants = [...extraTracks.values()]
    .filter(({ track: extra }) => extra?.type === 'variant')
    .flatMap(({ track: extra }) => extra.trackView.viewports[0].cachedFeatures ?? [])
    .filter(variant => variant.start + 1 >= start && variant.start < end && /^[ACGT] [ACGT](,[ACGT])*$/i.test(`${variant.referenceBases} ${variant.alternateBases}`))
  const changes = new Map(variants.map(variant => [`${variant.chr}:${variant.start + 1} ${variant.referenceBases}>${variant.alternateBases}`, variant.start]))
  return [...changes].sort(([, a], [, b]) => a - b).map(([change, at]) => {
    const counts = coverageMap?.coverage[at - coverageMap.bpStart]
    const bases = [...'ACGTN'].map(base => [base, (counts?.[`pos${base}`] ?? 0) + (counts?.[`neg${base}`] ?? 0)])
    const seen = [...bases, ['deletion', counts?.del ?? 0]].filter(([, count]) => count)
    return `${change}: ${seen.map(([base, count]) => `${base} ${count}`).join(', ') || 'no alignments'}.`
  })
}

export const alignmentTracks = () => tracks

export function highestCoverage(track) {
  const { start, end } = visibleLocus()
  return track.trackView.viewports[0].cachedFeatures?.coverageMap?.getMax(start - 1, end) ?? 0
}

function colorsOfTrack(track, settings) {
  if (junctionTracks.includes(track)) return junctionColors(settings)
  if (track.type === 'variant') return [...alleleFrequencyColors(track), ...(track.showGenotypes && track.sampleKeys?.length ? genotypeColors(track) : [])]
  if (!tracks.includes(track) || !settings.showAlignments) return []
  return settings.colorBy === 'tag' ? tagColors(settings.colorTag, track.alignmentTrack.colorTable) : readColors(settings, track.alignmentTrack, visibleReads(track))
}

const colorKey = ({ settings }) => browser.trackViews
  .filter(({ track }) => track.type !== 'ideogram')
  .map(({ track }, i) => ({ track: i, colors: colorsOfTrack(track, settings), scale: track.type === 'seg' ? copyNumberColors(track) : [] }))
  .filter(({ colors, scale }) => colors.length || scale.length)

function trackNames({ settings }) {
  const top = browser.columnContainer.getBoundingClientRect().top
  return movableViews().filter(({ track }) => track.id !== SEQUENCE).flatMap(({ track, viewports }) => {
    const area = viewports[0].viewportElement.getBoundingClientRect()
    const start = area.top - top
    const name = settings.showTrackLabels ? [{ text: track.name, center: start + area.height / 2 }] : []
    const samples = sampleNames(track, start, start + area.height)
    if (samples.length && track.type === 'seg') return samples
    if (samples.length && name.length) name[0].center = start + track.sampleYOffset / 2
    if (!tracks.includes(track)) return [...name, ...samples]
    const readsTop = track.showCoverage ? track.coverageTrackHeight : 0
    if (name.length) name[0].center = start + Math.min(area.height, readsTop || MIN_TRACK_HEIGHT / 2) / 2
    if (!settings.groupBy || !track.showAlignments) return name
    const readGroups = [...viewports[0].cachedFeatures?.packedGroups ?? []]
    if (!readGroups.some(([group]) => group)) return name
    const groups = readGroups.map(([group, { pixelTop, pixelBottom }]) => ({
      text: groupLabel(settings, String(group)),
      center: start + readsTop + (pixelTop + Math.min(pixelBottom, area.height - readsTop)) / 2,
    }))
    return [...name, ...groups.filter(({ text, center }) => text && center < start + area.height)]
  })
}

function drawTracks() {
  const showsLabels = browser.doShowTrackLabels
  browser.doShowTrackLabels = false
  try {
    return browser.toSVG()
  } finally {
    browser.doShowTrackLabels = showsLabels
  }
}

export async function makeImage(request, caption) {
  const { imageWidth } = request.settings
  isExporting = true
  try {
    if (imageWidth) await resizeColumns(`${pixelWidth(imageWidth) - nameMargin(trackNames(request))}px`)
    const restoreHeights = growTracks()
    try {
      return pictureOf(request, caption)
    } finally {
      restoreHeights()
    }
  } finally {
    if (imageWidth) await resizeColumns('')
    isExporting = false
  }
}

function pictureOf(request, caption) {
  const columns = browser.columnContainer.getBoundingClientRect()
  const data = firstViewport().viewportElement.getBoundingClientRect()
  const locus = visibleLocus()
  const image = {
    tracks: drawTracks(),
    width: columns.width,
    height: columns.height,
    dataLeft: data.left - columns.left,
    dataWidth: data.width,
    title: `${formatLocus(locus)} (${locusWidth(locus).toLocaleString('en')} bp), ${request.reference.name}`,
    names: trackNames(request),
    centerLines: centerLines(browser.columnContainer),
    caption,
    key: caption.length ? colorKey(request) : [],
    millimeters: request.settings.imageWidth,
  }
  return composeImage(image)
}
