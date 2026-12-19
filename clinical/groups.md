# Find a result across specialties

Start with the report's exact wording. If the lab used another name, try a search below. **Other** keeps unfamiliar labels visible. The group menu shows only groups present in the record. A test can match several searches and still has one group.

| Browse under | Try searching for | What to check on the report |
| --- | --- | --- |
| Kidney function | nephrology, SCr, eGFR | Measured or estimated, and which method |
| Electrolytes | K+, sodium, bicarbonate | Specimen and unit |
| Urine | UACR, UPCR, urine calcium | Albumin or total protein, ratio or concentration |
| Blood counts & iron | anemia, CBC, TSAT, MCV | Absolute count or percentage |
| Bone & minerals | phosphate, PTH | Total or ionized calcium |
| Growth & pressure | stature, BMI, SBP | Actual measurement or percentile |
| Gut & digestion | gut, fecal calprotectin, lipase | Sample type |
| Inflammation & immunity | CRP, ESR, IgA | Exact assay label |
| Heart & exercise | cardiology, RVEF, peak VO2 | Chamber, method and whether a percentage is predicted |
| Mobility & therapy | gait, walking, school route breaks | Distance, setting and assistance |
| Symptom logs | pain days, headache days | Who recorded the count and for what period |
| Glucose & hormones | endocrine, A1c, thyroid | Fasting status if documented, free or total hormone |
| Liver & proteins | ALT, bilirubin | Direct, indirect or total |
| Cholesterol & fats | lipids, LDL | Direct or calculated |
| Medication levels | infliximab trough, adalimumab trough | Product, assay, timing and units reported by the laboratory |
| Blood gases & bedside tests | pH, pCO2, calculated bicarbonate, lactate | Specimen, sample timing and whether a value was calculated |
| Breathing & oxygen | SpO2, FEV1 | Method, value or ratio |
| Blood clotting | coagulation, INR | Exact test name |

For example, **anemia** can find a hemoglobin result and a ferritin result. This search works even when neither report mentions anemia. It cannot establish a diagnosis. **Mobility** can find both a walking speed and a count of leg pain days. Keep the source and observation period with each. Use a family note for a recollection or an uncertain date. The viewer never turns a note into a measured result.

## How matches work

[The catalog](../src/catalog.js) compares whole English test labels after folding case, spaces and selected punctuation. A short label such as **Creatinine** can route to **Urine** when that specimen is explicit. With no specimen it appears under **Kidney function** and the specimen stays blank. Unrecognized sample descriptions and many conflicts fall back to **Other**. Word matching cannot verify a sample. Always check the report.

Search also reads row text, so short queries can match unrelated entries. The catalog leaves the original label, unit, method, code, status, ranges and flags alone. It never merges results, calculates scores, ranks urgency or recommends a test. See the [kidney guide](kidney.md) and [resource index](../resources/INDEX.md).

## Why similar names can appear in different charts

Two tests may share a suggested label or specialty and still need separate charts. Look at the original unit, specimen, method and source. **Hgb** and **Hemoglobin** can appear in the same search while retaining their own series. A new method in a local package can split a series even if the printed test name stays the same. If a report supplies no method, review the original before comparing.

The [dimensions guide](../docs/dimensions.md) explains the suggested specialty, secondary specialties, system, subgroup and topics. These categories describe ways to browse a record. The care team and clinical meaning come from the original records. A supplied vocabulary name identifies the coding system and does not certify the individual code.

## Further reading

Courtesy of MedlinePlus from the National Library of Medicine. These external links give general background on [blood counts](https://medlineplus.gov/lab-tests/complete-blood-count-cbc/), [iron tests](https://medlineplus.gov/lab-tests/iron-tests/), [stool calprotectin](https://medlineplus.gov/lab-tests/calprotectin-stool-test/), [A1c](https://medlineplus.gov/lab-tests/hemoglobin-a1c-hba1c-test/) and [other tests](https://medlineplus.gov/lab-tests/). The groups are independently written navigation aids. They have no claimed clinical validation.
