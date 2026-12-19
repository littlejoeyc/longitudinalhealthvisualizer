# Prepare a clinical document on your device

Use this route in **v0.2.0-preview.2** if the practice supplied a structured document. A text-only visit summary or scanned file needs manual review. The converter reads selected structured entries. Compare its output with the original before accepting it, especially if a result appears only in a narrative.

## Try the local converter

Use the [intake instructions](intake.md) and start with an invented example. The following command illustrates a single approved file. Run it from the matching source directory in a fully local environment. Keep the input and output in a separate, private directory. Use neutral paths and labels since a command can remain in shell history.

```sh
python3 -B scripts/prepare.py --document ../private-copy/export.xml --issuer local-a --document-id report-a --out ../private-copy/review.json
```

The output is **unencrypted**. Keep it out of online services, the source tree and public demos. Use a stable issuer label for a single issuing system. Keep a private index linking each report label to its original document. Do not reuse labels to force a match.

In the matching offline viewer choose **Start a record** → **Package** → **Review package**. For an update, first open the latest verified encrypted record and choose **Add data**. Check the chart, source, dates, units, status, encounter links and warnings against the original. Resolve differences before **Apply reviewed package**. Save, lock and reopen a new encrypted copy. Check where the original and the intermediate file remain.

## What this reader recognizes

| Source | Supported material | Items to check separately |
| --- | --- | --- |
| [CDA and US C-CDA](https://hl7.org/cda/us/ccda/) | UTF-8 HL7 v3 ClinicalDocument with one chart owner, document identifier and structured results, vital signs or encounters. Sections use LOINC 30954-2, 8716-3 or 46240-8 respectively. | Narrative tables, other sections, attachments, unrecognized relationships and incomplete or planned activities. |
| XDM ZIP | XML members containing supported CDA documents. Matching source identifiers and equivalent content count once. Mixed identities or conflicting copies stop conversion. | Check the archive inventory privately. This reader skips other formats and does not interpret the metadata index or validate the XDM profile. |
| [HL7 v2 ORU](https://www.hl7.eu/HL7v2x/v251/std251/ch07.html) | One UTF-8 ORU R01 message with conventional delimiters, one PID, optional PV1, OBR orders and final or corrected OBX results. | Other segments, repetitions, escaped fields, alternate delimiters and unsupported value types require review. Read NTE comments in the original. |

CDA observations must be completed events, directly in a supported results or vital signs entry or in one organizer. An explicit encounter component can also contain them. Planned observations and undocumented associations stay out. The converter marks a result as a laboratory measurement only in the results section with an explicit specimen label. Review that classification against the source. Other measurements remain available. Encounter dates alone create no result links. For ORU, one PV1 before the orders supplies visit context. An OBX time takes precedence over the OBR collection time. Only an explicit LAB service marks an ORU result as a laboratory measurement. Check the sender’s conventions.

Numeric entries require a reported unit. A simple interval must use that unit. A qualified measurement retains its comparison sign. A coded or qualitative observation keeps the reported text and has no numeric point. A source that explicitly marks a value unknown remains missing. Review unsupported observations in the original before deciding what to enter manually.

A date without a time stays a date. A local time with seconds or a zoned minute cannot be represented exactly in the standard result time field. The reader keeps the original timestamp in a comment and leaves that field blank. Verify collection times separately from document issue dates. The document date is not evidence of when the family first saw a result.

## Identity, updates and limits

- Use one issuer, source type and patient identifier with its assigning authority per record. The reader derives a stable private alias from these fields. Treat the alias as sensitive. Check record ownership even if aliases match. A change to the issuing system or source type may require independent reconciliation.
- CDA result identities use the supplied identifier where available. Without one, an observation receives a document-local position and a warning. Check reordered documents and overlapping exports manually. ORU uses OBX-21 or a combination of the order identifier, test system, code and sub-ID. Ambiguous repeated order results stop conversion.
- The viewer still enforces its own identity, value, size and date checks. An unsupported result, a conflicting revision or two observations that the viewer cannot distinguish can stop a package. Distinct stable identifiers can preserve two draws with identical visible details. Check both against their original documents. Keep both originals and resolve the discrepancy privately. Never invent a collection time or alter a source identifier to bypass a conflict.
- Use one input of at most 24 MiB. Individual XML or ORU documents are limited to 12 MiB. The ZIP reader limits the archive to 512 members and 48 MiB expanded. It reads XML into memory without extracting files. DTDs, entity declarations, encrypted archives, unsafe paths and unsupported compression are refused. The reader does not open external links or execute embedded instructions.

These are scoped readers for review. They do not establish standards conformance or completeness. Ask the practice for another export or enter verified items manually when the file falls outside these limits.
