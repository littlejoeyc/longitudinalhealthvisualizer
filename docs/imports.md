# Getting records into the dashboard

**v0.2.0-preview.4** opens supported FHIR R4 JSON directly in the offline viewer. Use **FHIR** for an original export and **Package** for prepared intake JSON. For an update, open the latest verified encrypted record in the matching viewer first. Keep the original documents for comparison.

## Choose the safest available route

**MyChart.** Open the organization's official portal yourself. Confirm the selected chart and the dates you need. Look for a record download, document center, visit summary or results view. An electronic request may take time and may return a PDF or an archive rather than structured observations. Read the coverage and status in the portal. Check dates and the selected person again after downloading. Do not send the portal password or a request link to a helper. See [MyChart record sharing](https://www.mychart.org/l/en-us/features/share/).

**Other systems and paper.** Ask for a dated report with individual results, units, reference intervals and collection times. Start with a single result on the Manual tab. The Note tab can hold an approximate date, a question, a remembered concern or a request for a missing report. Keep unknown details blank. A family note never becomes a measured result automatically.

**PDFs, images and clinical summaries.** The browser cannot read PDFs, images, spreadsheets, raw archives, XML or live portal feeds. The local kit includes a separate converter for supported exports. Open a trusted report with an appropriate local viewer and transcribe the relevant fields. Check the spelling, decimal point and inequality signs a second time. A structured export might still require a dedicated converter. Do not remove clinical context just to force an import.

## FHIR exports and prepared packages

For a new record, start with the source file to establish the correct patient alias. Choose **Start a record**, or **Add data** for an update, and match the file to a tab.

