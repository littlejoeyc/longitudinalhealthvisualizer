# Your first dashboard

Longitudinal Health Visualizer · v0.1.0

Start with one question, such as “Which reports are we still waiting for?” You can save it now and add results later.

**[Download the viewer](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/latest/download/LongitudinalHealthVisualizer-v0.1.0.html)** · [Get help from an assistant](#optional-help-from-an-assistant) · [Find your portal](portals.md) · [Download this release’s offline guide](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/latest/download/START-HERE.html)

## 1. Try the fictional example

Open **LongitudinalHealthVisualizer-v0.1.0.html** from your downloads in a full browser on a private device. If you need the file again, open the [v0.1.0 release](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/tag/v0.1.0) and look under **Assets**. The source ZIP contains code.

1. Choose **Explore demo**. In **Trends**, choose **Potassium** and check the April 2025 result. Choose **All** if you need a wider date range.
2. Look for **4.1 mmol/L** in the current results and the earlier **4.7** in **History**. This fictional correction shows why it helps to keep both reports.
3. Choose **Exit demo**. For more examples, [explore the fictional gallery online](https://longitudinal-health-visualizer.pages.dev/) or [download it for offline use](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/latest/download/Family_Health_Demos_V4.html). Use only the separate viewer for personal records.

If a phone or email app shows a preview and the buttons do nothing, download the HTML and open it in a browser. Try a computer if the device only offers a preview. If the viewer says it can’t save encrypted files, change browsers before entering real information.

## 2. Add one thing you can check

Choose **Start a record**. Use a separate file and a consistent private alias for each person. Keep original reports outside the software folder. If you need a copy, use the [portal guide](portals.md). Sign in privately. Check the organization and whose chart is open. Choose a local download for yourself. Stop if the portal asks for a recipient. Menus vary by practice. Ask the office for help if the walkthrough doesn’t match.

**Have a supported FHIR file?** Import it first if you can. The exact subject reference becomes the record alias. Starting with a note under a different alias will block the import. Never change original IDs to force a match. For an existing record, confirm the person and copy verified results manually if the IDs differ.

- **Question or memory** — Choose **Note**, enter your record alias and choose **Question** or **Family observation**. Write the note, then choose **Add note**. An approximate date is fine. Use **Source details and visit link** for a document or a confirmed connection to a visit.
- **Lab report or paper copy** — Choose **Manual**. Copy the test name, source, collection date and time, value, unit, limits and flags as printed. Keep signs such as `<`. Use **Review result**. Check the person, source, spelling, decimal point and units before applying changes.
- **File of results** — Use the viewer’s **CSV** template or a supported **FHIR** JSON file. Review every page. Check the [file guide](imports.md) if a file is rejected. Keep unclear readings in a note.

## 3. Set up the view you want

In **Trends**, select a test by name or check up to eight series. A test may have separate series for different laboratories, specimens or units. Open **My focus** to record your question and keep those tests. You can also keep the date range. Choose **Use this view**. After you save and reopen, the viewer starts in **Normal** with your choices. Choose **All** to look beyond saved dates when checking for new results.

Use **Clinical Notes** to find related reports or build a checklist of gaps. Only exact dates appear on the shared timeline. A shared date alone can’t show why a result changed. Use **Medications** to compare an entry with its dated source and prepare questions for the care team.

**Connect a result to a visit.** Add an exact-dated Visit or Episode in Clinical Notes. Choose the encounter type and end date if known. In Results, open the collection date and choose **Link to a visit**. Check the source before you link one result or a matching panel. Mark laboratory results separately from other measurements. Open **Care timeline** to see the connection. Results on a nearby date do not become linked automatically.

## 4. Save, then test your copy

1. Choose **Save encrypted file**. Type a unique passphrase of at least 12 characters privately. Store it separately. There is no reset.
2. Choose **Download .lhv**. Find the exact filename shown by the viewer. Check the download location for unwanted sync. Choose **File saved** once you see the file.
3. Keep the blank viewer and your protected record. Choose **Lock**, then **Open encrypted file**. Select the new **.lhv** and unlock it. Check counts, dates, one source and your saved question.
4. Keep a private backup. The viewer has no autosave. For an update, open the latest verified copy in the matching viewer. Use **Add data** or **Add note**, check older dates for corrections, review **History**, then save and verify a new copy. Older viewers may be unable to open records with saved focus settings. Keep the previous viewer and file together.

## 5. Choose what to bring

Select only the results and notes you want. In **Prepare for Visit**, check the list. Visit selections clear when you lock. A visit-only question can also clear when the record changes. Save lasting questions in **Clinical Notes**.

**Print brief** → **Download summary** creates a separate **unencrypted** document. Each download gets a new name like `visit-summary-<random>.html`. Match it to the name on screen. Open the downloaded brief, review every field and check the print preview for identifying details. Turn off print headers and footers if they reveal the file path. You decide whether to share it. Read [privacy and recovery](privacy.md) for file handling and troubleshooting.

## Optional help from an assistant

Copy the whole block into a new chat. A hosted assistant should give **directions only**. If the assistant can’t read the project, give it [START-HERE.md](../START-HERE.md). A safe first response is “I want a checklist for a visit.” If an assistant uses online processing or privacy is unclear, ask for directions only. Keep names, medical details and records on your device.

```text
Help me build or update a private health dashboard.
https://github.com/littlejoeyc/longitudinalhealthvisualizer

Ask one question at a time. Start by asking what I most want
to understand in general terms. Read START-HERE.md, AGENTS.md
and resources/INDEX.md from the same release. If you can’t,
ask once for the public guide. If I’ve given it to you,
continue from that copy.

Explain what you can do, where files go and what your service
could see. If you use online processing or privacy is unclear,
give directions only. Ask what kinds of records I have, without
names or medical details.

If I need more records, walk me through downloading them.
I’ll sign in and confirm the chart myself. Only access my
portal or files in a permitted local setup after I approve
the specific task. Keep portal access read-only. Never ask
for passwords or codes. Keep my records out of GitHub and
the public demos.

Use the project’s HL7 FHIR and other file guides, diagnostic
links, definitions and clinical grouping trees. Use trusted
public sources for missing guidance without sharing my details.
Never fill in missing results.

Build the dashboard around my question or guide me through it.
Choose a trend, timeline or checklist. Connect labs, visits,
symptoms, reports and treatments by date. Show sources,
corrections and gaps. Don’t diagnose or assume causation.
Help me save, reopen and update it. Suggest useful improvements
and let me choose what to add.
```
