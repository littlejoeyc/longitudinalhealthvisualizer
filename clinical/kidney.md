# Finding results during a pediatric kidney visit

Think of these groups as an index to the reports a family already has. Use the original report to check the specimen, units, collection time, laboratory and any correction. A pediatric care team can explain what a result means for a particular child.

| Browse under | Examples to look for | Try searching for |
| --- | --- | --- |
| Kidney function | Creatinine, cystatin C, blood urea nitrogen, reported eGFR | SCr, CysC, BUN |
| Electrolytes | Potassium, sodium, chloride, bicarbonate, total carbon dioxide | K+, Na+, HCO3, CO2 |
| Urine | Albumin or protein relative to creatinine, urine pH | UACR, UPCR |
| Blood counts & iron | Hemoglobin, platelet count, ferritin, transferrin saturation | Hgb, platelets, TSAT |
| Bone & minerals | Calcium, phosphorus, parathyroid hormone, 25-hydroxyvitamin D | Phosphate, PTH |
| Growth & pressure | Height, weight, systolic and diastolic pressure | Stature, SBP, DBP |
| Other | Unrecognized labels or some inconsistent specimen descriptions | The wording on the report |

## What the labels can tell you

Try **UACR** to find the urine albumin/creatinine ratio. **UPCR** finds the urine protein/creatinine ratio. Keep the two results separate. For a report labeled simply “Creatinine”, a specimen labeled “Urine” puts it in the urine group. If the specimen is blank, the same label appears under kidney function. Check the specimen before relying on this grouping.

The index uses a short list of English labels and abbreviations in [catalog.js](../src/catalog.js). Lookup ignores capitalization, extra spaces and some punctuation. It checks the test name against whole labels. Search can also match words elsewhere in the result, so short queries may return unrelated entries. Aliases never rewrite the report, combine chart series, translate units or assign clinical codes. Matching names alone cannot establish that two methods are comparable.

## What a chart cannot tell you

- A reference interval can depend on age and laboratory method. Use the interval on the corresponding report. The example intervals are invented. A flag shows what was entered, without ranking clinical urgency.
- A result such as `<8` gives a limit. Its precise value is unknown. A missing result has no number. Neither supplies an exact point on a trend.
- The chart shows reported estimated glomerular filtration rate (eGFR). The optional [Calculations view](../docs/estimates.md) can check a CKiD U25 estimate separately using selected historical inputs. Confirm the equation, measurements and clinical context with the care team. Estimates from different equations can differ.
- A group is a way to find information. It cannot determine whether a test is needed, diagnose a condition, establish a treatment target or tell you when to seek care. No clinician validation of this index is claimed.

## Public reading and reuse

These links open external websites. The offline app does not contact them.

- The US National Institute of Diabetes and Digestive and Kidney Diseases (NIDDK) describes [kidney disease in children](https://www.niddk.nih.gov/health-information/kidney-disease/children), including urine and blood tests, growth and blood pressure.
- NIDDK discusses [pediatric eGFR equations](https://www.niddk.nih.gov/research-funding/research-programs/kidney-clinical-research-epidemiology/laboratory/glomerular-filtration-rate-equations/children-adolescents-young-adults), [anemia](https://www.niddk.nih.gov/health-information/kidney-disease/anemia) and [mineral and bone disorders](https://www.niddk.nih.gov/health-information/kidney-disease/mineral-bone-disorder) in more detail.
- The US National Library of Medicine's MedlinePlus explains [basic metabolic panels](https://medlineplus.gov/lab-tests/basic-metabolic-panel-bmp/) and [why reference ranges vary](https://medlineplus.gov/lab-tests/how-to-understand-your-lab-results/).

The original prose and groupings here are offered under CC0-1.0 to the extent the project holds rights. The links provide background only. The project uses an original implementation of the published arithmetic. Linked articles, images, coefficient tables and terminology datasets remain with their respective publishers. Each linked publisher retains its own terms. Listing a source implies no endorsement.
