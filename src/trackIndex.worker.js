import Aioli from '@biowasm/aioli'
import { Gunzip, gunzipSync, gzipSync } from 'fflate'

const urlCDN = new URL(`${import.meta.env.BASE_URL}biowasm`, self.location.origin).href

const NEWLINE = 10
const TAB = 9
const HASH = 35
const ZERO = 48
const FIRST_BUFFER = 2 ** 14
const FULL_BUFFER = 2 ** 23
const BGZF_END_SIZE = 28
const FASTA_SECTION = '##FASTA'

const decoder = new TextDecoder()

async function readChunks(file, onChunk) {
  const [first, second] = new Uint8Array(await file.slice(0, 2).arrayBuffer())
  const gunzip = first === 0x1f && second === 0x8b ? new Gunzip(onChunk) : null
  const reader = file.stream().getReader()
  for (let next = await reader.read(); !next.done; next = await reader.read()) {
    if (gunzip) gunzip.push(next.value)
    else onChunk(next.value)
  }
  gunzip?.push(new Uint8Array(0), true)
}

async function readLines(file, onLine) {
  let rest = new Uint8Array(0)
  const splitLines = chunk => {
    const bytes = new Uint8Array(rest.length + chunk.length)
    bytes.set(rest)
    bytes.set(chunk, rest.length)
    let from = 0
    for (let end = bytes.indexOf(NEWLINE); end >= 0; end = bytes.indexOf(NEWLINE, from)) {
      onLine(bytes.subarray(from, end + 1))
      from = end + 1
    }
    rest = bytes.slice(from)
  }
  await readChunks(file, splitLines)
  if (rest.length) splitLines(Uint8Array.of(NEWLINE))
}

function numberInColumn(line, column) {
  let at = 0
  for (let i = 0; i < column; i++) {
    at = line.indexOf(TAB, at) + 1
    if (!at) return NaN
  }
  let number = line[at] - ZERO
  for (let digit = line[++at] - ZERO; digit >= 0 && digit <= 9; digit = line[++at] - ZERO) number = number * 10 + digit
  return number >= 0 ? number : NaN
}

function addRow(contig, line, start) {
  if (contig.used + line.length > contig.buffer.length) {
    if (contig.used >= FULL_BUFFER) {
      contig.parts.push(gzipSync(contig.buffer.subarray(0, contig.used), { level: 1 }))
      contig.used = 0
    }
    if (contig.used + line.length > contig.buffer.length) {
      const larger = new Uint8Array(Math.max(contig.buffer.length * 2, contig.used + line.length))
      larger.set(contig.buffer.subarray(0, contig.used))
      contig.buffer = larger
    }
  }
  contig.buffer.set(line, contig.used)
  contig.used += line.length
  contig.starts.push(start)
}

async function splitByContig(file, startColumn) {
  const header = []
  const contigs = new Map()
  let inFasta = false
  await readLines(file, line => {
    if (inFasta) return
    if (line[0] === HASH) {
      inFasta = decoder.decode(line).startsWith(FASTA_SECTION)
      if (!contigs.size && !inFasta) header.push(line.slice())
      return
    }
    const start = numberInColumn(line, startColumn)
    if (Number.isNaN(start)) return
    const name = decoder.decode(line.subarray(0, line.indexOf(TAB)))
    if (!contigs.has(name)) contigs.set(name, { starts: [], parts: [], buffer: new Uint8Array(FIRST_BUFFER), used: 0 })
    addRow(contigs.get(name), line, start)
  })
  return { header, contigs }
}

function joinParts({ parts, buffer, used }) {
  const pieces = [...parts.map(part => gunzipSync(part)), buffer.subarray(0, used)]
  const bytes = new Uint8Array(pieces.reduce((size, piece) => size + piece.length, 0))
  let at = 0
  for (const piece of pieces) {
    bytes.set(piece, at)
    at += piece.length
  }
  return bytes
}

function sortRows(contig) {
  const { starts } = contig
  const bytes = joinParts(contig)
  const offsets = new Uint32Array(starts.length + 1)
  for (let i = 0; i < starts.length; i++) offsets[i + 1] = bytes.indexOf(NEWLINE, offsets[i]) + 1
  const order = Uint32Array.from(starts, (_, i) => i).sort((a, b) => starts[a] - starts[b])
  const sorted = new Uint8Array(bytes.length)
  let at = 0
  for (const i of order) {
    sorted.set(bytes.subarray(offsets[i], offsets[i + 1]), at)
    at += offsets[i + 1] - offsets[i]
  }
  return sorted
}

const startTools = () => new Aioli([
  { tool: 'htslib', program: 'bgzip', version: '1.25', reinit: false },
  { tool: 'htslib', program: 'tabix', version: '1.25' },
], { urlCDN, printInterleaved: false })

async function runTool(cli, tool, args, output) {
  const { stderr } = await cli.exec(tool, args)
  const result = await cli.downloadBlob(output)
  if (stderr || !result?.size) throw new Error(stderr || `${tool} made no output.`)
  return result
}

async function compress(cli, bytes) {
  await cli.write({ path: 'rows', buffer: bytes })
  return runTool(cli, 'bgzip', ['-f', '-l', '1', '-o', 'rows.gz', 'rows'], 'rows.gz')
}

async function compressSorted(cli, { header, contigs }) {
  const blocks = []
  if (header.length) blocks.push(await compress(cli, new Uint8Array(await new Blob(header).arrayBuffer())))
  for (const [name, contig] of contigs) {
    blocks.push(await compress(cli, sortRows(contig)))
    contigs.delete(name)
  }
  return new Blob(blocks.map((block, i) => (i < blocks.length - 1 ? block.slice(0, -BGZF_END_SIZE) : block)))
}

async function buildIndex(cli, data, preset) {
  await cli.write({ path: 'track.gz', buffer: new Uint8Array(await data.arrayBuffer()) })
  return runTool(cli, 'tabix', ['-p', preset, 'track.gz'], 'track.gz.tbi')
}

self.onmessage = async ({ data: { file, preset, startColumn } }) => {
  try {
    self.postMessage({ step: 'sorting' })
    const rows = await splitByContig(file, startColumn)
    if (!rows.contigs.size) throw new Error('It has no tab-separated rows with a position.')
    self.postMessage({ step: 'compressing' })
    const cli = await startTools()
    const data = await compressSorted(cli, rows)
    self.postMessage({ step: 'indexing' })
    self.postMessage({ built: { data, index: await buildIndex(cli, data, preset) } })
  } catch (reason) {
    self.postMessage({ problem: reason.message === 'unexpected EOF' ? 'The compressed file is incomplete.' : reason.message })
  }
}
