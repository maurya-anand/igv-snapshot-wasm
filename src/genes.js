const TABLES = ['ncbiRefSeqSelect', 'ncbiRefSeqCurated']
const MAX_SUGGESTIONS = 10
const downloads = {}
const tables = {}

async function fetchText(table) {
  const response = await fetch(`https://hgdownload.soe.ucsc.edu/goldenPath/hg38/database/${table}.txt.gz`)
  if (!response.ok) throw new Error('The RefSeq annotation could not be downloaded from UCSC.')
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).text()
}

function download(table) {
  downloads[table] ??= fetchText(table).catch(reason => {
    delete downloads[table]
    throw reason
  })
  return downloads[table]
}

function parse(text) {
  const genes = new Map()
  for (const line of text.split('\n')) {
    const [, , chr, , txStart, txEnd, , , , , , , symbol] = line.split('\t')
    if (!symbol || chr.includes('_')) continue
    const start = Number(txStart) + 1
    const end = Number(txEnd)
    const name = symbol.toUpperCase()
    const gene = genes.get(name)
    if (!gene) {
      genes.set(name, { symbol, chr, start, end })
    } else if (gene.chr === chr && start <= gene.end && end >= gene.start) {
      gene.start = Math.min(gene.start, start)
      gene.end = Math.max(gene.end, end)
    }
  }
  return genes
}

export const downloadGenes = async table => new File([await download(table)], `${table}.txt`)

async function loadTable(table) {
  tables[table] ??= parse(await download(table))
  return tables[table]
}

export async function findGene(name) {
  for (const table of TABLES) {
    const gene = (await loadTable(table)).get(name.toUpperCase())
    if (gene) return gene
  }
}

export async function suggestGenes(typed) {
  const start = typed.toUpperCase()
  const found = new Map()
  for (const table of TABLES) {
    const names = [...(await loadTable(table)).entries()].filter(([name]) => name.startsWith(start) && !found.has(name))
    names.sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))
    names.slice(0, MAX_SUGGESTIONS - found.size).forEach(([name, gene]) => found.set(name, gene))
    if (found.size === MAX_SUGGESTIONS) break
  }
  return [...found.values()]
}
