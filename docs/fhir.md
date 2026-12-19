# Open a FHIR R4 export offline

**Start a record** → **FHIR** → **Full record · FHIR R4** opens an original JSON export in the local viewer. You can review supported results, visits, episodes, reports and medication records together. No Python installation or intermediate file is needed. “Full record” describes the import option. It reads selected structured fields and can leave out parts of a chart.

Confirm the chart, issuing organization, export dates and permission to use this device. **The original JSON is unencrypted.** Keep it in a private location outside the software, public gallery and synced folders. Do not send it to a hosted assistant or online converter. The viewer does not sign in to a portal, follow links, fetch additional pages or open attachments.

## Review a file

1. Open the matching offline viewer in a full browser with Web Crypto. For an update, open the latest verified encrypted record first and choose **Add data** → **FHIR**. Leave **Full record · FHIR R4** selected. Pick one original UTF-8 JSON file up to 16 MiB. A ZIP or PDF needs separate handling.
2. Choose **Review file**. If asked for the issuing system, open **Source details if needed** and follow the [source checks below](#identify-the-source). If you already have a prepared intake package, switch to **Package** → **Review package**.
3. In **Review source package**, verify the person, issuing system, visits, episodes and results. Read **Source checks**. Compare the names and counts of skipped resource types against your own source inventory. A panel can produce several result rows. Each episode counts as one clinical entry, even if several visits refer to it.
4. Compare a panel, two draws on a busy day and any revised reports against the originals. Inspect **Decisions** and verify all new entries across pages. A filter changes only the list you see. Confirm the checks and choose **Apply reviewed package** only when the whole batch is ready. Cancel if identity or a correction is unclear.
5. Check **Care timeline**, **Clinical Notes** and **History**. Save a new encrypted copy, lock and reopen it. Verify the totals and one linked visit. Keep the earlier verified copy, viewer and original reports. See [reconciliation and limits](intake.md#reconciliation-and-limits) and [privacy and recovery](privacy.md).

For a single simple Observation or a collection you previously imported in the basic format, see [Basic results only](imports.md#basic-fhir-r4-json-tab). That route has a 4 MiB limit and lacks stable source identities, panels and visit links. Avoid importing the same results through both routes.

## Identify the source

The viewer looks for a common HTTPS service base in the Bundle entries’ `fullUrl` values. For `https://example.invalid/site/fhir/Observation/abc`, the issuing system is `https://example.invalid/site/fhir`. Verify the whole base including its path. The address is used only as a label. Never enter a sign-in link, credentials, query parameters, a fragment or a trailing slash.

- If the file has only local IDs or in-file UUIDs, verify the assigning system privately with the exporter. Enter one stable label under **Source details if needed** → **Issuing system**. Reuse it for every update. If you cannot verify the source, stop.
- Leave **Document label** blank to use `FHIR export`. When the only difference is the default label on an otherwise identical FHIR result, the saved label stays in place. A different custom label, updated version or other changed evidence can require review. Avoid names and paths.
- **Opening an earlier record** leaves it unchanged. Some older records classify outpatient visits as Other. Check the source and choose **Confirm as follow-up** for an appropriate linked visit. Reprocessing an older export may surface many decisions because the new reader preserves more visit and medication details. Check those decisions against the source. Keep the original encrypted copy until the updated record has been verified.
- Use one person and one issuing system per file. The resolved Patient reference becomes the local alias. Different systems can assign the same ID to different people. Never change an identifier to force a match. For separately verified providers, see [multiple sources](multi-source.md) before importing.

## Coverage

Use one supported resource or a collection, document or searchset [Bundle](https://hl7.org/fhir/R4/bundle.html) with up to 10,000 resources. Each needs a stable resource ID, which can also come from a matching HTTPS REST `fullUrl`. In-file UUIDs require an entry with a resource ID. Clinical resources must refer to the same Patient using `subject` or, for EpisodeOfCare, `patient`. Each record can hold up to 5,000 current results and 1,000 clinical entries including visits and episode summaries.

| Source | What to check in the viewer |
|---|---|
| [Observation](https://hl7.org/fhir/R4/observation.html) | Final, amended and corrected readings, panel components, qualifiers, units, one coding, method, performer, available specimen and accession, simple limits, interpretation, notes, version and source location. A date without a time stays that way. Times require seconds and an offset. Issued time remains separate. |
| Qualitative and absent results | Text, Boolean and coded answers retain the supplied meaning in the qualitative field and note. The numeric slot stays empty. An explicit absence carries the reason and no qualitative value. |
| [Encounter](https://hl7.org/fhir/R4/encounter.html) | In-progress, on-leave and finished visits with an explicit start. The source type, available end and one explicit episode reference remain separate. A standard v3 ActCode class of `AMB` maps to the broad Clinic category. A display label alone cannot establish this classification. Only a resolved encounter reference links a result or note to a visit. |
| EpisodeOfCare | A separate **Clinical note** with topic **Episode of care**, status, supplied types, period and managing organization when available. With no start it stays undated. From a linked visit choose **Open episode of care**, then check **Visits in this episode**. A missing episode keeps only its reference on the encounter and produces a warning. A shared date creates no link. |
| [DiagnosticReport](https://hl7.org/fhir/R4/diagnosticreport.html) and DocumentReference | Summaries, conclusions or descriptions, supplied times and supported report references. A referenced measurement is read only from its Observation. Check documents and attachments separately. |
| MedicationRequest, MedicationAdministration and [MedicationStatement](https://hl7.org/fhir/R4/medicationstatement.html) | Separate source notes with the original status, medicine label and supported details described below. Check orders, recorded administrations and statements independently. |
| Condition | A sourced entry with supplied labels and statuses. Verify the context in the original. No diagnosis is inferred. |

Patient, Organization, Medication and Specimen can supply context without becoming separate clinical entries. Only an explicit standard laboratory category marks a confirmed lab. A referenced performer must identify an organization. Coded methods and specimen types keep their coding beside the label. A specimen reference needs a type or supplied display. Coded units require the UCUM system and code. The reader never converts units. Complex intervals stay in the source. Changed component identifiers, coding or order can require review.

## Read a medication entry

**Withdrawn medication record** means the source marked a request, administration or statement `entered-in-error`. The viewer shows an undated warning with the original source reference. It leaves out the medication name, dose, directions and visit link. If a matching earlier entry exists, verify the withdrawal under **Decisions** and choose **Use incoming and retain prior version**. Applying that choice moves the earlier entry into **History** and removes it from current treatment comparisons. **Keep saved** leaves the earlier entry in use.

For other medication entries, start with the resource type and status at the top of the note. They remain in the body if you select it for a visit brief. A cancelled order, a `not-done` administration and a `not-taken` statement describe different events. Check the full source before relying on a summary.

- **Requests** retain the authored date, intent, a supplied do-not-perform flag and status reason. An order or plan alone cannot establish use.
- **Administrations** retain the supplied effective time or period, status reasons and supported dosage details. Verify that the event was completed before counting it as an administration.
- **Statements** keep the effective date or period separately from the assertion date. When supplied, the note shows the information source type or a display label and source annotations. A report of use cannot independently confirm an administration. An assertion date never fills in a missing effective date.

Look for directions, route, site, method, dose, rate, units and as-needed instructions when structured fields supply them. A request or statement can include multiple instructions and amounts. The reader keeps their order, quantity ranges, rate ratios, timing codes, listed events, repeat fields and period bounds. A schedule is displayed as supplied. It does not generate doses or visits. A medication linked only to an episode keeps that reference in its text without choosing an encounter.

Some details, including dose ceilings and other timing bounds, need separate review. An omitted field does not establish that a dose was absent. No dose, treatment duration, adherence or current use is calculated. See [Compare treatment dates](treatments.md).

## Optional local conversion

The matching source kit also provides a Python 3.9 or later converter. This route is useful when preparing packages for [verified sources](multi-source.md). It creates a second **unencrypted** JSON file. Use an existing approved private directory outside the software and a fresh output path. These paths and labels are fictional.

```sh
python3 -B scripts/prepare.py --fhir ../practice/collection.json \
  --issuer https://example.invalid/fhir --document-id Practice-A \
  --out ../practice/review.json
```

Supply the verified issuer and document label explicitly. In the viewer select the output under **Package** → **Review package** and complete the same review. Keep temporary files private.

## When conversion stops

Check for a mismatched person or issuer, repeated IDs or keys, ambiguous coding or panel identities, modifiers, contained resources, incomplete dates, unsupported value types or excessive precision. Transactions and full version histories are outside this reader’s scope. For a large record, request a smaller self-contained export and check overlaps, omissions and missing pages. Preserve the original. Never remove clinical context to make an import pass.

Check withdrawals separately. Other resource types marked in error can be skipped with a warning. No import automatically removes an earlier entry. A successful review cannot confirm that everything was captured.

Developers can run `python3 -B tests/test_fhir.py`, `node tests/fhir.cjs` and `node tests/roundtrip.cjs` from the source root. These checks use invented data and require Node.js 20 or later.
