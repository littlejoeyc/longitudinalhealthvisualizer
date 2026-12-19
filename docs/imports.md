# Getting records into the dashboard

## Choose the safest available route

**MyChart.** Open the organization's official portal yourself. Confirm the selected chart and the dates you need. Look for a record download, document center, visit summary or results view. An electronic request may take time and may return a PDF or an archive rather than structured observations. Read the coverage and status in the portal. Check dates and the selected person again after downloading. Do not send the portal password or a request link to a helper. See [MyChart record sharing](https://www.mychart.org/l/en-us/features/share/).

**Other systems and paper.** Ask for a dated report with individual results, units, reference intervals and collection times. Start with a single result on the Manual tab. The Note tab can hold an approximate date, a question, a remembered concern or a request for a missing report. Keep unknown details blank. A family note never becomes a measured result automatically.

**PDFs, images and clinical summaries.** This version cannot parse PDFs, images, spreadsheets, ZIP files, XML, C-CDA, full patient exports or live portal feeds. Open a trusted report with an appropriate local viewer and transcribe the relevant fields. Check the spelling, decimal point and inequality signs a second time. A structured export might still require a dedicated converter. Do not remove clinical context just to force an import.

## CSV

Choose **Start a record** or **Add data**, then **CSV**. Download a blank header from that tab. Copy the needed data into a new UTF-8, comma-separated file outside the project directory. Keep the source file unchanged. A spreadsheet can alter dates, trim leading zeroes or evaluate formulas. Prefer a local plain-text editor for untrusted data.

| Column | What to enter |
| --- | --- |
| patient | Required. A unique local alias for one child, up to 80 characters. Reserve Patient/Demo for the fictional examples. |
| date | Required collection day, YYYY-MM-DD. The reporting day may differ. |
| time | Optional HH:MM on a 24-hour clock, or seconds with a time zone. Specify distinct draws. |
| test | Required original component name. Keep different methods distinguishable. |
| value | Required column. Plain decimal, optionally preceded by <, >, <= or >=. Leave blank for missing. |
| unit | Required with a number or reference limit. Preserve the printed unit. |
| low, high | Optional numeric reference limits in the same unit. Leave unavailable sides empty. Keep complex reference rules in a note. |
| source | Required lab or organization label. Use consistent wording across imports. |
| flag | Optional source-reported flag. No new flag is inferred. |
| status | final by default, corrected for an amendment, or missing for a blank result. |
| note | Optional report comment up to 2,000 characters. Excluded from visit exports. |
| code, specimen, panel | Optional original identifiers or descriptions. A code is descriptive and does not authorize automatic merging. |

Use one row per result. Double-quote fields containing a comma, a line break or a quote. Double interior quotes. Do not include extra columns. A record accepts up to 5,000 current results, 10,000 earlier versions and 1,000 notes. The CSV and JSON limit is 4 MiB per file. Numeric text is limited to plain decimals with up to 15 significant digits, 12 decimal places and magnitude at most one trillion. Use a note if precision or interpretation would be lost.

## FHIR R4 JSON

This is a narrow data reader, not a FHIR validator. See the [invented sample](../examples/synthetic/observation.json), [Observation](https://hl7.org/fhir/R4/observation.html) and [Bundle](https://hl7.org/fhir/R4/bundle.html).

- One final or corrected Observation with one relative subject reference in the form `Patient/local-id`. The exact reference becomes the local alias. A portal ID may itself identify someone. Keep it private. Use one assigning system per record. Equal local IDs from different servers can refer to different people.
- Provide effectiveDateTime as a full date or a time with seconds and an explicit zone. Use code.text or a display in a single coding with system and code. If both labels appear they must match. Use one numeric valueQuantity with unit and optional comparator. A supplied UCUM code must match the unit label. A final missing observation uses dataAbsentReason. No component panels or alternative value types.
- The subset supports a single performer display, specimen display, one simple reference interval in matching units, one interpretation text and one note text where applicable. Verify any generic source label against the original before combining files. Unsupported fields cause rejection.
- A collection Bundle may contain only supported Observation resources and their distinct absolute HTTPS fullUrl values using a single REST base. The Observation ID, if present, must agree with its URL. Remote addresses in an import are treated as text. No network request or authorization is attempted.

## Resolve conflicts before applying

Check the selected child and all pages of the preview. A different patient alias stops import. Matching aliases cannot prove identity. File contents take precedence over the filename. Exact repeats are skipped. A matching child, collection date and time, source, test, code, specimen and panel with changed fields needs a decision. A replacement saves the old row in history. Confirm the original before replacing. Conflicts within one batch require reconciliation outside the app. Incompatible units remain separate in trends. An uncertain reading belongs in a note.

Use the [fictional fixtures](../examples/synthetic/README.md) to learn the workflow without opening any real report.

## Before accepting a preview

A FHIR subject reference must match the open alias exactly. Import an eligible FHIR file first if that is the planned source. Keep the assigning system with your private records. Never change a source identifier to force a match. Where needed, use a verified manual transcription into the right record. Confirm that the effective time is the collection time for this measurement. Keep the issued or corrected time separately in your source notes.

FHIR resource identifiers and full URLs serve as input checks. The viewer does not retain them as row keys. Within a collection it stops if two distinct observation URLs collapse into a single result identity. Across files, compare original references privately before treating identical results as repeats. A missing performer appears as **FHIR import**. That placeholder cannot establish a common source for paired analysis.

The same result with a changed date, time, source, test, code, specimen or panel can appear as **new**. Cancel the import and reconcile the original and correction before accepting both. If a key needs to change, retain a verified prior copy and a private correction log. Rebuild the affected working set from reconciled sources if necessary. The viewer cannot automatically relink those entries.

A blank CSV status defaults to final. Supply only confirmed final, corrected or explicitly missing results. Pending, preliminary and unclear findings belong in notes. Preserve a method change in the private report and review series comparability before charting. Panel and method alone do not split a chart.
