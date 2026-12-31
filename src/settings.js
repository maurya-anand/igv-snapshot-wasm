const SORT_ORDERS = {
  BASE: 'base at position',
  strand: 'read strand',
  START: 'start',
  INSERT_SIZE: 'insert size',
  GAP_SIZE: 'gap size',
  MATE_CHR: 'chromosome of mate',
  MQ: 'mapping quality',
  READ_NAME: 'read name',
  ALIGNED_READ_LENGTH: 'aligned read length',
  TAG: 'tag',
}

const COLOR_MODES = {
  none: 'none',
  strand: 'read strand',
  firstOfPairStrand: 'first-of-pair strand',
  pairOrientation: 'pair orientation',
  tlen: 'insert size',
  unexpectedPair: 'orientation and insert size',
  basemod: 'base modification',
  basemod2: 'base modification, 2 colors',
  tag: 'tag',
}

const GROUP_MODES = {
  '': 'none',
  phase: 'haplotype (HP)',
  strand: 'read strand',
  firstOfPairStrand: 'first-of-pair strand',
  pairOrientation: 'pair orientation',
  mateChr: 'chromosome of mate',
  chimeric: 'chimeric',
  supplementary: 'supplementary flag',
  readOrder: 'read order',
  base: 'base at position',
  insertion: 'insertion at position',
  tag: 'tag',
}

const ROW_MODES = {
  FIT: 'fit to image height',
  EXPANDED: 'expanded',
  SQUISHED: 'squished',
  FULL: 'one read per row',
}

const ANNOTATIONS = {
  ncbiRefSeqSelect: 'RefSeq Select',
  ncbiRefSeqCurated: 'RefSeq Curated',
}

const GENE_ROW_MODES = {
  COLLAPSED: 'collapsed',
  EXPANDED: 'expanded',
  SQUISHED: 'squished',
}

const PAGE_HEIGHT_USED = window.innerWidth > 1250 ? 218 : 262

const number = (key, label, value, more) => ({ key, label, value, type: 'number', ...more })
const text = (key, label, more) => ({ key, label, value: '', type: 'text', ...more })
const check = (key, label, value) => ({ key, label, value, type: 'checkbox' })
const choice = (key, label, value, choices, more) => ({ key, label, value, type: 'select', choices, ...more })
const color = (key, label, value, more) => ({ key, label, value, type: 'color', ...more })

export const SETTING_GROUPS = [
  {
    title: 'Read filters',
    open: true,
    settings: [
      number('mapq', 'Min mapping quality', 0, { min: 0 }),
      check('hideDuplicates', 'Hide duplicates', true),
      check('hideFailed', 'Hide reads that failed QC', true),
      check('hideSecondary', 'Hide secondary alignments', false),
      check('hideSupplementary', 'Hide supplementary alignments', false),
      text('readGroup', 'Read group'),
      text('samtoolsOptions', 'samtools options', { placeholder: '-d HP:1' }),
    ],
  },
  {
    title: 'View',
    open: true,
    settings: [
      number('window', 'Position window (bp)', 200, { min: 20 }),
      number('height', 'Image height (px)', Math.max(300, window.innerHeight - PAGE_HEIGHT_USED), { min: 100 }),
      choice('imageFormat', 'Image format', 'png', { png: 'PNG', svg: 'SVG' }),
      choice('displayMode', 'Rows', 'FIT', ROW_MODES),
      number('alignmentRowHeight', 'Row height (px)', 14, { min: 1, visible: s => s.displayMode === 'EXPANDED' }),
      number('squishedRowHeight', 'Row height (px)', 3, { min: 1, visible: s => s.displayMode === 'SQUISHED' }),
      check('showAlignments', 'Show reads', true),
      check('showCoverage', 'Show coverage', true),
    ],
  },
  {
    title: 'Sort, color and group',
    open: true,
    settings: [
      choice('sort', 'Sort by', 'BASE', SORT_ORDERS),
      text('sortTag', 'Sort tag', { placeholder: 'HP', visible: s => s.sort === 'TAG' }),
      check('reverseSort', 'Reverse sort order', false),
      choice('colorBy', 'Color by', 'unexpectedPair', COLOR_MODES, { resettable: true }),
      text('colorTag', 'Color tag', { placeholder: 'HP', visible: s => s.colorBy === 'tag' }),
      choice('groupBy', 'Group by', '', GROUP_MODES),
      text('groupTag', 'Group tag', { placeholder: 'RG', visible: s => s.groupBy === 'tag' }),
    ],
  },
  {
    title: 'Gene annotation (hg38)',
    settings: [
      check('showGenes', 'Show gene annotation', true),
      choice('geneTranscripts', 'Annotation', 'ncbiRefSeqSelect', ANNOTATIONS),
      choice('geneRows', 'Rows', 'EXPANDED', GENE_ROW_MODES),
      number('geneHeight', 'Height (px)', '', { min: 20, placeholder: 'auto' }),
      check('geneStrandColors', 'Color by strand', false),
      color('geneColor', 'Gene color', '#000096'),
      color('geneReverseColor', 'Reverse strand', '#960000', { visible: s => s.geneStrandColors }),
    ],
  },
  {
    title: 'Bases and indels',
    settings: [
      check('showMismatches', 'Show mismatches', true),
      check('showAllBases', 'Show all bases', false),
      check('showSoftClips', 'Show soft clips', false),
      check('showInsertions', 'Show insertions', true),
      check('showInsertionText', 'Label insertions', false),
      check('showDeletionText', 'Label deletions', false),
      check('hideSmallIndels', 'Hide small insertions', false),
      number('indelSizeThreshold', 'Small insertion (bp)', 1, { min: 1, visible: s => s.hideSmallIndels }),
      number('baseModificationThreshold', 'Base mod. threshold', 0, { min: 0 }),
    ],
  },
  {
    title: 'Read pairs',
    settings: [
      check('viewAsPairs', 'View as pairs', false),
      choice('expectedPairOrientation', 'Expected orientation', 'fr', { fr: 'fr', rf: 'rf', ff: 'ff' }),
      number('minTLEN', 'Min insert size', '', { min: 0 }),
      number('maxTLEN', 'Max insert size', '', { min: 0 }),
    ],
  },
  {
    title: 'Coverage',
    settings: [
      number('coverageTrackHeight', 'Coverage height (px)', 50, { min: 10 }),
      number('max', 'Axis maximum', '', { min: 1, placeholder: 'auto' }),
      number('min', 'Axis minimum', '', { min: 0, placeholder: '0', visible: s => s.max !== '' }),
      number('alleleFreqThreshold', 'Allele color threshold', 0.2, { min: 0 }),
      number('samplingDepth', 'Max reads per 100 bp', 100000, { min: 1 }),
    ],
  },
  {
    title: 'Highlight reads',
    settings: [
      text('highlight', 'Read names'),
      color('highlightColor', 'Highlight color', '#00a000', { visible: s => s.highlight }),
    ],
  },
  {
    title: 'Colors',
    settings: [
      color('color', 'Reads', '#b9b9b9'),
      color('coverageColor', 'Coverage', '#969696'),
      color('posStrandColor', 'Forward strand', '#e69696'),
      color('negStrandColor', 'Reverse strand', '#9696e6'),
      color('insertionColor', 'Insertion', '#8a5ea1'),
      color('insertionTextColor', 'Insertion label', '#ffffff'),
      color('deletionColor', 'Deletion', '#000000'),
      color('deletionTextColor', 'Deletion label', '#000000'),
      color('skippedColor', 'Skipped region', '#96aaaa'),
      color('pairConnectorColor', 'Pair connector', '#b9b9b9'),
      color('smallTLENColor', 'Small insert size', '#000096'),
      color('largeTLENColor', 'Large insert size', '#c80000'),
      color('rlColor', 'RL pairs', '#009600'),
      color('rrColor', 'RR pairs', '#1432c8'),
      color('llColor', 'LL pairs', '#009696'),
    ],
  },
  {
    title: 'Page elements',
    settings: [
      check('showTrackLabels', 'Show track names', true),
      check('showRuler', 'Show ruler', true),
      check('showSequence', 'Show reference sequence', true),
      check('showIdeogram', 'Show ideogram (hg38)', true),
      check('showCenterGuide', 'Show center line', false),
    ],
  },
]

