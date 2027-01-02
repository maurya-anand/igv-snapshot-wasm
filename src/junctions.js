const SECONDARY = 256

export function countJunctions(reads, chr) {
  const junctions = new Map()
  for (const read of reads.split('\n').filter(Boolean)) {
    const fields = read.split('\t')
    const isMultiMapped = fields[1] & SECONDARY || /\tNH:i:(?!1\b)/.test(read)
    const kind = isMultiMapped ? 'multiMapped' : 'unique'
    let start = Number(fields[3]) - 1
    for (const [, length, operation] of fields[5].matchAll(/(\d+)([MDN=X])/g)) {
      const end = start + Number(length)
      if (operation === 'N') {
        const key = `${start}-${end}`
        const junction = junctions.get(key) ?? { start, end, unique: 0, multiMapped: 0 }
        junction[kind]++
        junctions.set(key, junction)
      }
      start = end
    }
  }
  return [...junctions.values()]
    .sort((a, b) => a.start - b.start)
    .map(({ start, end, unique, multiMapped }) => ({
      chr,
      start,
      end,
      strand: '.',
      attributes: { uniquely_mapped: String(unique), multi_mapped: String(multiMapped) },
    }))
}
