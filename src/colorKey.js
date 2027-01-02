import { shownModification } from './settings.js'

const MODIFICATION_COLORS = {
  m: 'rgb(255,0,0)',
  h: 'rgb(255,0,255)',
  a: 'rgb(51,0,111)',
  o: 'rgb(111,78,129)',
  f: 'rgb(246,200,95)',
  c: 'rgb(157,216,102)',
  g: 'rgb(255,160,86)',
  e: 'rgb(141,221,208)',
  b: 'rgb(202,71,47)',
}
const OTHER_MODIFICATION = 'rgb(132,178,158)'
const UNMODIFIED = 'rgb(0,0,255)'

const painter = document.createElement('canvas').getContext('2d')

function plainColor(color) {
  painter.fillStyle = color
  painter.fillStyle = painter.fillStyle.replace(/^rgba\((.*), [\d.]+\)$/, 'rgb($1)')
  return painter.fillStyle
}

const strandColors = (settings, suffix) => [
  [settings.posStrandColor, `forward strand${suffix}`],
  [settings.negStrandColor, `reverse strand${suffix}`],
]

const orientationColors = ({ rlColor, rrColor, llColor }) => [[rlColor, 'RL pair orientation'], [rrColor, 'RR pair orientation'], [llColor, 'LL pair orientation']]
const insertSizeColors = ({ smallTLENColor, largeTLENColor }, { name, minTemplateLength, maxTemplateLength }) => [
  [smallTLENColor, `small insert size (under ${Math.round(minTemplateLength)} bp in ${name})`],
  [largeTLENColor, `large insert size (over ${Math.round(maxTemplateLength)} bp in ${name})`],
]

function mateColors(settings, track, reads) {
  const orientations = settings.colorBy === 'tlen' ? [] : orientationColors(settings).map(([color]) => color)
  return reads
    .filter(read => read.mate && read.isMateMapped() && read.mate.chr !== read.chr)
    .map(read => [track.getAlignmentColor(read), `mate on ${read.mate.chr}`])
    .filter(([color]) => !orientations.includes(color))
}

function modificationColors(settings, track, reads) {
  const { colorBy } = settings
  const only = shownModification(settings)
  const modifications = new Map(reads.flatMap(read => read.getBaseModificationSets() ?? []).map(set => [set.modification, set.fullName()]))
  const colors = [...modifications].filter(([code]) => !only || code === only).map(([code, name]) => [MODIFICATION_COLORS[code] ?? OTHER_MODIFICATION, name])
  return colors.length && colorBy === 'basemod2' ? [...colors, [UNMODIFIED, 'likely unmodified']] : colors
}

const READ_COLORS = {
  strand: settings => strandColors(settings, ''),
  firstOfPairStrand: settings => strandColors(settings, ' (first of pair)'),
  pairOrientation: orientationColors,
  tlen: (...drawn) => [...insertSizeColors(...drawn), ...mateColors(...drawn)],
  unexpectedPair: (...drawn) => [...orientationColors(...drawn), ...insertSizeColors(...drawn), ...mateColors(...drawn)],
  basemod: modificationColors,
  basemod2: modificationColors,
}

export const readColors = (settings, track, reads) => READ_COLORS[settings.colorBy]?.(settings, track, reads) ?? []

export const junctionColors = ({ minJunctionReads, junctionColorThreshold }) => (minJunctionReads <= junctionColorThreshold
  ? [['blue', `junction with more than ${junctionColorThreshold} alignments`], ['#AAAAAA', `junction with ${junctionColorThreshold} or fewer`]]
  : [])

export const tagColors = (tag, colorTable) => [...colorTable?.colorTable ?? []]
  .sort(([a], [b]) => String(a).localeCompare(String(b), 'en', { numeric: true }))
  .map(([value, color]) => [color, `${tag} ${value}`])

export const alleleFrequencyColors = track => (track.colorBy === 'AF'
  ? [[track.refColor, 'reference allele fraction'], [track.altColor, 'alternate allele fraction']]
  : [])

export const copyNumberColors = ({ name }) => [
  { color: 'rgb(255,0,0)', label: `copy number gain (${name})` },
  { color: 'rgb(0,0,255)', label: `copy number loss (${name})` },
]

export const genotypeColors = track => [
  [track.hetvarColor, 'heterozygous'],
  [track.homvarColor, 'homozygous variant'],
  [track.homrefColor, 'homozygous reference'],
  [track.noCallColor, 'no call'],
]

function colorsOf(drawing) {
  const shapes = [...drawing.querySelectorAll('[fill], [stroke]')]
  const colors = shapes.flatMap(shape => [shape.getAttribute('fill'), shape.getAttribute('stroke')])
  return new Set([...new Set(colors)].filter(color => color && color !== 'none').map(plainColor))
}

export function colorsInPicture(key, picture) {
  const drawings = picture.querySelectorAll('[clip-path*="_referenceFrame_"]')
  const found = new Map()
  for (const { track, colors, scale } of key) {
    for (const { color, label } of scale) found.set(label, color)
    const drawn = colorsOf(drawings[track])
    for (const [color, label] of colors) {
      if (drawn.has(plainColor(color))) found.set(label, color)
    }
  }
  return [...found].map(([label, color]) => ({ label, color }))
}
