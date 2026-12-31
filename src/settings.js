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

const PALETTES = Object.fromEntries(['Set1', 'Set2', 'Set3', 'Dark2', 'Pastel1', 'Pastel2', 'Accent'].map(name => [name, name]))

const GRAPH_TYPES = {
  bar: 'bar',
  line: 'line',
  points: 'points',
  heatmap: 'heatmap',
  dynseq: 'bases scaled by value',
}

const WINDOW_FUNCTIONS = { mean: 'mean', min: 'min', max: 'max', none: 'none' }

const ARC_TYPES = {
  nested: 'nested',
  proportional: 'height by score, all',
  inView: 'height by score, both ends in view',
  partialInView: 'height by score, one end in view',
}

const SEGMENT_ROW_MODES = { EXPANDED: 'expanded', SQUISHED: 'squished', FILL: 'fill the track' }

const GENE_ROW_MODES = {
  COLLAPSED: 'collapsed',
  EXPANDED: 'expanded',
  SQUISHED: 'squished',
}

const PAGE_HEIGHT_USED = window.innerWidth > 1250 ? 218 : 262

const number = (key, label, value, more) => ({ key, label, value, type: 'number', ...more })
const text = (key, label, value = '', more) => ({ key, label, value, type: 'text', ...more })
const check = (key, label, value, more) => ({ key, label, value, type: 'checkbox', ...more })
const choice = (key, label, value, choices, more) => ({ key, label, value, type: 'select', choices, ...more })
const color = (key, label, value, more) => ({ key, label, value, type: 'color', ...more })

const isBaseModification = ({ colorBy }) => colorBy.startsWith('basemod')

