import { colorsInPicture } from './colorKey.js'
import { withPhysicalSize } from './pngSize.js'

const FONT = 'Arial, Helvetica, sans-serif'
const SVG = 'http://www.w3.org/2000/svg'
const TEXT_COLOR = '#1a1a1a'
const MARGIN = 12
const HEADER_HEIGHT = 30
const MAX_NAME_WIDTH = 130
const SIZES = { header: 13, name: 12, caption: 12, sample: 10 }
const SWATCH = 9
const LINE_HEIGHT = 1.3
const CENTER_BASELINE = 0.35
const LABEL_GAP = 6
const MAX_IMAGE_PIXELS = 32000
const MM_PER_INCH = 25.4
const POINTS_PER_INCH = 72
const SCREEN_POINTS_PER_PIXEL = 0.75
const PRINT_POINTS_PER_PIXEL = 0.5
const PRINT_DPI = 600
const PDF_FONTS = { normal: 'LiberationSans-Regular.ttf', bold: 'LiberationSans-Bold.ttf' }

const ruler = document.createElement('canvas').getContext('2d')

function textWidth(text, size, weight = 400) {
  ruler.font = `${weight} ${size}px ${FONT}`
  return ruler.measureText(text).width
}

function wrap(text, width, size, pieces) {
  const lines = ['']
  const fits = line => textWidth(line.trimEnd(), size) <= width
  for (const piece of text.match(pieces)) {
    for (const part of fits(piece) ? [piece] : piece) {
      if (fits(lines.at(-1) + part)) lines[lines.length - 1] += part
      else lines.push(part)
    }
  }
  return lines.map(line => line.trim()).filter(Boolean)
}

const wrapName = text => wrap(text, MAX_NAME_WIDTH, SIZES.name, /[^\s._-]*[\s._-]*/g)
const wrapCaption = (text, width) => wrap(text, width, SIZES.caption, /\S+\s*/g)

function removeGroupBoxes(picture) {
  for (const box of picture.querySelectorAll('path[stroke="lightGray"]')) {
    const label = box.nextElementSibling
    if (label?.tagName !== 'text') continue
    label.remove()
    box.remove()
  }
}

function keepRulerInside(picture, width) {
  let previousEnd = 0
  for (const label of picture.querySelectorAll('[clip-path*="ruler_referenceFrame"] text')) {
    const labelWidth = textWidth(label.textContent, parseFloat(label.getAttribute('font-size')))
    const x = Number(label.getAttribute('x'))
    const inside = Math.min(x, width - labelWidth)
    if (x + labelWidth / 2 > width || inside < previousEnd) label.remove()
    else label.setAttribute('x', inside)
    previousEnd = inside + labelWidth + LABEL_GAP
  }
}

function shorten(text, size) {
  if (textWidth(text, size) <= MAX_NAME_WIDTH) return text
  const letters = [...text]
  const withLetters = count => `${letters.slice(0, Math.ceil(count / 2)).join('')}…${letters.slice(letters.length - Math.floor(count / 2)).join('')}`
  let count = letters.length - 1
  while (count && textWidth(withLetters(count), size) > MAX_NAME_WIDTH) count--
  return withLetters(count)
}

function placeKey(key, width) {
  let x = 0
  let line = 0
  return key.map(entry => {
    const entryWidth = SWATCH + LABEL_GAP + textWidth(entry.label, SIZES.caption) + MARGIN
    if (x && x + entryWidth > width) {
      x = 0
      line++
    }
    const placed = { ...entry, x, line }
    x += entryWidth
    return placed
  })
}

function nameLabels(names) {
  const labels = names.map(({ text, center, isSample }) => (isSample
    ? { center, size: SIZES.sample, lines: [shorten(text, SIZES.sample)] }
    : { center, size: SIZES.name, lines: wrapName(text) }))
  const nameWidth = Math.ceil(Math.max(0, ...labels.flatMap(({ lines, size }) => lines.map(line => textWidth(line, size)))))
  return { labels, left: nameWidth ? nameWidth + MARGIN : 0 }
}

const points = millimeters => millimeters / MM_PER_INCH * POINTS_PER_INCH

export const pixelWidth = millimeters => points(millimeters) / PRINT_POINTS_PER_PIXEL
export const nameMargin = names => nameLabels(names).left + MARGIN

