import { downloadGenes } from './genes.js'
import { atLeastMinWidth } from './locus.js'
import { describeFilters, samtoolsFilters } from './filters.js'
import { choicesOf, onlyReadSettings, shownModification } from './settings.js'
import { countJunctions } from './junctions.js'
import { contigName, countReads, cutReads, splicedReads } from './samtools.js'
import { pdfBlob, pngBlob, svgBlob } from './image.js'
import { addGenes, alignmentTracks, alleleCounts, draw, fitTracks, highestCoverage, loadedTrackTypes, makeImage, nameTracks, needsGenes, placeTracks, readWindow, showLocus, styleExtraTracks, styleGenes, unreadableTracks, visibleLocus, visibleReads } from './viewer.js'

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
    nameTracks(request)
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
    const file = await cutReads(bam, reference, chr, cut.start, cut.end, filters)
    const junctions = settings.showJunctions && !tooWide ? countJunctions(await splicedReads(bam), chr) : undefined
    samples.push({ id: bam.id, name: bam.name, file, junctions })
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
  nameTracks(request)
  styleGenes(request)
  fitTracks(request)
  shown = { key, cut, moved: view, warnings: buildWarnings(bams, reference, position, result), position, filters, result }
  return shown
}

async function filteredOut({ bams, reference }) {
  const { chr, start, end } = visibleLocus()
  const empty = alignmentTracks().map(track => !visibleReads(track).length)
  const warnings = []
  for (const bam of bams.filter((_, i) => empty[i])) {
    const all = await countReads(bam, reference, chr, start, end, ['-F', '4'])
    if (all) warnings.push(`The read filters hide all ${all.toLocaleString('en')} alignments of ${bam.name} here.`)
  }
  return warnings
}

function cutOffBars({ showCoverage, max }) {
  if (!showCoverage || max === '' || alignmentTracks().every(track => highestCoverage(track) <= max)) return []
  return [`The coverage is higher than the maximum of ${max}. The bars are cut off there, so a heterozygous variant can look like a single base.`]
}

async function viewWarnings(request, { warnings, position }) {
  if (isTooWide(currentLocus(request, position), request)) return warnings
  return [...warnings, ...await filteredOut(request), ...cutOffBars(request.settings)]
}

function buildWarnings(bams, reference, position, { chromosomeLength, trackProblems }) {
  if (position.wholeGenome) return trackProblems
  const lengths = bams
    .map(bam => ({ name: bam.name, length: bam.contigs[contigName(bam, position.chr)] }))
    .filter(({ length }) => chromosomeLength && length !== chromosomeLength)
    .map(({ name, length }) => `${position.chr} has ${length.toLocaleString('en')} bp in ${name} but ${chromosomeLength.toLocaleString('en')} bp in ${reference.name}. The reads may be aligned to a different reference.`)
  return [...lengths, ...trackProblems]
}

function drawnPosition({ view }, position) {
  if (!view) return position
  const { chr, start, end } = visibleLocus()
  if (start === position.start && end === position.end) return position
  const label = `${chr}:${start}-${end}`
  if (!position.row) return { ...position, chr, start, end, label }
  const row = [chr, start - 1, end, position.name, 'moved'].filter(Boolean).join(' ')
  return { ...position, chr, start, end, label, row, name: undefined, movedFrom: [position.label, position.name].filter(Boolean).join(' ') }
}

function junctionNote({ showJunctions, minJunctionReads, junctionCount }) {
  if (!showJunctions) return []
  const counted = junctionCount === 'uniqueReadCount' ? 'uniquely mapped alignments' : 'alignments'
  const hidden = minJunctionReads > 1 ? ` Junctions with fewer than ${minJunctionReads} are not shown.` : ''
  return [`Splice junctions: number of ${counted} that span them.${hidden}`]
}

function coverageNote({ showCoverage, alleleFreqThreshold }) {
  return showCoverage ? [`Coverage bars are colored where at least ${Number((alleleFreqThreshold * 100).toFixed(1))}% of the bases, weighted by quality, differ from the reference.`] : []
}

