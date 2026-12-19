# Bring results, visits and notes into one record

**v0.2.0-preview.2 · Local intake packages**

Use a package when you have more than a results table, or when a corrected report might change a collection time, test label or source. The offline viewer can keep the original visit descriptions, source references and earlier versions together. The [basic CSV and FHIR imports](imports.md) remain available for simpler files.

**The intermediate JSON file is unencrypted.** It can contain identifiers, test values, comments and medication history. Keep it with the private originals, outside the software and gallery directories, in a location you control. Review backup and sync settings. Never send the file or its contents to a hosted assistant, public website, repository or issue tracker. The HTML viewer and the encrypted `.lhv` record are separate files.

## Try the whole update with fiction first

The complete preview kit already includes both files in `practice-json/`. Skip the commands and use those copies. For a source-only build, run the following commands from the source directory with Python 3.9 or later. These commands prepare the same fictional inputs in the parent directory. Choose fresh paths.

```sh
python3 -B scripts/prepare.py --demo gut --before-correction --out ../gut-before.json
python3 -B scripts/prepare.py --demo gut --out ../gut-after.json
```

1. Open the matching offline viewer in a full browser. Choose **Start a record** → **Package**, select `gut-before.json` and choose **Review package**. Check the alias, issuer, warnings and sample entries. Apply the reviewed package.
2. The fictional record has 2,652 results, including non-lab observations. Two readings are missing in this first file. The July 2023 hemoglobin is unresolved and the old number remains in the result comment and amended report. The numeric field stays blank until you accept the correction. Its 227 clinical entries include 130 visits. Open a visit and follow a linked result back to the source.
3. Choose **Save encrypted file**, enter a disposable practice passphrase and verify the download. Lock the viewer and reopen that file.
4. Choose **Add data** → **Package** and review `gut-after.json`. Compare the two versions of the one changed result. Select the incoming version and apply. Open **History** → **View prior result** for the archived comment. One missing reading remains. See the [worked example](gut-case.md). The current result count stays at 2,652.
5. Save a separate encrypted copy. Reopen it. Offer the same package again to see unchanged entries. Offering the earlier package again should identify the superseded version and skip it.

For the mobility and cardiac examples, open the supplied `move.json` and `heart.json` packages or use `--demo move` or `--demo heart` with new output paths. Lock and start a separate record for each. These are reconstructions from existing fictional tables. A source export may lack comparable links or have uncertain values.

## Prepare an approved export locally

A hosted assistant may explain the steps using invented labels. Only the person or an approved, entirely local helper should process a private file. Confirm the person, chart, dates and permission first. Prepare one source system and one person per input package. Record which reports were unavailable. After separately verifying more than one provider for the same person, follow [Combining verified sources](multi-source.md) to start a separate combined record.

Use one command per input. Replace the example names with approved paths outside the software tree. Use a fresh output path each time. Avoid names, personal identifiers and clinical details in shell arguments and filenames. Shell history can retain arguments.

```sh
python3 -B scripts/prepare.py --fhir ../private/export.json --issuer example-system --document-id batch-a --out ../private/intake-a.json
python3 -B scripts/prepare.py --document ../private/report.xml --issuer example-system --document-id report-b --out ../private/intake-b.json
```

- **[FHIR](fhir.md).** This adapter handles selected R4 resource types and supported bundles. If the export uses absolute REST URLs, supply the matching HTTPS server base as the issuer. Keep the issuer consistent across updates. The converter does not contact that server.
- **[Structured documents](documents.md).** The document adapter handles supported CDA XML, XDM archives and HL7 v2 ORU messages. It extracts selected structured entries. Review the source narrative separately, including tests with no matching structured record. Count a result shown in both places only once.
- **Identity.** Use the original identifier and assigning system. An alias can itself be identifying. Different adapters may produce different aliases for the same person. Never edit an identifier to force a match. Reconcile uncertain records separately. The [multi-source workflow](multi-source.md) requires an explicit private roster. It never guesses who owns an export.
- **Review.** Conversion can omit unsupported material or stop for ambiguity. Review warnings, count reconciliation, a busy day, an original and a correction, dates, units, source links and any missing reports. Resolve conflicts individually. Retain the latest verified file and the old viewer until the updated file reopens correctly.

The converter reads a single file per invocation and refuses to overwrite an output. A successful conversion does not guarantee the package meets every viewer constraint. The viewer rechecks each entry. If it rejects a source, preserve it, compare it privately with the supported fields, and use a note for uncertain information.

## Format for an approved local adapter

Use UTF-8 JSON. Every top-level key below is required. Use empty arrays for sections without entries. Supply at least one result or clinical note. Unknown fields, repeated JSON properties, excessive nesting and unsupported values stop import. This is a minimal fictional package.

```json
{
  "format": "lhv-intake-1",
  "patient": "Patient/Illustration",
  "issuer": "fictional-clinic",
  "results": [{
    "row": {
      "patient": "Patient/Illustration",
      "date": "2024-03-12",
      "time": "10:15",
      "test": "Example measure",
      "value": "2.4",
      "unit": "u",
      "source": "Example center",
      "status": "final"
    },
    "meta": {
      "id": "reading-a",
      "lab": true,
      "document": "report-1",
      "locator": "entry 1",
      "visitId": "visit-a",
      "revision": "1"
    }
  }],
  "notes": [{
    "id": "visit-a",
    "revision": "1",
    "date": "2024-03-12",
    "kind": "Visit",
    "encounterKind": "Other",
    "text": "Recorded measurement at a fictional visit."
  }],
  "encounters": [{
    "id": "visit-a",
    "kind": "Teaching visit",
    "start": "2024-03-12T10:00",
    "end": "2024-03-12T11:00"
  }],
  "warnings": []
}
```

