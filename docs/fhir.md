# Open a FHIR R4 export offline

**Import medical records** → **EHR files** opens one or more original JSON exports for the same person. The offline viewer handles selected structured fields without Python or an intermediate file. It cannot sign in to a portal, follow links, retrieve missing pages or open attachments.

**Original JSON is unencrypted.** Keep it in a private location outside the software, public gallery and synced folders. Never send it to a hosted assistant or online converter.

## Review a file

1. Open the matching viewer in a desktop browser with Web Crypto. For updates, unlock the latest trusted dashboard, choose **Create Backup** and then **Add data** → **EHR files**. Select UTF-8 JSON files or ZIPs containing supported JSON within the [file limits](imports.md#file-limits).
2. Files are checked automatically. If an issuing system is missing, keep the selection and follow the [source checks below](#identify-the-source). Prepared packages use the same tab.
3. At **Confirm source charts**, check each original chart and the open record. Enter [requested dates](imports.md#import-all-available-history-then-update) only for a complete selection. If all charts belong to one person, tick the box and choose **Import records**. Otherwise close the window. If nothing changed, choose **Save export dates** when offered to retain the request or **Done** to leave the record unchanged.
4. Check the [save status](privacy.md#save-a-copy-you-can-reopen) even if only dates changed. Keep the previous verified copy, viewer and original reports. See [reconciliation and limits](intake.md#reconciliation-and-limits).

The optional **What is in these files?** section includes repeats across exports. A panel can produce multiple results. Each episode summary is one clinical entry, regardless of the number of visits. **Source notices and possible omissions** can flag unsupported sections. **Inspect changes and source evidence** shows the basis for changes.

For earlier basic imports, see [basic FHIR](imports.md#basic-fhir-r4-json-tab). That route has a 4 MiB limit and lacks stable source identities, panels and visit links. Avoid importing the same results through both routes.

## Identify the source

The viewer looks for a common HTTPS service base in the Bundle entries’ `fullUrl` values. For `https://example.invalid/site/fhir/Observation/abc`, the issuing system is `https://example.invalid/site/fhir`. Keep the whole base including its path. The address is used as a label. Never enter a sign-in link, credentials, query parameters or a fragment.

For a file containing only local IDs or in-file UUIDs, verify the assigning system privately with the exporter. Enter the verified issuing system for the indicated file under **File types and source details**. Choose **Check files**. Repeat if a different source is missing. Reuse the verified label for later imports from that system. Stop if the source is unclear.

Use one person and one issuing system per file. The resolved Patient reference becomes the initial alias for a single source. Different systems can assign the same ID to different people. Never change an identifier to force a match. See [multiple sources](multi-source.md) for additional providers.

## Attribution and incomplete panels

The full importer checks an observation’s focus against the person named by its subject. An unsupported or different focus stops the import. Panel member references must point to observations in the same source. A reference to a member missing from that file produces a notice. The importer never infers a missing result from its panel. If the exporter switches from embedded components to separate observations, an omitted component is not automatically withdrawn. Use a complete authoritative export in a fresh record when that change makes earlier readings ambiguous.

## Coverage

Use one supported resource or a collection, document or searchset [Bundle](https://hl7.org/fhir/R4/bundle.html) with up to 1,000,000 resources. Each needs a stable resource ID, which can also come from a matching HTTPS REST `fullUrl`. In-file UUIDs require an entry with a resource ID. Clinical resources must refer to the same Patient using `subject` or, for EpisodeOfCare, `patient`. Each original FHIR file can supply up to 1,000,000 results and 100,000 clinical entries including visits and episode summaries. A protected EHR record can hold up to 1,000,000 current results and 100,000 clinical entries across imports, subject to size limits.

| Source | What to check in the viewer |
|---|---|
| [Observation](https://hl7.org/fhir/R4/observation.html) | Final, amended and corrected readings, panel components, qualifiers, units, one coding, method, performer, available specimen and accession, simple limits, interpretation, notes, version and source location. A date without a time stays that way. Times require seconds and an offset. Issued time remains separate. |
| Qualitative and absent results | Text, Boolean and coded answers retain the supplied meaning in the qualitative field and note. The numeric slot stays empty. An explicit absence carries the reason and no qualitative value. |
| [Encounter](https://hl7.org/fhir/R4/encounter.html) | In-progress, on-leave and finished visits with an explicit start. The source type, available end and one explicit episode reference remain separate. A standard v3 ActCode class of `AMB` maps to the broad Clinic category. A display label alone cannot establish this classification. Only a resolved encounter reference links a result or note to a visit. |
| EpisodeOfCare | A separate **Clinical note** with topic **Episode of care**, status, supplied types, period and managing organization when available. With no start it stays undated. From a linked visit choose **Open episode of care**, then check **Visits in this episode**. A missing episode keeps only its reference on the encounter and produces a warning. A shared date creates no link. |
| [DiagnosticReport](https://hl7.org/fhir/R4/diagnosticreport.html) and DocumentReference | Summaries, conclusions or descriptions, supplied times and supported report references. A referenced measurement is read only from its Observation. The HTML viewer also reads a bounded inline plain-text attachment from supported DocumentReference entries. Check other attachments separately. |
| MedicationRequest, MedicationAdministration and [MedicationStatement](https://hl7.org/fhir/R4/medicationstatement.html) | Separate source notes with the original status, medicine label and supported details described below. Check orders, recorded administrations and statements independently. |
| Condition | A sourced entry with supplied labels and statuses. Verify the context in the original. No diagnosis is inferred. |

The browser also keeps [selected structured fields](clinical-reference.md) from Procedure, Immunization, ImmunizationEvaluation, ImmunizationRecommendation, Device, DeviceUseStatement and QuestionnaireResponse in **Record review**. Unassigned devices require a direct link. A dimensionless integer uses unit 1 for plotting. Check partial dates, unsupported answers and missing resources against the original. The Python converter does not collect the extra event fields.

Patient, Organization, Medication and Specimen can supply context without becoming separate clinical entries. Only an explicit standard laboratory category marks a confirmed lab. A referenced performer must identify an organization. Coded methods and specimen types keep their coding beside the label. A specimen reference needs a type or supplied display. Coded units require the UCUM system and code. The reader never converts units. Complex intervals stay in the source. Changed component identifiers, coding or order can require review.

## Observation context and timing

The date and time on the chart come from [Observation.effectiveDateTime](https://hl7.org/fhir/R4/observation-definitions.html). This is when the result applies. It can describe the procedure or measurement and does not prove when a specimen was collected. Issued time stays separate. When a referenced [Specimen](https://hl7.org/fhir/R4/specimen.html) supplies collection.collectedDateTime, the viewer retains both timestamps and warns if the supplied strings differ, even when different offsets represent the same instant. A collection period triggers a notice to check the original. Verify the collection time and draw before comparing measurements.

A supplied Observation.bodySite stays with each result, including panel components. The viewer keeps the site label and available coding together. A supplied Specimen.collection.bodySite on a linked specimen is labeled “Specimen collection”. If both fields match, the site is labeled “Observation and specimen collection”. Different labels or codes across the two fields stop the import for source review. The viewer keeps these origins separate when comparing results. Earlier records may lack collection sites. Recheck the original export before comparing them. Different sites form separate series. A blank site does not establish which side or site was measured.

A single interpretation coding stays separate from the displayed flag. For the [HL7 ObservationInterpretation system](https://terminology.hl7.org/5.5.0/CodeSystem-v3-ObservationInterpretation.html), the viewer counts H, L, HH, LL, A and AA as flagged and N as normal. A supplied code from an unknown system, an absent system or an unsupported code stays unclassified. If there is no code, the viewer checks explicit report labels. Always check a discrepancy between display text and coding against the original.

Earlier imports may lack this context. Reopening an older file cannot recover missing fields. A repeat import with newly available evidence can trigger conflict review. Keep the previous verified copy and original export.

## Corrections and withdrawals

A supported corrected result with clear source evidence can replace an earlier reading. The earlier version stays in **History**. An unresolved conflict keeps both result versions out of current views. A clear source correction with a timestamp newer than all earlier versions can restore a held single result. If the panel’s component set changes, the whole panel is held. Rebuild a fresh record from a definitive export in that case. A conflicting clinical note can be skipped with a warning while the earlier entry stays visible. Ambiguous imported medication administrations are set aside.

An Observation explicitly marked `cancelled` or `entered-in-error` creates a withdrawal notice. Matching readings, including panel components, leave current views. Replaying an older copy cannot restore them. An omitted Observation alone never withdraws a reading. A DiagnosticReport marked cancelled or entered in error, or a DocumentReference entered in error, replaces the previous report with a withdrawal notice. Referenced Observations retain their own statuses. Other resource types marked in error may be skipped with a warning.

## Local evidence

The [record review](enrichment-review.md) uses supported Practitioner, PractitionerRole, Organization and ServiceRequest references in the same file. Check the explicit role. A medication or condition with several codes may retain the codes without receiving an automatic name. The separate Python adapter does not produce these additional review fields.

## Read a medication entry

**Withdrawn medication record** means the source marked a request, administration or statement `entered-in-error`. The viewer shows an undated warning with the original source reference. It leaves out the medication name, dose, directions and visit link. A matching earlier entry moves to **History** and leaves current treatment comparisons automatically.

For other medication entries, start with the resource type and status at the top of the note. They remain in the body if you select it for a visit brief. A cancelled order, a `not-done` administration and a `not-taken` statement describe different events. Check the full source before relying on a summary.

- **Requests** retain the authored date, intent, a supplied do-not-perform flag and status reason. An order or plan alone cannot establish use.
- **Administrations** retain the supplied effective time or period, status reasons and supported dosage details. Verify that the event was completed before counting it as an administration.
- **Statements** keep the effective date or period separately from the assertion date. When supplied, the note shows the information source type or a display label and source annotations. A report of use cannot independently confirm an administration. An assertion date never fills in a missing effective date.

Look for directions, route, site, method, dose, rate, units and as-needed instructions when structured fields supply them. A request or statement can include multiple instructions and amounts. The reader keeps their order, quantity ranges, rate ratios, timing codes, listed events, repeat fields and period bounds. A schedule is displayed as supplied. It does not generate doses or visits. A medication linked only to an episode keeps that reference in its text without choosing an encounter.

Some details, including dose ceilings and other timing bounds, need separate review. An omitted field does not establish that a dose was absent. No dose, treatment duration, adherence or current use is calculated. See [Compare treatment dates](treatments.md).

## Optional local conversion

The matching source kit also provides a Python 3.9 or later converter. This is optional for a supported FHIR export. A [local agent](local-agent.md) can prepare the file with navigation labels. It creates a second **unencrypted** JSON file. Use an existing approved private directory outside the software and a fresh output path. These paths and labels are fictional.

```sh
python3 -B scripts/prepare.py --fhir ../practice/collection.json \
  --issuer https://example.invalid/fhir --document-id Practice-A \
  --out ../practice/review.json
```

Supply the verified issuer and document label explicitly. Choose the output under **EHR files** and complete the same chart confirmation. Keep temporary files private.

## When conversion stops

Check for a mismatched person or issuer, repeated IDs or keys, ambiguous coding or panel identities, modifiers, contained resources, incomplete dates, unsupported value types or excessive precision. Transactions and full version histories are outside this reader’s scope. For a large record, request a smaller self-contained export and check overlaps, omissions and missing pages. Preserve the original. Never remove clinical context to make an import pass.

A successful import cannot confirm that everything was captured. Keep original reports, attachments and any missing pages available separately.

Developers can run `python3 -B tests/test_fhir.py`, `node tests/fhir.cjs` and `node tests/roundtrip.cjs` from the source root. These checks use invented data and require Node.js 20 or later.
