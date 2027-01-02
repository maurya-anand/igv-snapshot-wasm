const SIGNATURE_AND_HEADER = 33
const METRE = 1

function crc32(bytes) {
  let crc = 0xffffffff
  for (const byte of bytes) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1
  }
  return (crc ^ 0xffffffff) >>> 0
}

export async function withPhysicalSize(png, pixelsPerMetre) {
  const chunk = new DataView(new ArrayBuffer(21))
  chunk.setUint32(0, 9)
  'pHYs'.split('').forEach((letter, i) => chunk.setUint8(4 + i, letter.charCodeAt(0)))
  chunk.setUint32(8, pixelsPerMetre)
  chunk.setUint32(12, pixelsPerMetre)
  chunk.setUint8(16, METRE)
  chunk.setUint32(17, crc32(new Uint8Array(chunk.buffer, 4, 13)))
  return new Blob([png.slice(0, SIGNATURE_AND_HEADER), chunk, png.slice(SIGNATURE_AND_HEADER)], { type: png.type })
}