export function composeImage({ tracks, width, height, dataLeft, dataWidth, title, names, caption, key, centerLines, millimeters }) {
  const picture = new DOMParser().parseFromString(tracks, 'image/svg+xml')
  removeGroupBoxes(picture)
  keepRulerInside(picture, dataWidth)
  for (const text of picture.querySelectorAll('[font-family]')) text.setAttribute('font-family', FONT)

  const { labels, left } = nameLabels(names)
  const fullWidth = left + width + MARGIN
  const captionLines = caption.flatMap(text => wrapCaption(text, fullWidth - 2 * MARGIN))
  const placedKey = placeKey(colorsInPicture(key, picture), fullWidth - 2 * MARGIN)
  const keyLines = placedKey.length ? placedKey.at(-1).line + 1 : 0
  const captionTop = HEADER_HEIGHT + height + MARGIN
  const captionLine = SIZES.caption * LINE_HEIGHT
  const fullHeight = Math.ceil(captionTop + (captionLines.length ? (captionLines.length + keyLines) * captionLine + MARGIN : 0))

  const root = picture.createElementNS(SVG, 'svg')
  const add = (name, attributes, text = '') => {
    const element = picture.createElementNS(SVG, name)
    Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value))
    element.textContent = text
    root.append(element)
    return element
  }
  const write = (text, x, y, size, more) => add('text', { x, y, fill: TEXT_COLOR, 'font-family': FONT, 'font-size': `${size}px`, ...more }, text)

  const pointsPerPixel = millimeters ? points(millimeters) / fullWidth : SCREEN_POINTS_PER_PIXEL
  const size = millimeters
    ? { width: `${millimeters}mm`, height: `${(fullHeight * millimeters / fullWidth).toFixed(2)}mm` }
    : { width: fullWidth, height: fullHeight }
  Object.entries({ ...size, viewBox: `0 0 ${fullWidth} ${fullHeight}` }).forEach(([key, value]) => root.setAttribute(key, value))
  add('rect', { width: fullWidth, height: fullHeight, fill: '#ffffff' })
  write(title, left + dataLeft, HEADER_HEIGHT - MARGIN, SIZES.header, { 'font-weight': 700 })
  add('g', { transform: `translate(${left} ${HEADER_HEIGHT})` }).append(...picture.documentElement.childNodes)
  for (const x of centerLines) {
    add('line', { x1: left + x, x2: left + x, y1: HEADER_HEIGHT, y2: HEADER_HEIGHT + height, stroke: '#7f7f7f', 'stroke-dasharray': '3 3' })
  }
  for (const { center, size, lines } of labels) {
    lines.forEach((line, i) => {
      const y = HEADER_HEIGHT + center + ((i - (lines.length - 1) / 2) * LINE_HEIGHT + CENTER_BASELINE) * size
      write(line, left, y, size, { 'text-anchor': 'end' })
    })
  }
  captionLines.forEach((line, i) => write(line, MARGIN, captionTop + (i + 1) * captionLine - 3, SIZES.caption))
  for (const { color, label, x, line } of placedKey) {
    const baseline = captionTop + (captionLines.length + line + 1) * captionLine - 3
    add('rect', { x: MARGIN + x, y: baseline - SWATCH, width: SWATCH, height: SWATCH, fill: color })
    write(label, MARGIN + x + SWATCH + LABEL_GAP, baseline, SIZES.caption)
  }
  return { svg: new XMLSerializer().serializeToString(root), width: fullWidth, height: fullHeight, pointsPerPixel, dpi: millimeters ? PRINT_DPI : undefined }
}

export const svgBlob = ({ svg }) => new Blob([svg], { type: 'image/svg+xml' })

export async function pngBlob(image) {
  const wanted = image.dpi ? image.pointsPerPixel / POINTS_PER_INCH * image.dpi : 2
  const scale = Math.min(wanted, MAX_IMAGE_PIXELS / image.height)
  const url = URL.createObjectURL(svgBlob(image))
  try {
    const picture = new Image()
    picture.src = url
    await picture.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width * scale
    canvas.height = image.height * scale
    canvas.getContext('2d').drawImage(picture, 0, 0, canvas.width, canvas.height)
    const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
    if (!image.dpi) return png
    const metres = image.width * image.pointsPerPixel / POINTS_PER_INCH * MM_PER_INCH / 1000
    return await withPhysicalSize(png, Math.round(canvas.width / metres))
  } finally {
    URL.revokeObjectURL(url)
  }
}

async function fetchFont(file) {
  const response = await fetch(`${import.meta.env.BASE_URL}fonts/${file}`)
  if (!response.ok) throw new Error('The font for the PDF could not be loaded.')
  return new Uint8Array(await response.arrayBuffer()).reduce((text, byte) => text + String.fromCharCode(byte), '')
}

async function embedFonts(pdf) {
  for (const [style, file] of Object.entries(PDF_FONTS)) {
    pdf.addFileToVFS(file, await fetchFont(file))
    pdf.addFont(file, 'Arial', style)
  }
}

function checkLetters(pdf, picture) {
  const { metadata } = pdf.getFont('Arial', 'normal')
  const missing = new Set([...picture.documentElement.textContent].filter(letter => letter.trim() && !metadata.characterToGlyph(letter.codePointAt(0))))
  if (missing.size) throw new Error(`The PDF was not made, because its font has no ${[...missing].join(' ')}. Rename the track or interval, or use PNG or SVG.`)
}

export async function pdfBlob({ svg, width, height, pointsPerPixel }) {
  const [{ jsPDF }] = await Promise.all([import('jspdf'), import('svg2pdf.js')])
  const size = { width: width * pointsPerPixel, height: height * pointsPerPixel }
  const pdf = new jsPDF({ unit: 'pt', format: [size.width, size.height], orientation: width > height ? 'landscape' : 'portrait', compress: true })
  await embedFonts(pdf)
  const picture = new DOMParser().parseFromString(svg, 'image/svg+xml')
  checkLetters(pdf, picture)
  await pdf.svg(picture.documentElement, size)
  return pdf.output('blob')
}
