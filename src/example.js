const LONG_AND_SHORT_READS = {
  title: 'Long and short reads',
  description: 'DNA of one person: variants, a large deletion and methylation',
  alignments: [{ file: 'HG002.short.bam' }, { file: 'HG002.long.bam' }],
  tracks: ['HG002.variants.vcf'],
  positions: 'positions.bed',
  settings: {},
  settingsByName: {
    'Large deletion in KRT77': { viewAsPairs: true, colorBy: 'unexpectedPair', groupBy: 'phase' },
    'Methylation in KCNQ1': { groupBy: 'phase', colorBy: 'basemod2' },
    'Mapping quality in NCF1': { mapq: 20 },
  },
}

const FAMILY_TRIO = {
  title: 'Family trio',
  description: 'DNA of a son and his parents: inherited variants and one found only in the son',
  alignments: [
    { file: 'HG002.trio.bam', name: 'Proband' },
    { file: 'HG003.trio.bam', name: 'Father' },
    { file: 'HG004.trio.bam', name: 'Mother' },
  ],
  tracks: ['trio.vcf'],
  positions: 'trio.bed',
  settings: {},
  settingsByName: {},
}

const RNA_SEQ = {
  title: 'RNA-seq',
  description: 'RNA of a son and his mother: coverage and splice junctions',
  alignments: [{ file: 'HG002.rna.bam', name: 'Son' }, { file: 'HG004.rna.bam', name: 'Mother' }],
  tracks: [],
  positions: 'rna.bed',
  settings: { showJunctions: true, showAlignments: false, junctionArcs: 'thickness', junctionHeight: 150, minJunctionReads: 20 },
  settingsByName: {
    'OAS1 alternative splice acceptor': { minJunctionReads: 50 },
    'CD44 variable exons': { minJunctionReads: 10, junctionHeight: 200 },
  },
}

export const EXAMPLES = [LONG_AND_SHORT_READS, FAMILY_TRIO, RNA_SEQ]

async function fetchFile(name) {
  const response = await fetch(`${import.meta.env.BASE_URL}example/${name}`)
  if (!response.ok) throw new Error('The example data could not be loaded.')
  return new File([await response.blob()], name)
}

async function fetchAlignment({ file: fileName, name }) {
  const [file, index] = await Promise.all([fetchFile(fileName), fetchFile(`${fileName}.bai`)])
  return { file, index, name }
}

export async function fetchExample({ alignments, tracks, positions }) {
  const [reads, others, bed] = await Promise.all([
    Promise.all(alignments.map(fetchAlignment)),
    Promise.all(tracks.map(fetchFile)),
    fetchFile(positions),
  ])
  return {
    alignments: reads.map(({ file, index }) => ({ file, index })),
    names: new Map(reads.filter(({ name }) => name).map(({ file, name }) => [file, name])),
    tracks: others,
    positions: bed,
  }
}

export const exampleSettings = ({ settings, settingsByName }, positions) => Object.fromEntries(
  positions
    .map(({ name }, i) => [i, { settings: { ...settings, ...settingsByName[name] } }])
    .filter(([, change]) => Object.keys(change.settings).length),
)