const allSettings = SETTING_GROUPS.flatMap(group => group.settings)

const GENE_SETTINGS = SETTING_GROUPS.find(({ title }) => title === 'Gene annotation (hg38)').settings.map(({ key }) => key)

export const withoutGeneSettings = settings => Object.fromEntries(Object.entries(settings).filter(([key]) => !GENE_SETTINGS.includes(key)))

export const choicesOf = key => allSettings.find(setting => setting.key === key).choices

export const DEFAULTS = Object.fromEntries(allSettings.map(({ key, value }) => [key, value]))

const HANDLED_BY_APP = new Set([
  'window', 'height', 'imageFormat', 'displayMode', 'mapq', 'hideDuplicates', 'hideFailed', 'hideSecondary', 'hideSupplementary',
  'readGroup', 'samtoolsOptions', 'sort', 'sortTag', 'reverseSort', 'colorBy', 'colorTag', 'groupBy', 'groupTag',
  'highlight', 'showTrackLabels', 'showRuler', 'showSequence', 'showIdeogram',
  'showCenterGuide', ...GENE_SETTINGS,
])

const UNMAPPED = 4
const SECONDARY = 256
const FAILED_QC = 512
const DUPLICATE = 1024
const SUPPLEMENTARY = 2048

function splitOptions(options) {
  return [...options.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map(match => match[1] ?? match[2] ?? match[3])
}

export function samtoolsFilters(settings) {
  const excluded = UNMAPPED
    + (settings.hideSecondary ? SECONDARY : 0)
    + (settings.hideFailed ? FAILED_QC : 0)
    + (settings.hideDuplicates ? DUPLICATE : 0)
    + (settings.hideSupplementary ? SUPPLEMENTARY : 0)
  return [
    '-F', String(excluded),
    ...(settings.mapq ? ['-q', String(settings.mapq)] : []),
    ...(settings.readGroup ? ['-r', settings.readGroup] : []),
    ...splitOptions(settings.samtoolsOptions),
  ]
}

function tagOr(mode, tag) {
  if (mode === 'tag') return tag ? `tag:${tag}` : undefined
  return mode || undefined
}

export function trackSettings(settings, position) {
  const changed = allSettings
    .filter(({ key, value }) => !HANDLED_BY_APP.has(key) && settings[key] !== value)
    .map(({ key }) => [key, settings[key]])
  const atPosition = ['base', 'insertion'].includes(settings.groupBy)
  return {
    ...Object.fromEntries(changed),
    displayMode: settings.displayMode === 'FIT' ? 'EXPANDED' : settings.displayMode,
    samplingDepth: settings.samplingDepth,
    colorBy: tagOr(settings.colorBy, settings.colorTag),
    groupBy: atPosition
      ? `${settings.groupBy}:${position.chr}:${position.sortPos}`
      : tagOr(settings.groupBy, settings.groupTag),
    highlightedReads: settings.highlight ? settings.highlight.split(/[\s,]+/) : undefined,
    filter: { vendorFailed: false, duplicate: false },
  }
}