| Field | Meaning and rules |
| --- | --- |
| `patient` | An exact local alias up to 80 characters. Each result must carry this alias. `Patient/Demo` is reserved. |
| `issuer` | Stable source namespace. The viewer accepts up to 256 characters. The supplied converters accept up to 160. A different issuer is blocked after the first package. |
| `results[].row` | The [15 supported CSV fields](imports.md#csv), as strings. Include `patient`, `date`, `test` and `source`. A numeric reading needs `value` and `unit`. Specify `status` explicitly. Preserve qualifiers, local collection date, time precision and offset. |
| `results[].meta.id` | Required stable source identifier, up to 256 characters. It must distinguish individual components and draws and persist across revisions. Exclude correctable values or labels from a stable ID. |
| `results[].meta.lab` | Required JSON boolean. Only mark a lab result true when the source supports that classification. |
| `document`, `locator`, `accession`, `revision` | Optional metadata strings, each up to 512 characters. Keep report origin and location separate from row identity. |
| `method`, `system`, `unitCode` | Optional metadata strings, each up to 512 characters. Preserve documented method, code system and unit code. No automatic coding is implied. |
| `qualitative` | Optional original text, up to 512 characters. Use an empty row value, numeric status `missing` and a nonempty note describing the qualitative result. This preserves the finding without inventing a number. |
| `issued` | Optional report date or timestamp. Keep it separate from collection time. |
| `visitId` | Optional documented reference to a visit or episode note. A nearby date alone cannot establish the relationship. |
| `notes[]` | Each entry requires `id`, `revision`, `date`, `kind` and `text`. IDs and revisions use 1–80 ASCII letters, digits, dots, underscores, colons or hyphens. Text may contain up to 4,000 characters. Include only supported optional fields below. |
| `encounters[]` | Each item requires a matching dated visit or episode note in this package and the same `id`. Optional fields are source `kind` (160 characters), `start`, `end` and `episodeId` (256 characters). Preserve a source label such as “Teaching visit” even if the broad type is Other. |
| `warnings[]` | Up to 1,000 distinct messages of up to 1,000 characters. Record limitations in general terms. Keep original reports for review. |

The optional note fields are `source`, `author`, `specialty`, `status`, `topic`, `visitId`, `through`, `encounterKind` and `review`. Use `Visit` or `Episode` for an encounter. Broad types are Clinic, Therapy, Urgent, Emergency, Admission, Surgery, Follow-up, Telehealth, Planned admission and Other. For a multiday visit, set `through` to the final documented date. Start and end dates must match the visit dates. Keep a date-only source date-only. Timestamps may include minute precision, seconds, a fractional second and an offset. An undocumented end time remains unknown.

Medication reviews require a Medication entry and may cite one documented source. Each `review` object requires all of the following strings, with an empty string for optional content. See [the record validator](../src/vault.js) for exact constraints.

| Fields | Requirement |
| --- | --- |
| `name`, `group` | Up to 120 characters each. Provide a name. |
| `state`, `priority` | One of active, unclear, inactive or historical. Priority is first, next or later for review. |
| `decision`, `monitoring`, `followUp`, `question`, `teenQuestion` | Up to 600 characters each. Distinguish an order, an administration and reported use. |
| `evidenceId`, `evidenceRevision`, `reviewedRevision` | Source entry, source version and checked review version respectively. Use the same identifier rules as notes. Leave unchecked comparisons open. |

Recheck current medication entries after a change to the record. The viewer clears the approval marker for active comparisons when applying a package. A selected qualitative result in a printable brief includes its explicitly labeled finding. Comments, source metadata and earlier result versions stay out of that brief.

## Reconciliation and limits

The viewer evaluates each package against the open record before applying anything. Its [source ledger](../src/ledger.js) tracks the issuer, stable result IDs, earlier result metadata, imported note IDs and earlier note versions inside the encrypted record.

| Preview state | Action |
| --- | --- |
| New | Verify the source and applicability before applying. |
| Duplicate | Skip the unchanged version. |
| Conflict | Compare both versions. Keep the saved entry or replace it and preserve the earlier version. This includes a correction that adds a collection time. |
| Older version | Skip an exact previous snapshot already in history. Never infer chronology from arbitrary revision labels. |

Two results with distinct source IDs can have the same patient, date, time, source, test, code, specimen and panel. The preview flags these for review. Verify they represent separate draws before applying. The viewer retains both sets of original fields, source references and visit links. A matching manual or basic CSV result has no source ID, so the viewer stops for reconciliation. Never invent distinguishing data. Identifiers scoped to one export may fail to recognize a corrected record in a second export. If earlier records are withdrawn, reconcile them separately. Omission alone never deletes a stored result.

Apply source corrections through an updated package. Separately authored notes and manual observations remain available. Recheck the visit link and saved focus after a correction because changed series can drop out of the saved selection. Use the new package route consistently for longitudinal follow-up. A legacy result imported by CSV does not acquire an external identity automatically.

Input packages are limited to 24 MiB. Individual adapters have additional limits. The encrypted payload must also fit after source metadata and history are added. Limits per record include 5,000 current results, 10,000 historical result versions, 1,000 current notes and 5,000 earlier imported notes. The existing `lhv-1` encryption envelope remains unchanged. New records can contain an optional version 1 ledger. Older viewers may reject these records. Always retain a verified backup and the matching viewer.
