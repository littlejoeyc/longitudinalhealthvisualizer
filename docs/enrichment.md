# How a report becomes a timeline

**Local preview v1.0.0-rc.4**

The viewer links each current result to available source details, visit information and search labels. It can calculate comparisons for the selected series as needed. A source flag comes from the report. A specialty label helps find a test. A difference between readings describes a change without explaining its cause.

Request **Export all results** to prepare an unencrypted analysis CSV across all dates. The standard export has 158 fields. Fictional practice packages add a marker. The export omits historical versions and standalone notes. Keep your encrypted dashboard for recovery.

See [Record review](enrichment-review.md) for coverage, terminology, clinical contacts and note evidence. These private navigation labels do not change the analysis CSV.

## Follow one observation

1. **Confirm the person.** Use [EHR files](intake.md) for original [FHIR](fhir.md) exports or [prepared documents](documents.md). Confirm the original charts. Check the [save status](privacy.md#save-a-copy-you-can-reopen) after importing. A report copied between [two providers](multi-source.md) can appear twice.
2. **See what changed.** The viewer keeps separate draws, applies supported corrections and leaves earlier versions in **History**. Withdrawn readings and unresolved result conflicts stay out of the current table and calculations. A skipped clinical entry may leave an older note visible. Ambiguous medication administrations are set aside. Read the source notice before relying on it.
3. **Find the measurement.** In **Trends**, search for a test or topic. The local classifier checks evidence against the bundled catalog. A familiar [clinical group](dimensions.md) can contain separate series. A reviewed [local mapping](localmap.md) can provide a session-only label or separately rescaled copy. Original values and calculation units stay intact.
4. **Choose the dates.** In **Trends** → **Year / custom**, choose a year, a calendar quarter or an inclusive date range. Use **All** to restore the whole record. Choose **Chart type** → **One chart · range position** to compare where values fall relative to their own reported limits. The lower limit is −1, the midpoint is 0 and the upper limit is +1. Positions can extend beyond those limits. A missing usable interval leaves no position. This scale cannot establish an individual goal or severity.
5. **Inspect a change.** Open **Changes**, choose one measurement and select a recorded date. Check what counted, the prior readings and the reported interval. This view uses the full history even when Trends shows a shorter period. The [calculation guide](metrics.md) explains the formulas, exclusions and handling of tied times.
6. **Check the event.** In **Care timeline**, open the visit. In [Compare visits](episodes.md), check which readings have a documented link and which merely fall within the date window. In **Medications** → [Compare treatment dates](treatments.md), distinguish an order, documented administration and reported use. Timing alone cannot explain a change.
7. **Check optional calculations.** For a [historical estimate or documented care goal](estimates.md), confirm the applicable inputs, date and care plan against the original. Leave uncertain inputs blank. Calculations stay temporary. Treatment comparison choices can be saved. Neither view adds a reported result.
8. **Save any edits.** Check a known result, a correction, a visit link and the selected question. After edits, choose **Save** and [verify the download](privacy.md#save-a-copy-you-can-reopen). Retain the earlier verified file and viewer. For updates, check late results and older dates too. Keep a private list of unsupported or unverified material.

For a larger chart, follow [one question across two visits](intake.md#follow-a-question-through-a-large-export). In **Changes**, expand **Source checks** when present. Open a collection and compare **Source and classification** with the original. A clinical group helps locate a measurement. It cannot establish that two series belong together.

## An example with two draws on one day

Suppose a fictional report lists 2 units at 09:00 and 8 units at 15:00 on Monday. Another entry says `<9`. On Wednesday the value is 20 units. Assume the exact readings have the same test, source, method, specimen and unit.

| Question | Answer |
| --- | --- |
| How many exact Monday readings count? | Two. The limit stays visible without entering the arithmetic. |
| How did Wednesday compare with Monday as a whole? | Monday’s median was 5. The increase was 15 units over two calendar days. |
| How did Wednesday compare with the previous exact draw? | The last exact reading was 8. The increase was 12 units. |
| How much does Monday count toward Wednesday’s prior 30 days? | Once, using 5. A day with several collections gets the same weight as any other eligible day. |

If the Monday clocks were missing, the daily comparison could still be available while the previous draw remained uncertain. A blank means the evidence did not support that value. Zero is a recorded or calculated number.

## Choose the right output

| Need | Use | Scope |
| --- | --- | --- |
| Reopen and update the record | **Save** | One password-protected HTML dashboard. Optional data-only `.lhv` backups require the viewer. |
| Prepare a question for the care team | **Prepare for Visit** → **Review one-page brief** | Preview the current selection or a suggestion. For longer selections use **Preview detailed summary**. Both HTML downloads are unencrypted. |
| Move current basic results into the CSV tab | **Changes** → **Export for re-import** | An unencrypted [15-column CSV](imports.md#csv) across all dates for manual, CSV and basic FHIR results only. Check the excluded package count. It omits visit links, history, standalone notes, focus, mappings and calculations. |
| Study one test across encounters | **Compare visits** → **Export comparison** | An unencrypted CSV of the selected test and visit windows across all selected pages. A reading can occur in more than one window. |
| Inspect all current measurements | **Changes** → **Export all results** → **Download unencrypted analysis CSV** | An unencrypted wide table. Each current result occupies one row, regardless of the current chart, dates, search or visit selection. |

**All three CSVs can identify a person.** Only **Export for re-import** produces a file for the CSV tab. Keep that file unedited. The full analytical export can include original patient and result identifiers, comments, visit links, source references and evidence from active local mappings. Clear mappings before exporting if you do not want those local decisions included. Locking the viewer leaves existing downloads untouched. Follow the [privacy guide](privacy.md).

The full export stops above 64 MiB. It does not create a partial file. Import CSV fields locally as text, especially dates, IDs, codes and qualified values. The exporter quotes fields and prefixes some formula-like text with an apostrophe. Keep the originals for exact source wording. This table omits earlier versions, standalone clinical notes, medication reviews and comparison settings. It cannot replace a backup or be loaded through the smaller CSV template.

## Field guide for the results CSV

The **Export all results** table has 158 fields. The fictional practice export, including test charts where Patient/Fiction-Name is paired with the matching name.example.invalid FHIR issuer, appends a 159th field named `fictional_practice` to every row. Practice comparisons carry the same marker after the 36 standard fields. Keep the marker when working with extracts.

These groups describe the header produced by [the exporter](../src/insights.js). Some fields require a package or a reviewed mapping. Empty fields can mean unknown, unavailable or inapplicable. Inspect the record before assigning meaning to a blank.

| Columns | Fields or prefixes | Where the values come from |
| --- | --- | --- |
| 1–15 | `patient`, `date`, `time`, `test`, `value`, `unit`, `low`, `high`, `source`, `flag`, `status`, `note`, `code`, `specimen`, `panel` | Current [result fields](imports.md#csv). The record alias may be local. The note is the result comment. The recorded date can differ from both specimen collection and report issue dates. |
| 16–17 | `result_kind`, `qualitative` | Number, bound, text finding or absence. A text finding can have numeric status `missing` because there is no numeric value. Use `result_kind` to distinguish it from an absent result. |
| 18–21 | `source_id`, `source_subject`, `local_id`, `issuer` | Available source observation key, source patient reference, local observation key and issuing namespace. Some keys are derived by the converter. Use them with the source details, never to infer a person’s identity across providers. |
| 22–27 | `mapping_version`, `mapping_evidence`, `rescaled_value`, `rescaled_unit`, `rescaled_low`, `rescaled_high` | Available labeling evidence and any separately scaled copy. The original result and range stay in columns 1–15. |
| 28–33 | `document`, `locator`, `revision`, `issued`, `accession`, `method` | Available report label, location, source version, issue date or time, accession and test method. A revision identifier alone does not indicate which version is later. |
| 34–39 | `code_system`, `unit_code`, `vocabulary`, `normalized_label`, `classification_basis`, `classification_review` | Reported coding context, recognized vocabulary and explanation of the label selected for browsing. A recognized system alone cannot validate the code. |
| 40–46 | `specialty`, `secondary`, `clinical_group`, `subgroup`, `organ_system`, `topics`, `series` | Browsing categories and the separate key used to compare measurements. A unitless absence can mark one unambiguous series without acquiring a unit. |
| 47–53 | `linked_visit`, `source_visit`, `lab`, `encounter`, `visit_start`, `visit_end`, `episode` | Current and source-provided visit links, laboratory classification and available encounter details. Nearby dates alone create no link. A missing end does not establish discharge. |
| 54–56 | `comparable`, `exclusion`, `calculation_version` | Numeric eligibility, reason for withholding a comparison and formula version. Check the reason even for an exact value when clocks disagree. |
| 57–67 | `calendar_` | Reported year, quarter, month, day, ISO week-year and week, weekday, clock precision, UTC, offset and day number since 1970-01-01. A date without a time gains no collection hour. |
| 68–72 | `range_` | Midpoint, width, side, relative position and distance outside the reported limits. Position requires two distinct limits. Source flags remain separate. |
| 73–79 | `day_` | Count of eligible draws, excluded rows, minimum, maximum, median, mean and sample standard deviation for the whole recorded day. The same daily values can repeat on several result rows. |
| 80–94 | `previous_day_`, `previous_reading_` | Most recent eligible earlier day’s median and most recent clearly ordered exact draw. Each has a date, value, calendar days elapsed, difference, percent and change per day when justified. Includes available contributing IDs and elapsed hours for two offset clocks. |
| 95–150 | `prior_30d_`, `prior_90d_`, `prior_180d_`, `prior_365d_` | Four historical windows, each ending the day before collection. They give each eligible day one vote through its median. |
| 151 | `updated` | Source update instant when supplied. Keep this separate from issue and collection times. |
| 152 | `source_status` | Original source status when available. It can differ from the result status used by the viewer. |
| 153 | `original_source_visit` | Original source visit reference when available. The combined record may use a separate local identifier. |
| 154–158 | `body_site`, `interpretation_code`, `specimen_collected`, `observation_effective`, `filler_order` | Optional source evidence. A filler order alone does not establish a specimen accession. For FHIR the main date is the effective observation date. |

Each prior window has 14 fields. `n` counts contributing days. `excluded` counts excluded rows. `min`, `max`, `median`, `mean`, `sd` and `mad` describe the earlier daily medians. `first` and `last` are the actual contributing dates. `slope` estimates change per calendar day. `z`, `robustZ` and `percentile` compare the current reading with that history. Always check the sample size. One previous day can produce an extreme percentile.

For a reproducible comparison, keep the original reports, the matching viewer and encrypted record, the version of any reviewed mapping and the exact query. The [agent workflow](agent-workflow.md) describes what to review before handing a record back to the family.
