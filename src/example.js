import { DEFAULTS } from './settings.js'

export const EXAMPLE_HEIGHT = Math.max(300, DEFAULTS.height - 80)

const SETTINGS = {
  'Small deletion in BRCA2': { showDeletionText: true },
  'Large deletion in KRT77': { viewAsPairs: true, colorBy: 'unexpectedPair', groupBy: 'phase' },
  'Methylation in KCNQ1': { groupBy: 'phase', colorBy: 'basemod2' },
  'Mapping quality in NCF1': { mapq: 20 },
}

async function fetchFile(name) {
  const response = await fetch(`${import.meta.env.BASE_URL}example/${name}`)
  if (!response.ok) throw new Error('The example data could not be loaded.')
  return new File([await response.blob()], name)
}

async function fetchAlignment(name) {
  const [file, index] = await Promise.all([fetchFile(name), fetchFile(`${name}.bai`)])
  return { file, index }
}

export async function fetchExample() {
  const [short, long, positions, variants] = await Promise.all([
    fetchAlignment('HG002.short.bam'),
    fetchAlignment('HG002.long.bam'),
    fetchFile('positions.bed'),
    fetchFile('HG002.variants.vcf'),
  ])
  return { alignments: [short, long], positions, tracks: [variants] }
}

export const exampleSettings = positions => Object.fromEntries(
  positions.map(({ name }, i) => [i, { settings: SETTINGS[name] }]).filter(([, { settings }]) => settings),
)
