import { findGene } from './genes.js'
import { contigName } from './samtools.js'
import { HG38 } from './viewer.js'

const MAX_POSITIONS = 200
const MAX_INTERVAL = 100000

function makePosition(chr, start, end = start) {
  const pos = Math.floor((start + end) / 2)
  return { label: start === end ? `${chr}:${start}` : `${chr}:${start}-${end}`, chr, start, end, pos, sortPos: pos }
}

function parseLine(line) {
  const invalid = { label: line, error: 'Not a valid position. Use chr17:43045702 or chr17:43045600-43045800.' }
  const match = line.match(/^(\S+?)(?::|\s+)([\d,]+)(?:(?:-|\s+)([\d,]+))?$/)
  if (!match) return invalid
  const start = Number(match[2].replaceAll(',', ''))
  const end = match[3] ? Number(match[3].replaceAll(',', '')) : start
  if (!start || end < start) return invalid
  return makePosition(match[1], start, end)
}

function parseInterval(line) {
  const hasTabs = line.includes('\t')
  const [chr, start, end, ...rest] = line.split(hasTabs ? '\t' : /\s+/)
  if (!/^\d+$/.test(start) || !/^\d+$/.test(end) || Number(end) <= Number(start)) {
    return { label: line, error: 'Not a BED interval. Write the chromosome, start and end, such as chr17 43045600 43045800.' }
  }
  const name = hasTabs ? rest[0] : rest.join(' ')
  const row = [chr, start, end, name].filter(Boolean).join(' ')
  const interval = { ...makePosition(chr, Number(start) + 1, Number(end)), name, row, exact: true }
  if (end - start > MAX_INTERVAL) return { ...interval, error: 'Longer than 100 kb, so the reads cannot be drawn.' }
  return interval
}

export function wholeChromosome(chr) {
  return { ...makePosition(chr, 1), label: chr, wholeChromosome: true }
}

export const WHOLE_GENOME = { ...makePosition('all', 1), label: 'All', wholeGenome: true }

export async function findPlace(text, bams, reference) {
  if (reference === HG38 && /^all$/i.test(text)) return WHOLE_GENOME
  const place = parseLine(text)
  if (!place.error) return { ...place, exact: place.end > place.start }
  if (/[:\s]/.test(text)) throw new Error(place.error)
  const chromosome = text.match(/^(chr)?(\d{1,2}|X|Y|MT?)$/i)
  if (chromosome) return wholeChromosome(`${chromosome[1] ? 'chr' : ''}${chromosome[2].toUpperCase()}`)
  if (bams.some(bam => contigName(bam, text))) return wholeChromosome(text)
  if (!reference?.isGrch38) throw new Error('Gene symbols can only be looked up in GRCh38/hg38. Type a position such as chr17:43045702.')
  const gene = await findGene(text)
  if (!gene) throw new Error(`${text} was not found among the RefSeq gene symbols.`)
  const position = makePosition(gene.chr, gene.start, gene.end)
  return { ...position, label: `${gene.symbol} ${position.label}` }
}

export function parseIntervals(text, source) {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(line => line && !/^(#|track\b|browser\b)/.test(line))
  const note = lines.length > MAX_POSITIONS ? `${source} has ${lines.length.toLocaleString('en')} rows. Only the first ${MAX_POSITIONS} are used.` : ''
  return { source, positions: lines.slice(0, MAX_POSITIONS).map(parseInterval), note }
}

export function joinIntervals(list, added) {
  const positions = [...list.positions, ...added.positions]
  return {
    source: list.source.split(', ').includes(added.source) ? list.source : `${list.source}, ${added.source}`,
    positions: positions.slice(0, MAX_POSITIONS),
    note: positions.length > MAX_POSITIONS ? `Only the first ${MAX_POSITIONS} intervals are used.` : added.note || list.note,
  }
}
