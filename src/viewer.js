import igv from 'igv'
import { changedTrackOptions, choicesOf, trackSettings } from './settings.js'

const NO_RULER = { track: { height: 0 }, setTrackHeight() {} }
const BROWSER_SETTINGS = ['showTrackLabels', 'showRuler', 'showSequence', 'showIdeogram', 'showCytobandNames', 'showCenterGuide']
export const MAX_VISIBLE_WINDOW = 100000
const TOUCH_MARGIN = 14
const SEQUENCE = 'sequence'
const GENE_TRACK = 'genes'
const readsTrack = id => `reads-${id}`
const extraTrack = id => `extra-${id}`
const MIN_TRACK_HEIGHT = 150
const MIN_GENE_HEIGHT = 45
const MAX_GENE_HEIGHT = 300
const MAX_IMAGE_PIXELS = 32000
const CAPTION_MARGIN = 12
const CAPTION_LINE = 18
const MIN_ROW_HEIGHT = 2
const MAX_ROW_HEIGHT = 24

let browser
let browserKey
let tracks = []
let drawing = false
let touched = false
let pressed = false
let onMove = () => {}
let hasCursorLine = false
let popupObserver
let genes
let ranks = new Map()
let onArrange = () => {}
let dragged
const locusListeners = new Set()
const extraTracks = new Map()