const NEEDS = {
  typedPosition: { test: (_, isSinglePosition) => isSinglePosition, reason: 'For a single position typed in the box' },
  reads: { test: s => s.showAlignments, reason: 'Turn on "Show reads"' },
  coverage: { test: s => s.showCoverage, reason: 'Turn on "Show coverage"' },
  genes: { test: s => s.showGenes, reason: 'Turn on "Show gene annotation"' },
  ideogram: { test: s => s.showIdeogram, reason: 'Turn on "Show ideogram"' },
  insertions: { test: s => s.showInsertions, reason: 'Turn on "Show insertions"' },
  insertionLabels: { test: s => s.showInsertions && s.showInsertionText, reason: 'Turn on "Label insertions"' },
  deletionLabels: { test: s => s.showDeletionText, reason: 'Turn on "Label deletions"' },
  pairs: { test: s => s.viewAsPairs, reason: 'Turn on "View as pairs"' },
  plainColor: { test: s => s.colorBy !== 'strand' && !isBaseModification(s), reason: 'Not used when coloring by read strand or base modification' },
  strandColor: { test: s => ['strand', 'firstOfPairStrand'].includes(s.colorBy), reason: 'Color by read strand or first-of-pair strand' },
  modificationColor: { test: isBaseModification, reason: 'Color by base modification' },
  orientationColor: { test: s => ['pairOrientation', 'unexpectedPair'].includes(s.colorBy), reason: 'Color by pair orientation' },
  orientation: { test: s => ['pairOrientation', 'unexpectedPair'].includes(s.colorBy) || s.groupBy === 'pairOrientation', reason: 'Color or group by pair orientation' },
  variantColor: { test: s => ['', 'none'].includes(s.variantColorBy), reason: 'Clear "Color by INFO field"' },
  alleleFrequency: { test: s => s.variantColorBy === 'AF' || (!s.variantColorBy && s.variantColor === '#000096'), reason: 'Color by INFO field AF' },
  genotypes: { test: s => s.variantGenotypes, reason: 'Turn on "Show genotypes"' },
  featureColor: { test: s => !s.featureColorBy, reason: 'Clear "Color by attribute"' },
  signalColor: { test: s => !['heatmap', 'dynseq'].includes(s.graphType), reason: 'Not used for a heatmap or scaled bases' },
  insertSizeColor: { test: s => ['tlen', 'unexpectedPair'].includes(s.colorBy), reason: 'Color by insert size' },
}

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
      number('samplingDepth', 'Max reads per 100 bp', 100000, { min: 1 }),
      text('readGroup', 'Read group'),
      text('samtoolsOptions', 'samtools options', '', { placeholder: '-d HP:1' }),
    ],
  },
  {
    title: 'View',
    open: true,
    settings: [
      number('window', 'Position window (bp)', 200, { min: 20, needs: NEEDS.typedPosition }),
      number('height', 'Image height (px)', Math.max(300, window.innerHeight - PAGE_HEIGHT_USED), { min: 100, needs: NEEDS.reads }),
      choice('imageFormat', 'Image format', 'png', { png: 'PNG', svg: 'SVG' }),
      choice('displayMode', 'Rows', 'FIT', ROW_MODES, { needs: NEEDS.reads }),
      number('alignmentRowHeight', 'Row height (px)', 14, { min: 1, needs: NEEDS.reads, visible: s => s.displayMode === 'EXPANDED' }),
      number('squishedRowHeight', 'Row height (px)', 3, { min: 1, needs: NEEDS.reads, visible: s => s.displayMode === 'SQUISHED' }),
      check('showAlignments', 'Show reads', true),
      check('showCoverage', 'Show coverage', true),
    ],
  },
  {
    title: 'Sort, color and group',
    open: true,
    needs: NEEDS.reads,
    settings: [
      choice('sort', 'Sort by', 'BASE', SORT_ORDERS),
      text('sortTag', 'Sort tag', 'HP', { visible: s => s.sort === 'TAG' }),
      check('reverseSort', 'Reverse sort order', false),
      choice('colorBy', 'Color by', 'unexpectedPair', COLOR_MODES, { resettable: true }),
      text('colorTag', 'Color tag', 'HP', { visible: s => s.colorBy === 'tag' }),
      choice('tagColorPallete', 'Tag colors', 'Set1', PALETTES, { visible: s => s.colorBy === 'tag' }),
      text('modification', 'Modification code', '', { placeholder: 'all, or m, h, a', visible: isBaseModification }),
      choice('groupBy', 'Group by', '', GROUP_MODES),
      text('groupTag', 'Group tag', 'RG', { visible: s => s.groupBy === 'tag' }),
    ],
  },
  {
    title: 'Gene annotation (hg38)',
    settings: [
      check('showGenes', 'Show gene annotation', true),
      choice('geneTranscripts', 'Annotation', 'ncbiRefSeqSelect', ANNOTATIONS, { needs: NEEDS.genes }),
      choice('geneRows', 'Rows', 'EXPANDED', GENE_ROW_MODES, { needs: NEEDS.genes }),
      number('geneHeight', 'Height (px)', '', { min: 20, placeholder: 'auto', needs: NEEDS.genes }),
      check('geneStrandColors', 'Color by strand', false, { needs: NEEDS.genes }),
      color('geneColor', 'Gene color', '#000096', { needs: NEEDS.genes }),
      color('geneReverseColor', 'Reverse strand', '#960000', { visible: s => s.geneStrandColors }),
    ],
  },
  {
    title: 'Bases and indels',
    needs: NEEDS.reads,
    settings: [
      check('showMismatches', 'Show mismatches', true),
      check('showAllBases', 'Show all bases', false),
      check('showSoftClips', 'Show soft clips', false),
      check('showInsertions', 'Show insertions', true),
      check('showInsertionText', 'Label insertions', false, { needs: NEEDS.insertions }),
      check('showDeletionText', 'Label deletions', false),
      check('hideSmallIndels', 'Hide small insertions', false, { needs: NEEDS.insertions }),
      number('indelSizeThreshold', 'Small insertion (bp)', 1, { min: 1, visible: s => s.hideSmallIndels }),
      number('baseModificationThreshold', 'Base mod. threshold', 0, { min: 0, needs: NEEDS.modificationColor }),
    ],
  },
  {
    title: 'Read pairs',
    needs: NEEDS.reads,
    settings: [
      check('viewAsPairs', 'View as pairs', false),
      choice('expectedPairOrientation', 'Expected orientation', 'fr', { fr: 'fr', rf: 'rf', ff: 'ff' }, { needs: NEEDS.orientation }),
      number('minTLEN', 'Min insert size', '', { min: 0, placeholder: 'auto', needs: NEEDS.insertSizeColor }),
      number('maxTLEN', 'Max insert size', '', { min: 0, placeholder: 'auto', needs: NEEDS.insertSizeColor }),
    ],
  },
  {
    title: 'Coverage',
    needs: NEEDS.coverage,
    settings: [
      number('coverageTrackHeight', 'Coverage height (px)', 50, { min: 10 }),
      number('max', 'Axis maximum', '', { min: 1, placeholder: 'auto' }),
      number('min', 'Axis minimum', '', { min: 0, placeholder: '0', visible: s => s.max !== '' }),
      check('sameCoverageScale', 'Same axis for all files', false, { visible: s => s.max === '' }),
      number('alleleFreqThreshold', 'Allele color threshold', 0.2, { min: 0 }),
    ],
  },
  {
    title: 'Highlight reads',
    needs: NEEDS.reads,
    settings: [
      text('highlight', 'Read names'),
      color('highlightColor', 'Highlight color', '#00ff00', { visible: s => s.highlight }),
    ],
  },
  {
    title: 'Colors',
    settings: [
      color('color', 'Reads', '#b9b9b9', { needs: [NEEDS.reads, NEEDS.plainColor] }),
      color('coverageColor', 'Coverage', '#969696', { needs: NEEDS.coverage }),
      color('posStrandColor', 'Forward strand', '#e69696', { needs: [NEEDS.reads, NEEDS.strandColor] }),
      color('negStrandColor', 'Reverse strand', '#9696e6', { needs: [NEEDS.reads, NEEDS.strandColor] }),
      color('baseModPosStrandColor', 'Base mod., forward', '#c3c3c3', { needs: [NEEDS.reads, NEEDS.modificationColor] }),
      color('baseModNegStrandColor', 'Base mod., reverse', '#c3d2c3', { needs: [NEEDS.reads, NEEDS.modificationColor] }),
      color('insertionColor', 'Insertion', '#8a5ea1', { needs: [NEEDS.reads, NEEDS.insertions] }),
      color('insertionTextColor', 'Insertion label', '#ffffff', { needs: [NEEDS.reads, NEEDS.insertionLabels] }),
      color('deletionColor', 'Deletion', '#000000', { needs: NEEDS.reads }),
      color('deletionTextColor', 'Deletion label', '#000000', { needs: [NEEDS.reads, NEEDS.deletionLabels] }),
      color('skippedColor', 'Skipped region', '#96aaaa', { needs: NEEDS.reads }),
      color('pairConnectorColor', 'Pair connector', '#b9b9b9', { needs: [NEEDS.reads, NEEDS.pairs] }),
      color('smallTLENColor', 'Small insert size', '#000096', { needs: [NEEDS.reads, NEEDS.insertSizeColor] }),
      color('largeTLENColor', 'Large insert size', '#c80000', { needs: [NEEDS.reads, NEEDS.insertSizeColor] }),
      color('rlColor', 'RL pairs', '#009600', { needs: [NEEDS.reads, NEEDS.orientationColor] }),
      color('rrColor', 'RR pairs', '#1432c8', { needs: [NEEDS.reads, NEEDS.orientationColor] }),
      color('llColor', 'LL pairs', '#009696', { needs: [NEEDS.reads, NEEDS.orientationColor] }),
    ],
  },
  {
    title: 'Variant tracks (VCF)',
    trackTypes: ['variant'],
    settings: [
      choice('variantRows', 'Rows', 'EXPANDED', GENE_ROW_MODES, { option: 'displayMode' }),
      number('variantTrackHeight', 'Track height (px)', '', { min: 20, placeholder: 'auto', option: 'height' }),
      check('variantGenotypes', 'Show genotypes', true, { option: 'showGenotypes' }),
      check('variantSort', 'Sort samples by genotype', false, { option: 'sortSamples', needs: NEEDS.genotypes }),
      color('variantColor', 'Variants', '#000096', { option: 'color', needs: NEEDS.variantColor }),
      text('variantColorBy', 'Color by INFO field', '', { placeholder: 'AF', option: 'colorBy' }),
      color('variantRefColor', 'Reference (AF)', '#0000dc', { option: 'refColor', needs: NEEDS.alleleFrequency }),
      color('variantAltColor', 'Alternate (AF)', '#ff0000', { option: 'altColor', needs: NEEDS.alleleFrequency }),
      color('homrefColor', 'Homozygous reference', '#c8c8c8', { option: 'homrefColor', needs: NEEDS.genotypes }),
      color('hetvarColor', 'Heterozygous', '#220cfd', { option: 'hetvarColor', needs: NEEDS.genotypes }),
      color('homvarColor', 'Homozygous variant', '#11f8fe', { option: 'homvarColor', needs: NEEDS.genotypes }),
      color('noCallColor', 'No call', '#e1e1e1', { option: 'noCallColor', needs: NEEDS.genotypes }),
      number('variantHeight', 'Variant height (px)', 10, { min: 1, option: 'expandedVariantHeight', visible: s => s.variantRows !== 'SQUISHED' }),
      number('variantSquishedHeight', 'Variant height (px)', 2, { min: 1, option: 'squishedVariantHeight', visible: s => s.variantRows === 'SQUISHED' }),
      number('genotypeHeight', 'Genotype height (px)', 10, { min: 1, option: 'expandedCallHeight', needs: NEEDS.genotypes, visible: s => s.variantRows !== 'SQUISHED' }),
      number('genotypeSquishedHeight', 'Genotype height (px)', 1, { min: 1, option: 'squishedCallHeight', needs: NEEDS.genotypes, visible: s => s.variantRows === 'SQUISHED' }),
    ],
  },
  {
    title: 'Feature tracks (BED, GFF)',
    trackTypes: ['annotation'],
    settings: [
      choice('featureRows', 'Rows', 'EXPANDED', GENE_ROW_MODES, { option: 'displayMode' }),
      number('featureTrackHeight', 'Track height (px)', '', { min: 20, placeholder: 'auto', option: 'height' }),
      number('featureExpandedHeight', 'Row height (px)', 30, { min: 15, option: 'expandedRowHeight', visible: s => s.featureRows === 'EXPANDED' }),
      number('featureSquishedHeight', 'Row height (px)', 15, { min: 5, option: 'squishedRowHeight', visible: s => s.featureRows === 'SQUISHED' }),
      color('featureColor', 'Features', '#000096', { option: 'color', needs: NEEDS.featureColor }),
      color('featureReverseColor', 'Reverse strand', '#000096', { option: 'altColor', needs: NEEDS.featureColor }),
      text('featureColorBy', 'Color by attribute', '', { placeholder: 'gene_type', option: 'colorBy' }),
      check('featureUseScore', 'Shade by score', false, { option: 'useScore' }),
    ],
  },
  {
    title: 'Signal tracks (bigWig, bedGraph)',
    trackTypes: ['wig'],
    settings: [
      choice('graphType', 'Graph type', 'bar', GRAPH_TYPES, { option: 'graphType' }),
      choice('windowFunction', 'Summarize by', 'mean', WINDOW_FUNCTIONS, { option: 'windowFunction', note: 'Used when zoomed out' }),
      number('signalTrackHeight', 'Track height (px)', '', { min: 20, placeholder: 'auto', option: 'height' }),
      number('signalMax', 'Axis maximum', '', { placeholder: 'auto', option: 'max' }),
      number('signalMin', 'Axis minimum', '', { placeholder: '0', option: 'min', visible: s => s.signalMax !== '' }),
      check('sameSignalScale', 'Same axis for all files', false, { option: 'sameScale', visible: s => s.signalMax === '' }),
      check('signalLogScale', 'Log scale', false, { option: 'logScale' }),
      check('flipAxis', 'Flip the axis', false, { option: 'flipAxis' }),
      color('signalColor', 'Positive values', '#969696', { option: 'color', needs: NEEDS.signalColor }),
      color('signalNegativeColor', 'Negative values', '#969696', { option: 'altColor', needs: NEEDS.signalColor }),
      number('lineWidth', 'Line width (px)', 2, { min: 1, option: 'lineWidth', visible: s => s.graphType === 'line' }),
    ],
  },
  {
    title: 'Interaction tracks (BEDPE)',
    trackTypes: ['interact', 'interaction'],
    settings: [
      choice('arcOrientation', 'Arcs', 'UP', { UP: 'up', DOWN: 'down' }, { option: 'arcOrientation' }),
      choice('arcType', 'Arc type', 'nested', ARC_TYPES, { option: 'arcType' }),
      number('interactionTrackHeight', 'Track height (px)', '', { min: 20, placeholder: 'auto', option: 'height' }),
      check('showBlocks', 'Show blocks', true, { option: 'showBlocks' }),
      number('thickness', 'Line width (px)', 1, { min: 1, option: 'thickness' }),
      number('arcAlpha', 'Opacity (0 to 1)', 0.02, { min: 0, option: 'alpha', note: 'Nested arcs: only those wider than the view' }),
      check('arcUseScore', 'Shade by score', false, { option: 'useScore' }),
      color('interactionColor', 'Arcs', '#b41989', { option: 'color' }),
    ],
  },
  {
    title: 'Segment and mutation tracks (SEG, MAF)',
    trackTypes: ['seg', 'mut'],
    settings: [
      choice('segmentRows', 'Rows', 'EXPANDED', SEGMENT_ROW_MODES, { option: 'displayMode' }),
      number('segmentExpandedHeight', 'Row height (px)', 13, { min: 1, option: 'expandedRowHeight', visible: s => s.segmentRows === 'EXPANDED' }),
      number('segmentSquishedHeight', 'Row height (px)', 2, { min: 1, option: 'squishedRowHeight', visible: s => s.segmentRows === 'SQUISHED' }),
      number('segmentTrackHeight', 'Track height (px)', '', { min: 20, placeholder: 'auto', option: 'height' }),
    ],
  },
  {
    title: 'GWAS tracks',
    trackTypes: ['gwas'],
    settings: [
      number('gwasTrackHeight', 'Track height (px)', '', { min: 20, placeholder: 'auto', option: 'height' }),
      number('dotSize', 'Dot size (px)', 3, { min: 1, option: 'dotSize' }),
      number('gwasMax', 'Axis maximum', '', { placeholder: 'auto', option: 'max' }),
      number('gwasMin', 'Axis minimum', '', { placeholder: '0', option: 'min', visible: s => s.gwasMax !== '' }),
    ],
  },
  {
    title: 'Page elements',
    settings: [
      check('showTrackLabels', 'Show track names', true),
      check('showRuler', 'Show ruler', true),
      check('showSequence', 'Show reference sequence', true),
      check('showIdeogram', 'Show ideogram (hg38)', true),
      check('showCytobandNames', 'Show band names', false, { needs: NEEDS.ideogram }),
      check('showCenterGuide', 'Show center line', false),
      check('showCursorLine', 'Show line under the mouse', true),
    ],
  },
]

