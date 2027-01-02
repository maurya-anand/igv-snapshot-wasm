import { Zip, ZipDeflate, strToU8 } from 'fflate'

const MAX_NAME_LENGTH = 100
const SIZE_FOLLOWS_DATA = 4

export function download(blob, name) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}

const EXTENSIONS = { 'image/png': 'png', 'image/svg+xml': 'svg', 'application/pdf': 'pdf' }

const nameOf = ({ label, row = label }) => row.replace(/[^\p{L}\p{N}.-]+/gu, '_').slice(0, MAX_NAME_LENGTH)
const withExtension = (name, blob) => `${name}.${EXTENSIONS[blob.type]}`

export const imageName = (position, blob) => withExtension(nameOf(position), blob)

export async function zipImages(images, failures) {
  const parts = []
  const zip = new Zip((error, chunk) => {
    if (error) throw error
    parts.push(new Blob([chunk]))
  })
  const add = (name, bytes) => {
    const entry = new ZipDeflate(name)
    entry.flag = SIZE_FOLLOWS_DATA
    zip.add(entry)
    entry.push(bytes, true)
  }
  const taken = new Set()
  for (const { position, blobs } of images) {
    const name = nameOf(position)
    let unique = name
    for (let copy = 2; taken.has(unique.toLowerCase()); copy++) unique = `${name}_${copy}`
    taken.add(unique.toLowerCase())
    for (const blob of blobs) add(withExtension(unique, blob), new Uint8Array(await blob.arrayBuffer()))
  }
  if (failures.length) {
    add('failed_intervals.txt', strToU8(failures.map(({ position, reason }) => `${position.row ?? position.label}\t${reason}\n`).join('')))
  }
  zip.end()
  return new Blob(parts, { type: 'application/zip' })
}
