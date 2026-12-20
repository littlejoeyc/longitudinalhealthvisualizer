# A fictional record for trying the app

Every date, measurement, interval, flag, source and note was invented from scratch. The example has no real person or underlying chart. Values serve as interface tests only. Never copy them into a child's record or use them as clinical thresholds.

## Explore the built-in demo

In a blank viewer, choose **Import medical records**. Select [example.csv](example.csv) alone and choose **Preview demo**. Explore six series over seven dates from February 2024 through August 2025. Of 42 rows, 40 have exact results, one is missing and one has an upper bound.

| Try this | What to check |
| --- | --- |
| Find creatinine | The January 2025 result carries a supplied H flag. |
| Look up Hgb | The October 2024 hemoglobin carries a supplied L flag. |
| Inspect potassium | The August 2024 sample has no value. The April 2025 result is 4.1 mmol/L. |
| Search for UACR | The October 2024 urine result reads `<8` mg/g. The value cannot be plotted as an exact 8. |
| Compare height and calcium | Height has no reference interval. Calcium includes invented limits. |

## Open each example on its own

The app reserves `Patient/Demo` for fictional data. Importing either file opens a read-only example. Leave that example before opening the other one. You cannot add results, edit values or combine the files in this profile.

- [example.csv](example.csv) contains the 42 current rows and comments. Separate developer fixtures exercise notes, medication reviews and a superseded result.
- Leave the CSV example before selecting [observation.json](observation.json). Its single FHIR Observation reports cystatin C at 0.84 mg/L with two invented limits. The observation time includes a time zone. The file supplies no separate specimen collection time.

## Check duplicate and conflict handling

From the project root, run `node tests/integration.cjs`. The [integration tests](../../tests/integration.cjs) exercise the import code directly. They check that all 42 repeated CSV rows count as duplicates, the superseded potassium value conflicts with its replacement, and the FHIR result counts as one new row alongside the CSV results. These tests run separately from the read-only demo.

## Reproducing the example

The seed consists of fixed, hand-written visits and value lists in `Catalog.demo()` in [catalog.js](../../src/catalog.js). The app adds five fictional visits with paired reviews from [care.js](../../src/care.js) and one linked report from [app.js](../../src/app.js). Identifiers for older notes may be created at runtime. No outside data determines observations, dates or outcomes. Each call returns fresh objects. The CSV contains the current rows in that function's field and series order, in UTF-8 with a header. The standalone JSON example was written independently to test a second input format.

The original fixtures and this guide are offered under CC0-1.0 to the extent the project holds rights. The JSON contains no downloaded sample or clinical coding table. Third-party standards retain their own terms.
