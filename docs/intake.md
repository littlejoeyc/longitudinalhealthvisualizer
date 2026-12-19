# Bring results, visits and notes into one record

**v0.2.0-preview.4 · FHIR exports and local intake packages**

Choose **Start a record** for a new source, or open the latest verified encrypted record and choose **Add data** for an update.

- For an **original FHIR R4 JSON export**, choose **FHIR** → **Full record · FHIR R4** → **Review file**. This default option runs in the offline viewer and needs no Python or intermediate file. See [which fields are supported](fhir.md#coverage).
- For a **prepared intake package**, including a supplied practice case, choose **Package** → **Review package**.
- Both open **Review source package**. You can compare original visit descriptions, result identifiers and earlier versions together. For simpler files, [CSV and Basic results only](imports.md) use a separate results review.

**Original exports and prepared JSON files are unencrypted.** They can contain identifiers, test values, comments and medication history. Keep them outside the software and gallery directories in a location you control. Review backup and sync settings. Never send them or their contents to a hosted assistant, public website, repository or issue tracker. The HTML viewer and the encrypted `.lhv` record are separate files.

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

### Open the original FHIR file

In **FHIR** → **Full record · FHIR R4**, select one JSON file up to 16 MiB. The viewer looks for a common HTTPS service base in the entries’ `fullUrl` values. Check the issuing system and person before applying. If the file uses only local IDs, open **Source details if needed** → **Issuing system** and enter a verified label. **Document label** defaults to `FHIR export` when blank. If using a custom label, keep it consistent for that export. Changing a custom label can require review.

**Find the FHIR issuer privately.** In a local text viewer, look for an entry’s `fullUrl`. For `https://example.invalid/site/fhir/Observation/abc`, remove `/Observation/abc`. The issuer is `https://example.invalid/site/fhir`. Keep the entire service path. Check that the other REST addresses agree. Never open those links or include credentials, a query or a fragment. If there are only local IDs or in-file UUIDs, verify the assigning system with the exporter and use one stable label for that system. Stop if the source is unclear. Reuse the issuer for updates and the same document label for repeats of that report.

### Optional Python package route

Use this route for supported clinical documents or to prepare a separate FHIR package, for example when combining verified sources. From the extracted kit’s source folder containing `scripts/prepare.py`, use Python 3.9 or later. Choose an existing private folder outside the kit. The paths below are fictional. Substitute the actual local paths, a new output filename and the verified issuer. Keep names, patient identifiers and clinical details out of shell arguments and filenames. Shell history can retain them.

```sh
python3 -B scripts/prepare.py --fhir ../../private/export.json --issuer https://example.invalid/site/fhir --document-id batch-a --out ../../private/intake-a.json
python3 -B scripts/prepare.py --document ../../private/report.xml --issuer example-system --document-id report-b --out ../../private/intake-b.json
```

- **[FHIR](fhir.md).** The reader accepts selected R4 resources and collection, document or searchset Bundles. Each input is limited to 16 MiB and 10,000 resources. It does not retrieve another page or open attachments. For a larger chart, request a smaller, self-contained export covering the visits of interest. Keep related resources together. Check for overlap and omissions when preparing additional files.
- **[Structured documents](documents.md).** The document adapter handles supported CDA XML, XDM archives and HL7 v2 ORU messages. It extracts selected structured entries. Review the source narrative separately, including tests with no matching structured record. Count a result shown in both places only once.
- **Identity.** Use the original identifier and assigning system. An alias can itself be identifying. Different adapters may produce different aliases for the same person. Never edit an identifier to force a match. Reconcile uncertain records separately. The [multi-source workflow](multi-source.md) requires an explicit private roster. It never guesses who owns an export.
- **Review.** Conversion can omit unsupported material or stop for ambiguity. Review warnings, count reconciliation, a busy day, an original and a correction, dates, units, source links and any missing reports. Resolve conflicts individually. Retain the latest verified file and the old viewer until the updated file reopens correctly.

The converter reads a single file per invocation and refuses to overwrite an output. A successful conversion does not guarantee the package meets every viewer constraint. The viewer rechecks each entry. If it rejects a source, preserve it, compare it privately with the supported fields, and use a note for uncertain information.

## Follow a question through a large export

Suppose the question is “Which blood count results came back around two visits?” Start with the local viewer and the original export or a prepared package. Keep the raw export for checking.

1. Choose **FHIR** → **Review file** for the export or **Package** → **Review package** for a prepared file. In **Review source package**, check the person, issuer, dates, counts and **Source checks** against the originals. Review the names and counts of skipped types, any missing pages and unresolved references. Inspect **Decisions** for revisions and verify new entries across all pages before **Apply reviewed package**.
2. In **Care timeline**, open each dated visit. If available, choose **Open episode of care** and check **Visits in this episode**. The episode summary is a clinical note and adds no visit. Read **Care & follow-up** and search for the panel under **Results** → **Lab results**. Check **Other measures** and **Missing** too. Only an explicit standard lab category marks a FHIR lab. A nearby reading without a documented visit link can still appear in **Compare visits**.
3. Open one result and expand **Source and classification**. Trace its date, unit, specimen, method, report and revision to the original. Use [clinical groups](../clinical/groups.md) to find related tests in **Trends**. Choose comparable series for the question. Check **Changes** for contributing dates and exclusions. Keep missing reports and unresolved evidence visible in **Clinical Notes**.
4. Save the question and tests in **My focus**, then save, lock and reopen the encrypted record. Verify both visits, one linked reading and any replaced version in **History**. For updates, use **Add data** → **FHIR** with the revised export or **Add data** → **Package** with the revised package. Recheck earlier dates and the original source when a report changes.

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
| `issuer` | Stable source namespace. The viewer and FHIR reader accept up to 256 characters. The structured document converter accepts up to 160. A different issuer is blocked after the first package. |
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

The FHIR reader stores an EpisodeOfCare resource separately as a `Clinical note` with topic `Episode of care` and source `EpisodeOfCare/id`. It uses the same identifier as the `episodeId` on each explicitly linked encounter from that source. The episode dates and status remain in its text. An episode summary cannot serve as a visit link for results.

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

If you linked a result yourself and neither package supplies a visit, check the original before choosing **Replace and keep the verified visit link** or **Replace and remove the visit link**. Both choices preserve the earlier result in **History**. If the source now specifies a visit, its link supersedes a local one when you accept the revision. Check warnings about a changed or removed visit link or lab setting. Verify **Care timeline** afterwards.

Apply source corrections through an updated full FHIR export or prepared package. Separately authored notes and manual observations remain available. Recheck the visit link and saved focus after a correction because changed series can drop out of the saved selection. A result from CSV or **Basic results only** does not acquire an external identity automatically.

Input packages are limited to 24 MiB. Individual adapters have additional limits. The encrypted payload must also fit after source metadata and history are added. Limits per record include 5,000 current results, 10,000 historical result versions, 1,000 current notes and 5,000 earlier imported notes. The existing `lhv-1` encryption envelope remains unchanged. New records can contain an optional version 1 ledger. Older viewers may reject these records. Always retain a verified backup and the matching viewer.
