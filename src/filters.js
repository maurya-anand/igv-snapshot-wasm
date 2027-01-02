const UNMAPPED = 4
const SECONDARY = 256
const FAILED_QC = 512
const DUPLICATE = 1024
const SUPPLEMENTARY = 2048

const SHORT_OPTIONS = {
  '--min-MQ': '-q',
  '--expr': '-e',
  '--require-flags': '-f',
  '--excl-flags': '-F',
  '--exclude-flags': '-F',
  '--incl-flags': '--rf',
  '--include-flags': '--rf',
  '--tag': '-d',
  '--read-group': '-r',
  '--library': '-l',
  '--min-qlen': '-m',
  '--subsample': '-s',
}
const FILTER_OPTIONS = new Set(['-q', '-e', '-f', '-F', '-G', '--rf', '-d', '-r', '-l', '-m', '-s'])

const splitOptions = options => [...options.matchAll(/(?:"[^"]*"|'[^']*'|[^\s"'])+/g)]
  .map(([word]) => word.replace(/"([^"]*)"|'([^']*)'/g, (_, double, single) => double ?? single))

function parseOptions(options) {
  const words = splitOptions(options)
  const parsed = []
  while (words.length) {
    const word = words.shift()
    const [, name, attached] = word.match(/^(--[\w-]+)=(.*)$/s) ?? word.match(/^(-[a-zA-Z])(.+)$/s) ?? [null, word]
    const option = SHORT_OPTIONS[name] ?? name
    if (!FILTER_OPTIONS.has(option)) throw new Error(`"${word}" in "samtools options" does not filter reads. Use options such as -q 20, -d HP:1 or -e 'mapq > 30'.`)
    const value = attached ?? words.shift()
    if (!value) throw new Error(`"${word}" in "samtools options" needs a value.`)
    if (option === '-q' && !/^\d+$/.test(value)) throw new Error(`"${value}" in "samtools options" is not a mapping quality. Use a number, such as -q 20.`)
    parsed.push([option, value])
  }
  return parsed
}

const highestMapq = (settings, options) => Math.max(settings.mapq, ...options.filter(([option]) => option === '-q').map(([, value]) => Number(value)))

const excludedFlags = settings => [
  [UNMAPPED, 'unmapped', true],
  [SECONDARY, 'secondary', settings.hideSecondary],
  [FAILED_QC, 'failed quality checks', settings.hideFailed],
  [DUPLICATE, 'duplicate', settings.hideDuplicates],
  [SUPPLEMENTARY, 'supplementary', settings.hideSupplementary],
].filter(([, , isExcluded]) => isExcluded)

export function samtoolsFilters(settings) {
  const options = parseOptions(settings.samtoolsOptions)
  const valuesOf = wanted => options.filter(([option]) => option === wanted).map(([, value]) => value)
  const mapq = highestMapq(settings, options)
  const expressions = [...(settings.readGroup ? [`[RG]=="${settings.readGroup}"`] : []), ...valuesOf('-e')]
  return [
    '-F', String(excludedFlags(settings).reduce((sum, [flag]) => sum + flag, 0)),
    ...(mapq ? ['-q', String(mapq)] : []),
    ...(expressions.length ? ['-e', expressions.length > 1 ? expressions.map(text => `(${text})`).join(' && ') : expressions[0]] : []),
    ...options.filter(([option]) => option !== '-q' && option !== '-e').flat(),
  ]
}

export function describeFilters(settings) {
  const mapq = highestMapq(settings, parseOptions(settings.samtoolsOptions))
  const reasons = [
    ...excludedFlags(settings).map(([, reason]) => reason),
    ...(mapq ? [`mapping quality below ${mapq}`] : []),
    ...(settings.readGroup ? [`not in read group ${settings.readGroup}`] : []),
  ]
  const options = samtoolsFilters(settings).map(word => (/[\s&|<>"()]/.test(word) ? `'${word}'` : word))
  return `Reads filtered out: ${reasons.join(', ')} (samtools view ${options.join(' ')})`
}
