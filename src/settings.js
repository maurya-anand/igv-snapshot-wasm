const SORT_ORDERS = {
  '': 'none',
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
  FIT: 'fit to track height',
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

const JUNCTION_COUNTS = { totalReadCount: 'all reads', uniqueReadCount: 'uniquely mapped reads' }

const JUNCTION_HEIGHTS = { random: 'staggered', distance: 'by length', thickness: 'by number of reads' }

const SEGMENT_ROW_MODES = { EXPANDED: 'expanded', SQUISHED: 'squished', FILL: 'fill the track' }

const GENE_ROW_MODES = {
  COLLAPSED: 'collapsed',
  EXPANDED: 'expanded',
  SQUISHED: 'squished',
}

const number = (key, label, value, more) => ({ key, label, value, type: 'number', ...more })
const text = (key, label, value = '', more) => ({ key, label, value, type: 'text', ...more })
const check = (key, label, value, more) => ({ key, label, value, type: 'checkbox', ...more })
const choice = (key, label, value, choices, more) => ({ key, label, value, type: 'select', choices, ...more })
const color = (key, label, value, more) => ({ key, label, value, type: 'color', ...more })

const isBaseModification = ({ colorBy }) => colorBy.startsWith('basemod')

const NEEDS = {
  typedPosition: { test: (_, isSinglePosition) => isSinglePosition, reason: 'type a single position in the box above the tracks' },
  reads: { test: s => s.showAlignments, reason: 'turn on "Show alignment track"' },
  coverage: { test: s => s.showCoverage, reason: 'turn on "Show coverage track"' },
  junctions: { test: s => s.showJunctions, reason: 'turn on "Show splice junction track"' },
  genes: { test: s => s.showGenes, reason: 'turn on "Show gene annotation"' },
  caption: { test: s => s.showCaption, reason: 'turn on "Show caption in saved images"' },
  ideogram: { test: s => s.showIdeogram, reason: 'turn on "Show ideogram (hg38)"' },
  sorting: { test: s => s.sort, reason: 'choose an order in "Sort alignments by"' },
  insertions: { test: s => s.showInsertions, reason: 'turn on "Show insertions"' },
  insertionLabels: { test: s => s.showInsertions && s.showInsertionText, reason: 'turn on "Show insertions" and "Label insertions"' },
  deletionLabels: { test: s => s.showDeletionText, reason: 'turn on "Label deletions"' },
  pairs: { test: s => s.viewAsPairs, reason: 'turn on "View as pairs"' },
  plainColor: { test: s => s.colorBy !== 'strand' && !isBaseModification(s), reason: 'set "Color alignments by" to anything but read strand or base modification' },
  strandColor: { test: s => ['strand', 'firstOfPairStrand'].includes(s.colorBy), reason: 'set "Color alignments by" to read strand or first-of-pair strand' },
  modificationColor: { test: isBaseModification, reason: 'set "Color alignments by" to base modification' },
  orientationColor: { test: s => ['pairOrientation', 'unexpectedPair'].includes(s.colorBy), reason: 'set "Color alignments by" to pair orientation, or orientation and insert size' },
  orientation: { test: s => ['pairOrientation', 'unexpectedPair'].includes(s.colorBy) || s.groupBy === 'pairOrientation', reason: 'color or group the alignments by pair orientation' },
  variantColor: { test: s => ['', 'none'].includes(s.variantColorBy), reason: 'clear "Color by INFO field"' },
  alleleFrequency: { test: s => s.variantColorBy === 'AF' || (!s.variantColorBy && s.variantColor === '#000096'), reason: 'set "Color by INFO field" to AF' },
  genotypes: { test: s => s.variantGenotypes, reason: 'turn on "Show genotypes"' },
  featureColor: { test: s => !s.featureColorBy, reason: 'clear "Color by attribute"' },
  signalColor: { test: s => !['heatmap', 'dynseq'].includes(s.graphType), reason: 'set "Graph type" to bar, line or points' },
  insertSizeColor: { test: s => ['tlen', 'unexpectedPair'].includes(s.colorBy), reason: 'set "Color alignments by" to insert size, or orientation and insert size' },
}

export const SETTING_GROUPS = [
  {
    level: 'basic',
    tab: 'Alignments',
    needs: NEEDS.reads,
    settings: [
      choice('displayMode', 'Display mode', 'FIT', ROW_MODES),
      number('alignmentRowHeight', 'Row height (px)', 14, { min: 1, visible: s => s.displayMode === 'EXPANDED' }),
      number('squishedRowHeight', 'Row height (px)', 3, { min: 1, visible: s => s.displayMode === 'SQUISHED' }),
      choice('groupBy', 'Group alignments by', '', GROUP_MODES),
      text('groupTag', 'Group tag', 'RG', { visible: s => s.groupBy === 'tag' }),
      choice('sort', 'Sort alignments by', '', SORT_ORDERS),
      text('sortTag', 'Sort tag', 'HP', { visible: s => s.sort === 'TAG' }),
      check('reverseSort', 'Reverse sorting', false, { needs: NEEDS.sorting }),
      choice('colorBy', 'Color alignments by', 'unexpectedPair', COLOR_MODES, { resettable: true }),
      text('colorTag', 'Color tag', 'HP', { visible: s => s.colorBy === 'tag' }),
      choice('tagColorPallete', 'Tag colors', 'Set1', PALETTES, { visible: s => s.colorBy === 'tag' }),
      check('showMismatches', 'Show mismatched bases', true),
      check('showAllBases', 'Show all bases', false),
      check('hideSmallIndels', 'Hide small insertions', false, { needs: NEEDS.insertions }),
      number('indelSizeThreshold', 'Insertion size threshold (bp)', 1, { min: 1, visible: s => s.hideSmallIndels }),
      check('viewAsPairs', 'View as pairs', false),
    ],
  },
  {
    level: 'basic',
    tab: 'Alignments',
    settings: [
      number('mapq', 'Mapping quality threshold', 0, { min: 0, max: 255, step: 1 }),
      check('hideDuplicates', 'Filter duplicate reads', true),
      check('showCenterGuide', 'Show center line', false),
      check('showAlignments', 'Show alignment track', true),
      check('showCoverage', 'Show coverage track', true),
      check('showJunctions', 'Show splice junction track', false),
    ],
  },
  {
    level: 'basic',
    tab: 'Gene annotation (hg38)',
    trackTypes: ['genes'],
    settings: [
      check('showGenes', 'Show gene annotation', true),
      choice('geneTranscripts', 'Annotation', 'ncbiRefSeqSelect', ANNOTATIONS, { needs: NEEDS.genes }),
      choice('geneRows', 'Display mode', 'EXPANDED', GENE_ROW_MODES, { needs: NEEDS.genes }),
    ],
  },
  {
    level: 'basic',
    tab: 'Variants (VCF)',
    trackTypes: ['variant'],
    settings: [
      choice('variantRows', 'Display mode', 'EXPANDED', GENE_ROW_MODES, { option: 'displayMode' }),
      check('variantGenotypes', 'Show genotypes', true, { option: 'showGenotypes' }),
      check('variantSort', 'Sort samples by genotype', false, { option: 'sortSamples', needs: NEEDS.genotypes }),
      text('variantColorBy', 'Color by INFO field', '', { placeholder: 'AF', option: 'colorBy' }),
    ],
  },
  {
    level: 'basic',
    tab: 'Features (BED, GFF)',
    trackTypes: ['annotation'],
    settings: [
      choice('featureRows', 'Display mode', 'EXPANDED', GENE_ROW_MODES, { option: 'displayMode' }),
      text('featureColorBy', 'Color by attribute', '', { placeholder: 'gene_type', option: 'colorBy' }),
    ],
  },
  {
    level: 'basic',
    tab: 'Signal (bigWig, bedGraph)',
    trackTypes: ['wig'],
    settings: [
      choice('graphType', 'Graph type', 'bar', GRAPH_TYPES, { option: 'graphType' }),
      choice('windowFunction', 'Summarize by', 'mean', WINDOW_FUNCTIONS, { option: 'windowFunction', note: 'Used when zoomed out' }),
    ],
  },
  {
    level: 'basic',
    tab: 'Interactions (BEDPE)',
    trackTypes: ['interact', 'interaction'],
    settings: [
      choice('arcOrientation', 'Arcs', 'UP', { UP: 'up', DOWN: 'down' }, { option: 'arcOrientation' }),
      choice('arcType', 'Arc type', 'nested', ARC_TYPES, { option: 'arcType' }),
    ],
  },
  {
    level: 'basic',
    tab: 'Segments and mutations (SEG, MAF)',
    trackTypes: ['seg', 'mut'],
    settings: [
      choice('segmentRows', 'Display mode', 'EXPANDED', SEGMENT_ROW_MODES, { option: 'displayMode' }),
    ],
  },
  {
    level: 'basic',
    tab: 'GWAS',
    trackTypes: ['gwas'],
    settings: [
      number('dotSize', 'Dot size (px)', 3, { min: 1, option: 'dotSize' }),
    ],
  },
  {
    level: 'advanced',
    tab: 'Read filters',
    settings: [
      check('hideFailed', 'Filter vendor failed reads', true),
      check('hideSecondary', 'Filter secondary alignments', false),
      check('hideSupplementary', 'Filter supplementary alignments', false),
      text('readGroup', 'Read group'),
      text('samtoolsOptions', 'samtools options', '', { placeholder: '-d HP:1' }),
      number('samplingDepth', 'Max reads per 100 bp', 500, { min: 1 }),
      number('visibilityWindow', 'Visibility range (kb)', 30, { min: 1 }),
    ],
  },
  {
    level: 'advanced',
    tab: 'Bases and indels',
    needs: NEEDS.reads,
    settings: [
      check('showSoftClips', 'Show soft-clipped bases', false),
      check('showInsertions', 'Show insertions', true),
      check('showInsertionText', 'Label insertions', false, { needs: NEEDS.insertions, note: 'Drawn when rows are 12 px or taller' }),
      check('showDeletionText', 'Label deletions', false, { note: 'Drawn when rows are 12 px or taller' }),
    ],
  },
  {
    level: 'advanced',
    tab: 'Read pairs',
    needs: NEEDS.reads,
    settings: [
      choice('expectedPairOrientation', 'Expected orientation', 'fr', { fr: 'fr', rf: 'rf', ff: 'ff' }, { needs: NEEDS.orientation }),
      number('minTLEN', 'Minimum insert size (bp)', '', { min: 0, placeholder: 'auto', needs: NEEDS.insertSizeColor }),
      number('maxTLEN', 'Maximum insert size (bp)', '', { min: 0, placeholder: 'auto', needs: NEEDS.insertSizeColor }),
    ],
  },
  {
    level: 'advanced',
    tab: 'Splice junctions',
    needs: NEEDS.junctions,
    settings: [
      number('minJunctionReads', 'Minimum reads per junction', 1, { min: 1 }),
      choice('junctionCount', 'Count', 'totalReadCount', JUNCTION_COUNTS),
      choice('junctionArcs', 'Arc height', 'random', JUNCTION_HEIGHTS),
      number('junctionColorThreshold', 'Blue above (reads)', 5, { min: 0 }),
    ],
  },
  {
    level: 'advanced',
    tab: 'Base modifications',
    needs: NEEDS.reads,
    settings: [
      text('modification', 'Modification code', '', { placeholder: 'all', note: 'm, h or a to show only one kind', needs: NEEDS.modificationColor }),
      number('baseModificationThreshold', 'Base modification threshold', 0, { min: 0, max: 1, note: 'Likelihood from 0 to 1', needs: NEEDS.modificationColor }),
    ],
  },
  {
    level: 'advanced',
    tab: 'Highlight reads',
    needs: NEEDS.reads,
    settings: [
      text('highlight', 'Read names'),
      color('highlightColor', 'Highlight color', '#00ff00', { visible: s => s.highlight }),
    ],
  },
  {
    level: 'advanced',
    tab: 'Heights',
    settings: [
      number('readsHeight', 'Read track (px)', '', { min: 10, resettable: true, placeholder: 'auto' }),
      number('coverageTrackHeight', 'Coverage (px)', 50, { min: 10, resettable: true, needs: NEEDS.coverage }),
      number('junctionHeight', 'Splice junctions (px)', 100, { min: 10, resettable: true, needs: NEEDS.junctions }),
    ],
  },
  {
    level: 'advanced',
    tab: 'Heights',
    trackTypes: ['genes'],
    settings: [
      number('geneHeight', 'Gene annotation (px)', '', { min: 10, resettable: true, placeholder: 'auto', needs: NEEDS.genes }),
    ],
  },
  {
    level: 'advanced',
    tab: 'Heights',
    trackTypes: ['variant'],
    settings: [
      number('variantTrackHeight', 'Variant track (px)', '', { min: 10, resettable: true, placeholder: 'auto', option: 'height' }),
      number('variantHeight', 'Variant row (px)', 10, { min: 1, option: 'expandedVariantHeight', visible: s => s.variantRows !== 'SQUISHED' }),
      number('variantSquishedHeight', 'Variant row (px)', 2, { min: 1, option: 'squishedVariantHeight', visible: s => s.variantRows === 'SQUISHED' }),
      number('genotypeHeight', 'Genotype row (px)', 10, { min: 1, option: 'expandedCallHeight', needs: NEEDS.genotypes, visible: s => s.variantRows !== 'SQUISHED' }),
      number('genotypeSquishedHeight', 'Genotype row (px)', 1, { min: 1, option: 'squishedCallHeight', needs: NEEDS.genotypes, visible: s => s.variantRows === 'SQUISHED' }),
    ],
  },
  {
    level: 'advanced',
    tab: 'Heights',
    trackTypes: ['annotation'],
    settings: [
      number('featureTrackHeight', 'Feature track (px)', '', { min: 10, resettable: true, placeholder: 'auto', option: 'height' }),
      number('featureExpandedHeight', 'Feature row (px)', 30, { min: 15, option: 'expandedRowHeight', visible: s => s.featureRows === 'EXPANDED' }),
      number('featureSquishedHeight', 'Feature row (px)', 15, { min: 5, option: 'squishedRowHeight', visible: s => s.featureRows === 'SQUISHED' }),
    ],
  },
  {
    level: 'advanced',
    tab: 'Heights',
    trackTypes: ['wig'],
    settings: [
      number('signalTrackHeight', 'Signal track (px)', '', { min: 10, resettable: true, placeholder: 'auto', option: 'height' }),
    ],
  },
  {
    level: 'advanced',
    tab: 'Heights',
    trackTypes: ['interact', 'interaction'],
    settings: [
      number('interactionTrackHeight', 'Interaction track (px)', '', { min: 10, resettable: true, placeholder: 'auto', option: 'height' }),
    ],
  },
  {
    level: 'advanced',
    tab: 'Heights',
    trackTypes: ['seg', 'mut'],
    settings: [
      number('segmentTrackHeight', 'Segment track (px)', '', { min: 10, resettable: true, placeholder: 'auto', option: 'height' }),
      number('segmentExpandedHeight', 'Segment row (px)', 13, { min: 1, option: 'expandedRowHeight', visible: s => s.segmentRows === 'EXPANDED' }),
      number('segmentSquishedHeight', 'Segment row (px)', 2, { min: 1, option: 'squishedRowHeight', visible: s => s.segmentRows === 'SQUISHED' }),
    ],
  },
  {
    level: 'advanced',
    tab: 'Heights',
    trackTypes: ['gwas'],
    settings: [
      number('gwasTrackHeight', 'GWAS track (px)', '', { min: 10, resettable: true, placeholder: 'auto', option: 'height' }),
    ],
  },
  {
    level: 'advanced',
    tab: 'Axis and scale',
    needs: NEEDS.coverage,
    settings: [
      number('max', 'Coverage maximum', '', { min: 1, placeholder: 'auto' }),
      number('min', 'Coverage minimum', '', { min: 0, placeholder: '0', visible: s => s.max !== '' }),
      check('sameCoverageScale', 'Same coverage axis for all files', false, { visible: s => s.max === '' }),
    ],
  },
  {
    level: 'advanced',
    tab: 'Axis and scale',
    trackTypes: ['wig'],
    settings: [
      number('signalMax', 'Signal maximum', '', { placeholder: 'auto', option: 'max' }),
      number('signalMin', 'Signal minimum', '', { placeholder: '0', option: 'min', visible: s => s.signalMax !== '' }),
      check('sameSignalScale', 'Same signal axis for all files', false, { option: 'sameScale', visible: s => s.signalMax === '' }),
      check('signalLogScale', 'Signal on a log scale', false, { option: 'logScale' }),
      check('flipAxis', 'Flip the signal axis', false, { option: 'flipAxis' }),
    ],
  },
  {
    level: 'advanced',
    tab: 'Axis and scale',
    trackTypes: ['gwas'],
    settings: [
      number('gwasMax', 'GWAS maximum', '', { placeholder: 'auto', option: 'max' }),
      number('gwasMin', 'GWAS minimum', '', { placeholder: '0', option: 'min', visible: s => s.gwasMax !== '' }),
    ],
  },
  {
    level: 'advanced',
    tab: 'Lines and shading',
    trackTypes: ['annotation'],
    settings: [
      check('featureUseScore', 'Shade features by score', false, { option: 'useScore' }),
    ],
  },
  {
    level: 'advanced',
    tab: 'Lines and shading',
    trackTypes: ['wig'],
    settings: [
      number('lineWidth', 'Signal line width (px)', 2, { min: 1, option: 'lineWidth', visible: s => s.graphType === 'line' }),
    ],
  },
  {
    level: 'advanced',
    tab: 'Lines and shading',
    trackTypes: ['interact', 'interaction'],
    settings: [
      check('showBlocks', 'Show interaction blocks', true, { option: 'showBlocks' }),
      number('thickness', 'Arc line width (px)', 1, { min: 1, option: 'thickness' }),
      number('arcAlpha', 'Arc opacity (0 to 1)', 0.02, { min: 0, option: 'alpha', note: 'Nested arcs: only those wider than the view' }),
      check('arcUseScore', 'Shade arcs by score', false, { option: 'useScore' }),
    ],
  },
  {
    level: 'advanced',
    tab: 'Colors',
    settings: [
      color('color', 'Reads', '#b9b9b9', { needs: [NEEDS.reads, NEEDS.plainColor] }),
      color('coverageColor', 'Coverage', '#969696', { needs: NEEDS.coverage }),
      number('alleleFreqThreshold', 'Coverage allele-fraction threshold', 0.2, { min: 0, max: 1, needs: NEEDS.coverage }),
      color('posStrandColor', 'Reads, forward strand', '#e69696', { needs: [NEEDS.reads, NEEDS.strandColor] }),
      color('negStrandColor', 'Reads, reverse strand', '#9696e6', { needs: [NEEDS.reads, NEEDS.strandColor] }),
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
    level: 'advanced',
    tab: 'Colors',
    trackTypes: ['genes'],
    settings: [
      check('geneStrandColors', 'Color genes by strand', false, { needs: NEEDS.genes }),
      color('geneColor', 'Genes', '#000096', { needs: NEEDS.genes }),
      color('geneReverseColor', 'Genes, reverse strand', '#960000', { needs: NEEDS.genes, visible: s => s.geneStrandColors }),
    ],
  },
  {
    level: 'advanced',
    tab: 'Colors',
    trackTypes: ['variant'],
    settings: [
      color('variantColor', 'Variants', '#000096', { option: 'color', needs: NEEDS.variantColor }),
      color('variantRefColor', 'Reference (AF)', '#0000dc', { option: 'refColor', needs: NEEDS.alleleFrequency }),
      color('variantAltColor', 'Alternate (AF)', '#ff0000', { option: 'altColor', needs: NEEDS.alleleFrequency }),
      color('homrefColor', 'Homozygous reference', '#c8c8c8', { option: 'homrefColor', needs: NEEDS.genotypes }),
      color('hetvarColor', 'Heterozygous', '#220cfd', { option: 'hetvarColor', needs: NEEDS.genotypes }),
      color('homvarColor', 'Homozygous variant', '#11f8fe', { option: 'homvarColor', needs: NEEDS.genotypes }),
      color('noCallColor', 'No call', '#e1e1e1', { option: 'noCallColor', needs: NEEDS.genotypes }),
    ],
  },
  {
    level: 'advanced',
    tab: 'Colors',
    trackTypes: ['annotation'],
    settings: [
      color('featureColor', 'Features', '#000096', { option: 'color', needs: NEEDS.featureColor }),
      color('featureReverseColor', 'Features, reverse strand', '#000096', { option: 'altColor', needs: NEEDS.featureColor }),
    ],
  },
  {
    level: 'advanced',
    tab: 'Colors',
    trackTypes: ['wig'],
    settings: [
      color('signalColor', 'Signal, positive values', '#969696', { option: 'color', needs: NEEDS.signalColor }),
      color('signalNegativeColor', 'Signal, negative values', '#969696', { option: 'altColor', needs: NEEDS.signalColor }),
    ],
  },
  {
    level: 'advanced',
    tab: 'Colors',
    trackTypes: ['interact', 'interaction'],
    settings: [
      color('interactionColor', 'Interaction arcs', '#b41989', { option: 'color' }),
    ],
  },
  {
    level: 'advanced',
    tab: 'Page elements',
    settings: [
      check('showRuler', 'Show ruler', true),
      check('showSequence', 'Show reference sequence', true),
      check('showIdeogram', 'Show ideogram (hg38)', true),
      check('showCytobandNames', 'Show band names', false, { needs: NEEDS.ideogram }),
      check('showTrackLabels', 'Show track names', true),
      check('showCaption', 'Show caption in saved images', true),
      check('showAlleleCounts', 'Add allele counts of SNVs to the caption', true, { needs: NEEDS.caption, note: 'For the SNVs of a loaded VCF file' }),
      number('imageWidth', 'Width of saved images (mm)', '', { min: 60, resettable: true, placeholder: 'as on screen', note: 'Nature: 89 for one column, 183 for two' }),
      check('showCursorLine', 'Show line under the mouse', true),
      number('window', 'Position window (bp)', 200, { min: 20, needs: NEEDS.typedPosition }),
    ],
  },
]

export const LEVELS = [
  { level: 'basic', title: 'Basic options' },
  { level: 'advanced', title: 'Advanced options' },
]

const allSettings = SETTING_GROUPS.flatMap(group => group.settings)

const TRACK_GROUPS = SETTING_GROUPS.filter(({ trackTypes }) => trackTypes)
const TRACK_SETTINGS = TRACK_GROUPS.flatMap(({ settings }) => settings.map(({ key }) => key))
const NOT_ABOUT_READS = new Set(['readsHeight', 'showCaption', 'showAlleleCounts', 'imageWidth', ...TRACK_SETTINGS])

export const onlyReadSettings = settings => Object.fromEntries(Object.entries(settings).filter(([key]) => !NOT_ABOUT_READS.has(key)))

export function changedTrackOptions(type, settings) {
  const options = TRACK_GROUPS.filter(({ trackTypes }) => trackTypes.includes(type)).flatMap(({ settings: own }) => own)
  return Object.fromEntries(options
    .filter(({ key, value }) => settings[key] !== value)
    .map(({ key, option }) => [option, settings[key]]))
}

export function valueName(key, value) {
  const { type, choices } = allSettings.find(setting => setting.key === key)
  if (type === 'checkbox') return value ? 'on' : 'off'
  return choices?.[value] ?? (value === '' ? 'empty' : String(value))
}

export const choicesOf = key => allSettings.find(setting => setting.key === key).choices

export const DEFAULTS = Object.fromEntries(allSettings.map(({ key, value }) => [key, value]))

const HANDLED_BY_APP = new Set([
  'window', 'visibilityWindow', 'displayMode', 'mapq', 'hideDuplicates', 'hideFailed', 'hideSecondary', 'hideSupplementary',
  'readGroup', 'samtoolsOptions', 'sort', 'sortTag', 'reverseSort', 'colorBy', 'colorTag', 'groupBy', 'groupTag',
  'highlight', 'showTrackLabels', 'showRuler', 'showSequence', 'showIdeogram',
  'showCenterGuide', 'showCursorLine', 'showCaption', 'showCytobandNames',
  'showJunctions', 'minJunctionReads', 'junctionCount', 'junctionArcs', 'junctionColorThreshold', 'junctionHeight',
  'modification', 'sameCoverageScale', ...NOT_ABOUT_READS,
])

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

export const shownModification = ({ colorBy, modification }) => (isBaseModification({ colorBy }) && !/^all$/i.test(modification) ? modification : '')

function colorMode(settings) {
  const { colorBy, colorTag } = settings
  const modification = shownModification(settings)
  if (modification) return `${colorBy}:${modification}`
  return tagOr(colorBy, colorTag) ?? 'none'
}

function groupMode(settings, { chr, sortPos }) {
  const { groupBy, groupTag, viewAsPairs } = settings
  if (viewAsPairs && splitsPairs(settings)) return
  if (['base', 'insertion'].includes(groupBy)) return `${groupBy}:${chr}:${sortPos}`
  return tagOr(groupBy, groupTag)
}

export function groupLabel({ groupBy, groupTag }, group) {
  const tag = { phase: 'HP', tag: groupTag }[groupBy]
  if (tag) return group ? `${tag} ${group}` : `no ${tag}`
  if (group && groupBy === 'base') return group === 'GAP' ? 'gap' : `base ${group}`
  if (group && ['strand', 'firstOfPairStrand'].includes(groupBy)) return `${group} strand`
  return group
}

export function junctionSettings({ minJunctionReads, junctionCount, junctionArcs, junctionColorThreshold, junctionHeight }) {
  const counted = junctionCount === 'totalReadCount' ? 'numReads' : 'numUniqueReads'
  return {
    [junctionCount === 'totalReadCount' ? 'minTotalReads' : 'minUniquelyMappedReads']: minJunctionReads,
    labelWith: junctionCount,
    thicknessBasedOn: counted,
    colorBy: counted,
    bounceHeightBasedOn: junctionArcs,
    colorByNumReadsThreshold: junctionColorThreshold,
    height: junctionHeight,
  }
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
