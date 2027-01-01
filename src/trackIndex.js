const LARGE_FILE = 10 * 2 ** 20

const FORMATS = [
  { pattern: /\.(gff|gff3|gtf)(\.b?gz)?$/i, preset: 'gff', startColumn: 3, minSize: 0 },
  { pattern: /\.vcf(\.b?gz)?$/i, preset: 'vcf', startColumn: 1, minSize: LARGE_FILE },
  { pattern: /\.bed(\.b?gz)?$/i, preset: 'bed', startColumn: 1, minSize: LARGE_FILE },
]

const formatOf = file => FORMATS.find(({ pattern, minSize }) => pattern.test(file.name) && file.size >= minSize)

export const isGeneAnnotation = name => FORMATS[0].pattern.test(name)
export const needsTrackIndex = ({ file, index }) => !index && Boolean(formatOf(file))

export function buildTrackIndex(file, { signal, onStep }) {
  const { preset, startColumn } = formatOf(file)
  const worker = new Worker(new URL('./trackIndex.worker.js', import.meta.url), { type: 'module' })
  return new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason))
    worker.onerror = () => reject(new Error(`${file.name} could not be indexed. The browser stopped the work, probably because it ran out of memory.`))
    worker.onmessage = ({ data: { step, built, problem } }) => {
      if (step) onStep(step)
      if (problem) reject(new Error(`${file.name} could not be indexed. ${problem}`))
      if (built) {
        const name = `${file.name.replace(/\.b?gz$/i, '')}.gz`
        resolve({ file: new File([built.data], name), index: new File([built.index], `${name}.tbi`) })
      }
    }
    worker.postMessage({ file, preset, startColumn })
  }).finally(() => worker.terminate())
}