| File | Choose | What to expect |
|---|---|---|
| Original FHIR R4 JSON, up to 16 MiB | **FHIR** → **Full record · FHIR R4** → **Review file** | The default option reads [supported fields](fhir.md) locally, including panels, visits, episodes, reports and medication records. No Python installation is needed. |
| Prepared intake JSON, up to 24 MiB | **Package** → **Review package** | Use the supplied [practice cases](intake.md) or a package from an approved local converter. The source kit includes an optional Python route for FHIR and a [CDA, XDM and ORU reader](documents.md). |
| Simple Observation or narrow results collection, up to 4 MiB | **FHIR** → **Basic results only** → **Review file** | The [basic format](#basic-fhir-r4-json-tab) uses the earlier results-only workflow. Review these [like CSV results](#resolve-conflicts-before-applying). |

The first two routes open **Review source package**. Keep **unencrypted JSON** in a private folder outside the software and out of chats and online converters.

1. Verify the person and issuing system against the original. The viewer can identify a common HTTPS service base from FHIR entry addresses. For a file with only local IDs, open **Source details if needed** and enter the verified issuing system. Reuse that label for every update. A blank document label defaults to `FHIR export`. If using a custom label, reuse it for the same export.
2. Check what was included. Each supported panel component can produce a separate result. An episode summary can connect several visits without adding another visit. Only the person reviewing the chart can verify ownership.
3. Read **Source checks** when present. Check the totals and inspect the original dates, units, visit links and statuses. Use **Decisions** to see conflicting revisions. Check each correction before choosing **Keep saved** or **Use incoming and retain prior version**. A manually linked result may offer separate options to [keep or remove its link](intake.md#reconciliation-and-limits). Filters affect the list you see. Applying includes all new entries and your decisions, including pages outside the filter.
4. Review the counts of unchanged entries and previously seen older versions. The software cannot tell which of two unfamiliar versions is newer from a revision identifier alone. Cancel if you cannot verify a match. For a verified batch, confirm the check and choose **Apply reviewed package**. If everything is unchanged, choose **Done**.
5. Confirm updated results in **History** and **Care timeline** as appropriate. Recheck saved views, visit links and medication evidence. Save a fresh encrypted copy and reopen it before setting aside your earlier copy. Keep the originals. Check the intermediate file location as well as your downloads and backups.

Full FHIR imports and prepared packages retain source identities so a corrected collection time can trigger review. Distinct stable identifiers can preserve separate draws even when their collection details are identical. Check each against its source. A matching existing observation that lacks a source ID can block the import for private reconciliation. Avoid importing the same export through both FHIR options. A changed issuer or alias also blocks automatic merging. Never edit an identifier or invent a time to force two records together. Use a separate record for a separate person.

## More than one issuing system

Most families can start with one source. If you plan to combine supported exports, review the [multiple-source workflow](multi-source.md) **before your first import**. Prepare one package for each issuing system. Independently confirm the chart and subject identifier in each original. The local tool requires a private manifest listing the approved files, issuing systems and patient identifiers. It cannot establish shared identity or determine whether two providers copied the same report. Leave uncertain items separate.

Import the combined package into a new record. A single-source record cannot turn into a combined record by adding an unrelated package. For updates, use the same local alias, issuing systems and source identifiers. Check counts separately for each source, including any overlapping reports. Keep the manifest, source packages and combined JSON private. Each can identify the person.

## Optional labels after import

Use [local mappings](localmap.md) only if you have a reviewed rule file for these codes and contexts. In **Changes**, open **Local mappings** → **Choose mapping file** → **Review matches**. Verify the displayed evidence and each proposed scale change before **Use in this session**. Only matching rules activate. They do not join series, rewrite measurements or change calculations. To stop using them, choose **Clear mappings** or lock the viewer. An analytical CSV downloaded while they were active can still contain those details.

## CSV

**Already have a download?** Open a `.lhv` with **Open encrypted file**. For current manual, CSV and basic FHIR results only, use **Changes** → **Export for re-import** → **Download results CSV**. Check the included and excluded counts. Review the unedited file on the **CSV** tab. This unencrypted copy includes aliases and result comments across all dates. Full FHIR and package results, visit links, history, standalone notes and focus stay in the encrypted record. Practice files use their own packages. Formula-like text or a size or verification failure stops the export.

**Export all results** and **Export comparison** create tables for analysis. The viewer cannot import them. Never remove columns to force an import. If the original record is unavailable, check the original reports or packages before rebuilding.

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

Use one row per result. Double-quote fields containing a comma, a line break or a quote. Double interior quotes. Do not include extra columns. A record accepts up to 5,000 current results, 10,000 earlier versions and 1,000 notes. The CSV and basic FHIR tabs each accept up to 4 MiB per file. Numeric text is limited to plain decimals with up to 15 significant digits, 12 decimal places and magnitude at most one trillion. Use a note if precision or interpretation would be lost.

## Basic FHIR R4 JSON tab

Choose **FHIR** → **Basic results only** explicitly for this earlier subset. See the [invented sample](../examples/synthetic/observation.json), [Observation](https://hl7.org/fhir/R4/observation.html) and [Bundle](https://hl7.org/fhir/R4/bundle.html).

- One final or corrected Observation with one relative subject reference in the form `Patient/local-id`. The exact reference becomes the local alias. A portal ID may itself identify someone. Keep it private. Use one assigning system per record. Equal local IDs from different servers can refer to different people.
- Provide effectiveDateTime as a full date or a time with seconds and an explicit zone. Use code.text or a display in a single coding with system and code. If both labels appear they must match. Use one numeric valueQuantity with unit and optional comparator. A supplied UCUM code must match the unit label. A final missing observation uses dataAbsentReason. No component panels or alternative value types.
- The subset supports a single performer display, specimen display, one simple reference interval in matching units, one interpretation text and one note text where applicable. Verify any generic source label against the original before combining files. Unsupported fields cause rejection.
- A collection Bundle may contain only supported Observation resources and their distinct absolute HTTPS fullUrl values using a single REST base. The Observation ID, if present, must agree with its URL. Remote addresses in an import are treated as text. No network request or authorization is attempted.

## Resolve conflicts before applying

For manual, CSV and basic FHIR results, check the person and source privately. An alias mismatch stops the import. A match alone cannot verify identity. Use the incoming row number to find the matching entry in your original. Decisions carry across pages. Nothing changes until you confirm and choose **Apply reviewed results**.

| What appears | What to check |
| --- | --- |
| **Exact repeat** or **New** | Exact current repeats are skipped. New entries are included. Check them too, since a changed date or label can hide a repeat. |
| **Possible duplicate** | Compare both collections, including missing times, offsets, spelling, codes and specimen. Choose **Skip this entry** for a repeat. Choose **Add as a separate result** only for a documented separate measurement. If two incoming rows match, review both. |
| **Same collection details** | Check the person, date, time, source, test, code, specimen and panel. Choose **Keep existing result** or, for a verified revision of that draw, **Replace and retain prior result**. Use a revised package for a package result. |
| **Previously replaced result** or **Could undo a correction** | Compare the latest report with **History**. Keep the current result or skip a stale copy. Adding a distinct draw or deliberately restoring an earlier value requires an extra check against the original. |

For a linked result, verify whether to keep or remove its visit link and lab setting before replacing. Select the new result again if needed in **Prepare for Visit**. A hint can show just one similar row from this file, your current results or history. It cannot determine which version is newer. Check the totals across all pages. If uncertain, leave the entry out or cancel. Reconcile conflicting versions within one file against the originals before trying again.

## Correct a collection date

For example, you copied the day the report arrived instead of the day the sample was collected. For a manual, CSV or basic FHIR result, correct that one entry before importing more copies.

1. Open **Results**, select the saved collection date and choose **Correct result**. Enter the documented collection date and time. Preserve the reported status. Choose **Review result**. For a separate draw, cancel and choose **Add data** instead.
2. Compare **Current** and **Proposed**. If prompted, verify the latest report and confirm that any other current match is a separate draw. If a result already has the proposed collection details, stop and reconcile the originals. Never invent a time to bypass a conflict.
3. If linked, review **Documented visit link**. Keep the link and lab setting only if the report supports both. Otherwise remove them and recheck the visit. Confirm the same measurement and choose **Apply correction**.
4. In **History**, use **View prior result** and **View corrected collection**. Check the count stayed the same. Check **My focus** and reselect the corrected result in **Summary** if needed. Save and reopen a new encrypted copy.

The prior version stays out of charts and visit summaries. Older viewers may reject a record with corrected collection details. Keep the earlier file and viewer together. For a source-linked result, review the [revised FHIR export or package](intake.md) from the same issuer.

Use the [fictional fixtures](../examples/synthetic/README.md) to learn the workflow without opening any real report.

## Before accepting a CSV or basic FHIR import

A FHIR subject reference must match the open alias exactly. Import an eligible FHIR file first if that is the planned source. Keep the assigning system with your private records. Never change a source identifier to force a match. Where needed, use a verified manual transcription into the right record. Confirm that the effective time is the collection time for this measurement. Keep the issued or corrected time separately in your source notes.

On the basic FHIR tab, resource identifiers and full URLs serve as input checks. The viewer does not retain them as row keys. Within a collection it stops if two distinct observation URLs collapse into a single result identity. Across files, compare original references privately before treating identical results as repeats. A missing performer appears as **FHIR import**. That placeholder cannot establish a common source for paired analysis.

The basic formats lack stable result identifiers. A change to the date, time, source, test, code, specimen or panel may appear as a new draw. If it corrects an existing entry, cancel and [correct that entry](#correct-a-collection-date) first.

A blank CSV status defaults to final. Supply only confirmed final, corrected or explicitly missing results. Pending, preliminary and unclear findings belong in notes. Preserve a method change in the private report and review series comparability before charting. A panel change alone does not split a chart. The basic formats lack a method field. In a package, different recorded methods can separate series. See the [comparison rules](dimensions.md).
