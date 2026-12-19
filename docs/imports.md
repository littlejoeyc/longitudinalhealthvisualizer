# Getting records into the dashboard

**v0.2.0-preview.2** adds a Package tab. The earlier v0.1.0 viewer supports the basic CSV, FHIR, manual and note routes below. Always use the matching viewer and original documents for updates.

## Choose the safest available route

**MyChart.** Open the organization's official portal yourself. Confirm the selected chart and the dates you need. Look for a record download, document center, visit summary or results view. An electronic request may take time and may return a PDF or an archive rather than structured observations. Read the coverage and status in the portal. Check dates and the selected person again after downloading. Do not send the portal password or a request link to a helper. See [MyChart record sharing](https://www.mychart.org/l/en-us/features/share/).

**Other systems and paper.** Ask for a dated report with individual results, units, reference intervals and collection times. Start with a single result on the Manual tab. The Note tab can hold an approximate date, a question, a remembered concern or a request for a missing report. Keep unknown details blank. A family note never becomes a measured result automatically.

**PDFs, images and clinical summaries.** The browser cannot read PDFs, images, spreadsheets, raw archives, XML or live portal feeds. The public preview includes a separate converter for supported exports. Open a trusted report with an appropriate local viewer and transcribe the relevant fields. Check the spelling, decimal point and inequality signs a second time. A structured export might still require a dedicated converter. Do not remove clinical context just to force an import.

## Local packages in the preview

Use this route when a supported export includes records you need to connect, such as panel components, encounters and reports. A package can also retain a reported method, source identifier, version, qualitative result or link to a visit. Direct CSV and FHIR uploads use the smaller result format below.

1. Read the [local intake guide](intake.md) and check the [FHIR reader](fhir.md) or [CDA, XDM and ORU reader](documents.md). The converter requires a matching source kit and local Python. Start with an invented case. Use a private folder for each person, away from the software. Keep the **unencrypted JSON** out of chats and online converters.
2. Choose **Start a record** → **Package**. Use the package first to establish the correct alias. For an update, open the verified encrypted record, then choose **Add data** → **Package**. Select the locally prepared JSON and choose **Review package**. The viewer checks the issuing system, identifiers and structure. Only the person reviewing the chart can verify ownership.
3. Read **Source checks** when present. Check the totals and inspect the original dates, units, visit links and statuses. Use **Decisions** to see conflicting revisions. Check each correction before choosing **Keep saved** or **Use incoming and retain prior version**. Filters affect the list you see. Applying includes all new entries and your decisions, including pages outside the filter.
4. Review the counts of unchanged entries and previously seen older versions. The software cannot tell which of two unfamiliar versions is newer from a revision identifier alone. Cancel if you cannot verify a match. For a verified batch, confirm the check and choose **Apply reviewed package**. If everything is unchanged, choose **Done**.
5. Confirm updated results in **History** and **Care timeline** as appropriate. Recheck saved views, visit links and medication evidence. Save a fresh encrypted copy and reopen it before setting aside your earlier copy. Keep the originals. Check the intermediate file location as well as your downloads and backups.

Packages retain source identities so that a corrected collection time can trigger review. Distinct stable source identifiers can preserve separate draws even when their collection details are identical. Check each against its source. A matching existing observation that lacks a source ID can block the package for private reconciliation. A changed issuer or alias also blocks automatic merging. Never edit a source identifier or invent a time to force two records together. Use a separate record for a separate person.

## More than one issuing system

Most families can start with one source. If you plan to combine supported exports, review the [multiple-source workflow](multi-source.md) **before your first import**. Prepare one package for each issuing system. Independently confirm the chart and subject identifier in each original. The local tool requires a private manifest listing the approved files, issuing systems and patient identifiers. It cannot establish shared identity or determine whether two providers copied the same report. Leave uncertain items separate.

Import the combined package into a new record. A single-source record cannot turn into a combined record by adding an unrelated package. For updates, use the same local alias, issuing systems and source identifiers. Check counts separately for each source, including any overlapping reports. Keep the manifest, source packages and combined JSON private. Each can identify the person.

## Optional labels after import

Use [local mappings](localmap.md) only if you have a reviewed rule file for these codes and contexts. In **Changes**, open **Local mappings** → **Choose mapping file** → **Review matches**. Verify the displayed evidence and each proposed scale change before **Use in this session**. Only matching rules activate. They do not join series, rewrite measurements or change calculations. To stop using them, choose **Clear mappings** or lock the viewer. An analytical CSV downloaded while they were active can still contain those details.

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

## Basic FHIR R4 JSON tab

This is a narrow data reader, not a FHIR validator. See the [invented sample](../examples/synthetic/observation.json), [Observation](https://hl7.org/fhir/R4/observation.html) and [Bundle](https://hl7.org/fhir/R4/bundle.html).

- One final or corrected Observation with one relative subject reference in the form `Patient/local-id`. The exact reference becomes the local alias. A portal ID may itself identify someone. Keep it private. Use one assigning system per record. Equal local IDs from different servers can refer to different people.
- Provide effectiveDateTime as a full date or a time with seconds and an explicit zone. Use code.text or a display in a single coding with system and code. If both labels appear they must match. Use one numeric valueQuantity with unit and optional comparator. A supplied UCUM code must match the unit label. A final missing observation uses dataAbsentReason. No component panels or alternative value types.
- The subset supports a single performer display, specimen display, one simple reference interval in matching units, one interpretation text and one note text where applicable. Verify any generic source label against the original before combining files. Unsupported fields cause rejection.
- A collection Bundle may contain only supported Observation resources and their distinct absolute HTTPS fullUrl values using a single REST base. The Observation ID, if present, must agree with its URL. Remote addresses in an import are treated as text. No network request or authorization is attempted.

## Resolve conflicts before applying

Check the selected child and all pages of the preview. A different patient alias stops import. Matching aliases cannot prove identity. File contents take precedence over the filename. Exact repeats are skipped. For direct CSV or FHIR imports, changed values with the same person, collection date and time, source, test, code, specimen and panel need a decision. Correct package entries through a revised package. A replacement saves the old row in history. Confirm the original before replacing. Conflicts within one batch require reconciliation outside the app. Incompatible units remain separate in trends. An uncertain reading belongs in a note.

Use the [fictional fixtures](../examples/synthetic/README.md) to learn the workflow without opening any real report.

## Before accepting a direct CSV or FHIR import

A FHIR subject reference must match the open alias exactly. Import an eligible FHIR file first if that is the planned source. Keep the assigning system with your private records. Never change a source identifier to force a match. Where needed, use a verified manual transcription into the right record. Confirm that the effective time is the collection time for this measurement. Keep the issued or corrected time separately in your source notes.

On the basic FHIR tab, resource identifiers and full URLs serve as input checks. The viewer does not retain them as row keys. Within a collection it stops if two distinct observation URLs collapse into a single result identity. Across files, compare original references privately before treating identical results as repeats. A missing performer appears as **FHIR import**. That placeholder cannot establish a common source for paired analysis.

In the basic result formats, the same result with a changed date, time, source, test, code, specimen or panel can appear as **new**. Cancel the import and reconcile the original and correction before accepting both. If a key needs to change, retain a verified prior copy and a private correction log. Rebuild the affected working set from reconciled sources if necessary. The viewer cannot automatically relink those entries.

A blank CSV status defaults to final. Supply only confirmed final, corrected or explicitly missing results. Pending, preliminary and unclear findings belong in notes. Preserve a method change in the private report and review series comparability before charting. A panel change alone does not split a chart. The basic formats lack a method field. In a package, different recorded methods can separate series. See the [comparison rules](dimensions.md).
