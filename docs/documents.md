# Prepare a clinical document on your device

For **v1.0.0-rc.4**, start with the [MyChart folder and ZIP instructions](imports.md#import-a-mychart-download). The browser reads supported UTF-8 [CDA documents](https://hl7.org/cda/us/ccda/) and checks available [XDM metadata](https://profiles.ihe.net/ITI/TF/Volume2/ITI-32.html) locally. No separate program is required for this route.

## Browser coverage

The reader checks source identifiers and available birth dates. A missing or differently scoped identifier in the index may prevent a cross-check. Always verify the person yourself. Results and vitals need supported dated entries. An unsupported quantity may remain text only. Uncertain reference ranges stay off charts. A document issue date does not establish a correction. Conflicting readings with a shared identity are held for review. Separate identifiers can represent separate draws. Entries without a stable ID can repeat across documents.

Supported encounter, medication, problem, allergy, immunization, procedure and social history entries retain source context. An intent or statement does not establish that a person took a medicine. The viewer indexes supported narrative text separately, including some sections without structured support. A name in a narrative does not create a diagnosis, a genetic result or a measurement. Keep original files for formatting, attachments, unsupported sections and detailed interpretation. Clinical XML support is a subset and does not replace specialist review.

## What the XML reader can preserve

The viewer uses the clinical document header for the person and matches available index identifiers only under the same recognized assigning authority. Conflicting values under one authority stop the selection. An apparent match still requires a personal check. A different authority is an incomplete check.

An ambiguous panel ID does not establish a shared draw. Supported child measurements with their own evidence can still appear. A nested answer without an independent identity stays attached to its parent. The viewer preserves an explicit comparison sign and withholds ambiguous numerical limits. Plain range text may confirm structured endpoints when both numbers and any trailing unit agree exactly. A quantity with no reported unit stays text only. Explicitly missing values never become zeros.

Clinical source text can include supported reasons for visits, history passages, plans and care team references. A note about a planned appointment does not create a completed visit. The reader resolves only supported local text references and leaves unsafe or ambiguous content out. A coded molecular observation is classified using the available terminology. A matching word alone is insufficient.

See [the XML review](imports.md#read-the-xml-review) for counting rules. Technical labels and category totals reflect different stages of the reader.

## Optional local preparation

Use one route consistently. XML imported directly and XML prepared with the separate converter can use different result keys. Importing both copies may duplicate measurements. A fully local helper can prepare supported structured documents. A text-only summary or scan may need a new structured export. The reader can miss results found only in narrative text.

## Stop on an ORU deletion or wrong-result notice

If the converter reports **ORU deletion or wrong-result notice** or the batch status `review-withdrawal`, set aside the affected earlier results and summaries. If you cannot identify them confidently, set aside the affected chart. Consult the issuer privately for a definitive export and reconcile the affected records before using them again. The helper should verify a fresh record against that export. Keep previous files separate for history.

For a supported message, OBX-11 D (delete) or W (previously reported as wrong) produces a withdrawal notice. Back up the latest verified record before importing the whole prepared package. The viewer removes an exact match from the current list, calculations and brief selections. Earlier readings stay in **History**. If the matching ORU notice arrived first, an older reading imported later goes straight to **History**. The viewer blocks replay of the same source identity, including a later correction. Other supported results in the message are checked independently. Check the withdrawal, the number removed and the other results. Check the [save status](privacy.md#save-a-copy-you-can-reopen). AutoSave updates the connected dashboard. Earlier summaries and separate backups can still show withdrawn readings.

Matching requires the same chart, issuer and stable result identity described below. A change between order-based identity and OBX-21 can prevent matching. If a result you expected to disappear remains visible, stop using the affected chart. Have the issuer reconcile identifiers and provide a definitive export. Rebuild separately from that export if a replacement is necessary. A notice received before the original blocks a later import of that identity. It cannot identify manual copies or a result filed under another patient.

A message with both a withdrawal and a reading for the same identity, repeated notices for one identity, or an unsupported assignment stops conversion. Do not strip the notice or import just the other rows. The [FHIR withdrawal rules](fhir.md#corrections-and-withdrawals) apply separately.

## Try the local converter

Use the [local agent guide](local-agent.md) and [intake instructions](intake.md). First match the exact file and issuer privately to the original chart. The CDA chart identifier may be a computed alias. This example uses invented paths. Run the command from the matching source directory only in an approved local environment. Keep input and output outside the software. Use neutral labels since commands can remain in shell history.

```sh
python3 -B scripts/agent.py --document ../../private-copy/export.xml --issuer local-a --document-id report-a --out ../../private-copy/review.json
```

The agent produces a labeled handoff. `scripts/prepare.py` can produce an ordinary package with the same arguments. Both outputs are **unencrypted**. Keep them away from online services and public examples. The helper should use a stable issuer for each system and a private index of document labels.

Choose **Import medical records** → **EHR files** or open the latest verified encrypted record and choose **Add data** → **EHR files**. Select the prepared JSON and wait for the automatic check. At **Confirm source charts**, check each original chart and the open record. If they belong together, tick the box and choose **Import records**. The viewer handles source revisions and [unresolved results](intake.md#reconciliation-and-limits). If anything changed, follow the save prompt to [save and verify the new copy](privacy.md#save-a-copy-you-can-reopen).

## What this reader recognizes

| Source | Supported material | Items to check separately |
| --- | --- | --- |
| [CDA and US C-CDA](https://hl7.org/cda/us/ccda/) | UTF-8 HL7 v3 ClinicalDocument with one chart owner, document identifier and structured results, vital signs or encounters. Sections use LOINC 30954-2, 8716-3 or 46240-8 respectively. | Narrative tables, other sections, attachments, unrecognized relationships and incomplete or planned activities. |
| XDM ZIP | XML members containing supported CDA documents. Matching source identifiers and equivalent content count once. Mixed identities or conflicting copies stop conversion. | Check the archive inventory privately. This reader skips other formats and does not interpret the metadata index or validate the XDM profile. |
| [HL7 v2 ORU](https://www.hl7.eu/HL7v2x/v251/std251/ch07.html) | One UTF-8 ORU R01 message with conventional delimiters, one PID, optional PV1, OBR orders and final or corrected OBX results or scoped D/W withdrawals. | Other segments, repetitions, escaped fields, alternate delimiters and unsupported value types require review. Read NTE comments in the original. |

CDA observations must be completed events, directly in a supported results or vital signs entry or in one organizer. An explicit encounter component can also contain them. Planned observations and undocumented associations stay out. The converter marks a result as a laboratory measurement only in the results section with an explicit specimen label. Review that classification against the source. Other measurements remain available. Encounter dates alone create no result links. For ORU, one PV1 before the orders supplies visit context. The reader uses OBX-14 for observation time, falling back to OBR-7. If both differ it retains OBR-7 in the result comment and flags the discrepancy. Verify any collection time in the original. Only an explicit LAB service marks an ORU result as a laboratory measurement. Check the sender’s conventions.

Numeric entries require a reported unit. A simple interval must use that unit. A qualified measurement retains its comparison sign. A coded or qualitative observation keeps the reported text and has no numeric point. A source that explicitly marks a value unknown remains missing. Review unsupported observations in the original before deciding what to enter manually.

A date without a time stays a date. A local time with seconds or a zoned minute cannot be represented exactly in the standard result time field. The reader keeps the original timestamp in a comment and leaves that field blank. Verify collection times separately from document issue dates. The document date is not evidence of when the family first saw a result.

## Identity, updates and limits

For ORU, keep patient identifier types consistent. The reader supports an untyped identifier or MR. It declines other types and mixed identifier types for a single chart within one batch. An earlier saved file cannot establish the type, so a local helper should check the original exports before combining them. If copies within an XDM archive disagree on revision or issue details, obtain separate definitive exports. Do not remove identifying fields to force a merge.


- Use one issuer, source type and patient identifier with its assigning authority per document. The reader derives a stable private alias from these fields. Treat the alias as sensitive. Check record ownership even if aliases match. A change to the issuing system or source type may require independent reconciliation.
- CDA result identities use the supplied identifier where available. Without one, an observation receives a document-local position and a warning. A trusted local helper should check reordered documents and overlapping exports. ORU without an observation instance identifier uses the filler order identifier, test system, code and sub-ID. Ambiguous repeated order results stop conversion.
- OBR-3 is the filler order identifier. Check any accession number separately. Older dashboards may show this field as an accession. Upon reimport, changed provenance can trigger a hold. Confirm the original before relying on older results or rebuilding from definitive exports.
- Before HL7 v2.6, populated OBX-20 and OBX-21 stop conversion for review. From v2.6, the reader retains a supplied OBX-20 observation site and uses a populated OBX-21 as the observation instance identifier. Confirm the sender uses a stable, unique identifier across exports, particularly when switching profiles. See [v2.5.1 chapter 7](https://www.hl7.eu/HL7v2x/v251/std251/ch07.html) and [v2.8.1 sections 7.4.2.20–21](https://hl7.eu/HL7v2x/v281/std281/ch07.html).
- The viewer still enforces its own identity, value, size and date checks. Unsupported content and repeated IDs within one package can stop that package. Distinct stable identifiers can preserve two draws with identical visible details. Keep the originals. Request a definitive export if the source is unclear. Never invent a collection time or alter a source identifier to bypass a conflict.
- Use one input of at most 24 MiB. Individual XML or ORU documents are limited to 12 MiB. The ZIP reader limits the archive to 512 members and 48 MiB expanded. It reads XML into memory without extracting files. DTDs, entity declarations, encrypted archives, unsafe paths and unsupported compression are refused. The reader does not open external links or execute embedded instructions.

These are scoped readers for review. They do not establish standards conformance or completeness. Ask the practice for another export or enter verified items manually when the file falls outside these limits.
