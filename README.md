# igv-snapshot-wasm

[![Build](https://github.com/maurya-anand/igv-snapshot-wasm/actions/workflows/deploy.yml/badge.svg)](https://github.com/maurya-anand/igv-snapshot-wasm/actions/workflows/deploy.yml)
[![DOI](https://img.shields.io/badge/DOI-10.5281%2Fzenodo.25863943-blue)](https://doi.org/10.5281/zenodo.25863943)
[![bio.tools](https://img.shields.io/badge/bio.tools-igv--snapshot--wasm-blue)](https://bio.tools/igv-snapshot-wasm)

Open the app: <https://anandmaurya.com/igv-snapshot-wasm/>

A web app to generate IGV screenshots in batch. It is powered by WebAssembly, so you can use IGV and samtools without installing anything. The WebAssembly tools come from [biowasm](https://biowasm.com).

The app accepts `BAM`, `CRAM`, `VCF`, `BED`, `GFF`, `GTF`, `bigWig` and other formats supported by igv.js. It uses the hg38 reference genome and RefSeq annotation from UCSC by default. You can also provide your own reference genome (`FASTA`) and annotation.

> [!NOTE]
> All files are processed locally in the browser. They are not uploaded to a remote server.

## Batch export

The app takes a BED file as input and generates one snapshot for each region.

1. Click "Add files" and select the BAM or CRAM files, along with any other tracks to include in the snapshots.
2. Under "Snapshot intervals", open a BED file or paste the regions. The fourth column is used as the name of the snapshot.

   ```text
   chr13 32340200 32340400 sample1_BRCA2
   chr17 43045600 43045800 sample1_BRCA1
   ```

3. Click on a region to preview it and adjust the settings if required. A region that was dragged or zoomed is saved as shown and marked as "moved". Click on it again to return to the region in the BED file.
4. Click "Save all as ZIP" to download the snapshots of all the regions in `PNG`, `SVG` and `PDF` formats. To download only the current region, click "Save this image" and select the format.

## Customization

The snapshots can be customized before exporting. Select "All images" to apply a setting to all the snapshots, or "This image" to apply it only to the current one. The available options include:

- filter reads by mapping quality, read group or the read filters of `samtools view`, such as `-d HP:1`
- sort, color and group reads by strand, haplotype, base or any other tag
- show soft clips, all bases, insertion sizes, base modifications or read pairs
- change the colors, heights and scale of the coverage, variant, annotation and signal tracks
- show splice junctions for RNA-seq data
- drag the tracks into a different order
- rename the tracks, and set the width of the saved image in millimeters to fit a journal column

The caption under each saved image lists the reads that were filtered out, with the samtools options in brackets, and anything else that is hidden in the picture. By default, unmapped reads, reads that failed quality checks and duplicates are left out (`-F 1540`), as in IGV. Turn off "Show caption in saved images" under "Page elements" to save the images without it. Warnings, such as reads aligned to a different reference, are always printed.

> [!NOTE]
> As in IGV, the coverage track shows a position in color only if at least 20% of its bases, weighted by quality, differ from the reference. The value can be changed under "Colors".

Click "Load example data" to try the app with long and short reads, a family trio or RNA-seq data.

## Components

- [igv.js](https://github.com/igvteam/igv.js)
- [Aioli](https://github.com/biowasm/aioli)
  - [samtools](https://www.htslib.org)
  - [bgzip and tabix](https://www.htslib.org)
- [jsPDF](https://github.com/parallax/jsPDF) and [svg2pdf.js](https://github.com/yWorks/svg2pdf.js)

## Citation

If you use this app in your work, please cite it as follows:

> bio.tools ID: [biotools:igv-snapshot-wasm](https://bio.tools/igv-snapshot-wasm)
>
> Anand Maurya. (2027). maurya-anand/igv-snapshot-wasm. Zenodo. [https://doi.org/10.5281/zenodo.25863943](https://doi.org/10.5281/zenodo.25863943)

## References

- Aboukhalil R. biowasm: bioinformatics tools compiled to WebAssembly. 2018. [github.com/biowasm/biowasm](https://github.com/biowasm/biowasm)
- Aboukhalil R. Aioli: a library for running genomics command-line tools in the browser using WebAssembly. Version 3.2.5. [github.com/biowasm/aioli](https://github.com/biowasm/aioli)
- Robinson JT, Thorvaldsdottir H, Turner D, Mesirov JP. igv.js: an embeddable JavaScript implementation of the Integrative Genomics Viewer (IGV). *Bioinformatics*. 2023;39(1):btac830. [doi:10.1093/bioinformatics/btac830](https://doi.org/10.1093/bioinformatics/btac830)
- Danecek P, Bonfield JK, Liddle J, et al. Twelve years of SAMtools and BCFtools. *GigaScience*. 2021;10(2):giab008. [doi:10.1093/gigascience/giab008](https://doi.org/10.1093/gigascience/giab008)
- Bonfield JK, Marshall J, Danecek P, et al. HTSlib: C library for reading/writing high-throughput sequencing data. *GigaScience*. 2021;10(2):giab007. [doi:10.1093/gigascience/giab007](https://doi.org/10.1093/gigascience/giab007) (bgzip and tabix)
- Casper J, Speir ML, Raney BJ, et al. The UCSC Genome Browser database: 2026 update. *Nucleic Acids Research*. 2026;54(D1):D1331-D1335. [doi:10.1093/nar/gkaf1250](https://doi.org/10.1093/nar/gkaf1250) (hg38 sequence and annotation files)
- Goldfarb T, Kodali VK, Pujar S, et al. NCBI RefSeq: reference sequence standards through 25 years of curation and annotation. *Nucleic Acids Research*. 2025;53(D1):D243-D257. [doi:10.1093/nar/gkae1038](https://doi.org/10.1093/nar/gkae1038) (gene annotation)
- Zook JM, Catoe D, McDaniel J, et al. Extensive sequencing of seven human genomes to characterize benchmark reference materials. *Scientific Data*. 2016;3:160025. [doi:10.1038/sdata.2016.25](https://doi.org/10.1038/sdata.2016.25) (example short reads, HG002, HG003 and HG004)
- National Institute of Standards and Technology, PacBio. PacBio HiFi (Revio) sequencing of the GIAB Ashkenazi Jewish Son (HG002) NIST Reference Material. 2023. [Genome in a Bottle FTP site](https://ftp-trace.ncbi.nlm.nih.gov/ReferenceSamples/giab/data/AshkenazimTrio/HG002_NA24385_son/PacBio_HiFi-Revio_20231031/) (example long reads, HG002)
- Wagner J, Olson ND, Harris L, et al. Benchmarking challenging small variants with linked and long reads. *Cell Genomics*. 2022;2(5):100128. [doi:10.1016/j.xgen.2022.100128](https://doi.org/10.1016/j.xgen.2022.100128) (example variants, HG002, HG003 and HG004)
- National Institute of Standards and Technology, Google. Illumina mRNA sequencing of the GIAB Ashkenazi Jewish Son (HG002) and Mother (HG004). 2022. [Genome in a Bottle FTP site](https://ftp-trace.ncbi.nlm.nih.gov/ReferenceSamples/giab/data_RNAseq/AshkenazimTrio/) (example RNA-seq reads)
- Hansen NF, Dwarshuis N, Ji HJ, et al. A complete diploid human genome benchmark for personalized genomics. *Cell*. 2026;189(16):4857-4875.e31. [doi:10.1016/j.cell.2026.06.016](https://doi.org/10.1016/j.cell.2026.06.016) (example KRT77 deletion, HG002)