export const HG38 = {
  id: 'hg38',
  name: 'hg38',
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

async function openBrowser(container, reference, settings) {
  const key = JSON.stringify([reference.id, ...BROWSER_SETTINGS.map(name => settings[name])])
  if (key === browserKey) return
  if (browser) closeBrowser()
  browser = browserKey = undefined
  tracks = []
  genes = undefined
  extraTracks.clear()
  container.replaceChildren()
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
  Object.defineProperty(browser, 'rulerTrackView', { get: () => browser?.getRulerTrackView() ?? NO_RULER })
  keepPopupsOnScreen(container)
  browserKey = key
  browser.on('locuschange', () => {
    announceLocus()
    if (!pressed) reportMove()
  })
  browser.on('trackdragend', reportMove)
}

function sortReads(track, settings, position) {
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

function fitRows(track, height) {
  const reads = track.alignmentTrack
  const container = track.trackView.viewports[0].cachedFeatures
  if (!container?.packedGroups) return
  const rows = [...container.packedGroups.values()].reduce((total, group) => total + group.rows.length, 0)
  if (!rows) return
  const spacing = track.computePixelHeight(container) - rows * reads.alignmentRowHeight
  reads.alignmentRowHeight = Math.min(MAX_ROW_HEIGHT, Math.max(MIN_ROW_HEIGHT, (height - spacing) / rows))
  track.trackView.checkContentHeight()
  track.trackView.repaintViews()
}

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

export function placeTracks({ bams, extras, order, handleOrder }) {
  onArrange = handleOrder
  const ids = [SEQUENCE, ...bams.map(({ id }) => readsTrack(id)), ...extras.map(({ id }) => extraTrack(id)), GENE_TRACK]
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

async function loadExtraTrack({ id, file, index }) {
  try {
    const track = await browser.loadTrack({ id: extraTrack(id), order: ranks.get(extraTrack(id)), name: file.name, url: file, indexURL: index, indexed: Boolean(index) })
    if (track.visibilityWindow > 0 && track.visibilityWindow < MAX_VISIBLE_WINDOW) {
      track.visibilityWindow = MAX_VISIBLE_WINDOW
      await track.trackView.updateViews()
    }
    if (track.type === 'interact') prepareInteractions(track)
    if (track.type === 'annotation') prepareFeatures(track)
    return { track, original: {}, styled: '{}' }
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
  track.sampleKeys = [...track.header.sampleNameMap.keys()]
  if (settings.variantSort && !wholeGenome) await track.sortSamplesByGenotype({ chr, start: start - 1, end, direction: 1 })
  track.trackView.repaintViews()
}

function setScale(track, { max, min, sameScale }) {
  track.autoscaleGroup = sameScale ? track.type : undefined
  if (max === undefined) return
  track.autoscale = false
  track.dataRange = { min: Number(min ?? 0), max }
}

export async function styleExtraTracks(settings, position) {
  const changed = [...extraTracks.values()].filter(extra => {
    const { track, styled } = extra
    if (!track) return false
    const options = changedTrackOptions(track.type, settings)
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
  changed.forEach(({ track }) => {
    track.trackView.checkContentHeight()
    track.trackView.repaintViews()
  })
  for (const { track } of extraTracks.values()) {
    if (track) await sortSamples(track, settings, position)
  }
}

async function showExtraTracks(wanted, settings, position) {
  for (const [extra, { track }] of extraTracks) {
    if (wanted.includes(extra)) continue
    if (track) browser.removeTrack(track)
    extraTracks.delete(extra)
  }
  for (const extra of wanted) {
    if (!extraTracks.has(extra)) extraTracks.set(extra, await loadExtraTrack(extra))
  }
  await styleExtraTracks(settings, position)
  return [...extraTracks.values()].map(({ problem }) => problem).filter(Boolean)
}

const wantsGenes = ({ reference, settings }) => settings.showGenes && reference === HG38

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
  const height = settings.geneHeight || Math.min(MAX_GENE_HEIGHT, Math.max(MIN_GENE_HEIGHT, needed))
  track.trackView.setTrackHeight(height, true)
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
}

export async function draw({ container, reference, settings, position, locus, samples, bams, extras, order, handleMove, handleOrder }) {
  drawing = true
  touched = false
  try {
    await openBrowser(container, reference, settings)
    tracks.forEach(track => browser.removeTrack(track))
    tracks = []
    placeTracks({ bams, extras, order, handleOrder })
    const chromosome = await browser.genome.loadChromosome(position.chr)
    if (!chromosome) throw new Error(`${position.chr} is not in ${reference.name}.`)
    if (position.start > chromosome.bpLength) throw new Error(`Past the end of ${position.chr} in ${reference.name}.`)
    await browser.search(locus ? `${locus.chr}:${locus.start}-${locus.end}` : position.chr)
    const height = Math.max(Math.min(settings.height, MIN_TRACK_HEIGHT), Math.floor(settings.height / samples.length))
    for (const { id, name, file } of samples) {
      const track = await browser.loadTrack({
        ...trackSettings(settings, position),
        id: readsTrack(id),
        order: ranks.get(readsTrack(id)),
        type: 'alignment',
        format: 'bam',
        name,
        url: file,
        indexed: false,
        height,
        minHeight: 20,
        maxHeight: height,
        autoHeight: false,
        visibilityWindow: MAX_VISIBLE_WINDOW,
      })
      tracks.push(track)
      if (!position.wholeGenome) sortReads(track, settings, position)
      keepSorted(track)
      if (settings.displayMode === 'FIT') fitRows(track, height)
    }
    const trackProblems = await showExtraTracks(extras, settings, position)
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

export function growTracks() {
  const cutOff = movableViews()
    .map(view => ({ view, height: view.track.height, needed: view.maxViewportContentHeight() }))
    .filter(({ view, height, needed }) => view.track.id !== SEQUENCE && needed > height)
  cutOff.forEach(({ view, needed }) => {
    view.setTop(0)
    view.setTrackHeight(needed, true)
  })
  return () => cutOff.forEach(({ view, height }) => {
    view.setTrackHeight(height, true)
    view.checkContentHeight()
  })
}

function centerLines(columns) {
  const line = columns.querySelector('.igv-center-line')
  if (!line || line.style.display === 'none') return []
  const area = columns.getBoundingClientRect()
  const { left, width } = line.getBoundingClientRect()
  return (width > 1 ? [left, left + width] : [left]).map(x => x - area.left)
}

function layOut(caption) {
  const { width, height } = browser.columnContainer.getBoundingClientRect()
  return {
    width,
    tracksHeight: height,
    height: height + caption.length * CAPTION_LINE + 2 * CAPTION_MARGIN,
    lines: caption.map((text, i) => ({ text, y: height + CAPTION_MARGIN + (i + 1) * CAPTION_LINE - 5 })),
  }
}

export function exportSvg(caption) {
  const { width, height, tracksHeight, lines } = layOut(caption)
  const picture = new DOMParser().parseFromString(browser.toSVG(), 'image/svg+xml')
  const svg = picture.documentElement
  const add = (name, attributes, text = '', place = 'append') => {
    const element = picture.createElementNS('http://www.w3.org/2000/svg', name)
    Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value))
    element.textContent = text
    svg[place](element)
  }
  svg.setAttribute('width', width)
  svg.setAttribute('height', height)
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`)
  add('rect', { width, height, fill: '#ffffff' }, '', 'prepend')
  for (const x of centerLines(browser.columnContainer)) {
    add('line', { x1: x, x2: x, y1: 0, y2: tracksHeight, stroke: '#7f7f7f', 'stroke-dasharray': '3 3' })
  }
  for (const { text, y } of lines) {
    add('text', { x: CAPTION_MARGIN, y, fill: '#1a1a1a', 'font-family': 'Nunito Sans, sans-serif', 'font-size': 13 }, text)
  }
  return new Blob([new XMLSerializer().serializeToString(picture)], { type: 'image/svg+xml' })
}

export async function exportPng(caption) {
  const { width, height, tracksHeight, lines } = layOut(caption)
  const scale = Math.min(2, MAX_IMAGE_PIXELS / height)
  const url = URL.createObjectURL(new Blob([browser.toSVG()], { type: 'image/svg+xml' }))
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = width * scale
    canvas.height = height * scale
    const context = canvas.getContext('2d')
    context.scale(scale, scale)
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0)
    context.strokeStyle = '#7f7f7f'
    context.setLineDash([3, 3])
    for (const x of centerLines(browser.columnContainer)) {
      context.beginPath()
      context.moveTo(x, 0)
      context.lineTo(x, tracksHeight)
      context.stroke()
    }
    context.fillStyle = '#1a1a1a'
    context.font = '13px "Nunito Sans Variable", sans-serif'
    lines.forEach(({ text, y }) => context.fillText(text, CAPTION_MARGIN, y, width - 2 * CAPTION_MARGIN))
    return await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
  } finally {
    URL.revokeObjectURL(url)
  }
}
