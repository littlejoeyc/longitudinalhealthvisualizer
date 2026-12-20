# Practicing a correction in the Crohn’s example

A result in an export can lag behind the rest of the chart. The first practice file shows that mismatch. The four notes that mention the corrected value and the other blood count results are already up to date. Both files cover the full fictional course.

## Review one draw

To see the finished example, open **Practice-Gallery.html**, choose the Crohn’s dashboard and go to **History** → **View prior result**. The prior comment preserves the old number.

To see the automatic correction, use the separate editable viewer with the [practice packages](intake.md). The kit includes both files in `practice-json/`. For a source-only build, prepare two fictional inputs outside the software folder.

```sh
python3 -B scripts/prepare.py --demo gut --before-correction --out ../gut-before.json
python3 -B scripts/prepare.py --demo gut --out ../gut-after.json
```

1. Choose **Import medical records** → **EHR files**. Select `gut-before.json`, wait for the automatic check, confirm the fictional chart and choose **Import records**. The July 10, 2023 hemoglobin at 08:16 has an old feed value of 11.3 g/dL in the comment. **Missing** means there is no verified numeric result to use in calculations.
2. Choose **Use manual saving instead** if offered. Follow the [practice save steps](intake.md#try-the-whole-update-with-fiction-first) through **Verify and lock**. At **File verified**, note the filename and Copy ID, then choose **Open encrypted file** and unlock that practice copy. Choose **Add data** → **EHR files** and select `gut-after.json`. Repeat the file check and chart confirmation. The viewer applies the newer documented correction for that draw. One entry changes and 2,878 remain unchanged.
3. Repeat the manual save. Choose **Verify and lock** and read the receipt before closing. Reopen the new dashboard. Look for a current result of 10.3 g/dL and one archived comment in **History**. The 11.3 g/dL result from January 10, 2024 is a different draw and stays in the record. No calculation or narrative note supplies the replacement value.

Both files contain 2,652 observations and 227 clinical entries, including 130 encounters. The number of numeric lab components rises from 2,566 to 2,567. A real unresolved discrepancy needs confirmation from the issuing lab or care team.

## How the synthetic patterns were checked

The [practice generator](../scripts/gut_case.py) varies creatinine gradually and gives alkaline phosphatase its own rise and decline. Separate dates describe red cell distribution width (RDW) through the story’s periods of low iron stores and follow-up. Mean corpuscular volume (MCV) never supplies the RDW value. The same MCV can occur with several widths. The hospital chemistry during acute illness stays intact. No draws are added between visits.

The [regression tests](../tests/test_gut_case.py) compare clinic components in the same visit, panel, specimen and collection time. Each cell below gives the number of pairs and Pearson’s correlation coefficient. The split revisits the former generator’s age boundary on April 8, 2022.

| Clinic pair and version | Full course | Before boundary | From boundary |
| --- | ---: | ---: | ---: |
| Creatinine and alkaline phosphatase, original tables | 61 / −0.938 | 30 / −0.294 | 31 / −0.091 |
| Creatinine and alkaline phosphatase, practice | 61 / −0.289 | 30 / +0.607 | 31 / −0.504 |
| MCV and RDW, original tables | 67 / −0.969 | 36 / −0.966 | 31 / −0.970 |
| MCV and RDW, practice | 67 / −0.895 | 36 / −0.895 | 31 / −0.889 |

The direction can change across periods as the child grows. RDW and MCV retain a strong association in this story, with 39 distinct clinic widths compared with 10 previously. These numbers describe one authored example. They cannot establish cause, estimate treatment benefit or predict another child’s course.

For clinical background, see the studies of [age-related creatinine variation](https://pmc.ncbi.nlm.nih.gov/articles/PMC8756578/) and [alkaline phosphatase during growth](https://pmc.ncbi.nlm.nih.gov/articles/PMC3065317/), and the [pediatric review of iron deficiency and red cell indices](https://pmc.ncbi.nlm.nih.gov/articles/PMC11547346/). All dates, values and variation in the example are invented.
