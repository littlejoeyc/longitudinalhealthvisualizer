# Getting records into the dashboard

**v1.0.0-rc.4** checks supported MyChart folders, XML and ZIP exports, original FHIR R4 JSON exports, prepared JSON packages or one compatible results CSV in **EHR files**. It works offline with one or several files for the same person. Open your latest verified encrypted record before adding more files. Keep each person’s original documents in a separate private location.

The picker checks files automatically. Choose a new selection after a failed batch. Keep originals intact. If the viewer cannot read a provider export, request a fresh copy. PDFs, images and spreadsheets remain outside the clinical XML reader.

## Import a MyChart download

1. Download a computer-readable export for one person at one provider. Keep the original folder intact, including the metadata file.
2. For a new dashboard choose **Get started** → **Myself** or **Someone I help**. For an update, unlock your latest verified file, back it up and choose **Add data**. If your computer extracted the ZIP, select **Choose MyChart folder**. Pick just the outer export folder. Leave the IHE_XDM subfolder inside it. A browser may call this “Upload.” The offline viewer reads your selection locally. Avoid broad folders such as Downloads.
3. For an unencrypted archive or a selection of XML files, use **Choose ZIP or XML files**. If folder selection is unavailable, prefer the original ZIP. For loose XML, select one subfolder’s files at a time, including METADATA.XML when available. Loose files lose their folder paths.
4. Compare the suggested source with the hospital or clinic that sent the export. If the viewer needs a name, use a short, stable label for the verified issuing system. Keep an existing custom label for that chart. If the source is ambiguous, stop and check the original. Review the inventory and exclusions. A title, link or excluded attachment does not count as a searched document.
5. On **Are these the right records?**, verify the person, provider, dates, number of documents, repeated results, held entries and omissions. Preserve an existing alias. Stop if records could belong to different people. Choose **Yes, add these records** only if they belong together. The changes are in the tab until you [save and verify the dashboard](privacy.md#save-a-copy-you-can-reopen).
6. For updates, use the same provider label, the same route and overlapping dates. Keep separate providers in separate batches. Check for duplicate results and held changes. XML summaries can lack stable identifiers or the revision order needed to apply corrections. If earlier records came through a converter or JSON, compare in a separate test copy first. Different formats may use unrelated identifiers and produce duplicates.

The XML reader imports supported CDA entries and searchable section text. It checks an available XDM index. If the index has a historical demographic identifier that differs from the clinical document, a complete, integrity-checked index with usable primary patient identifiers can proceed to a mandatory person and source review. The viewer reports this as an unverified index match, never silently associates charts. Conflicting primary identifiers, conflicting document owners, missing integrity evidence for this exception, or inconsistent audit identifiers still stop the check. See [IHE XDM metadata attributes, section 4.2.3.2.23](https://profiles.ihe.net/ITI/TF/Volume3/ch-4.2.html#4.2.3.2.23). It cannot establish that every event in the portal was supplied. The viewer may read excluded ZIP entries locally to check archive integrity. It does not extract or search PDF text, execute stylesheets or download external documents. The other picker handles JSON. If both formats appear in one archive, review exclusions and do not import overlapping copies indiscriminately.

## Read the XML review

**What the viewer found** explains this selection before comparing it with your dashboard. Check the person and organization on the original export. An index and a clinical document can use different patient numbering systems. Missing, unrecognized or unrelated identifiers cannot establish a match. A shared birth date alone is insufficient. Cancel if you are unsure.

| Column | Meaning |
| --- | --- |
| Found | Occurrences the reader identified for review. Each counts once in one of the four columns below. |
| Repeats | Additional copies of an equivalent version under the same identity. |
| Ready | Distinct incoming entries without competing versions in this selection. These can include records you already saved. |
| Held | Different incoming versions that share an identity and disagree. |
| Skipped | Candidates the reader could not safely turn into supported entries. Some wording may survive in a narrative. |

1. **Review imported information** shows individual categories, dates and the split between numeric, text-only and missing answers. A result detail stays with its parent. A narrative can span several searchable parts. A plan does not establish that an event took place.
2. **View excluded information** lists reasons and up to five sample locations per reason. A notice about a missing unit or unverified range can refer to a retained result. Do not add these notices to the skipped total.
3. **Show technical details** gives index comparisons and the original reader counts. The chart comparison below the review shows the effect on the current dashboard. Later versions in one import can change earlier actions.

One entry can represent an observation, a linked detail, an activity, a team member, a narrative part or an unsupported entry. The totals do not count every XML tag or prove that every event in the portal was exported. Check the original reports and keep all versions. If two clinical entries disagree, review the retained versions. If only disputed entries are available, keep the originals and check with the source before retrying.

## Import all available history, then update

Choose the same chart for every file. Collect exports from each provider. For the regular JSON picker, partial selection applies only inside ZIPs. If you choose loose JSON and PDF files together, select the JSON files separately. The ZIP reader can import supported JSON members stored or deflated. Review skipped files first. Continue with a partial import only if you understand what is missing. Damaged, encrypted, unsafe and unsupported archives stop the batch.

A MyChart download can contain visit summaries, documents, structured results or a combination. The dates in the portal request do not prove that every record arrived. Compare the inventory, document bodies and date coverage with the originals. Request a computer-readable export from each organization. Keep PDF reports and scans separately. Epic EHI Tables (tab-separated files) need separate preparation. Do not rename them as CSV or JSON. Request structured exports if needed. Keep originals and inspect source notices. The reader cannot reconstruct information omitted by a portal.

Record each provider’s requested dates only after selecting every part of its download. For all available history, enter only **Through**. Leave both fields blank if unsure. When no results change, **Save export dates** can still update the file. **Done** leaves it unchanged. Standalone CSV imports lack this source tracking.

Before updating, choose **Create Backup**. The suggested start is normally 30 days before the previous requested end date. Start earlier for gaps. Check all dates periodically for older corrections. A requested range cannot establish coverage.

## File limits

| Route | Limit for this preview |
| --- | --- |
| **EHR files** selection | 5,000 files, 2 GiB combined both before and after ZIP expansion |
| Each JSON file | 512 MiB. Keep linked resources together. Each original FHIR export can contain up to 1,000,000 resources, 1,000,000 results and 100,000 clinical entries. |
| Compatible results CSV | 256 MiB, selected alone |
| Legacy basic FHIR | 4 MiB |
| Saved record | 512 MiB before compression across all sources, with up to 20 issuing systems. See [entry limits](intake.md#reconciliation-and-limits). |
| MyChart clinical XML | 32 MiB per XML file, 512 MiB combined XML. XML depth, element count and archive safety limits also apply. The dashboard allows up to 150,000 evidence entries and 150,000 conflicts. |
| Optional Python preparation | 16 MiB per FHIR input and 24 MiB per prepared output. [Document readers](documents.md#identity-updates-and-limits) have separate limits. |

Browser memory, string length or time limits can stop an import sooner. Try smaller batches. Keep the last verified copy until the replacement reopens correctly. Compressed records require a browser with gzip support.

## Choose the safest available route

**MyChart.** Open the organization's official portal yourself. Confirm the selected chart and the dates you need. Look for a record download, document center, visit summary or results view. An electronic request may take time and may return a PDF or an archive rather than structured observations. Read the coverage and status in the portal. Check dates and the selected person again after downloading. Do not send the portal password or a request link to a helper. See [MyChart record sharing](https://www.mychart.org/l/en-us/features/share/).

**Other systems and paper.** Ask for a dated report with individual results, units, reference intervals and collection times. Let a trusted local assistant check the [supported files](local-agent.md#check-mixed-exports-in-one-pass) first. For an optional single entry choose **Advanced options** → **Manual**. The Note tab can hold an approximate date, a question, a remembered concern or a request for a missing report. Keep unknown details blank. A family note never becomes a measured result automatically.

**PDFs, images and clinical summaries.** The viewer cannot import clinical data from PDFs, images, spreadsheets, arbitrary archives or live portal feeds. The local kit includes a separate converter for supported exports. Ask your assistant to guide you to a structured download or help request one. A local assistant can prepare supported documents and flag what it skipped. Leave uncertain readings out of the charts. A structured export might still require a dedicated converter. Do not remove clinical context just to force an import.

## FHIR exports and prepared packages

Choose **Import medical records** or **Add data** → **EHR files**. Select files for one person within the [file limits](#file-limits). Add larger collections in batches. Keep **unencrypted JSON** outside the software, hosted chats and online converters.

| File | What to do |
|---|---|
| [Original FHIR R4 JSON](fhir.md) | Select one or more exports. The viewer reads supported results, panels, visits, episodes, reports and medication entries directly. |
| [Prepared package](intake.md) | Choose an ordinary `lhv-intake-1` JSON package or a checked `lhv-agent-1` handoff from a [trusted local agent](local-agent.md). Use the supplied practice cases separately. |
| [CDA XML or XDM](documents.md) | Use the MyChart controls above. For ORU messages use the optional local converter. Keep all exports private. |
| Existing basic FHIR import | Use **Advanced options** → **FHIR** → **Basic results only** for a [legacy update](#basic-fhir-r4-json-tab). Avoid importing the same observations through two routes. |

Files are checked automatically. The viewer usually finds the issuing system in FHIR entry addresses. If needed, keep your selection and enter the [verified source](fhir.md#identify-the-source) under **File types and source details**. At **Confirm source charts**, check every original chart and the open record. Tick the box and choose **Import records** only if all belong to one person. If no clinical data changed, choose **Save export dates** to record a new request when available, or **Done** to leave the record unchanged.

The local agent handles labels. The viewer skips repeats and recognized older versions, applies supported corrections and preserves separate draws. [Unresolved results](intake.md#reconciliation-and-limits) stay in **History** and out of current views. A clear source correction newer than every earlier version can restore a single result. A changed panel component set requires a fresh record from a definitive export. An ambiguous note update is skipped with a warning that the earlier entry may be outdated. The viewer sets aside uncertain medication administrations.

Check the [save status](privacy.md#save-a-copy-you-can-reopen) after importing. With **AutoSave on**, wait for the saved time and **No new changes**. Otherwise follow the save prompt or choose **Save** and verify the file before closing.

## More than one issuing system

You can select exports from [several providers](multi-source.md) together or add another provider later through **Add data** → **EHR files**. The viewer preserves original chart identifiers and can assign a local alias. The same report may appear at two providers. A shared name or date cannot establish that charts belong together. Keep uncertain charts separate. When several files lack source labels, verify each indicated source and choose **Check files** before moving to the next. A new selection or an invalid answer clears the earlier labels. Never edit a source identifier to force a match.

## Optional labels after import

The [local agent](local-agent.md) checks familiar names against the bundled catalog automatically. An unfamiliar label can remain unmatched. Original units, values, test names, methods and series stay distinct. A trained local helper can also apply [reviewed rules](localmap.md) for a session. This is optional. Locking clears these temporary rules. An analytical CSV may still contain them.

## CSV

**Already have a download?** Open your own verified HTML dashboard directly. For a data-only `.lhv`, choose **Open a saved dashboard** in the viewer. For current manual, CSV and basic FHIR results only, use **Changes** → **Export for re-import** → **Download results CSV**. Check the included and excluded counts. Review the unedited file on the **CSV** tab. This unencrypted copy includes aliases and result comments across all dates. Full FHIR and package results, visit links, history, standalone notes and focus stay in the encrypted record. Practice files use their own packages. Formula-like text or a size or verification failure stops the export.

**Export all results** and **Export comparison** create tables for analysis. The viewer cannot import them. Never remove columns to force an import. If the original record is unavailable, check the original reports or packages before rebuilding.

A single supported CSV goes through the **EHR files** picker. For the template, choose **Import medical records** or **Add data**, then **Advanced options** → **CSV**. Download a blank header from that tab. Copy the needed data into a new UTF-8, comma-separated file outside the project directory. Keep the source file unchanged. A spreadsheet can alter dates, trim leading zeroes or evaluate formulas. Prefer a local plain-text editor for untrusted data.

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

Use one row per result. Double-quote fields containing a comma, a line break or a quote. Double interior quotes. Do not include extra columns. A basic record without an EHR source ledger accepts up to 1,000,000 current results, 500,000 earlier versions and 100,000 notes within the combined record size limit. See [limits for EHR records](intake.md#reconciliation-and-limits). Check the [file limits](#file-limits) before importing. Numeric text is limited to plain decimals with up to 15 significant digits, 12 decimal places and magnitude at most one trillion. Use a note if precision or interpretation would be lost.

## Basic FHIR R4 JSON tab

Choose **FHIR** → **Basic results only** for this earlier subset. See the [invented sample](../examples/synthetic/observation.json), [Observation](https://hl7.org/fhir/R4/observation.html) and [Bundle](https://hl7.org/fhir/R4/bundle.html).

- One final or corrected Observation with one relative subject reference in the form `Patient/local-id`. The exact reference becomes the local alias. A portal ID may itself identify someone. Keep it private. Use one assigning system per record. Equal local IDs from different servers can refer to different people.
- Provide effectiveDateTime as a full date or a time with seconds and an explicit zone. Use code.text or a display in a single coding with system and code. If both labels appear they must match. Use one numeric valueQuantity with unit and optional comparator. A supplied UCUM code must match the unit label. A final missing observation uses dataAbsentReason. No component panels or alternative value types.
- The subset supports a single performer display, specimen display, one simple reference interval in matching units, one interpretation text and one note text where applicable. Verify any generic source label against the original before combining files. Unsupported fields cause rejection.
- A collection Bundle may contain only supported Observation resources and their distinct absolute HTTPS fullUrl values using a single REST base. The Observation ID, if present, must agree with its URL. Remote addresses in an import are treated as text. No network request or authorization is attempted.

## Confirm a results file

For a compatible CSV in **EHR files**, review begins automatically. In **Advanced options**, the dedicated **CSV** and **FHIR** → **Basic results only** routes use **Review file**. At **Confirm results file**, check the person and note any skipped entries. If all belong to the same person, tick the box and choose **Import results**. If there are no additions, choose **Done**. Otherwise check the [save status](privacy.md#save-a-copy-you-can-reopen).

The viewer adds clear new rows, skips exact repeats and leaves uncertain matches or conflicting entries out. Existing values remain unchanged. Basic imports lack the stable source identifiers needed to recognize many corrections. If the original contains a revision, obtain an authoritative export and use a separate EHR record for overlapping results. Never invent a date or alter a source label to get around a warning.

## Correct a collection date

For example, you copied the day the report arrived instead of the day the sample was collected. For a manual, CSV or basic FHIR result, correct that one entry before importing more copies.

1. Open **Results**, select the saved collection date and choose **Correct result**. Enter the documented collection date and time. Preserve the reported status. Choose **Review result**. For a separate draw, cancel and choose **Add data** instead.
2. Compare **Current** and **Proposed**. If prompted, verify the latest report and confirm that any other current match is a separate draw. If a result already has the proposed collection details, stop and reconcile the originals. Never invent a time to bypass a conflict.
3. If linked, review **Documented visit link**. Keep the link and lab setting only if the report supports both. Otherwise remove them and recheck the visit. Confirm the same measurement and choose **Apply correction**.
4. In **History**, use **View prior result** and **View corrected collection**. Check the count stayed the same. Check **My focus** and reselect the corrected result in **Summary** if needed. Choose **Save** and [verify the new copy](privacy.md#save-a-copy-you-can-reopen).

The prior version stays out of charts and visit summaries. Older viewers may reject a record with corrected collection details. Keep the earlier file and viewer together. For a source-linked result, review the [revised FHIR export or package](intake.md) from the same issuer.

Use the [fictional fixtures](../examples/synthetic/README.md) to learn the workflow without opening any real report.

## Before accepting a CSV or basic FHIR import

A FHIR subject reference must match the open alias exactly. Import an eligible FHIR file first if that is the planned source. Keep the assigning system with your private records. Never change a source identifier to force a match. Where needed, use a verified manual transcription into the right record. Confirm that the effective time is the collection time for this measurement. Keep the issued or corrected time separately in your source notes.

On the basic FHIR tab, resource identifiers and full URLs serve as input checks. The viewer does not retain them as row keys. Within a collection it stops if two distinct observation URLs collapse into a single result identity. Across files, the basic reader cannot verify whether two identical observations represent separate draws. A missing performer appears as **FHIR import**. That placeholder cannot establish a common source for paired analysis.

The basic formats lack stable result identifiers. A change to the date, time, source, test, code, specimen or panel may appear as a new draw. If it corrects an existing entry, cancel and [correct that entry](#correct-a-collection-date) first.

A blank CSV status defaults to final. Supply only confirmed final, corrected or explicitly missing results. Pending, preliminary and unclear findings belong in notes. Preserve a method change in the private report and review series comparability before charting. A panel change alone does not split a chart. The basic formats lack a method field. In a package, different recorded methods can separate series. See the [comparison rules](dimensions.md).

### Numeric quantities without a reported unit

Clinical documents sometimes supply a number but omit its unit. The viewer keeps the original number and source wording as text, separately from quantitatively chartable results. In Trends, use **Numeric result without unit** to review these entries. Do not fill a unit using a usual reference range, the LOINC dictionary, a neighboring draw or another person’s record. Obtain the exact report or a documented correction from the issuing provider. The original clinical document and stable source identifier remain unchanged.
