# igv-snapshot-wasm

Batch IGV snapshots from local BAM files and a list of BED intervals, using igv.js with samtools compiled to WebAssembly.

The page takes one or more BAM or CRAM files and a list of intervals in BED format, and draws one IGV-style picture for each interval. You can look at any of them, change how it is drawn, and save one image or all of them in a ZIP file.

The app is built with [igv.js](https://github.com/igvteam/igv.js). It is not affiliated with the IGV team.

## Using it

The page opens empty, with the whole hg38 genome and its RefSeq Select annotation, as IGV does. Click a chromosome, or type a position or gene symbol, to go there. Type `All` to come back.

"Load example data" opens files from HG002, a public Genome in a Bottle sample, with short reads and long reads of the same person. It replaces the files that are open. Each of its five intervals shows something different:

| Interval | Shows |
|---|---|
| SNV in APOE | A variant in half of the reads, in two files, with the gene annotation and a variant track |
| Small deletion in BRCA2 | A deletion with its length printed on the reads |
| Large deletion in KRT77 | Read pairs colored by insert size, and long reads grouped by haplotype |
| Methylation in KCNQ1 | Base modifications on the two haplotypes |
| Mapping quality in NCF1 | A real variant, next to a false one that the mapping quality filter removes |

The example is removed as soon as you add your own files or intervals.

1. Under "Tracks", add everything you want to see: BAM, CRAM, VCF, BED, bigBed, GFF, GTF, bedGraph, WIG, bigWig, TDF, SEG, MAF, BEDPE, narrowPeak, GWAS and the other formats igv.js can open. Each file becomes one track, labeled with its file name, and the × next to it removes it.
   BAM and CRAM files must be sorted by position. Select the index (`.bai`, `.csi` or `.crai`) together with the file, or add it later with "choose index". Without one, samtools builds it in the browser, which means reading the whole file and is slow for large files.
   Select a `.tbi` or `.csi` index together with its VCF or BED file. A file without an index is read completely, so it should not be too large.
2. Under "Snapshot intervals", paste rows in BED format or open a BED file. Each row becomes one snapshot. A row has the chromosome, the start and the end, counted from 0 as in any BED file, and optionally a name, which is printed under the image:
   ```
   chr17	43045600	43045800
   chr13	32340200	32340400	my variant
   ```
   Columns can be separated by tabs or spaces. With spaces, everything after the third column is the name. The first 200 rows are used. Intervals over 100 kb are marked as failed, and intervals under 40 bp are shown with some space around them.
   A BED file added under "Tracks" is only drawn. Add it in both places if you want both.
3. Click an interval in the list to see it. The box at the top shows the region on screen and works like the one in IGV: type a position, a region, a chromosome or a gene symbol such as `BRCA1` and press Enter. It counts from 1. What you type there is not added to the list, so it can be saved as one image but is not in the ZIP file. Next and Previous go back to the list.
4. Tap a heading in the left panel to close or open that group. Change the settings for all images, or switch to "This image" to change only the one on screen. The list marks those as customized.
5. Save the image, or save all of them as a ZIP file. "Image format" under "View" switches between PNG and SVG. An SVG can be edited in a drawing program such as Inkscape. Each file is named after its BED row, for example `chr13_32340200_32340400_my_variant.png`. Characters that cause trouble in file names become `_`, and a second file with the same name gets `_2`. The coordinates printed under the image count from 1, like the ruler above it.

An interval that cannot be drawn is marked as failed in the list. If you save a ZIP file, the reasons are also written to `failed_intervals.txt`.

## Moving around

| To | Do this |
|---|---|
| Move along the chromosome | Drag the reads, or press the left and right arrow keys |
| Move one full screen | Home, End |
| Zoom | The slider at the top or the − and + buttons beside it, the `-` and `+` keys, pinch, or Ctrl and the mouse wheel |
| Zoom in on a point | Double-click (Shift and double-click zooms out) |
| Zoom in on a region | Drag across the ruler |
| Center on a point | Click the ruler |
| Go to the next or previous interval | F or B, also with Ctrl |
| See the details of a read | Click it |
| Sort, color or group the reads, or go to the mate | Right-click, or press and hold on a touch screen |
| Change the order of the tracks | Drag the gray bar at the right edge of a track up or down |
| Collapse, expand or squish the gene annotation, or switch between RefSeq Select and RefSeq Curated | Right-click the annotation track, or press and hold |

The right-click menu changes the same settings as the left panel, for all images or for this image, whichever is selected there.

## Reference genome

The default is hg38, read in small pieces from UCSC. UCSC can therefore see which regions you view. To avoid that, choose a FASTA file from your computer. It must be uncompressed. The `.fai` index is optional, but indexing a whole human genome in the browser has not been tested, so choose the `.fai` file as well if you have one.

A CRAM file can only be read with the FASTA file it was made with, so choose that file as the reference.

The gene annotation is NCBI RefSeq, downloaded from UCSC, and works with hg38 only. The track is labeled with the set it shows. RefSeq Select (2.5 MB) has one representative transcript for most protein-coding genes and is the default. RefSeq Curated (4.8 MB) has all curated transcripts (NM_, NR_ and YP_). You can switch under "Gene annotation". Gene symbols are looked up in RefSeq Select, then in RefSeq Curated, which is downloaded if needed. The symbol itself is not sent.

BAM, CRAM, VCF, FASTA and track files are opened in the browser and are not sent anywhere. A rule in `index.html` only lets the page contact its own site and UCSC. Without it, igv.js would send a variant to NCBI ClinVar when you click a changed base in a gene.

If a chromosome has a different length in the BAM file and in the reference, the page shows a warning and writes it under the saved image.

## Filters and read counts

samtools applies the read filters before igv.js draws anything. The "samtools options" field is passed to `samtools view`, so `-d HP:1` keeps the reads of haplotype 1. The filters are written under each saved image together with the number of reads that overlap the interval. The same filters are used for the picture and for the count. Unmapped reads are always left out.

A read that skips over the interval, for example across an intron, is included in the count.

## Development

```
npm install
npm run dev
```

The page is then at `http://localhost:5173/igv-snapshot-wasm/`. `npm run build` writes the site to `dist`.

| File | Purpose |
|---|---|
| `src/App.jsx` | The page and its state |
| `src/FilesPanel.jsx`, `src/IntervalsPanel.jsx`, `src/SettingsPanel.jsx` | The left side of the page |
| `src/FileControls.jsx` | The file button and the file name with its ×, used by the panels |
| `src/settings.js` | Every setting with its default, and how it is passed to samtools and igv.js |
| `src/positions.js` | Reads the BED intervals and what is typed in the position box |
| `src/genes.js` | Finds the coordinates of a gene |
| `src/samtools.js` | Runs samtools |
| `src/NavigationBar.jsx` | The position box and the zoom slider at the top |
| `src/ReadMenu.jsx`, `src/GeneMenu.jsx`, `src/PopupMenu.jsx` | The right-click menus for reads and genes, and the box they share |
| `src/gestures.js` | Right-click, long press, pinch, ruler clicks and dragging tracks |
| `src/locus.js` | Calculates the region after a zoom or move |
| `src/viewer.js` | Draws with igv.js and makes the PNG or SVG |
| `src/snapshot.js` | Makes one snapshot from start to finish |
| `src/example.js` | Loads the example data in `public/example` |
| `src/download.js` | File names and the ZIP file |

To add a setting, add one line to `SETTING_GROUPS` in `src/settings.js`. If its key is an igv.js track option, nothing else is needed.

Some choices in the code need an explanation:

- samtools runs in a web worker through [Aioli](https://github.com/biowasm/aioli). Snapshots are made one at a time because there is one samtools and one igv.js view.
- samtools cuts out a region three times as wide as the window, so you can drag the picture without waiting. Dragging further cuts a new region.
- A browser only gives a page the files you select, so an index next to the BAM cannot be found automatically. That is why it is built when it is missing. The build runs in its own web worker, so the rest of the page keeps working. If you choose the index file while it runs, the page stops waiting for it, but the worker continues in the background until it is done because Aioli has no way to stop a command.
- Reads are drawn for regions up to 100 kb. In a wider region, zoom in to see them.
- Genes are looked up in RefSeq Select first. RefSeq Curated is used for the rest, such as non-coding and mitochondrial genes. Some transcripts in Curated run into a neighboring gene, which would make BRCA1 too wide to show.
- Files get plain names such as `sample0.bam` inside the worker, so two files with the same name do not collide.
- The right-click menu of igv.js is replaced, because its BLAT command sends the sequence of a read to igv.org, and its split screen looks for the mate in the small region that was cut out and shows nothing.
- Zooming and moving set the region that should be shown, and the picture follows. This way fast key presses add up even while a picture is being drawn.
- igv.js replaces its canvas while it redraws, so touch events are followed on the element that was touched first.
- A saved image shows everything in the interval. A track that needs more room than it has on screen is made taller for the image, and put back afterwards.
- With several files, each track gets an equal share of the image height but at least 150 px, so the picture gets taller and scrolls when there are many. Up to three missing indexes are built at the same time.
- The gene annotation is added after the first picture, so the reads do not wait for the download. Saving waits for them.
- The track order applies to every image. The page moves the tracks itself instead of using the drag code of igv.js, which only works with a mouse and swaps two tracks back and forth when their heights differ.
- The annotation track is as high as its rows in the region on screen, up to 300 px. Type a height under "Gene annotation" to change that. Changing an annotation setting leaves the reads as they are, because samtools does not need to run again.
- The whole-genome view has no reads and cannot be saved as an image. Zooming in there opens the chromosome under the point you zoom in on. Clicks on the ruler and the empty ideogram are kept from igv.js there, because it works out a wrong position for them. igv.js needs the list of chromosome lengths for this view, which is read from UCSC.
- "reset" next to "Color by" goes back to coloring by orientation and insert size. This is what igv.js does by itself for paired reads, and reads without a mate stay gray.
- The igv.js settings `loadDefaultGenomes: false` and `search: false` stop it from contacting igv.org.
- igv.js fails when it sorts by base at a position where no read has a base, so that sort is skipped there.
- Reads are sorted by the base in the middle of the interval, so put the variant there. Right-click another base to sort by that one.
- The center line is not part of the igv.js SVG export, so it is added to the image separately.

## Licenses

This project uses the MIT license. The compiled tools in `public/biowasm` come from [biowasm](https://biowasm.com), and their licenses are stored next to them. The example data comes from [Genome in a Bottle](https://www.nist.gov/programs-projects/genome-bottle), which publishes it for anyone to use: small regions of the 60x Illumina reads, the PacBio HiFi Revio reads and the benchmark variants (v4.2.1, and v5.0q for the deletion in KRT77) of HG002 on GRCh38. Some PacBio tags that the app does not use were removed to make the file smaller. igv.js, Aioli and fflate use the MIT license, and the Nunito Sans font uses the SIL Open Font License.
