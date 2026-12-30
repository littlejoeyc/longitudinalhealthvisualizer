# Reading the fictional reports

Choose a case in the practice gallery and open **Results**. Try searching for **LOINC** to see measurements with a test identifier, then choose a measurement to inspect its specimen, unit, method and source. A code tells you which test the report names. Two labs can report the same test differently.

- In the digestive example, choose **Hospital lab** and **Sodium**. Compare the emergency result with four ward draws. The two visits share one episode.
- In the mobility example, compare school-age blood counts with the nursery panels. The two sources have different levels of detail.
- In the cardiac example, search for **RVEDVi**. Eight scans report **Right ventricle size**, indexed to body surface area. The viewer keeps each center’s series separate.

These examples show how to read a record. They cannot predict a child’s course or tell you which treatment caused a change.

## What was authored

The table counts the three finished cases. The kit contains four files because the digestive case includes a second version for practicing a correction. Count only the corrected version here. A coded result has a source test identifier, coding system, method, specimen and unit. Some coded results have no reported interval. Some uncoded results have one.

| Example | Coded results | Lab results with both limits | Explicit flags |
| --- | ---: | ---: | ---: |
| Crohn’s | 468 | 311 | 20 |
| Mobility | 57 | 41 | 11 |
| Cardiac | 45 | 32 | 13 |
| All three | 570 | 384 | 44 |

The fictional clinic and hospital labs and Center B provide selected serum chemistry, C-reactive protein, hemoglobin and platelet results. The structured details follow whole series, including the hospital sodium draws and the C-reactive protein reports. A transfer-day report with no collection time still identifies the assay. The Crohn’s correction exercise keeps the same test identity while withholding the disputed number.

The [practice generator](../scripts/enrich_demo.py) adds these details while preparing the fictional packages. It leaves the original gallery source tables untouched. Personal imports never use it. The viewer retains supplied codes, signals when local verification is absent and keeps each source, specimen, method and unit separate. See [how to check dimensions](dimensions.md) and [how to review a local match](localmap.md).

## How to read the intervals and flags

The generator adds selected two-sided limits only to designated reports. The windows are September 2015 through November 2026 for the digestive example, January 2023 through October 2026 for mobility, and February 2024 through May 2025 for heart care. Existing limits stay in place. A school-age limit never carries over to a nursery panel.

For the April 21, 2025 cardiac glucose result, the fictional laboratory printed 163 mg/dL with an interval of 70–140 and left the flag blank. The viewer can show its position relative to the interval while counting it as unclassified in the source flag totals. An empty flag cannot establish that a value was normal.

## Evidence and limits

The institutions below did not supply these patients or their records. Public test catalogs informed the fictional assay choices, sample types, units and selected intervals. Use the actual issuing lab’s pediatric report for a real person. Do not apply these example limits to another record.

- Mayo Clinic Laboratories provides [serum chemistry result identifiers](https://www.mayocliniclabs.com/test-catalog/overview/113630), [pediatric chemistry methods and limits](https://pediatric.testcatalog.org/show/BMAMA) and [electrolyte methods](https://pediatric.testcatalog.org/show/ELPSR). These examples use indirect potentiometry for sodium and potassium and hexokinase for random glucose.
- The same laboratory describes the standard [serum C-reactive protein assay](https://pediatric.testcatalog.org/show/CRP) and [result identifier](https://www.mayocliniclabs.com/test-catalog/overview/800164). No new C-reactive protein threshold was added.
- The [University of Vermont Medical Center](https://uvmlabs.testcatalog.org/show/LAB294-1) lists automated blood count identifiers. [Mayo’s pediatric blood count catalog](https://pediatric.testcatalog.org/show/CBC) describes the sodium lauryl sulfate (SLS) hemoglobin method. [Essentia Health](https://essentiahealth.testcatalog.org/show/LAB2009) describes platelet counting by impedance and a pediatric interval. The platelet unit stays as printed in the example, with no separate machine unit asserted.
- Individual [LOINC](https://loinc.org/) identifiers accompany fictional observations. See the [Regenstrief Institute terms](https://loinc.org/kb/license), including sections 8 and 10, before redistributing or adapting this material. The practice adapter assigns these codes only to the fictional packages.

The source checks support the engineering examples. They do not constitute clinical sign-off.
