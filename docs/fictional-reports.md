# Reading the fictional reports

Choose a case in the practice gallery and open **Results**. Try searching for **LOINC** to see measurements with a test identifier, then choose a measurement to inspect its specimen, unit, method and source. A code tells you which test the report names. Two labs can report the same test differently.

- In Crohn’s care, search for **Sodium** and choose **Hospital lab**. Three serum results span two dates and two metabolic panels. The same laboratory supplied the three results. The clinic’s results stay separate.
- In the mobility example, compare **Hemoglobin** from the 2022 hospital blood counts with a nursery result. The older report lacks some details. A missing reference interval tells you nothing about whether the result was normal.
- In the cardiac example, search for **RVEDVi**. Eight MRI measurements describe the volume of the right ventricle at the end of filling, adjusted for body surface area. The original label is **Right ventricle size**. The report explains what was measured and leaves the contouring method unknown. Each center keeps its own series. The [cardiac MRI review](https://pmc.ncbi.nlm.nih.gov/articles/PMC11921185/) explains the terminology.

These examples show how to read a record. They cannot predict a child’s course or tell you which treatment caused a change.

## What was authored

The table counts the three finished cases. The kit contains four files because the digestive case includes a second version for practicing a correction. Count only the corrected version here. A coded result has a source test identifier, coding system, method, specimen and unit. Some coded results have no reported interval. Some uncoded results have one.

| Example | Coded results | Lab results with both limits | Explicit flags |
| --- | ---: | ---: | ---: |
| Crohn’s | 390 | 636 | 162 |
| Mobility | 51 | 27 | 31 |
| Cardiac | 57 | 47 | 27 |
| All three | 498 | 710 | 220 |

The fictional clinic and hospital labs and Center B provide selected serum chemistry, C-reactive protein, hemoglobin and platelet results. The structured details follow whole series, including the hospital sodium draws and the C-reactive protein reports. A transfer-day report with no collection time still identifies the assay. The Crohn’s correction exercise keeps the same test identity while withholding the disputed number.

The [practice generator](../scripts/enrich_demo.py) adds these details while preparing the fictional packages. It leaves the original gallery source tables untouched. Personal imports never use it. The viewer retains supplied codes, signals when local verification is absent and keeps each source, specimen, method and unit separate. See [how to check dimensions](dimensions.md) and [how to review a local match](localmap.md).

## How to read the intervals and flags

The new intervals appear only on selected older-child reports from the Crohn’s history, the 2022 mobility visits and the 2023 cardiac visits. They illustrate how a laboratory might report serum sodium, potassium, random glucose and whole-blood platelets. No interval was inferred from a child’s results. The neonatal and early infancy reports, bedside tests, original one-sided limits, missing observations and already supplied intervals retain their original detail. In particular, the Crohn’s hospital potassium series keeps the one interval supplied by that laboratory.

A flag is a separate field from the position of a value within the reported interval. For example, the November 13, 2023 cardiac glucose result is 148 mg/dL. Its fictional report shows 70–140 mg/dL and no flag. Four cardiac platelet results also fall outside the displayed interval without a flag. All five remain unclassified in flag counts. The viewer keeps any flag the source actually supplied. A blank flag cannot establish that a result was normal.

## Evidence and limits

The institutions below did not supply these patients or their records. Public test catalogs informed the fictional assay choices, sample types, units and selected intervals. Use the actual issuing lab’s pediatric report for a real person. Do not apply these example limits to another record.

- Mayo Clinic Laboratories provides [serum chemistry result identifiers](https://www.mayocliniclabs.com/test-catalog/overview/113630), [pediatric chemistry methods and limits](https://pediatric.testcatalog.org/show/BMAMA) and [electrolyte methods](https://pediatric.testcatalog.org/show/ELPSR). These examples use indirect potentiometry for sodium and potassium and hexokinase for random glucose.
- The same laboratory describes the standard [serum C-reactive protein assay](https://pediatric.testcatalog.org/show/CRP) and [result identifier](https://www.mayocliniclabs.com/test-catalog/overview/800164). No new C-reactive protein threshold was added.
- The [University of Vermont Medical Center](https://uvmlabs.testcatalog.org/show/LAB294-1) lists automated blood count identifiers. [Mayo’s pediatric blood count catalog](https://pediatric.testcatalog.org/show/CBC) describes the sodium lauryl sulfate (SLS) hemoglobin method. [Essentia Health](https://essentiahealth.testcatalog.org/show/LAB2009) describes platelet counting by impedance and a pediatric interval. The platelet unit stays as printed in the example, with no separate machine unit asserted.
- Individual [LOINC](https://loinc.org/) identifiers accompany fictional observations. See the [Regenstrief Institute terms](https://loinc.org/kb/license), including sections 8 and 10, before redistributing or adapting this material. The viewer includes no terminology release or automatic code assignment for personal records.

The source checks support the engineering examples. They do not constitute clinical sign-off.
