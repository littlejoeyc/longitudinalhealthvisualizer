# Reading a measurement in context

Start with the original result, date, laboratory, units and reference interval. A change from the previous reading and a difference from the person's usual values answer different questions. A result can also change because the lab changed its method. Check the originals before drawing conclusions.

For example, two exact readings of 2 and 8 on Monday give that day a median of 5. A third reading of `<9` remains visible as a limit. A Wednesday reading of 20 is 15 above Monday's median, or 7.5 per calendar day. The change from Monday's last exact draw is 12 if the recorded collection times establish that 8 came last. These are descriptive comparisons. They do not identify a cause, rate severity or establish a target.

## Results worth discussing

In **Trends**, use **Results worth discussing** to look for a test outside the reported range on two or more dates in the selected period. A day with several outside readings counts once. A later result in range leaves earlier exceptions visible. The date window applies across all tests, even when you have selected one chart. Choose **See trend** to open a chart or expand **Inspect all draws, events and visit selections** to check individual readings.

Compare each measurement with the limits printed on that report. Limits can change between draws. A result without usable limits cannot establish that it was in range. An assessable date has at least one exact result that can be classified. A single limit can establish only a crossing. See **Results not assessed** for exclusions. Check the original flags separately. Review dates, sources, units and methods before interpreting a pattern. The two-date threshold is a display choice. It cannot establish a diagnosis or urgency.

Open **Visits and events** for a draw. A **Linked visit or episode** has an explicit link. **Nearby by date only** shows other entries within seven days either side, inside the selected period. Read the original notes. An order alone cannot confirm a treatment was given. Nearby dates cannot establish a connection. Choose **Include in visit summary** for selected results, then **Prepare visit**. You can add a temporary question before opening the preview. Temporary questions clear when you lock or close the page. Consider asking “What follow-up has been done, and what should we check next?”

## What counts

The [local calculations](../src/metrics.js) use formula version `daily-2`. Run `Metrics.compute(currentRows)` on the full set of current observations. Look up a result with the original row object in the returned map. The optional second argument is a function returning that row's source metadata. Supply current rows after review. Earlier versions stay in history. The calculations describe the current corrected record by recorded date. They cannot show exactly what information a person had at an earlier appointment.

