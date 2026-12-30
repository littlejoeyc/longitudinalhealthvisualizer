# Review your imported record

Version 1 · v1.0.0-rc.4

Download the blank HTML file. The ordinary workflow runs in your desktop browser without Python, a project ZIP, an AI subscription or a separate database. Your dashboard does not send medical codes to a website. Keep every copy and password private.

Choose **[Clinical findings and offline dictionaries](clinical-reference.md)** in Record review to inspect coded findings, questionnaires and the differences between an absent, qualitative or numeric result.

## After an import

1. In **Confirm source charts**, expand **Import and enrichment report**. Check who the records belong to. Compare dates, providers and record types against the original. Review **Source notices and possible omissions**. Cancel if the person or source is uncertain.
2. Choose **Import records**. Save and verify as prompted. If you choose **Verify and lock**, open the new file and unlock it. In **Record review**, check **Source coverage** and **Notices and omissions**. Missing months, unreadable reports and records the provider never exported may be invisible to the software.
3. In **Your vocabulary**, select **Original label only**. The most frequent terms appear first. Expand a term to see the entries behind it. A new name can reflect a local label, a new test or a different medication. Check the original before applying a label.
4. Select **Check medication histories** for possible differences in names, statuses and directions within a group. Compare the actual entries. Prescriptions, reported use and recorded administrations are different events. Ask a pharmacist or the source about uncertainty. The viewer cannot determine current use, dosing safety or drug interactions.
5. **Clinical contacts** lists explicit links from the file. Search by name, role or institution. Open an event to check the source. A report's specialty group does not establish who treated someone. Unlinked practitioners and records with incompatible references cannot supply those connections.
6. Under **Documents**, search for a phrase. **Find related passages** checks whole terms from a vocabulary entry and shows passages for review. Read the original wording, especially dates, denials and family history. No mention creates a diagnosis or prescription.

