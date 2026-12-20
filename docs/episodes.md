# Compare visits

Start with a question such as “Which test did the clinic repeat after emergency care?” **Acute visits and follow-up** uses explicit links across the record. **Date windows** shows what else was recorded nearby. Both use current results across all dates, even with a narrower Trends filter. A shared date cannot establish a relationship or a cause.

## Try a comparison

1. Open **Compare visits**. The first view selects emergency and urgent visits when available. Otherwise it starts with admissions, or up to three recent visits if there are no acute visits. The three fictional gallery examples keep their own starting visits and measurements.
2. Expand **Choose visits** to check the dates and visit types. Filter by year, topic or type and select individual visits, or use **Add all matches**. Filters leave earlier selections intact. **Clear selection** clears all selected windows, including hidden ones. Only visits with an identifier and exact start date participate.
3. Pick a **Measurement**. The viewer keeps test, unit, source, specimen, code, method and issuer separate where supplied. A test with the same name may have several entries. Check the original methods and units.
4. Check the acute visit, hospital stay and outpatient rows separately. Select a visit name for its note or a result for its original details. Check each recorded time against the original. Look for a separate specimen collection time and keep distinct draws on the same day apart. **Open episode note** appears when an imported source note for the episode is available.
5. Verify the proposed visits against the original record before choosing **Confirm pair**. If the source does not support the pairing, leave it unconfirmed. You can also **Choose another visit**, check its source and explicitly **Confirm selected pair**. **Undo confirmation** returns to the suggestion, if any.

From **Care timeline**, open **Compare dates**, then **Add to Compare visits** to carry over the measurement, visit and number of days.

## Check the follow-up

For example, a fictional emergency visit has two results on Monday. Two more draws belong to an admission that starts that afternoon. An unrelated clinic reports a value on Tuesday. A clinic in the same documented episode has another result the next Monday. The suggested visit is seven calendar days from the emergency visit. Tuesday’s result belongs in the nearby dates. The admission keeps its own row.

- A shared source episode identifier, a direct visit reference or an explicit link from both visits to one Episode note connects the visits. The episode can extend beyond the chosen date window. Selecting an admission and its emergency visit usually shows the admission within that emergency comparison. Each selected encounter still has its own date window.
- Suggestions use the first reported draw for the chosen series linked to a later clinic, follow-up or telehealth visit in that group. The draw must fall within its own visit. A clinic that overlaps a linked hospital admission is excluded from suggestions. Only the structured encounter type is used for classification. Some older imports label clinic encounters as **Other**. Check the original visit, then use **Confirm as follow-up** on a linked later visit if appropriate. A display label or a mention of follow-up in the visit reason alone is insufficient.
- A later day or comparable clocks must place the visit after the acute visit. The interval shown counts calendar days from one visit start to the other. Check the displayed dates and offsets. The viewer checks the collection times against both visits and linked admissions. It withholds the suggestion and change if the first draw is unclear, the clocks conflict, or an ongoing visit or stay has no documented end. Even after you confirm the visits, an uncertain change stays blank. Missing results and directly linked draws outside visit dates remain visible for review.
- **Choose a later visit** is available when there is an alternative and no suggestion. Choices can include other visit types and visits without a matching result. An explicit selection without a record link is labeled **Family choice only**. It never adds or changes a source link. A closer result cannot substitute for a missing linked result.
- A confirmation pairs two visits across measurements. The viewer subtracts the first reported result at the acute visit from the first at the chosen visit only when both are exact, eligible and ordered. A limit, text result or unresolved first draw leaves the change blank. Change the measurement to review the same pair for another test.

Use **Save** to keep explicit selections, the measurement, the window and link settings, and confirmed visit pairs. Simply opening the view does not save its suggestions. Check the AutoSave status. After reopening the saved file, check the visits and the current values. If a source visit changes, recheck the affected choices. A removed series needs a replacement measurement. Clearing the selected windows leaves confirmed pairs available under **Show confirmed pairs**. Undo any confirmations you want to remove before saving.

## Check nearby dates

Choose 1 through 30, 60, 90, 180, 365 or 730 calendar days on each side. **Use only linked results inside each visit** limits the center of the date window to documented associations. The nearest eligible readings before and after remain visible for context. These can include an inpatient draw, a different visit or an unlinked result.

Open **Review all results** for limits, missing entries, text findings and uncertain times. Check unexpected timing against the visit note. **Linked treatment and order entries** opens separately when there is source evidence. A prescription, order or review alone cannot establish use or effect.

## How the windows work

| Part | Meaning |
|---|---|
| Before | From the start date minus the requested days through the day before the visit. A measurement before a known start time on the start date can also appear here. |
| Visit window | Includes the start and end. If there is no end, the date window uses the recorded visit date. That convention cannot establish discharge or close an ongoing admission for a follow-up comparison. |
| After | Through the recorded end date plus the requested days. A measurement after a known end time on the same date can also appear here. |
| Timing unclear | The result is on a timed boundary date, but the available clocks cannot place it reliably. These rows stay visible and out of the change calculation. |
| Linked outside window | The record directly associates this result with the visit, but its date lies outside the selected span. Check the originals. |

