# Your first dashboard

Longitudinal Health Visualizer · [Public preview v0.2.0-preview.4](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/tag/v0.2.0-preview.4)

Start with one question, such as “Which reports are we still waiting for?” A note is enough to begin. If you already have a file, check the import options before choosing an alias.

**[Download the offline kit](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/download/v0.2.0-preview.4/LongitudinalHealthVisualizer-v0.2.0-preview.4.zip)** · [Get help from an assistant](#optional-help-from-an-assistant) · [Find your portal](portals.md) · [Choose an import](imports.md)

## 1. Try the fictional example

**To explore without downloading anything**, open the [read-only gallery](https://longitudinal-health-visualizer.pages.dev/). Choose **Open dashboard**, select a highlighted visit in **Care timeline** and open a reported result. Choose **Back to gallery** to switch stories. The histories are fictional and unusually detailed. Keep personal files out of the gallery.

**To work offline**, unzip the kit and open `START-HERE.html` for the guide. `Practice-Gallery.html` opens the same fictional stories offline.

**To make or update a record**, open the separate [LongitudinalHealthVisualizer-v0.2.0-preview.4.html](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/download/v0.2.0-preview.4/LongitudinalHealthVisualizer-v0.2.0-preview.4.html) in a full browser on a private device. Try its smaller practice record first.

1. Choose **Explore demo**. In **Trends**, choose **Potassium** and check the April 2025 result. Choose **All** if you need a wider date range.
2. Look for **4.1 mmol/L** in the current results and the earlier **4.7** in **History**. This fictional correction shows why it helps to keep both reports.
3. Choose **Exit demo** before starting your own record.

If a phone or email app shows a preview and the buttons do nothing, download the HTML and open it in a browser. Try a computer if the device only offers a preview. If the viewer says it can’t save encrypted files, change browsers before entering real information.

## 2. Add one thing you can check

Choose **Start a record**. Use a separate file and a consistent private alias for each person. Keep original reports outside the software folder. If you need a copy, use the [portal guide](portals.md). Sign in privately. Check the organization and whose chart is open. Choose a local download for yourself. Stop if the portal asks for a recipient. Menus vary by practice. Ask the office for help if the walkthrough doesn’t match.

**Original FHIR file.** Choose **Start a record** → **FHIR** → **Full record · FHIR R4**. Select one person’s JSON export and choose **Review file**. The viewer reads supported entries on your device without Python or a separate conversion file. Check the person, issuing system, dates and any skipped entries. Review every page and warning before choosing **Apply reviewed package**. For corrections, reopen the same record and use **Add data** → **FHIR**. For a large export, [follow a question across visits](intake.md#follow-a-question-through-a-large-export).

**Prepared package.** Try a [fictional package](intake.md) in a separate practice record first. Choose **Package**, select the prepared file and choose **Review package**. Check the issuing system, person, dates, source warnings and visit links. Use **Decisions** to inspect conflicting versions. Filters only change what you see. Review new entries on other pages before choosing **Apply reviewed package**. For updates, open the latest verified file and use **Add data** → **Package**. Keep the unencrypted package outside the software and offline.

**More than one provider?** Keep a separate package for each issuing system. If you want one combined record, check the identity on every original chart and follow the [multiple-source instructions](multi-source.md) before importing. This option starts a new record. You cannot add another provider to an existing single-source record automatically. Keep the source list private and use the same list for updates. If uncertain, keep the records separate.

**Choosing an alias?** Import a FHIR file or prepared package first so the viewer uses its patient identifier. For updates, use the same import option. Never change IDs to force a match.

- **Question or memory** — Choose **Note**, enter your record alias and choose **Question** or **Family observation**. Write the note, then choose **Add note**. To enter the first report later, choose **Add data** at the top of the open record. An approximate date is fine. Use **Source details and visit link** for a document or a confirmed connection to a visit.
- **Lab report or paper copy** — Choose **Manual**. Copy the test name, source, collection date and time, value, unit, limits and flags as printed. Keep signs such as `<`. Use **Review result**. Check the person, source, spelling, decimal point and units before applying changes.
- **File of results** — Use the viewer’s **CSV** template or choose **FHIR** → **Basic results only** for a single simple Observation or a supported collection of simple results. Review every page. Check the [file guide](imports.md) if a file is rejected. Keep unclear readings in a note.

**Check repeats before applying.** Compare similar entries with the original and check **History** for replaced versions. Skip repeats and add only documented separate draws. For a wrong date on a basic result, choose **Results** → the saved collection date → **Correct result**. [Check the date and visit link](imports.md#correct-a-collection-date) before applying. For results imported with **Full record** or **Package**, use a corrected file through the same option.

## 3. Set up the view you want

In **Trends**, select a test by name or check up to eight series. A test may have separate series for different laboratories, specimens or units. Open **My focus** to keep those tests. Type your question or choose **Saved question** → **Copy to focus**. Shorten the copy if needed. The original note stays intact. You can also keep the date range. Choose **Use this view**. After you save and reopen, the viewer starts in **Normal** with your choices. Choose **All** to look beyond saved dates when checking for new results.

Use **Clinical Notes** to find related reports or build a checklist of gaps. Only exact dates appear on the shared timeline. A shared date alone can’t show why a result changed.

**Connect a result to a visit.** Check for an existing link first. If **Full record** or **Package** supplied the link, import a corrected file through the same option. Otherwise, find the visit in **Clinical Notes** or add a **Visit** or **Episode** with an exact date. Choose the encounter type and end date if known. In Results, open the collection date and choose **Link to a visit**. Check the source before you link one result or a matching panel. Mark laboratory results separately from other measurements. Open **Care timeline** to see the connection. Results on a nearby date do not become linked automatically.

### Optional views in the offline viewer

- In **Trends**, **Year / custom** includes calendar quarters. For results with two distinct limits, **Chart type** → **One chart · range position** compares where each falls relative to its own interval. Zero marks the midpoint.
- **Changes** compares one measurement with earlier days. Read the [calculation notes](metrics.md) for the dates and values that count. A [local mapping](localmap.md) can add a familiar label to a coded test. Review each match before **Use in this session**. Lock clears the mappings.
- In **Compare visits**, check which results link to each visit. The next blood draw may have happened before the person left the hospital. Check the visit notes before choosing **Confirm pair**. An older import may show a clinic visit as **Other visit**. For a linked visit, choose **Confirm as follow-up** only if the original supports it.
- In **Medications** → **Compare treatment dates**, use **Completed administrations** to [compare administration dates with results](treatments.md). Check the medicine, dates and status. An order alone can’t show that someone received a dose. The next result can fall outside the selected dates. Timing alone can’t establish an effect.
- **Calculations** can check a [historical eGFR estimate or documented goal](estimates.md). Use only verified inputs from the applicable dates. Skip this step if anything is uncertain. The comparison is temporary.

The [enrichment guide](enrichment.md) explains how the original information and calculated fields fit together.

## 4. Save, then test your copy

1. Choose **Save encrypted file**. Type a unique passphrase of at least 12 characters twice, in private. Store it separately. There is no reset.
2. Choose **Download .lhv**. Find the exact filename shown by the viewer. Check the download location for unwanted sync. Choose **File saved** once you see the file.
3. Keep the blank viewer and your protected record. Choose **Lock**, then **Open encrypted file**. Select the new **.lhv** and unlock it. Check counts, dates, one source and your saved question.
4. Keep a private backup. The viewer has no autosave. For an update, open the latest verified copy in the matching viewer. Use **Add data** or choose **Add note** in **Clinical Notes**. Check older dates for corrections, review **History**, then save and verify a new copy. Older viewers may reject records with changed collection details, saved focus settings or package data. Keep the previous viewer and file together.

## 5. Choose what to bring

Check **Summary** beside a result to select it for the brief. A visit link alone never selects a result. Choose notes separately. Check the list in **Prepare for Visit**.

Choose **Save encrypted file** to keep the results and notes you select for the brief, your visit settings and confirmed visit pairs. If you’ve compared treatment dates, the file also keeps the sources and tests you chose. Confirm those sources again after reopening. Search filters and visit-only questions aren’t saved. Save questions you want to keep in **Clinical Notes** before you edit or lock the record.

**Print brief** → **Download summary** creates a separate **unencrypted** document. Each download gets a new name like `visit-summary-<random>.html`. Match it to the name on screen. Open the downloaded brief, review every field and check the print preview for identifying details. Turn off print headers and footers if they reveal the file path. Check PDF properties for a name added by your computer, even when the page has no header. Practice filenames start with `fictional-practice-` or `fictional-demo-`. You decide whether to share it. Read [privacy and recovery](privacy.md) for file handling and troubleshooting.

**All CSVs are unencrypted.** For an importable copy of current manual, CSV and basic FHIR results, choose **Changes** → [Export for re-import](imports.md#csv). It excludes results from **Full record** and **Package**, links, history and standalone notes. Use the encrypted record for backup.

For analysis, **Export all results** covers all current results and dates and can include original patient identifiers, comments, mapping evidence, visit links and calculations. In **Compare visits**, **Export comparison** covers the selected measurement and visit windows across all selected pages. Neither analytical file can be imported.

## Optional help from an assistant

Copy the whole block into a new chat. If the assistant works online or privacy is unclear, ask for **directions only**. If it can’t read the project, give it [START-HERE.md](../START-HERE.md). A safe first response is “I want a checklist for a visit.” Keep names, medical details and records on your device.

```text
Help me build or update a private health dashboard.
https://github.com/littlejoeyc/longitudinalhealthvisualizer

Ask one question at a time. Start with what I want to understand
in general terms. Check my viewer version. Read START-HERE.md,
AGENTS.md and resources/INDEX.md for that version. If you can’t
reach them, ask once for the public guide and work from it.

Tell me where processing happens and what your service can see.
If anything runs online or privacy is unclear, give directions
only. Use fictional examples. Keep names, records, screenshots,
private links and passwords out of chat and the public project.

Walk me through downloading my records if needed. I’ll sign in
and confirm the chart myself. Only in an approved, fully local
setup may you handle the specific files or read-only portal
tasks I authorize. Never ask for sign-in codes or passphrases.

Use the project’s HL7 FHIR and document guides, diagnostic links,
definitions and clinical groups. If this version supports local
packages, check docs/intake.md. Explain how to review what was
included or skipped. Keep unencrypted files private. Match
corrections to the originals and preserve separate draws.

Build the dashboard around my question or guide me through it.
Connect results, visits and treatments only with supporting
evidence. Show dates, sources, calculations and gaps. Never
invent results, diagnose or assume that timing proves a cause.
Help me save, reopen and update the record. Suggest useful
improvements and let me choose what to add.
```

[LOINC attribution and names](../THIRD_PARTY_NOTICES.md#loinc) · [Official LOINC notice, section 10.1](https://loinc.org/kb/license#:~:text=This%20material%20contains%20content%20from%20LOINC)