function modificationNote(settings) {
  const { colorBy, baseModificationThreshold } = settings
  const only = shownModification(settings)
  return [
    only ? `Only base modifications with the code ${only} are shown.` : '',
    colorBy.startsWith('basemod') && baseModificationThreshold ? `Base modifications with a likelihood below ${baseModificationThreshold} are not shown.` : '',
  ].filter(Boolean)
}

function hiddenNote({ showAlignments, showMismatches, showInsertions, hideSmallIndels, indelSizeThreshold }) {
  if (!showAlignments) return []
  return [
    showMismatches ? '' : 'Mismatched bases are not shown.',
    showInsertions ? '' : 'Insertions are not shown.',
    showInsertions && hideSmallIndels ? `Insertions of ${indelSizeThreshold} bp or less are not shown.` : '',
  ].filter(Boolean)
}

function buildCaption(request, position, { result: { downsampled } }, counts) {
  const { bams, reference, names, settings } = request
  const tooWide = isTooWide(currentLocus(request, position), request)
  const region = position.start === position.end ? `${position.chr}:${position.start}` : `${position.chr}:${position.start}-${position.end}`
  return [
    `${[position.label, position.name].filter(Boolean).join(' ')}, ${reference.name}.${position.movedFrom ? ` Moved from the BED region ${position.movedFrom}.` : ''}`,
    describeFilters(settings),
    ...bams.map((bam, i) => [
      `${names.get(bam.file) || bam.name}: ${counts[i].toLocaleString('en')} ${counts[i] === 1 ? 'alignment overlaps' : 'alignments overlap'} ${region}.`,
      tooWide ? 'The region is too wide to draw the reads.' : '',
      ...(tooWide || !settings.showAlleleCounts ? [] : alleleCounts(alignmentTracks()[i])),
      downsampled[i] && settings.showAlignments ? 'igv.js left out some reads, chosen at random, to limit depth.' : '',
    ].filter(Boolean).join(' ')),
    ...(tooWide ? [] : [...hiddenNote(settings), ...coverageNote(settings), ...modificationNote(settings), ...junctionNote(settings)]),
    'The two reads of a pair count as two alignments.',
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
    const snapshot = await render(request)
    const { position } = snapshot
    const warnings = await viewWarnings(request, snapshot)
    addGenesLater(request, id)
    return { warnings, unreadable: unreadableTracks(), trackTypes: loadedTrackTypes(), tooWide: isTooWide(currentLocus(request, position), request) }
  })
}

const FORMATS = { png: pngBlob, svg: svgBlob, pdf: pdfBlob }

export function saveSnapshot(request, formats) {
  latest++
  return enqueue(async () => {
    const snapshot = await render(request)
    const genes = needsGenes(request) ? await downloadGenes(request.settings.geneTranscripts).catch(() => undefined) : undefined
    if (genes) await addGenes(request, genes)
    const { filters } = snapshot
    const warnings = await viewWarnings(request, snapshot)
    const position = drawnPosition(request, snapshot.position)
    const counts = []
    for (const bam of request.bams) counts.push(await countReads(bam, request.reference, position.chr, position.start, position.end, filters))
    const missing = needsGenes(request) ? [`${choicesOf('geneTranscripts')[request.settings.geneTranscripts]} could not be loaded from UCSC.`] : []
    const caption = request.settings.showCaption ? [...buildCaption(request, position, snapshot, counts), ...warnings, ...missing] : []
    const image = await makeImage(request, caption)
    const results = await Promise.allSettled(formats.map(format => FORMATS[format](image)))
    const blobs = results.filter(({ status }) => status === 'fulfilled').map(({ value }) => value)
    const problem = results.find(({ status }) => status === 'rejected')?.reason
    if (!blobs.length) throw problem
    return { position, blobs, problem: problem?.message }
  })
}