- An eligible reading is an exact decimal with a unit and an identified source, marked final or corrected. The generic FHIR source, bounds, qualitative results, missing values and conflicting unit or coding metadata do not count as measurements. An unassigned unit on a missing result can mark a gap when only one otherwise matching series exists. No value or unit is filled in.
- For [supported catalog links to LOINC](../THIRD_PARTY_NOTICES.md#loinc), the reported label and specimen must resolve to the expected catalog entry before comparison. Exact long names from the identifier notice are recognized for this check alone. A disagreement or unresolved name leaves the source visible and the measurement out of calculations. Other codes and local aliases do not verify test identity. A bare number never implies a coding system.
- A recognized interpretation code and contradictory flag such as normal versus critical high leave the flag unclassified and the reading out of calculations. The viewer retains both fields. It recognizes only explicit high, low, normal and abnormal terms and abbreviations. Unfamiliar wording alongside a normal code requires review and is excluded. An explicit abnormal code remains flagged if the wording is unfamiliar. Check the original report for any unresolved interpretation.
- Comparisons require the same patient, original test label, unit, source, specimen, body site, code and applicable coding system, method and issuer. These are [strict series keys](../src/dimensions.js). Only the exact broad blood-specimen display variants documented in [clinical dimensions](dimensions.md) may share a key when the explicitly supplied LOINC identity and all other context agree. A shared panel or an unverified spelling suggestion cannot combine series. Unknown method on both records does not establish equivalence. Check the reports.
- Calendar fields use the recorded date, including its ISO week and week-year. Only an explicit offset permits conversion to UTC. Date-only records have no inferred hour. A change in offset can put a reading from an earlier calendar day after the current instant. Comparisons are withheld if the recorded times establish that conflict.
- A daily summary covers the complete recorded day, including later draws on that date. It is retrospective. The previous-day comparison and all prior windows exclude that whole day, including earlier draws. The separate previous-reading comparison can use a clearly ordered earlier draw that day. Ambiguous clocks or a tie for the preceding reading leave this comparison blank.
- A missing number means unavailable or inapplicable. Zero is a value. Counts describe the available records only.

## Timestamps and comparisons

The recorded date is the observation date for FHIR results. It can differ from specimen collection. Daily summaries and windows follow the recorded date. For consecutive days with explicit offsets, the previous reading follows the latest uniquely earlier instant. For example, 23:00 at UTC−07 is one hour later than 01:00 at UTC−04 on the next local date. A subsequent reading can therefore have different predecessors by calendar day and by instant.

Histograms and heatmap shading exclude the generic FHIR source. The unshaded readings remain available. Paired analysis requires matching recorded times, sources, issuer details, body sites and any separate observation and collection timestamps. A discrepancy between observation and specimen time prevents pairing. Matching timestamps do not establish one draw. Two nonconstant pairs always produce a correlation of +1 or −1, so this viewer requires at least three pairs and variation in each series before displaying Pearson r.

## Check a baseline

Open **Changes**, choose a collection, then expand **Daily summary and earlier baselines** and **Check the readings behind a baseline**. Choose 30, 90, 180 or 365 days. Open a collection to see its original values. The table repeats the daily median beside each reading for context. Every contributing day counts once. An excluded reading contributes nothing, even on a day with a median. When the timestamps conflict, the affected comparison is withheld.

## Calculation dictionary

| Field | Definition |
| --- | --- |
| `reference` | With two limits L and H, midpoint is (H + L) / 2 and width is H − L. A positive width gives position (2 × value − H − L) / width. Position is −1 at L, 0 at the midpoint and +1 at H. It can extend beyond those values. |
| `side`, `distance` | The direction and nonnegative distance beyond a supplied limit. Distance is zero inside a complete interval. With one limit, only a proven excursion has a distance. This arithmetic preserves the laboratory flag separately. |
| `daily` | Number of exact readings, excluded rows, smallest and largest, arithmetic mean, median and sample standard deviation (SD). The summary retains the contributing rows and available source identifiers. |
| `previous` | Most recent earlier recorded date with an eligible reading. Compare the current value with that date's median. Retain the prior day, its exact input rows and available source identifiers. |
| `previousReading` | Most recent unambiguously earlier eligible draw, with its source row and ID if available. Elapsed hours require two explicitly zoned timestamps. |
| `delta`, `percent`, `velocity` | Current value minus the comparison value. Percent is 100 × delta / comparison value for a nonzero denominator. Velocity divides delta by elapsed calendar days for a positive day count. |
| `windows[N]` | From N calendar days earlier through yesterday, inclusive. N is 30, 90, 180 or 365. One median per eligible day prevents a busy collection day from dominating. `n` counts contributing days. `excluded` counts excluded rows. First and last are the actual contributing dates. |
| `mean`, `median`, `min`, `max`, `sd` in a window | Summary of the prior daily medians. SD uses the square root of the sum of squared deviations from the mean divided by n − 1 under the radical. It requires two days. |
| `slope` | Least-squares slope of the daily medians against actual calendar day numbers. Divide the sum of products of centered day and value by the sum of squared centered days. Requires at least two contributing dates. |
| `z`, `mad`, `robustZ` | Z is (current − mean) / SD. MAD is the median absolute distance from the median. Robust Z is 0.6744897501960817 × (current − median) / MAD. Zero or absent denominators leave the respective scores blank. |
| `percentile` | 100 × (number below + half the ties) / n, comparing the reading with the prior daily medians. Even a single prior day can give an extreme percentile. Always read the count. |

Decimal comparisons and sums use scaled integers before conversion for display. The [fictional regression suite](../tests/metrics.cjs) compares rolling values with an independent calculation, including repeated draws, very small differences, missing values, leap dates, changed methods, tied clocks and empty windows.