const allSettings = SETTING_GROUPS.flatMap(group => group.settings)

const GENE_SETTINGS = SETTING_GROUPS.find(({ title }) => title === 'Gene annotation (hg38)').settings.map(({ key }) => key)

const TRACK_GROUPS = SETTING_GROUPS.filter(({ trackTypes }) => trackTypes)
const TRACK_SETTINGS = TRACK_GROUPS.flatMap(({ settings }) => settings.map(({ key }) => key))
const NOT_ABOUT_READS = new Set([...GENE_SETTINGS, ...TRACK_SETTINGS])

export const onlyReadSettings = settings => Object.fromEntries(Object.entries(settings).filter(([key]) => !NOT_ABOUT_READS.has(key)))

export function changedTrackOptions(type, settings) {
  const group = TRACK_GROUPS.find(({ trackTypes }) => trackTypes.includes(type))
  return Object.fromEntries((group?.settings ?? [])
    .filter(({ key, value }) => settings[key] !== value)
    .map(({ key, option }) => [option, settings[key]]))
}

export const choicesOf = key => allSettings.find(setting => setting.key === key).choices

export const DEFAULTS = Object.fromEntries(allSettings.map(({ key, value }) => [key, value]))

const HANDLED_BY_APP = new Set([
  'window', 'height', 'imageFormat', 'displayMode', 'mapq', 'hideDuplicates', 'hideFailed', 'hideSecondary', 'hideSupplementary',
  'readGroup', 'samtoolsOptions', 'sort', 'sortTag', 'reverseSort', 'colorBy', 'colorTag', 'groupBy', 'groupTag',
  'highlight', 'showTrackLabels', 'showRuler', 'showSequence', 'showIdeogram',
  'showCenterGuide', 'showCursorLine', 'showCytobandNames',
  'modification', 'sameCoverageScale', ...NOT_ABOUT_READS,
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
    ...(settings.readGroup ? ['-e', `[RG]=="${settings.readGroup}"`] : []),
    ...splitOptions(settings.samtoolsOptions),
  ]
}

