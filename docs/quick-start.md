# Your first dashboard

Longitudinal Health Visualizer · [Public preview v0.2.0-preview.2](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/tag/v0.2.0-preview.2)

Start with one question, such as “Which reports are we still waiting for?” You can start with a note. If you already have a file, check the import options before choosing an alias.

**[Download the offline kit](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/download/v0.2.0-preview.2/LongitudinalHealthVisualizer-v0.2.0-preview.2.zip)** · [Get help from an assistant](#optional-help-from-an-assistant) · [Find your portal](portals.md) · [Download the guide](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/download/v0.2.0-preview.2/START-HERE.html)

## 1. Try the fictional example

**To explore without downloading anything**, open the [read-only gallery](https://longitudinal-health-visualizer.pages.dev/). Choose **Open dashboard**, select a highlighted visit in **Care timeline** and open a reported result. Choose **Back to gallery** to switch stories. The histories are fictional and unusually detailed. Keep personal files out of the gallery.

**To work offline**, unzip the kit and open `START-HERE.html` for the guide. [Practice-Gallery.html](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/download/v0.2.0-preview.2/Practice-Gallery.html) opens the same fictional stories offline.

**To make or update a record**, open the separate [LongitudinalHealthVisualizer-v0.2.0-preview.2.html](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/download/v0.2.0-preview.2/LongitudinalHealthVisualizer-v0.2.0-preview.2.html) in a full browser on a private device. You can also download this file on its own. Try its smaller practice record first.

1. Choose **Explore demo**. In **Trends**, choose **Potassium** and check the April 2025 result. Choose **All** if you need a wider date range.
2. Look for **4.1 mmol/L** in the current results and the earlier **4.7** in **History**. This fictional correction shows why it helps to keep both reports.
3. Choose **Exit demo** before starting your own record.

If a phone or email app shows a preview and the buttons do nothing, download the HTML and open it in a browser. Try a computer if the device only offers a preview. If the viewer says it can’t save encrypted files, change browsers before entering real information.

## 2. Add one thing you can check

Choose **Start a record**. Use a separate file and a consistent private alias for each person. Keep original reports outside the software folder. If you need a copy, use the [portal guide](portals.md). Sign in privately. Check the organization and whose chart is open. Choose a local download for yourself. Stop if the portal asks for a recipient. Menus vary by practice. Ask the office for help if the walkthrough doesn’t match.

**Preview package.** To bring in linked entries together, start with **Package** so the record uses the identity in the package. Try a [fictional package](intake.md) on its own first. Choose **Review package**. Check the issuing system, person, dates, source warnings and visit links. Use **Decisions** to inspect conflicting versions. Filters only change what you see. Review new entries on other pages before choosing **Apply reviewed package**. For updates, open the latest verified file and use **Add data** → **Package**. Keep the unencrypted package outside the software and offline.

**More than one provider?** Keep a separate package for each issuing system. If you want one combined record, check the identity on every original chart and follow the [multiple-source instructions](multi-source.md) before importing. This option starts a new record. You cannot add another provider to an existing single-source record automatically. Keep the source list private and use the same list for updates. If uncertain, keep the records separate.

**Using the basic FHIR tab?** Import a supported file first if you can. The exact subject reference becomes the record alias. Starting with a note under a different alias will block the import. Never change original IDs to force a match. For an existing record, confirm the person and copy verified results manually if the IDs differ.

- **Question or memory** — Choose **Note**, enter your record alias and choose **Question** or **Family observation**. Write the note, then choose **Add note**. An approximate date is fine. Use **Source details and visit link** for a document or a confirmed connection to a visit.
- **Lab report or paper copy** — Choose **Manual**. Copy the test name, source, collection date and time, value, unit, limits and flags as printed. Keep signs such as `<`. Use **Review result**. Check the person, source, spelling, decimal point and units before applying changes.
- **File of results** — Use the viewer’s **CSV** template or a supported **FHIR** JSON file. Review every page. Check the [file guide](imports.md) if a file is rejected. Keep unclear readings in a note.

## 3. Set up the view you want

In **Trends**, select a test by name or check up to eight series. A test may have separate series for different laboratories, specimens or units. Open **My focus** to record your question and keep those tests. You can also keep the date range. Choose **Use this view**. After you save and reopen, the viewer starts in **Normal** with your choices. Choose **All** to look beyond saved dates when checking for new results.

Use **Clinical Notes** to find related reports or build a checklist of gaps. Only exact dates appear on the shared timeline. A shared date alone can’t show why a result changed. Use **Medications** to compare an entry with its dated source and prepare questions for the care team.

**Connect a result to a visit.** Check for an existing link first. If a package supplies one, correct it through a revised package. Otherwise use a documented visit already in Clinical Notes or add an exact-dated Visit or Episode. Choose the encounter type and end date if known. In Results, open the collection date and choose **Link to a visit**. Check the source before you link one result or a matching panel. Mark laboratory results separately from other measurements. Open **Care timeline** to see the connection. Results on a nearby date do not become linked automatically.

### Optional views in the offline viewer

- In **Trends**, **Year / custom** includes calendar quarters. For results with two distinct limits, **Chart type** → **One chart · range position** compares where each falls relative to its own interval. Zero marks the midpoint.
- **Changes** compares one measurement with earlier days. Read the [calculation notes](metrics.md) for the dates and values that count. A [local mapping](localmap.md) can add a familiar label to a coded test. Review each match before **Use in this session**. Lock clears the mappings.
- **Compare visits** shows the same test around several encounters. Check which results have a documented link. Nearby dates can help you find records to review.
- **Medications** → **Compare treatment dates** lets you [check a dated entry](treatments.md) beside a measurement. Confirm whether the entry describes an order, a dose given or reported use. Timing cannot establish an effect.
- **Calculations** can check a [historical eGFR estimate or documented goal](estimates.md). Use only verified inputs from the applicable dates. Skip this step if anything is uncertain. The comparison is temporary.

The [enrichment guide](enrichment.md) explains how the original information and calculated fields fit together.

## 4. Save, then test your copy

1. Choose **Save encrypted file**. Type a unique passphrase of at least 12 characters twice, in private. Store it separately. There is no reset.
2. Choose **Download .lhv**. Find the exact filename shown by the viewer. Check the download location for unwanted sync. Choose **File saved** once you see the file.
3. Keep the blank viewer and your protected record. Choose **Lock**, then **Open encrypted file**. Select the new **.lhv** and unlock it. Check counts, dates, one source and your saved question.
4. Keep a private backup. The viewer has no autosave. For an update, open the latest verified copy in the matching viewer. Use **Add data** or **Add note**, check older dates for corrections, review **History**, then save and verify a new copy. Older viewers may be unable to open records with saved focus settings. Keep the previous viewer and file together.

## 5. Choose what to bring

Select only the results and notes you want. In **Prepare for Visit**, check the list. Visit selections clear when you lock. A visit-only question can also clear when the record changes. Save lasting questions in **Clinical Notes**.

**Print brief** → **Download summary** creates a separate **unencrypted** document. Each download gets a new name like `visit-summary-<random>.html`. Match it to the name on screen. Open the downloaded brief, review every field and check the print preview for identifying details. Turn off print headers and footers if they reveal the file path. Check PDF properties for a name added by your computer, even when the page has no header. Practice filenames start with `fictional-practice-` or `fictional-demo-`. You decide whether to share it. Read [privacy and recovery](privacy.md) for file handling and troubleshooting.

**For private analysis only.** In the preview, **Changes** → **Export all results** produces a separate **unencrypted CSV** covering all current results and dates, regardless of the visible filter. It can include original patient identifiers, result comments, active mapping evidence, visit links and calculations. In **Compare visits**, **Export comparison** covers the selected measurement and visit windows on all selected pages. Both CSVs require confirmation. Keep them private and use the encrypted record for backup.

## Optional help from an assistant

Copy the whole block into a new chat. A hosted assistant should give **directions only**. If the assistant can’t read the project, give it [START-HERE.md](../START-HERE.md). A safe first response is “I want a checklist for a visit.” If an assistant uses online processing or privacy is unclear, ask for directions only. Keep names, medical details and records on your device.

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
