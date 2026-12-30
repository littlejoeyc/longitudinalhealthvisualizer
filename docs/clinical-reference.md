# Find a clinical result

Use the blank offline viewer on a laptop or desktop. After importing your EHR files, choose **Record review → Clinical findings and offline dictionaries**.

1. Choose a **Domain** or **Record type**. For a genetic result, choose **Molecular genetics**. If available, choose a molecular attribute such as **Clinical significance**. Reset other filters to **All** if you see no matches.
2. Search for a reported name, code, source or answer and choose **Filter findings**. The viewer checks supported identifiers automatically after import and unlock. **Search reference names too** repeats the dictionary search. A matching reference can describe a possible association. Check whether the original report actually mentions it.
3. Sort by date, source, name, result, code, gene or attribute. Results sort as text. Use **Trends** for numerical comparisons. Expand a finding to see selected fields and matching references, then choose **Open source entry**. This opens the imported entry. Keep the source report for details the viewer omitted.
4. To check an unfamiliar name, choose a dictionary, enter an exact identifier or term and choose **Look up**. Try **Gene** with HGNC:3236 or **Terminology** with PT. An abbreviation can have many expansions. A lookup never edits your chart.

Keep the original file and a verified private backup. A newer reference snapshot can change browsing suggestions. It cannot restore omitted fields. The saved viewer includes the dictionaries and encrypted imported data, so each copy takes space. Check automatic backups and synced folders.

## Check coverage before searching

Check the import summary first. A report can contain a conclusion, individual result links and a separate attachment. A title or link alone gives the viewer no text to search. Keep the original reports. Review any unsupported attachments or references missing from the selection. A missing search result does not tell you whether your provider recorded a finding.

Use **Find related passages** to read the surrounding words in a document. A mention may refer to a relative, a past problem or a possibility that was ruled out. A search match never adds a diagnosis, medication or measurement to a chart.

## How to read the results

- **Kidney function and genetics.** A filtration estimate and a molecular test can both arrive as EGFR. LOINC 98979-8 identifies an estimate by a particular formula. LOINC 55764-5 identifies a deletion test. HGNC:3236 identifies the gene. The abbreviation alone cannot distinguish them. A compatible unit can support provisional browsing. A code conflict needs review.
- **Genetics.** The viewer can show a gene, a result and a reported interpretation separately. It groups related components within one source observation. An HGNC or NCBI gene identifier can lead to gene names, ClinGen associations and selected CPIC references. Even a matching medication only establishes a code overlap. Check source status and dates. This viewer cannot interpret raw sequencing, infer inheritance or tell you which dose to take. It has no complete variant database.
- **Providers.** The NPPES snapshot shows reported taxonomy codes, primary flags, available dates and organizational relationships for matching NPIs. Names and visit roles come from the export. An NPI cannot verify credentials or current employment. To see additional specialty names for this session, open **Optional specialty names** and select an authorized original [NUCC 26.1 CSV](https://www.nucc.org/index.php/code-sets-mainmenu-41/provider-taxonomy-mainmenu-40/csv-mainmenu-57). The file stays local. Its exact edition is checked. The file is optional.
- **Procedures and encounters.** Check status, date, location and explicit encounter references. Timing alone cannot link two entries. ICD-10-PCS supports seven procedure dimensions for current codes. HCPCS support is a selection of Level II codes. Other identifiers stay as reported.
- **Devices.** Check the identifier issuer, model, lot and event report. A catalog listing cannot prove implantation, recall status or safe MRI use. Check current instructions with the care team.
- **Immunizations.** An administration, an evaluation and a recommendation are separate events. Check status before counting doses. Vaccine groups and product names give context. The viewer does not determine whether a vaccination is due.
- **Social history.** Answers can concern another person or an earlier period. A declined answer is distinct from a negative answer. Open the original questionnaire to check meaning. Selected social and molecular results are excluded from automatic visit-brief suggestions. Review explicit selections before sharing anything. A full export can include sensitive information.
- **Units and anatomy.** Use the exact unit spelling, including case. UCUM lookup covers individual base units, named units and prefixes. A dictionary match never converts a result. Only separately reviewed [scale rules](dimensions.md) rescale a display copy. An anatomy relationship alone cannot establish a diagnosis, a specimen site or the side of the body.

## Technical scope

The direct **EHR files** route reads selected FHIR R4 fields and has a separate [MyChart XML reader](documents.md#browser-coverage). The optional Python adapter covers a smaller resource set. Use the browser for extended events. The browser keeps an event identity separate from its concept and its typed answer. It retains code versions and recognized translations on supported observations. Two competing LOINC identifiers stop the import. One LOINC with translations keeps the other reported codes as evidence. The embedded dictionaries represent fixed editions. They cannot resolve every historical version.

Source-scoped observation and note identities link encrypted evidence to its live revision. The viewer computes searchable rows and typed views in memory. A new revision can retire earlier supporting fields. History keeps supported original entries, but it is not a complete archive of the source documents or genetic reinterpretations. Keep original exports. Large selections can exceed memory, per-field or evidence limits. Unsupported content can be omitted. Check notices and compare counts against the original portals.

For source editions and reuse restrictions see [third-party notices](../THIRD_PARTY_NOTICES.md). Public reference generators are separate from the offline browser. The build pins the packed index. To rebuild the index, stage the listed public files outside the checkout, run scripts/provider_index.py with the NPPES ZIP and output provider, and scripts/device_index.py with the XML ZIP and output devices. Run scripts/clinical_index.py with the reference directory, the gene directory and the target resources/clinical.json. Review source changes, licensing, counts and the new digest before updating the build pin. No person needs these scripts to use the HTML.
