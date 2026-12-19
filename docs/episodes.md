# Compare visits

Use this offline view to ask how the same measurement changed around several visits. A visit can be an emergency evaluation, an admission, a planned appointment or another documented encounter. Compare visits uses all current results, even when Trends has a narrower date filter. It does not add links or modify the record.

## Try a comparison

1. Open **Compare visits**. The fictional examples start with sodium during the dehydration admission, hospital C-reactive protein in the mobility story or Center B C-reactive protein in cardiac care. For personal records, the initial selection includes up to three recent acute visits. If none have an acute classification, the viewer selects up to three recent visits of any kind. Check the dates and visit types.
2. Expand **Choose visits** to select visits individually or add all matching a search and type. Filters narrow the choices without clearing earlier selections. **Clear selection** removes every selection, including hidden ones. Only visits with an identifier and exact start date participate.
3. Choose one measurement and the number of calendar days on each side. Pick any whole number from 1 through 30, or choose 60, 90, 180, 365 or 730 days. The measurement selector separates recorded test, unit, source, specimen, code, method and issuer where supplied. Check original methods before comparing.
4. The center shows the first and last eligible readings inside each window. Select **Use only linked results inside each visit** to limit the center to documented associations. The nearest readings before and after stay visible for context. Select a reading to check its original result.
5. Open **Review all results** for limits, missing entries, text findings and uncertain times. Check unexpected timing against the visit note. **Linked treatment and order entries** opens separately when there is source evidence. A prescription, order or review alone cannot establish use or effect.

From **Care timeline**, open **Compare dates**, then **Add to Compare visits** to carry over the measurement, visit and number of days. Comparison selections stay in this session and clear on lock.

## How the windows work

| Part | Meaning |
|---|---|
| Before | From the start date minus the requested days through the day before the visit. A measurement before a known start time on the start date can also appear here. |
| Visit window | Includes the start and end. If there is no end, the viewer uses the recorded visit date. That convention cannot establish discharge. |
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

Each line represents one observation in one selected visit window. Different windows can include the same observation. The export omits visits without matching rows and results outside the requested windows, even when linked. With the linked-only option, the center and uncertain timing sections include only explicitly linked rows. Before and after retain nearby results. No patient alias field, source record IDs, notes, treatment entries, review text or prior versions are exported. The CSV cannot replace the encrypted record.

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
