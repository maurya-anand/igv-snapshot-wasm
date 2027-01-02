import Aioli from '@biowasm/aioli'
import { isGrch38 } from './grch38.js'

const urlCDN = new URL(`${import.meta.env.BASE_URL}biowasm`, window.location.origin).href

const MAX_INDEX_BUILDS = 3
const building = new Set()
const builtIndexes = new WeakMap()
const openedBams = new WeakMap()

let starting
let mountedFiles = 0

const createTools = tools => new Aioli(tools, { urlCDN, printInterleaved: false })

function startTools() {
  starting ??= createTools(['samtools/1.25'])
  return starting
}

async function runIn(cli, tool, args) {
  const { stdout, stderr } = await cli.exec(tool, args)
  const errors = stderr.split('\n').filter(line => /^\[E::|^(samtools|view|faidx)\b.*:|^Error|^Failed/i.test(line))
  if (errors.some(line => /BGZF|truncated|inflate/i.test(line))) throw new Error('The reads could not be read. The file is damaged, or the index belongs to another file.')
  if (errors.length) throw new Error(errors.join(' '))
  return stdout
}

const mountIn = (cli, files) => cli.mount(files.map(({ name, file }) => ({ name, data: file })))
const run = async (tool, args) => runIn(await startTools(), tool, args)
const mount = async files => mountIn(await startTools(), files)

const extensionOf = file => file.name.split('.').pop().toLowerCase()
const baseName = name => name.replace(/\.(bai|csi|crai)$/i, '').replace(/\.(bam|cram)$/i, '')

async function buildIndex(file) {
  const cli = await createTools(['samtools/1.25'])
  const [path] = await mountIn(cli, [{ name: `input.${extensionOf(file)}`, file }])
  const output = extensionOf(file) === 'cram' ? 'index.crai' : 'index.bai'
  try {
    await runIn(cli, 'samtools', ['index', path, output])
  } catch (reason) {
    const explanation = reason.message.includes('Unsorted positions') ? 'It is not sorted by position.' : reason.message
    throw new Error(`${file.name} could not be indexed. ${explanation}`, { cause: reason })
  }
  return new File([await cli.downloadBlob(output)], output)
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

async function openBam(file, index) {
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
  return { id, file, path, name: file.name, isCram: format === 'cram', contigs }
}

export const isAlignment = file => /\.(bam|cram)$/i.test(file.name)
export const isIndex = file => /\.(bai|csi|crai)$/i.test(file.name)
export const findIndex = (file, indexes) => indexes.find(({ name }) => baseName(name) === baseName(file.name))

export function openAlignment(alignment, isWanted) {
  if (!openedBams.has(alignment)) {
    const index = alignment.index ?? builtIndex(alignment.file, isWanted)
    openedBams.set(alignment, Promise.resolve(index).then(file => openBam(alignment.file, file)))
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
  return { name: fasta.name, fastaURL: fasta, indexURL, indexName: index?.name, path, firstChromosome, isGrch38: isGrch38(chromosomes) }
}
