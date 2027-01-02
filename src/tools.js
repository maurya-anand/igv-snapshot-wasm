import Aioli from '@biowasm/aioli'

const urlCDN = new URL(`${import.meta.env.BASE_URL}biowasm`, self.location.origin).href

export const createTools = tools => new Aioli(tools, { urlCDN, printInterleaved: false })

export async function runIn(cli, tool, args) {
  const { stdout, stderr } = await cli.exec(tool, args)
  const errors = stderr.split('\n').filter(line => /^\[E::|^(samtools|view|faidx)\b.*:|^Error|^Failed/i.test(line))
  if (errors.some(line => /BGZF|truncated|inflate/i.test(line))) throw new Error('The reads could not be read. The file is damaged, or the index belongs to another file.')
  if (errors.length) throw new Error(errors.join(' '))
  return stdout
}

export const mountIn = (cli, files) => cli.mount(files.map(({ name, file }) => ({ name, data: file })))
