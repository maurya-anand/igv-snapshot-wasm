import { downloadGenes } from './genes.js'
import { atLeastMinWidth } from './locus.js'
import { choicesOf, onlyReadSettings, samtoolsFilters } from './settings.js'
import { contigName, countReads, cutReads } from './samtools.js'
import { addGenes, draw, exportPng, exportSvg, fitTracks, growTracks, loadedTrackTypes, needsGenes, placeTracks, readWindow, showLocus, styleExtraTracks, styleGenes } from './viewer.js'

let queue = Promise.resolve()
let latest = 0
let shown

export function positionProblem(position, bams) {
  if (position.error) return position.error
  if (position.wholeGenome) return
  for (const bam of bams) {
    const contig = contigName(bam, position.chr)
    if (!contig) return `${position.chr} is not in ${bam.name}.`
    if (position.start > bam.contigs[contig]) return `Past the end of ${position.chr} in ${bam.name}.`
  }
}

function withEnd(position, bams) {
  if (!position.wholeChromosome || !bams.length) return position
  return { ...position, end: bams[0].contigs[contigName(bams[0], position.chr)] }
}

function defaultLocus({ chr, pos, start, end, exact, wholeChromosome, wholeGenome }, window) {
  if (wholeGenome) return
  if (exact) return atLeastMinWidth({ chr, start, end })
  if (wholeChromosome) return end > start ? { chr, start, end } : undefined
  const half = Math.round(Math.max(window, (end - start) * 1.2) / 2)
  return { chr, start: Math.max(1, pos - half), end: pos + half }
}

function withMargins({ start, end }) {
  const width = end - start
  return { start: Math.max(1, start - width), end: end + width }
}

const currentLocus = ({ view, settings }, position) => view ?? defaultLocus(position, settings.window)
const isTooWide = (locus, { settings, position }) => !locus || locus.end - locus.start >= readWindow(settings, position)
const covers = (cut, locus) => cut.start <= locus.start && cut.end >= locus.end

async function render(request) {
  const { bams, reference, settings, view } = request
  const position = { ...withEnd(request.position, bams), sortPos: request.sortPos ?? request.position.sortPos }
  const locus = currentLocus(request, position)
  const key = JSON.stringify([bams.map(bam => bam.id), reference.id, position, onlyReadSettings(settings), request.extras.map(({ id }) => id)])
  const tooWide = isTooWide(locus, request)
  if (shown?.key === key && (tooWide || covers(shown.cut, locus))) {
    if (shown.moved !== view && locus) await showLocus(locus)
    shown.moved = view
    placeTracks(request)
    await styleExtraTracks(request, position)
    styleGenes(request)
    fitTracks(request)
    return shown
  }

  shown = undefined
  const cut = tooWide ? { start: position.start, end: position.start } : withMargins(locus)
  const filters = samtoolsFilters(settings)
  const samples = []
  for (const bam of bams) {
    const chr = position.wholeGenome ? Object.keys(bam.contigs)[0] : position.chr
    samples.push({ id: bam.id, name: bam.name, file: await cutReads(bam, reference, chr, cut.start, cut.end, filters) })
  }
  const result = await draw({
    ...request,
    position,
    locus,
    samples,
    handleMove: moved => {
      if (shown) shown.moved = moved
      request.handleMove(moved)
    },
  })
  styleGenes(request)
  fitTracks(request)
  shown = { key, cut, moved: view, warnings: buildWarnings(bams, reference, position, result), position, filters, result }
  return shown
}

function buildWarnings(bams, reference, position, { chromosomeLength, trackProblems }) {
  if (position.wholeGenome) return trackProblems
  const lengths = bams
    .map(bam => ({ name: bam.name, length: bam.contigs[contigName(bam, position.chr)] }))
    .filter(({ length }) => chromosomeLength && length !== chromosomeLength)
    .map(({ name, length }) => `${position.chr} has ${length.toLocaleString('en')} bp in ${name} but ${chromosomeLength.toLocaleString('en')} bp in ${reference.name}. The reads may be aligned to a different reference.`)
  return [...lengths, ...trackProblems]
}

function buildCaption(request, { position, filters, result: { downsampled } }, counts) {
  const { bams, reference } = request
  const tooWide = isTooWide(currentLocus(request, position), request)
  const place = position.start === position.end ? 'position' : 'region'
  return [
    [position.label, position.name].filter(Boolean).join(' ') + `, ${reference.name}. samtools filters: ${filters.join(' ')}`,
    ...bams.map((bam, i) => [
      `${bam.name}: ${counts[i].toLocaleString('en')} ${counts[i] === 1 ? 'read overlaps' : 'reads overlap'} the ${place}.`,
      tooWide ? 'The region is too wide to draw the reads.' : '',
      downsampled[i] ? 'igv.js left out some reads to limit depth.' : '',
    ].filter(Boolean).join(' ')),
  ]
}

function enqueue(task) {
  const result = queue.then(task)
  queue = result.catch(() => {})
  return result
}

function addGenesLater(request, id) {
  if (!needsGenes(request)) return
  downloadGenes(request.settings.geneTranscripts)
    .then(file => enqueue(() => { if (id === latest) return addGenes(request, file) }), () => {})
}

export const requestedLocus = request => currentLocus(request, withEnd(request.position, request.bams))

export function showSnapshot(request) {
  const id = ++latest
  return enqueue(async () => {
    if (id !== latest) return
    const { position, warnings } = await render(request)
    addGenesLater(request, id)
    return { warnings, trackTypes: loadedTrackTypes(), tooWide: isTooWide(currentLocus(request, position), request) }
  })
}

const EXPORTS = { png: exportPng, svg: exportSvg }

export function saveSnapshot(request, formats) {
  latest++
  return enqueue(async () => {
    const snapshot = await render(request)
    const genes = needsGenes(request) ? await downloadGenes(request.settings.geneTranscripts).catch(() => undefined) : undefined
    if (genes) await addGenes(request, genes)
    const { position, filters, warnings } = snapshot
    const counts = []
    for (const bam of request.bams) counts.push(await countReads(bam, request.reference, position.chr, position.start, position.end, filters))
    const missing = needsGenes(request) ? [`${choicesOf('geneTranscripts')[request.settings.geneTranscripts]} could not be loaded from UCSC.`] : []
    const restoreHeights = growTracks()
    try {
      const caption = [...buildCaption(request, snapshot, counts), ...warnings, ...missing]
      const images = []
      for (const format of formats) images.push(await EXPORTS[format](caption))
      return images
    } finally {
      restoreHeights()
    }
  })
}
