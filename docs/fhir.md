# Preparing a FHIR R4 file locally

The viewer has two routes. Use the [FHIR tab](imports.md) for its small observation subset. Use the optional converter below for panels, result identifiers, corrections, encounters and source notes. The converter is an offline reader for selected fields, not a complete FHIR validator. It never contacts a portal or opens links, embedded content or attachments.

## Before starting

Confirm the chart, issuing organization, export dates and permission to process that file on this device. A matching local ID cannot establish ownership across organizations. Keep all input and output outside the software directory, hosted agents and cloud export folders. Both JSON files are **unencrypted**. Keep original reports for verification. Guide a family through the steps verbally if processing is hosted or uncertain.

From the matching source kit with Python 3.9 or later, use one new output path per run. These names are fictional examples. Run this only on a device approved for local processing.

```sh
python3 -B scripts/prepare.py --fhir ../practice/collection.json \
  --issuer https://example.invalid/fhir --document-id Practice-A \
  --out ../practice/review.json
```

- Choose a stable issuer for one assigning system. For HTTPS REST references use the exact service base, including any path before the resource type. Leave off the trailing slash, query and credentials. The address is a label only.
- Keep the same issuer and document label when repeating a conversion of that report. Use short private report labels without names or paths. Never change a patient reference to merge charts. Separate different issuing systems.
- In the offline viewer, start a separate record or open its latest verified encrypted copy. Choose the local package option, inspect the warnings, result details, links and revisions, then decide what to apply. A fresh package can contain new information about earlier dates. Check earlier records for withdrawals and missing reports manually.
- Save an encrypted copy, lock and reopen. Verify the count, a repeated draw, a documented visit and any correction. Retain the prior verified copy. Follow the [privacy guide](privacy.md) for handling temporary files and backups.

## Coverage

The adapter accepts one UTF-8 JSON file up to 16 MiB. Use a single supported resource or a collection, document or searchset [Bundle](https://hl7.org/fhir/R4/bundle.html). Each imported clinical resource needs a stable ID and a subject referring to the same Patient. IDs may also come from matching absolute REST fullUrl values. In-file UUID references need an entry with a resource ID. Search pages are never followed. Check every page separately.

| Source | What reaches the local record |
|---|---|
| [Observation](https://hl7.org/fhir/R4/observation.html) | Final, amended and corrected values, individual components with their panel name, quantity qualifiers, original units, one coding, method, performer, available specimen and accession, reference limits, interpretation, annotations, version and source location. Date-only values stay date-only. Times require seconds and an offset. Issued time stays separate. |
| Qualitative and absent results | Text, Boolean and coded answers keep their supplied meaning in the qualitative field and note. The numeric slot remains empty. An explicit absence carries its stated reason and no qualitative value. |
| [Encounter](https://hl7.org/fhir/R4/encounter.html) | In-progress, on-leave and finished visits with an explicit start. The source type, available end and explicit episode reference remain separate. Only a resolved encounter reference links an observation or note. A shared day creates no link. |
| [DiagnosticReport](https://hl7.org/fhir/R4/diagnosticreport.html) and DocumentReference | Report summaries, conclusion or description, supplied times and report pointers when supported. A referenced number is read only from its Observation. Documents and attachments need separate review. |
| MedicationRequest, MedicationAdministration and [MedicationStatement](https://hl7.org/fhir/R4/medicationstatement.html) | Dated source summaries where available. An order does not establish administration. Confirm the complete original instructions, schedule, use and any subsequent changes separately. |
| Condition | A sourced entry with supplied labels and statuses. Verify the context in the original. No diagnosis is inferred. |

Source summaries keep the supplied status in the note text so that words such as “cancelled,” “not-done” and “preliminary” survive a selected visit brief. A condition explicitly coded as entered in error is skipped with a warning. Check earlier imports for withdrawals. No entry is automatically removed.

A supplied performer reference must identify an organization. The source label includes that reference, and coded methods and specimen types retain their coding beside the displayed label. This helps separate records that happen to use the same wording. Review those labels before sharing a brief. An individual specimen ID is never substituted for a missing type. A referenced specimen needs a type or a supplied display.

Only an explicit standard laboratory category counts as a confirmed lab. Local labels stay local. Coded units require the UCUM system and code. The reader keeps the original unit label and code separately and never converts units. Complex intervals remain in the original report. A changed component ID or coding may need manual reconciliation. A reordered component can change its locator and trigger review.

## When conversion stops

Check the patient and issuer first, then inspect the original export locally. The reader rejects inconsistent references, repeated IDs, ambiguous coding or panel identities, modifier extensions, contained resources, incomplete dates, unsupported value types and excessive precision. It does not accept a transaction or full version history. Use only a bounded export you can verify. Review unsupported content separately, including summaries, preliminary results, conditional ranges and local mapping rules. Never remove clinical context to make an import pass. A successful conversion does not confirm that every entry was captured.

For a local implementation check, run `python3 -B tests/test_fhir.py` and `node tests/roundtrip.cjs` from the source root. Both use only invented data and require Node.js 20 or later.