function tagOr(mode, tag) {
  if (mode === 'tag') return tag ? `tag:${tag}` : undefined
  return mode || undefined
}

const splitsPairs = ({ groupBy }) => ['strand', 'firstOfPairStrand', 'mateChr', 'readOrder'].includes(groupBy)

export function settingChange(key, value, settings) {
  if (key === 'groupBy' && splitsPairs({ groupBy: value })) return { groupBy: value, viewAsPairs: false }
  if (key === 'viewAsPairs' && value && splitsPairs(settings)) return { viewAsPairs: true, groupBy: '' }
  return { [key]: value }
}

function colorMode({ colorBy, colorTag, modification }) {
  if (isBaseModification({ colorBy }) && modification) return `${colorBy}:${modification}`
  return tagOr(colorBy, colorTag) ?? 'none'
}

function groupMode(settings, { chr, sortPos }) {
  const { groupBy, groupTag, viewAsPairs } = settings
  if (viewAsPairs && splitsPairs(settings)) return
  if (['base', 'insertion'].includes(groupBy)) return `${groupBy}:${chr}:${sortPos}`
  return tagOr(groupBy, groupTag)
}

export function trackSettings(settings, position) {
  const changed = allSettings
    .filter(({ key, value }) => !HANDLED_BY_APP.has(key) && settings[key] !== value)
    .map(({ key }) => [key, settings[key]])
  return {
    ...Object.fromEntries(changed),
    displayMode: settings.displayMode === 'FIT' ? 'EXPANDED' : settings.displayMode,
    samplingDepth: settings.samplingDepth,
    coverageColor: settings.coverageColor,
    colorBy: colorMode(settings),
    groupBy: groupMode(settings, position),
    autoscaleGroup: settings.sameCoverageScale && settings.max === '' ? 'coverage' : undefined,
    highlightedReads: settings.highlight ? settings.highlight.split(/[\s,]+/) : undefined,
    filter: { vendorFailed: false, duplicate: false },
  }
}
