import { isGrch38 } from './grch38.js'
import { createTools, mountIn, runIn } from './tools.js'

const MAX_INDEX_BUILDS = 3
const INDEX_TYPES = { bam: ['bai', 'csi'], cram: ['crai'] }
const GENOME_INDEX_TYPES = ['fai']
const building = new Set()
const builtIndexes = new WeakMap()
const openedBams = new WeakMap()

let starting
let mountedFiles = 0

function startTools() {
  starting ??= createTools(['samtools/1.25'])
  return starting
}

const run = async (tool, args) => runIn(await startTools(), tool, args)
const mount = async files => mountIn(await startTools(), files)

const extensionOf = file => file.name.split('.').pop().toLowerCase()
const withoutExtension = name => name.replace(/\.\w+$/, '')

function buildIndex(file) {
  const format = extensionOf(file)
  const output = `index.${INDEX_TYPES[format][0]}`
  const worker = new Worker(new URL('./readIndex.worker.js', import.meta.url), { type: 'module' })
  return new Promise((resolve, reject) => {
    const fail = reason => reject(new Error(`${file.name} could not be indexed. ${reason}`))
    worker.onerror = () => fail('The browser stopped the work, probably because it ran out of memory.')
    worker.onmessage = ({ data: { index, problem } }) => {
      if (problem) fail(problem.includes('Unsorted positions') ? 'It is not sorted by position.' : problem)
      else resolve(new File([index], output))
    }
    worker.postMessage({ file, format, output })
  }).finally(() => worker.terminate())
}

async function buildWhenFree(file, isWanted) {
  while (building.size >= MAX_INDEX_BUILDS) await Promise.race(building)
  if (!isWanted()) throw new Error(`${file.name} is no longer waiting for an index.`)
  const build = buildIndex(file)
  const finished = build.then(() => {}, () => {}).then(() => building.delete(finished))
  building.add(finished)
  return build
}

function builtIndex(file, isWanted) {
  if (!builtIndexes.has(file)) {
    builtIndexes.set(file, buildWhenFree(file, isWanted).catch(reason => {
      builtIndexes.delete(file)
      throw reason
    }))
  }
  return builtIndexes.get(file)
}

async function isCutOff(path) {
  const cli = await startTools()
  const { stderr } = await cli.exec('samtools', ['quickcheck', path])
  return stderr.includes('missing EOF block')
}

async function openBam(alignment, index) {
  const { file } = alignment
  const format = extensionOf(file)
  const id = `sample${mountedFiles++}`
  const [path] = await mount([
    { name: `${id}.${format}`, file },
    { name: `${id}.${format}.${extensionOf(index)}`, file: index },
  ])
  const header = await run('samtools', ['view', '-H', path])
  const contigs = Object.fromEntries([...header.matchAll(/^@SQ\t.*$/gm)].map(([line]) => [
    line.match(/\tSN:([^\t]+)/)[1],
    Number(line.match(/\tLN:(\d+)/)[1]),
  ]))
  return { id, alignment, file, path, name: file.name, isCram: format === 'cram', isCutOff: await isCutOff(path), contigs }
}

export const isAlignment = file => /\.(bam|cram)$/i.test(file.name)
export const isIndex = file => /\.(bai|csi|crai)$/i.test(file.name)
export const indexExtensions = file => INDEX_TYPES[extensionOf(file)].map(type => `.${type}`)

export function findIndex(file, indexes) {
  const types = INDEX_TYPES[extensionOf(file)] ?? GENOME_INDEX_TYPES
  const usable = indexes.filter(index => types.includes(extensionOf(index)))
  const indexOf = name => usable.find(index => withoutExtension(index.name) === name)
  return indexOf(file.name) ?? indexOf(withoutExtension(file.name))
}

export function openAlignment(alignment, isWanted) {
  if (!openedBams.has(alignment)) {
    const index = alignment.index ?? builtIndex(alignment.file, isWanted)
    openedBams.set(alignment, Promise.resolve(index).then(file => openBam(alignment, file)))
  }
  return openedBams.get(alignment)
}

export function contigName(bam, chr) {
  const short = chr.replace(/^chr/, '')
  const names = [chr, short, `chr${short}`, ...(/^MT?$/.test(short) ? ['chrM', 'MT', 'M'] : [])]
  return names.find(name => name in bam.contigs)
}

function referenceOption(bam, reference) {
  if (!bam.isCram) return []
  if (!reference.path) throw new Error(`${bam.name} is a CRAM file, which can only be read with the FASTA file it was made with. Add that file under "Tracks".`)
  return ['-T', reference.path]
}

export async function cutReads(bam, reference, chr, start, end, filters) {
  const cli = await startTools()
  const output = `cut_${bam.id}.bam`
  await run('samtools', ['view', '-b', ...referenceOption(bam, reference), ...filters, '-o', output, bam.path, `{${contigName(bam, chr)}}:${start}-${end}`])
  return new File([await cli.downloadBlob(output)], output)
}

export const splicedReads = bam => run('samtools', ['view', '-e', 'cigar=~"N"', '--keep-tag', 'NH', `cut_${bam.id}.bam`])

export async function countReads(bam, reference, chr, start, end, filters) {
  return Number(await run('samtools', ['view', '-c', ...referenceOption(bam, reference), ...filters, bam.path, `{${contigName(bam, chr)}}:${start}-${end}`]))
}

async function indexFasta(file) {
  const cli = await startTools()
  const id = `reference${mountedFiles++}.fa`
  const [path] = await mount([{ name: id, file }])
  await run('samtools', ['faidx', path, '--fai-idx', `${id}.fai`])
  return new File([await cli.downloadBlob(`${id}.fai`)], `${file.name}.fai`)
}

export async function openFasta(fasta, index) {
  const indexURL = index ?? await indexFasta(fasta)
  const id = `reference${mountedFiles++}.fa`
  const [path] = await mount([{ name: id, file: fasta }, { name: `${id}.fai`, file: indexURL }])
  const chromosomes = await indexURL.text()
  const [firstChromosome] = chromosomes.split('\t')
  return { id, name: fasta.name, fastaURL: fasta, indexURL, indexName: index?.name, path, firstChromosome, isGrch38: isGrch38(chromosomes) }
}
