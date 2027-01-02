import { createTools, mountIn, runIn } from './tools.js'

self.onmessage = async ({ data: { file, format, output } }) => {
  try {
    const cli = await createTools(['samtools/1.25'])
    const [path] = await mountIn(cli, [{ name: `input.${format}`, file }])
    await runIn(cli, 'samtools', ['index', path, output])
    self.postMessage({ index: await cli.downloadBlob(output) })
  } catch (reason) {
    self.postMessage({ problem: reason.message })
  }
}
