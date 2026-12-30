# Download gene, terminology and anatomy references

[Return to the rebuild guide](rebuild-enrichment.md) · [Input checksums](../resources/enrichment-inputs.json) · [Source credits](../THIRD_PARTY_NOTICES.md)

These eight sources supply eleven inputs to [clinical_index.py](../scripts/clinical_index.py). Create `genbench` and `refs` under the external input directory. Save the files at the relative paths below. Preserve bytes, headers, field order and line endings. The names without extensions are intentional.

**Exact replay depends on the archived bytes.** The original downloads were staged on December 19, 2026, Pacific time. Several publisher links serve the latest data each time. Check both size and SHA-256 against the manifest. If a file differs, retrieve a matching copy from an authorized archive or document a new edition and review the resulting changes. The counts at the end are a diagnostic aid. They cannot verify the input version.

## Genes and related references

| Publisher | Download and save | Check the file |
| --- | --- | --- |
| HUGO Gene Nomenclature Committee (HGNC) | [Complete set](https://storage.googleapis.com/public-download-files/hgnc/tsv/tsv/hgnc_complete_set.txt) → `genbench/hg` and [withdrawn symbols](https://storage.googleapis.com/public-download-files/hgnc/tsv/tsv/withdrawn.txt) → `genbench/wd` | Both are tab-separated text. Keep the headers. The complete set begins with `hgnc_id` and `symbol`. The withdrawn table includes merged and split identifiers. |
| NCBI Gene | [Human gene information](https://ftp.ncbi.nlm.nih.gov/gene/DATA/GENE_INFO/Mammalia/Homo_sapiens.gene_info.gz) → `genbench/nc.gz` | Leave this file compressed. The uncompressed header begins with `#tax_id`, `GeneID` and `Symbol`. |
| Clinical Genome Resource (ClinGen) | [Gene-Disease Validity Curations CSV](https://search.clinicalgenome.org/kb/gene-validity/download) → `genbench/cg` | The builder skips six rows, including the file creation date and the column names. Keep all six. The archived file carries the date 2026-12-20. |
| Clinical Pharmacogenetics Implementation Consortium (CPIC) | [Gene–drug pairs](https://api.cpicpgx.org/v1/pair) → `genbench/cp` | Request the complete JSON array via GET, without filters, sorting, pagination or reformatting. The source rows contain `genesymbol`, `drugid` and `guidelineid`. |

[HGNC downloads](https://www.genenames.org/download/) and [archive help](https://www.genenames.org/download/archive/) explain available editions. A monthly snapshot can differ from a mid-month export. Both the approved HGNC table and the NCBI file had records modified through December 18, 2026. That date describes the contents and does not uniquely identify either file. The [ClinGen downloads page](https://search.clinicalgenome.org/kb/downloads) generates the CSV on request. The [CPIC API](https://api.cpicpgx.org/) can change its data or row order.

The builder uses HGNC identifiers to select additional human NCBI records and excludes biological regions. It keeps ClinGen validity entries and active CPIC level A or B pairs with a linked guideline and the recommendation-use flag. These references support lookup only. They contain no individual genetic results or dose calculations.

## Medical terms and anatomy

| Publisher | Download and save | Check the file |
| --- | --- | --- |
| U.S. National Library of Medicine (NLM), MeSH 2027 | [English descriptor XML](https://nlmpubs.nlm.nih.gov/projects/mesh/MESH_FILES/xmlmesh/desc2027.xml) → `refs/meshfull` | Use the full descriptor file. A compressed copy must be unpacked once to XML. Its root is `DescriptorRecordSet` with language `eng`. |
| NLM SPECIALIST Lexicon 2027 | [LRABR](https://data.lhncbc.nlm.nih.gov/public/lsg/lexicon/2027/release/LEX_DOC/LRABR) → `refs/LRABR`, [LRSPL](https://data.lhncbc.nlm.nih.gov/public/lsg/lexicon/2027/release/LEX_DOC/LRSPL) → `refs/LRSPL`, [LRAGR](https://data.lhncbc.nlm.nih.gov/public/lsg/lexicon/2027/release/LEX_DOC/LRAGR) → `refs/LRAGR` | Select the three standard pipe-delimited text tables on the [2027 release page](https://lhncbc.nlm.nih.gov/LSG/Projects/lexicon/current/web/release/2027.html). Preserve trailing separators. |
| MedlinePlus, NLM | [Health Topic XML for December 19, 2026](https://medlineplus.gov/xml/mplus_topics_2026-12-19.xml) → `refs/mplus` | Use the full bilingual XML. The root is `health-topics` with 2,033 records. [MedlinePlus](https://medlineplus.gov/xml.html) lists only the six most recent files. The dated link may have expired. |
| Uberon contributors | [Human view, v2026-11-05](https://github.com/obophenotype/uberon/releases/download/v2026-11-05/human-view.obo) → `refs/uberon` | Choose the `human-view.obo` asset from the [dated release](https://github.com/obophenotype/uberon/releases/tag/v2026-11-05). Keep the OBO text unchanged. Its version header includes `2026-11-05`. |

The word index uses MeSH concept terms and English MedlinePlus topic names and aliases to filter the three Lexicon tables. Updating either XML file can therefore change the abbreviation, spelling and plural lists. The anatomy index filters the human view and selects names, exact synonyms, references and relationships.

## Verification counts

After running the main build, inspect the counts printed for these sections. They follow the order in the builder.

| Section | Expected output for this snapshot |
| --- | --- |
| `genes` | 45,633 approved HGNC records, 5,292 historical entries, 21,274 additional NCBI entries, 3,764 ClinGen curations and 108 CPIC pairs |
| `words` | 62,107 MeSH concepts, 1,017 English MedlinePlus topics, 116,367 abbreviation pairs, 16,508 spelling pairs and 41,276 plural pairs |
| `anatomy` | 13,192 Uberon entries |

NLM provided the MeSH, SPECIALIST, MedlinePlus and NCBI references. This snapshot uses **MeSH 2027**. The filtered data may be incomplete or outdated. NLM does not endorse this project. See the [MeSH terms](https://www.nlm.nih.gov/databases/download/terms_and_conditions_mesh.html). HGNC supplies its records under [CC0](https://www.genenames.org/about/license/). Gene–disease validity entries came from [ClinGen](https://www.clinicalgenome.org/docs/terms-of-use/) on December 19, 2026. See [CPIC licensing](https://www.clinpgx.org/page/cpicLicensing) for gene–drug pairs. The filtered human view is adapted from Uberon contributors under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Preserve the publisher notices with derivative outputs.
