# Reproduce the V17 enrichment build

V17 is the development branch for the 1.0.0-rc.4 viewer. The branch includes four compiled reference files, six Python compilers and the code that creates a wide table from imported observations. There are two ways to reproduce the build. Both run locally with public reference data and fictional examples.

| Goal | What you need | Start here |
| --- | --- | --- |
| Recreate the blank HTML template and run the tests | A checkout of this branch | [Use the supplied indexes](#use-the-supplied-indexes) |
| Recreate the four indexes from the original downloads | The checkout plus the matching 141 files from 30 sources | [Collect the inputs](#collect-the-inputs) |

Use a 64-bit Python 3.13 environment and Node.js 24 or later. All the commands below run from the repository root. The compilers and core tests use the standard libraries. Use an isolated checkout without personal health records or a local package directory. Keep the working files on local storage. The viewer never needs a network connection to enrich records.

## Use the supplied indexes

On a machine with Git and the required runtimes, check out the branch. If you already have the matching checkout, skip these two commands.

```sh
git clone --config core.autocrlf=false --branch V17 --single-branch https://github.com/littlejoeyc/longitudinalhealthvisualizer.git
cd longitudinalhealthvisualizer
```

Use a new directory for the output of each build.

```sh
python3 -B scripts/rebuild_enrichment.py --check-bundled
python3 -B scripts/build.py ../lhv-viewer
python3 -B scripts/verify.py --require-gallery
```

Open `../lhv-viewer/LongitudinalHealthVisualizer-v1.0.0-rc.4.html` in a desktop browser. The folder also contains a guide, practice gallery and `SHA256SUMS.txt`. The verifier reproduces the fictional tables, builds the viewer twice and compares the blank viewer with the copy under [offline](../offline). The gallery uses a smaller set of capabilities. Use the blank viewer for full reference lookups.

## Collect the inputs

The [input manifest](../resources/enrichment-inputs.json) records each filename, source, edition, download URL or publisher page, preparation instructions, byte length and SHA-256. The file paths start at an external directory called `../lhv-inputs` in these examples. Use that same root for all three download guides. The [source notices](../THIRD_PARTY_NOTICES.md) cover attribution and restrictions. Check the applicable terms before obtaining or redistributing a source.

| Download guide | Sources | Staged files |
| --- | --- | ---: |
| [Laboratory tests](download-labs-conditions-medicines.md#laboratory-tests-and-panels) | LOINC | 3 |
| [Conditions and findings](download-labs-conditions-medicines.md#conditions-and-findings) | ICD-10-CM, Human Phenotype Ontology, Orphanet, NCBI MedGen, Mondo | 6 |
| [Medicines](download-labs-conditions-medicines.md#medication-names-classes-and-packages) and [drug classes](download-labs-conditions-medicines.md#rxclass-atcprod) | RxNorm, RxClass ATCPROD, MED-RT, FDA NDC Directory | 104 |
| [Providers, devices, procedures, vaccines, screening and units](download-clinical.md) | CMS NPPES, CMS Place of Service, FDA GUDID, openFDA, CDC Immunizations, HL7 Gravity Project, ICD-10-PCS, AHRQ CCSR, AHRQ Procedure Classes Refined, CMS HCPCS Level II, CMS RBCS, UCUM | 17 |
| [Genes, names and anatomy](download-genes-and-terms.md) | HGNC, NCBI Gene, ClinGen, CPIC, NLM MeSH, NLM SPECIALIST Lexicon, MedlinePlus, Uberon | 11 |

The 141 files occupy 2,762,668,524 bytes before compilation. Allow room for an additional working copy, intermediate tables, the output and any archives used to extract single members. The provider and device stages can use several gigabytes of memory. Run them sequentially. The staging folder contains `labs/`, `dx/`, `atc/`, `refs/` and `genbench/`. The medication archives, five extracted historical RRF members and `atcall` sit at its top level.

**Reproducibility limit.** Some publishers replace the file at a stable URL, regenerate a timestamp or retire older releases. The manifest identifies the exact bytes used here. A new download can differ even when the filenames match. Save lawful copies of matching inputs outside Git. If an edition is unavailable, use the included indexes to reproduce the viewer. For a later release, review new sources, licenses, field changes, counts and tests together before updating the expected digests.

## Rebuild from the original files

Finish all downloads first. The steps below run offline. They never query a publisher with a term from a patient record.

```sh
python3 -B scripts/rebuild_enrichment.py --check-inputs ../lhv-inputs
python3 -B scripts/rebuild_enrichment.py --inputs ../lhv-inputs --output ../lhv-rebuilt
```

The first command identifies missing or changed files by name. The second copies the listed files to temporary storage, checks those copies again and runs each compiler in a separate Python process. Its output directory must be new, outside the checkout and separate from the inputs. It writes only the four verified results there. It leaves the input directory and the tracked indexes unchanged.

| Compiler | Inputs and output |
| --- | --- |
| [provider_index.py](../scripts/provider_index.py) | Builds registration blocks from `refs/npi.zip`. |
| [device_index.py](../scripts/device_index.py) | Builds device identifier blocks from `refs/udi.zip`. |
| [lab_index.py](../scripts/lab_index.py) | Reads the full and core LOINC tables and panel graph to generate `labs.b64`. |
| [condition_index.py](../scripts/condition_index.py) | Combines diagnoses, phenotype terms and cross-references in `conditions.b64`. |
| [rx_index.py](../scripts/rx_index.py) | Joins medication names, classes, package identifiers and historical terms in `rxnames.b64`. |
| [clinical_index.py](../scripts/clinical_index.py) | Combines the new provider and device blocks with procedures, clinical terms, anatomy, genes, units and selected LOINC categories in `clinical.json`. |

The [runner](../scripts/rebuild_enrichment.py) checks each output against the SHA-256 required by [build.py](../scripts/build.py). If all four pass, the rebuilt indexes and those in [resources](../resources) are identical. You can run the viewer build above without replacing any files. If all input hashes pass but a compressed output differs, record the Python and zlib versions and compare the decoded data before reviewing a change. The reference run used CPython 3.13.12 and zlib 1.2.12.

## Follow a result into the wide table

Generate one [fictional practice package](intake.md#try-the-whole-update-with-fiction-first) from the included tables. The read-only chart preview has no analysis export. Use the package below with the full blank viewer.

```sh
python3 -B scripts/prepare.py --demo gut --out ../lhv-practice-gut.json
```

1. In a fresh blank viewer, choose **Import medical records → EHR files**, open the practice JSON and confirm the fictional chart. Keep it separate from any personal dashboard. The [local Python agent](../scripts/agent.py) supports optional label preparation.
2. The viewer uses [enrich.js](../src/enrich.js) and [clinical.js](../src/clinical.js) to resolve reported terms against the embedded references. Keep the original source code, units and specimen when checking a match. A reference match alone cannot determine a diagnosis.
3. In the viewer choose **Changes → Export all results** and download the unencrypted analysis CSV. [insights.js](../src/insights.js) builds one row per current measurement with the available source details, visit context, classifications and computed comparisons. Data used only to browse the dictionaries do not automatically become CSV columns. For this practice package, expect 3,080 data rows and 159 columns including the fictional marker. The [field guide](enrichment.md) describes the export.
4. To test this process without a browser, run the following from the repository root. The tests use invented observations.

```sh
node tests/lab-reference.cjs
node tests/enrich.cjs
node tests/conditions.cjs
node tests/clinical.cjs
node tests/clinical-wide.cjs
node tests/insights.cjs
```

Use the [import guide](imports.md) when you need to re-import basic rows. The wide CSV is an analysis output and omits parts of the saved record.

Original instructions use CC0-1.0. Original software uses 0BSD. Source materials retain [their own terms](../THIRD_PARTY_NOTICES.md).
