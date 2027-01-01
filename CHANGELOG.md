# Changelog

All notable changes to this project will be documented in this file.

## [1.0.0] - 2027-01-01

### Initial release

`igv-snapshot-wasm` is a web app that makes IGV snapshots in batch from a BED file. It runs in the browser, and your files are not uploaded.

### Added

- **Batch export**: one PNG or SVG image per BED row, saved one at a time or as a ZIP file.
- **Tracks**: BAM, CRAM, VCF, BED, GFF, GTF, bigWig and other formats supported by igv.js.
- **Reference genome**: hg38 with RefSeq annotation by default, or your own FASTA file.
- **Customization**: read filters and display settings for all images or a single one.