The report retains up to 100 accepted import summaries. For XML, **Record review** shows the incoming counts by category. Check [how to read the counts](imports.md#read-the-xml-review) and any retained conflicts. Measurement and medication disputes belong in **History**. Other conflicting clinical entries appear under **Retained conflict details**. An earlier saved entry may still appear, so verify the original before relying on it. Repeated disputes may point to an older review. The viewer preserves summaries containing new conflict evidence. It stops if all 100 contain protected evidence or a receipt exceeds its capacity.

Technical CDA counts include overlapping notices and repeated entries across documents. They can exceed the number of distinct measurements. FHIR counts describe resources received, including unsupported types. One panel can yield many results. Processing counts can include repeats and updates. Current coverage counts describe surviving entries. Date-only saves can repeat the counts for the checked selection. A source range is the span of observed entries. It cannot establish continuous coverage.

## Unfamiliar words

An accepted medication or condition can appear without a dictionary match. The viewer preserves the original wording, available codes and status. It groups exact recognized codes for navigation. Without one, it groups matching local terms within the source. Different strengths, spellings, ingredients or brand names can appear separately. Uncoded medication records with identical names may refer to different products. No grouping changes the clinical observations.

Select **Add search label** to record your own wording and the evidence you checked. Check the save status afterward. The label travels inside the encrypted record. It also applies to matching future entries. **Remove search label** clears it. This search aid is separate from numerical calculations and [session-only unit and label mappings](localmap.md).

## Optional dictionary lookup

The viewer includes 82,013 English code and name pairs derived from the December 7, 2026 NLM RxNorm Current Prescribable Content release. This fixed subset may be incomplete or outdated. It needs browser gzip decompression. A missing or ambiguous code stays under its reported name. The viewer never assigns a drug or diagnosis code based on spelling.

### Conditions and findings

Open **Record review → Conditions**. Search for a name, code, synonym or broader category. Choose **Conditions to check** for missing or uncertain verification, different names for a code, ambiguous codes, unmatched entries and incomplete categories. Read the original entry. A provider may have ruled out a condition. A recorded date can differ from onset. Clinical status and diagnostic certainty are separate.

For supported FHIR Condition entries, the viewer looks up one explicit coding. Multiple codings stay together for review. It never assigns a disease from a lab result, a finding or a name. Earlier saved records may lack structured status. Check the original report.

- US ICD-10-CM uses http://hl7.org/fhir/sid/icd-10-cm with or without the decimal. FY 2027 includes 74,879 complete codes plus categories. Check older records against the edition in effect on the service date.
- HPO uses HP: identifiers with http://human-phenotype-ontology.org or http://purl.obolibrary.org/obo/hp.owl. Orphanet uses numeric or ORPHA: identifiers with http://www.orpha.net or http://www.orpha.net/ORDO.
- MedGen supports selected concept IDs and numeric IDs under https://www.ncbi.nlm.nih.gov/medgen or its HTTP spelling. Mondo uses MONDO: identifiers with http://purl.obolibrary.org/obo/mondo.owl. These are viewer conventions. Cross-references are navigation aids.
- SNOMED CT uses http://snomed.info/sct. To review names, select an authorized, extracted English RF2 Description Snapshot text file under 256 MiB in **Look up codes offline**. Only unique active fully specified names are proposed. Check concept status separately. Keep licensed content private.

See [sources and dates](../THIRD_PARTY_NOTICES.md#condition-references). The index needs browser gzip support. Without it, consult the source text.

### Optional dictionaries

For additional names, use a trusted official release matching your records. Choose a generic public download without searching for anyone's private codes.

- For US diagnoses, get the appropriate **ICD-10-CM Code Descriptions in Tabular Order** ZIP from [CMS](https://www.cms.gov/medicare/coding-billing/icd-10-codes). Other ICD variants and SNOMED CT use different identifiers.
- For US medicines, get the **Current Prescribable Content** ZIP from [NLM](https://www.nlm.nih.gov/research/umls/rxnorm/docs/rxnormfiles.html).

In **Record review**, choose **Look up codes offline**. Select the ZIP and enter the source and release date. If necessary, extract it and choose only the full icd10cm_codes_YYYY.txt or RXNCONSO.RRF file. The viewer reads the file locally and proposes exact matches for current entries. Check the proposed names against the report and the edition. Existing names stay in place. You may remove an old label and repeat the lookup after checking its replacement. A later import with new codes may require another lookup. The optional dictionary itself stays out of the saved dashboard.

## Scope

- For MyChart XML see [browser coverage](documents.md#browser-coverage). The source must use supported fields. Structured medication, condition and participant evidence uses the same file's explicit references. A conflicting evidence record for the same identity and revision is withheld. Keep originals for verification.
- Document bodies require one inline UTF-8 text/plain attachment up to 64 KiB and a total of 8 MiB per FHIR file. The viewer never follows URLs. PDFs, HTML and unsupported attachments remain outside the text index. Extracted text is displayed literally and encrypted on save.
- The saved review supports up to 150,000 evidence entries, 20 participant links per event and 20,000 search labels, subject to overall memory and record limits. Zip vocabulary inputs are limited to 256 MiB with a selected member up to 160 MiB. The browser needs additional working memory. See [import limits](imports.md).
- CSV and basic FHIR imports provide results only. Legacy dashboards retain what they stored. Reimport an original structured export to add supported evidence missing from earlier versions. Keep a verified backup first. Earlier viewers may not recognize Version 1 records.
- The local classifier handles supported lab terms. An optional [offline helper](local-agent.md) can prepare additional document formats or use a separately configured model. The HTML does not run a general-purpose language model or connect to one.

## Verify with invented data

Run the independent expected-count checks with Node 24 from the source root using the project test environment.

~~~sh
node tests/enrich.cjs
node qa/family.cjs
node --expose-gc --max-old-space-size=2600 qa/stress.cjs dom 20000
~~~

The fixture contains known and unknown medication codes, a second namespace with the same number, a condition without a code, explicit clinician links, plain text, an HTML attachment and an unsupported resource. Replays, updates, conflicts, private labels and encrypted recovery are checked separately.

## Find a laboratory result

Open **Trends**. Search for the original name, LOINC code, component, related word or a panel name. Choose a LOINC class, system or method in the group menu. Open a result and expand **Laboratory reference**. In **Record review → Your vocabulary**, use **LOINC matches** or **Labs to check** to review coverage. Counts refer to terms, not blood draws. Search suggestions and specialty groups are navigation aids.

The viewer uses LOINC 2.83 when the report supplies both a recognized system and an exact code. In CSV, use the source's system and code together, such as `http://loinc.org|2823-3`, only when the report identifies that system. Local identifiers, bare numbers, unsupported codes and uncoded tests keep their original context. A recognized code does not verify the provider's coding. Check for disagreements even if no alert appears. Some obvious specimen conflicts and non-active terms display a notice and stay out of reference-based trend filters.

The reference preserves example units, specimen or system, time, measurement property, scale, method, status, short and long names, and related search terms where available. Units are examples. No conversion or missing range is supplied. **Listed in** shows possible direct panels. **Also in larger panels** follows nested reference panels. The source report alone establishes actual panel membership. The same name or code does not cause results from different series to merge.

## Review medications

After importing structured FHIR records, open **Record review → Your vocabulary → Medications**. Search for a drug, ingredient, code or class. Expand the entry and **Medication details**. Compare the product, strength and form to the source. Each order, statement or administration remains a separate event. The strength printed for a product does not tell you how much someone used.

The viewer matches one RxNorm code or a supported FDA NDC. It checks an NDC against the FDA directory and the RxNorm package association. It accepts listed hyphenated product and package numbers and unambiguous 11-digit package numbers. It never guesses where zeros belong in an unformatted 10-digit number. Exact spelling can suggest a name for an uncoded record. An unfamiliar spelling, conflicting code, missing code or multiple codes can prevent classification. Check the original even when a match appears.

Product ATC subgroups come from NLM ATCPROD. Ingredient rows can show therapeutic class (TC), established pharmacologic class (EPC), mechanism of action (MoA) and physiologic effect (PE). Authorities identify the source of each relationship. These are reference categories. They do not establish the person's diagnosis, treatment purpose, response or safety. A combination product has multiple components. A pack lists linked members separately. Some entries have no class. Historical names identify a past edition, never a substitute product.

**Check a local label** accepts a separate, trusted [openFDA drug label](https://open.fda.gov/apis/drug/label/) JSON response up to 8 MB. Use an existing local file. Never send private information or records to a lookup service. The viewer requires a single matching label with one RxNorm product and matching FDA product codes. Verify the label set, product, manufacturer and effective date. Review the current full label with a pharmacist. The viewer displays supported text sections only. Tables, other sections, products and updates can be missing. The file is neither authenticated nor saved. No automatic contraindication, interaction or patient-specific screening takes place.

## Rebuild the medication index

A normal build uses the pinned compressed index. To reproduce the index, use a separate public-data directory and run `python3 -B scripts/rx_index.py DIRECTORY` in a disposable checkout. The compiler performs no networking. Record the edition and review the resulting counts, rights and digest before changing a pin.

1. Use the December 7, 2026 Current Prescribable Content ZIP as rx.zip. From the January 2, 2024, January 6, 2025, January 5, October 5 and November 2, 2026 editions extract each rrf/RXNCONSO.RRF to MMDDYYYY.rrf. Earlier names are sampled, not a complete history.
2. Supply Core_MEDRT_XML.zip and drug-ndc-0001-of-0001.json.zip for the editions in the third-party notices.
3. From the NLM RxClass REST service save version/ATCPROD.json as atc/ver and allClasses.json?classTypes=ATC1-4 as atcall. For each of the 94 level-two groups save classMembers.json?classId=CODE&relaSource=ATCPROD as atc/CODE. These service responses change over time. Use public classes only. Never generate requests from personal records.
4. Compare against the reference totals. Of 20,265 specific clinical or branded products, 19,485 have an ATC subgroup, 15,224 an EPC, 18,485 a mechanism, 18,313 a physiologic effect and 18,177 a therapeutic class. A product counts if at least one component has a relevant class. This measures coverage, not correctness or individual suitability.
