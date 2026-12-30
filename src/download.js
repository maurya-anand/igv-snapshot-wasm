import { zipSync, strToU8 } from 'fflate'

const MAX_NAME_LENGTH = 100

export function download(blob, name) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}

export function imageName({ label, row = label }, blob) {
  const name = row.replace(/[^\p{L}\p{N}.-]+/gu, '_').slice(0, MAX_NAME_LENGTH)
  return `${name}.${blob.type === 'image/svg+xml' ? 'svg' : 'png'}`
}

export async function zipImages(images, failures) {
  const entries = {}
  const taken = new Set()
  for (const { position, blob } of images) {
    const name = imageName(position, blob)
    let unique = name
    for (let copy = 2; taken.has(unique.toLowerCase()); copy++) unique = name.replace(/(\.\w+)$/, `_${copy}$1`)
    taken.add(unique.toLowerCase())
    entries[unique] = new Uint8Array(await blob.arrayBuffer())
  }
  if (failures.length) {
    entries['failed_intervals.txt'] = strToU8(failures.map(({ position, reason }) => `${position.row ?? position.label}\t${reason}\n`).join(''))
  }
  return new Blob([zipSync(entries, { level: 0 })], { type: 'application/zip' })
}