The outer boundaries use the dates on the records. A clock with an explicit offset is comparable to another offset clock. Two local clocks can be compared as written. A missing clock or a mix of local and offset clocks cannot resolve order within the same day. Hour offsets appear only when both clocks have known offsets. A missing time never becomes a midnight measurement.

Emergency and inpatient phases stay separate when they have separate source records. **Add linked visits** uses a common source episode identifier or a direct documented visit relationship. Selecting two visits or sharing a date does not create an episode. A result can fall inside several windows. The summary counts each current source row once and separately reports how many appear in multiple windows. An association still belongs only to the documented visit.

## Reading the change

Only exact, final or corrected current readings with a unit and identified source enter the calculation. The viewer excludes conflicting units or coding details, unverified values, bounds, qualitative findings, missing results and superseded versions. Unknown methods remain unknown. A unitless missing entry can appear as context only when it maps to one unambiguous series. See [clinical grouping](../clinical/groups.md) and [longitudinal calculations](metrics.md).

A unique first and last reading are required. With known offsets the viewer compares actual instants. Otherwise it uses recorded days and comparable clocks within the day. Tied endpoints or unresolved times leave the affected endpoint and change blank. A singleton has no change. Two separate equal readings have a change of zero. The viewer subtracts the first recorded decimal from the last in the original unit.

For example, a fictional visit has exact readings of 4.2 and 4.5 units followed by a result reported only as less than 5. The change between the two exact readings is +0.3 units. The limit remains visible. The last exact result may have been collected well before the visit ended.

A medication review can cite a specific revision of the visit itself or a dated source note linked to the visit. A changed or removed source needs review in **Medications** before the viewer can associate that decision with a visit again. A timing pattern does not establish a cause or recommend a change in care.

## Export one comparison

**Export comparison** opens a separate confirmation. The resulting CSV is unencrypted. Review the measurement, window size, selected visits and counts, including those on other pages. Confirm only if you want a private analytical copy. The file can identify someone through dates, source descriptions or distinctive results. Check where downloads and backups go. Keep this file out of the project, issue trackers, shared folders and hosted tools. Open columns as text to preserve signs, decimals and dates.

The comparison CSV covers **Date windows** only. Family confirmations and changes between paired visits stay out of this export. Each line represents one observation in one selected visit window. Different windows can include the same observation. The export omits visits without matching rows and results outside the requested windows, even when linked. With the linked-only option, the center and uncertain timing sections include only explicitly linked rows. Before and after retain nearby results. No patient alias field, source record IDs, notes, treatment entries, review text or prior versions are exported. The CSV cannot replace the encrypted record.

| Columns | Interpretation |
|---|---|
| `visit`, `episode`, `result` | Temporary references valid only in this file. The episode key is populated only when an explicit episode identifier exists. |
| `start`, `end`, `last_date`, `days_each_side` | Recorded visit boundaries, effective last calendar date and window width. A missing end stays blank. |
| `windows`, `relationship`, `phase` | Number of exported windows containing the result, link to this visit or another visit or none, and timing bucket. Count distinct result keys to avoid counting overlapping observations twice. |
| `days_from_start`, `days_from_last_date` | Collection day minus boundary day on the recorded calendar. |
| `hours_from_start`, `hours_from_end` | Signed elapsed hours with explicit offsets. Blank when unavailable. |
| `value`, `qualitative`, `low`, `high`, `flag` | Reported value including any comparator, text finding, limits and flag. Blank limits stay blank. |
| `eligible`, `phase_first`, `phase_last`, `phase_change` | Whether that reading can contribute, references to the two endpoint readings and the signed difference for that phase. Phase details repeat on each line of that phase. Never sum those repeated differences. |

A leading apostrophe protects formula-like text when necessary. To keep memory bounded the viewer declines extracts over 25,000 lines of data or 12 million text units. Shorten the window or select fewer visits if needed.

## Follow a fictional handoff

In the Crohn’s example, find the May 2023 hospital admission. **Add linked visits** brings in the emergency evaluation. The two encounters have the same episode identifier. Emergency care ended when inpatient care began at 12:05 on May 15. The clocks in this example use UTC−07:00. The first hospital sodium of 132 mmol/L was collected 11 minutes after transfer. The next readings were 135 that evening and 138 the next morning. The daily median for May 15 is 133.5. A daily median and a single draw answer different questions.

Choose **C-reactive protein** from the hospital. The report names the admission but supplies no time on the day of transfer. Look for it under unclear timing. This measurement cannot establish a change within either encounter. A result can appear in two windows without being two samples.
