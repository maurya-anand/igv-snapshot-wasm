const MIN_WIDTH = 40

export const isWholeGenome = ({ chr }) => chr === 'all'

export const formatLocus = locus => (isWholeGenome(locus) ? 'All' : `${locus.chr}:${locus.start.toLocaleString('en')}-${locus.end.toLocaleString('en')}`)

export function atLeastMinWidth({ chr, start, end }) {
  const missing = Math.max(0, MIN_WIDTH - locusWidth({ start, end }))
  const first = Math.max(1, start - Math.floor(missing / 2))
  return { chr, start: first, end: Math.max(end, first + MIN_WIDTH - 1) }
}

export const locusWidth = ({ start, end }) => end - start + 1

function place(chr, start, width, chromosomeLength) {
  const size = Math.round(Math.min(chromosomeLength, Math.max(MIN_WIDTH, width)))
  const first = Math.round(Math.min(chromosomeLength - size + 1, Math.max(1, start)))
  return { chr, start: first, end: first + size - 1 }
}

export function zoomLocus(locus, factor, chromosomeLength, anchor = (locus.start + locus.end) / 2) {
  const width = Math.min(chromosomeLength, Math.max(MIN_WIDTH, locusWidth(locus) * factor))
  const fraction = (anchor - locus.start) / locusWidth(locus)
  return place(locus.chr, anchor - fraction * width, width, chromosomeLength)
}

export const maxZoomLevel = chromosomeLength => Math.max(0, Math.round(Math.log2(chromosomeLength / MIN_WIDTH)))

export const zoomLevel = (locus, chromosomeLength) => Math.round(Math.log2(chromosomeLength / locusWidth(locus)))

export function zoomToLevel(locus, level, chromosomeLength) {
  return zoomLocus(locus, chromosomeLength / 2 ** level / locusWidth(locus), chromosomeLength)
}

export function shiftLocus(locus, fraction, chromosomeLength) {
  return place(locus.chr, locus.start + fraction * locusWidth(locus), locusWidth(locus), chromosomeLength)
}

export const zoomedPoint = ({ start, end }, genomeLength) => ((start - 1) / (genomeLength - locusWidth({ start, end }))) * genomeLength

export function centerLocus(locus, position, chromosomeLength) {
  return place(locus.chr, position - locusWidth(locus) / 2, locusWidth(locus), chromosomeLength)
}
