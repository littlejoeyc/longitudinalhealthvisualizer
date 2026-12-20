# Checking a historical calculation

Open **Calculations** for a temporary comparison with a report. Start by checking the person and the collection date on the original. Choose the inputs yourself. Check the units, specimen, assay, method and collection together. If any detail needed for the calculation is missing or uncertain, leave it blank.

The viewer uses the current reviewed record. A corrected value can differ from what was available on the collection date. Calculations stay separate from reported results. Changing inputs clears the output. Neither selections nor calculated values enter the encrypted file, the charts or the visit brief. The viewer does not infer a diagnosis, explain the cause of a change, set a target or give treatment advice.

## Compare a documented care target

Choose **Compare with a documented care target**. This is an arithmetic check of a goal the care team actually recorded. The viewer never chooses a goal from a reference interval, an average or a diagnosis.

1. Select one measurement series. Check the original name, specimen, method, source, code and unit.
2. Select the dated clinical entry that documents the care team's goal. Read the full text and confirm it against the original. The entry must have a source or author, and its date must be on or before the first chosen day. The viewer cannot establish whether the goal was approved, changed or withdrawn.
3. Enter the exact value, inclusive range, minimum or maximum and the matching reported unit. Use only the full calendar days documented as applicable, including both endpoint dates. Stop before a later change. A strict inequality, partial-day change or uncertain period is outside this tool's scope.
4. If useful, enter a birth date to display completed years on each recorded date. The viewer compares calendar month and day, so February 29 advances on March 1 during a non-leap year. This optional input is temporary and never feeds the U25 estimates.
5. Verify the selections and choose **Compare with documented target**. Select a recorded date to inspect its source. Change an input to clear the comparison.

The table keeps each eligible draw and counts distinct days separately. It shows the unsigned distance from a single value, or the amount beyond the applicable limit. Distance is zero at the target or anywhere inside the documented bounds. Boundaries count as included. For a one-sided target, zero means the stated limit was met. No severity or treatment decisions follow from the distances. The [measurement eligibility rules](metrics.md) apply. Measurements from other series or outside the period are left out entirely. The unavailable count covers excluded rows in the selected series and period.

## Which reports qualify for serum calculations

The menus require recognized whole labels, exact positive results, the specified units and a named source. Qualified, missing and qualitative results, entries with conflicting code systems or unit codes and the generic FHIR source are excluded. A label match is only a way to find potential inputs. Confirm the identity of each measurement on its report.

The viewer rejects a conflicting label when the supplied coding system identifies LOINC and the code is one of the [six listed laboratory identifiers](../THIRD_PARTY_NOTICES.md#loinc). This narrow check does not verify the source report. Other codes, bare identifiers and label-only results can still appear as unverified candidates. Never infer a code from a familiar label.

For FHIR results, the recorded time describes observation. Confirm the actual draw on the original report. A separately recorded specimen timestamp that differs from the observation timestamp excludes the row from these calculations, even if different representations describe the same instant. Multiple serum inputs must match on any additional observation and collection timestamps and body site. Missing detail on only one input prevents combining them.

For these calculations the project deliberately supports a narrow set of records.

- Choose serum measurements with a collection time. Use only results from one draw. When there are multiple serum inputs, the recorded person, calendar date, time, specimen, laboratory and issuer must match. Check the matching accession in the original. When all accession fields are empty, the viewer requires a matching named panel and your confirmation of the draw. Do not combine reports based on a time or panel alone.
- Use a measured height in centimeters on that collection date for any creatinine estimate. It may have been recorded separately. Never substitute today's height or a growth chart estimate.
- All calculated numbers are approximations. A blank or unavailable estimate is a reason to check the documentation. It says nothing about disease severity.

## CKiD U25

[NIDDK](#methods-and-public-references) recommends enzymatic creatinine measurement. IDMS traceability alone cannot identify the assay method. Check with the laboratory if the method is unclear.

Use the care team's guidance for applicability. The tool requires confirmation of stable mild-to-moderate chronic kidney disease and suitability of the equation at the time of collection. Leave the estimate blank during dialysis, acute kidney injury, unstable kidney function or any uncertainty. These checks require a person's review. The viewer cannot determine those facts from a list of results.

Use the recorded age in years at collection, including fractions, from 1 through 25 inclusive. Select the sex parameter used for the equation. The calculation uses the age-dependent coefficients from NIDDK tables 1 and 2. It does not infer age, sex, assay suitability or clinical status.

| Choice | Required evidence | Arithmetic |
| --- | --- | --- |
| Creatinine | IDMS-traceable serum creatinine in mg/dL and measured height in cm | Multiply the applicable creatinine coefficient by height in meters and divide by serum creatinine. |
| Cystatin C | IFCC-standardized serum cystatin C in mg/L | Divide the applicable cystatin coefficient by serum cystatin C. |
| Both markers | All the above from the same date and a single serum draw | Average the two estimates before rounding. |

The display rounds eGFR to a whole number in mL/min/1.73 m². NIDDK describes the combined estimate as preferable when both markers are available. An estimated value has uncertainty even when the inputs are correct. Review discrepancies and the laboratory's own equation with the care team.

## Serum arithmetic

- The anion gap calculation subtracts the sum of chloride and bicarbonate from sodium. All three measurements must be in mmol/L. This version excludes potassium and does not adjust for albumin. It does not substitute a total carbon dioxide result or a blood gas calculation for a serum bicarbonate result.
- The chloride-to-sodium ratio divides serum chloride by serum sodium, both in mmol/L. The resulting ratio has no unit.

Neither calculation assigns a reference interval or clinical interpretation. Results may differ from the laboratory's method.

## Methods and public references

Formula version `review-2` uses an [original implementation](../src/estimates.js). The [fictional arithmetic tests](../tests/estimates.cjs) include age-boundary checks, independent expected values, mixed-source exclusions and input changes. These tests do not establish clinical validation.

- NIDDK, [eGFR equations for children, adolescents and young adults](https://www.niddk.nih.gov/research-funding/research-programs/kidney-clinical-research-epidemiology/laboratory/glomerular-filtration-rate-equations/children-adolescents-young-adults), CKiD U25 tables 1 and 2 and combined equation.
- NIDDK, [clinical measurements and eGFR accuracy](https://www.niddk.nih.gov/research-funding/research-programs/kidney-clinical-research-epidemiology/laboratory/factors-affecting-egfr-accuracy/clinical-measurements), limitations of filtration markers.
- Merck Manual Professional Edition, [acid-base disorders](https://www.merckmanuals.com/professional/nephrology/acid-base-regulation-and-disorders/acid-base-disorders), anion gap convention.
- [Retrospective comparison of chloride measures](https://pmc.ncbi.nlm.nih.gov/articles/PMC8084199/), serum chloride-to-sodium ratio convention only.

These links provide background. The viewer makes no request to these sites.
