# Bring results, visits and notes into one record

**v0.2.0-preview.12 · EHR files**

1. In the offline viewer, choose **Import medical records** → **EHR files**. To update a dashboard you created and trust, open the latest verified HTML file directly, unlock it privately and choose **Add data** → **EHR files**.
2. Select one or more [FHIR R4 JSON exports](fhir.md#coverage), prepared packages or [local agent handoffs](local-agent.md) for **one person**. The viewer checks them automatically and can combine [multiple providers](multi-source.md) in memory.
3. At **Confirm source charts**, compare each chart and the open record with the originals. Expand **Selected file names** if you need to match file numbers. If they all belong to the same person, tick the box and choose **Import records**. If unsure, close the window and keep them separate. If nothing changed, choose **Done**.
4. When **Protect your record** opens, stop screen sharing and remote control. Choose **Create a password for me** → **Show password**, save it separately, tick the confirmation and choose **Download dashboard**. [Verify the new copy](privacy.md#save-a-copy-you-can-reopen). After edits or **Cancel**, choose **Save encrypted file**. Keep the earlier verified copy.

The viewer checks source links and revisions automatically. **What is in these files?** counts entries in the exports, including repeats. Expand **Source notices and possible omissions** to see warnings. Use **Inspect changes and source evidence** for an optional search by source ID, test or date. You never need to choose between conflicting values.

**Keep the originals and prepared JSON private.** The password protects the record inside the downloaded HTML. It leaves the original files and unencrypted agent handoffs unchanged. Store one person’s files per private folder outside the kit, hosted services and public repositories.

**To use an earlier file or another viewer**, choose **Open encrypted file** in a trusted blank viewer. Select a dashboard or a data-only `.lhv`. The viewer reads just the encrypted record without executing the selected file’s code. Only open your own trusted HTML directly.

## Try the whole update with fiction first

The complete kit includes `practice-json/gut-before.json` and `gut-after.json`. If you only have the source tree with the gallery tables, run these commands from the source directory with Python 3.9 or later. Use fresh output paths.

```sh
python3 -B scripts/prepare.py --demo gut --before-correction --out ../gut-before.json
python3 -B scripts/prepare.py --demo gut --out ../gut-after.json
```

1. In the matching viewer, import `gut-before.json` using steps 1–3 above. Confirm the fictional chart. There are 2,652 results, including non-lab observations, and 227 clinical entries, including 130 visits. Two readings are missing. The July 2023 hemoglobin has an old number in a comment but no verified numeric field.
2. At **Protect your record**, choose **Create a password for me** → **Show password**. Store the disposable practice password separately under the filename shown. Include all the hyphens. Tick **I saved this password separately.** Choose **Download dashboard**. At **Check your download**, select that `.html` file. Its name starts with `fictional-practice-record-`. Enter the stored password and choose **Verify and lock**. Look for **File verified**.
3. Open that verified practice dashboard directly in a browser, enter the practice password and choose **Unlock**. Choose **Add data** → **EHR files** and select `gut-after.json`. Confirm the fictional chart and choose **Import records**. The viewer applies the correction automatically. Download the updated dashboard as a new copy. This time choose **Verify and keep working**.
4. Open **History** → **View prior result** to see the older comment. One missing reading remains. The total stays at 2,652. See the [worked example](gut-case.md).
5. Offer the same update again. Repeated entries stay unchanged. The earlier package cannot undo the correction.

Start separate practice records for `move.json` and `heart.json`. From source, use `--demo move` or `--demo heart` with a fresh output path. Never mix fiction and personal files.

## Prepare an approved export locally

Hosted assistants give directions using fiction. Only a fully local helper authorized for specific sources may prepare personal records. First match each file and issuer privately to the original chart. A CDA chart identifier may be a computed alias. The helper handles conversion, source metadata, duplicate checks, labels and any technical comparison. The person signs in privately and confirms the original charts.

### Open the original FHIR file

The viewer reads [supported FHIR files](fhir.md) locally without Python. The issuing system normally comes from the common HTTPS service base in Bundle entry addresses. If a file lacks a source, keep the selection. For the file indicated, use **File types and source details** and enter the [verified system](fhir.md#identify-the-source). Choose **Check files** and reuse that label for updates. Do not use a private link or guess the source.

### Optional Python package route

For [clinical documents](documents.md) or mixed files, an authorized offline assistant can [check the whole batch](local-agent.md#check-mixed-exports-in-one-pass) and prepare numbered handoffs. The assistant should resolve formats, verify missing sources and explain gaps. Import each prepared file once. Keep the original export out of the same batch as its handoff.

For a single file, the assistant can use [the offline agent](local-agent.md). These examples use fictional paths from the matching source directory. Use an existing private folder outside the kit and a new output path. Shell history may retain arguments. Keep names and personal identifiers out of filenames and commands.

```sh
python3 -B scripts/agent.py --fhir ../../private/export.json --issuer https://example.invalid/site/fhir --document-id batch-a --out ../../private/intake-a.json
python3 -B scripts/agent.py --document ../../private/report.xml --issuer example-system --document-id report-b --out ../../private/intake-b.json
```

The agent writes an `lhv-agent-1` handoff containing the unchanged `lhv-intake-1` package and separate navigation labels. `scripts/prepare.py` creates a plain intake package. Both use one source and one person per input. Neither overwrites existing output. The viewer also checks labels against its local catalog and can generate labels without a separate model. The optional model is for trusted offline use only.

Some structured content may be unavailable. Keep attachments, narrative reports and missing pages separate. Ask the provider for a self-contained export when entries are incomplete or too large. Never edit original identifiers to force a match.

## Follow a question through a large export

Suppose the question is “Which blood count results came back around two visits?” Import the source through **EHR files**, then explore the saved record.

1. In **Care timeline**, open each dated visit. If available, choose **Open episode of care** and check **Visits in this episode**. The episode summary is a clinical note. It adds no visit.
2. Read **Care & follow-up** and search for the panel under **Results** → **Lab results**. Check **Other measures** and **Missing** too. Only an explicit standard lab category marks a FHIR lab. A nearby reading without a documented visit link can still appear in **Compare visits**.
3. Open one result and expand **Source and classification**. Use [clinical groups](../clinical/groups.md) to find related tests in **Trends**. Check **Changes** for contributing dates and exclusions. Keep missing reports and unanswered questions in **Clinical Notes**.
4. Save the question and tests in **My focus**. Check both visits, one linked reading and any replaced version in **History**. Use **Save encrypted file** to [save and verify your changes](privacy.md#save-a-copy-you-can-reopen).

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
| `issuer` | Stable source namespace. The viewer and FHIR reader accept up to 256 characters. The structured document converter accepts up to 160. Additional issuers retain separate source identities. |
| `results[].row` | The [15 supported CSV fields](imports.md#csv), as strings. Include `patient`, `date`, `test` and `source`. A numeric reading needs `value` and `unit`. Specify `status` explicitly. Preserve qualifiers, local collection date, time precision and offset. |
| `results[].meta.id` | Required stable source identifier, up to 256 characters. It must distinguish individual components and draws and persist across revisions. Exclude correctable values or labels from a stable ID. |
| `results[].meta.lab` | Required JSON boolean. Only mark a lab result true when the source supports that classification. |
| `document`, `locator`, `accession`, `revision` | Optional metadata strings, each up to 512 characters. Keep report origin and location separate from row identity. |
| `method`, `system`, `unitCode` | Optional metadata strings, each up to 512 characters. Preserve documented method, code system and unit code. No automatic coding is implied. |
| `qualitative` | Optional original text, up to 512 characters. Use an empty row value, numeric status `missing` and a nonempty note describing the qualitative result. This preserves the finding without inventing a number. |
| `issued` | Optional report date or timestamp. Keep it separate from collection time. |
| `updated` | Optional source update instant with seconds and a known offset. Keep it distinct from the collection and issue dates. |
| `visitId` | Optional documented reference to a visit or episode note. A nearby date alone cannot establish the relationship. |
| `notes[]` | Each entry requires `id`, `revision`, `date`, `kind` and `text`. IDs and revisions use 1–80 ASCII letters, digits, dots, underscores, colons or hyphens. Text may contain up to 4,000 characters. Include only supported optional fields below. |
| `encounters[]` | Each item requires a matching dated visit or episode note in this package and the same `id`. Optional fields are source `kind` (160 characters), `start`, `end` and `episodeId` (256 characters). Preserve a source label such as “Teaching visit” even if the broad type is Other. |
| `warnings[]` | Up to 1,000 distinct messages of up to 1,000 characters. Record limitations in general terms. Keep original reports for review. |

The optional note fields are `updated`, `source`, `author`, `specialty`, `status`, `topic`, `visitId`, `through`, `encounterKind` and `review`. Use `Visit` or `Episode` for an encounter. Broad types are Clinic, Therapy, Urgent, Emergency, Admission, Surgery, Follow-up, Telehealth, Planned admission and Other. For a multiday visit, set `through` to the final documented date. Start and end dates must match the visit dates. Keep a date-only source date-only. Timestamps may include minute precision, seconds, a fractional second and an offset. An undocumented end time remains unknown.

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

The viewer builds a complete candidate before chart confirmation. The [source ledger](../src/ledger.js) stores the issuer, stable result and entry IDs, earlier versions and source details inside the encrypted record. The [import logic](../src/package.js) compares documented source dates. A filename, selection order, collection date or arbitrary version label cannot establish revision order.

Every prepared result must match its package’s patient alias exactly. Supported FHIR `Observation.focus` references must identify the same patient. A panel’s `hasMember` links must refer to Observations from the same source. Missing members raise a warning. Import stops if two entries use the same FHIR reading position or if a result moves to a different parent Observation. Check the original export before continuing.

A proposed correction that contradicts earlier timestamps or revision IDs stays on hold. An older export cannot replace a newer correction by omitting optional update fields. The count of conflicting results reflects distinct results still unresolved after all selected files have been checked.

| Outcome | What the viewer does |
| --- | --- |
| New or unchanged | Adds a distinct source entry once. Keeps separate draws with different IDs even when their displayed details match. Skips recognized repeats and older versions. |
| Supported correction | Replaces a matched reading with a clearly newer corrected version when source evidence and links permit. Retains the prior version in **History**. |
| Conflicting result | Moves both versions into **History**. Neither counts toward trends, calculations or summaries. Replaying the result cannot clear the hold. An unambiguous source correction with a timestamp later than all earlier versions can restore a held single result. |
| Changed panel | A change in the set of components holds the panel as a unit. Rebuild a fresh record from an authoritative export. Keep the old encrypted record for history and separately authored notes. |
| Observation withdrawal | An explicit `cancelled` or `entered-in-error` status retires the matching FHIR Observation and its own components. Historical versions remain in **History**. Later replays stay out of current views. Separate observations referenced by the panel stay independent. Omission alone removes nothing. |
| Clinical note update | Applies a supported newer revision. If the change is ambiguous, skips it with a warning. The earlier note may remain visible and be outdated. Ambiguous imported medication administrations are set aside. Check the source before relying on them. An explicit supported [medication withdrawal](fhir.md#read-a-medication-entry) has its own handling. |

A matching manual, CSV or basic FHIR result can block a source import because it lacks the stable ID. Avoid overlapping imports through different routes. Use a separate record for the authoritative source. Never invent distinguishing details. After updates, check saved filters and selections. A changed series can disappear from saved focus.

| Limit | Scope |
| --- | --- |
| 2 GiB | All files selected together in **EHR files**. Use another batch for remaining files. |
| 512 MiB, 1,000,000 resources, 1,000,000 results and 100,000 clinical entries | Each original FHIR R4 JSON export. Keep references and linked resources together. |
| 24 MiB | Each output of the optional Python preparation tools. Individual adapters have additional limits. |
| 1,000,000 current results and 100,000 current clinical entries | A protected record with an EHR ledger, including combined sources. The same limits apply to basic records. |
| 500,000 historical results and 500,000 earlier imported notes | Per protected record. Metadata, warnings, saved selections and history must also fit the encrypted payload. |

The dashboard and optional data-only `.lhv` use the same encrypted record, up to 512 MiB before compression. Compatible browsers can compress larger records before encryption in `lhv-2`. Keep a matching viewer. Earlier `lhv-1` files remain readable. New fields can prevent older viewers from opening it. Keep a protected backup and the matching viewer for data-only files.
