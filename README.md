# Longitudinal Health Visualizer

Compare results, review visits and prepare questions for your care team.

**[Explore fictional dashboards](https://longitudinal-health-visualizer.pages.dev/)** · **[Download the v0.2.0-preview.4 kit](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/download/v0.2.0-preview.4/LongitudinalHealthVisualizer-v0.2.0-preview.4.zip)** · [Quick start](docs/quick-start.md)

Extract the kit and open `START-HERE.html`. Or [download three fictional family dashboards](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/download/v0.2.0-preview.4/V11-Family-Trials-preview.4.html) for offline practice.

## How to use this with an assistant

Copy this whole block into a new chat. A hosted assistant should give **directions only**. Keep names, records, screenshots and sign-in details out of the chat.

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

[Plain-text prompt](PROMPT.txt) · [Public guide](START-HERE.md) · [Find your portal](docs/portals.md)

Try answering the first question with “I want to compare two reports.” If the assistant can’t read the project, give it the public guide alone. You can also use the viewer without an assistant.

## Choose a file in the local kit

Extract the [offline kit](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/download/v0.2.0-preview.4/LongitudinalHealthVisualizer-v0.2.0-preview.4.zip) or download individual files from the [v0.2.0-preview.4 release](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/tag/v0.2.0-preview.4). Open them in a full desktop browser. The separately hosted gallery may show an earlier version.

| What would you like to do? | Which file to open |
| --- | --- |
| Explore the three fictional histories | [Practice-Gallery.html](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/download/v0.2.0-preview.4/Practice-Gallery.html) opens the read-only gallery. Choose **Open dashboard** and follow a highlighted visit in **Care timeline**. Use **Back to gallery** to switch stories. |
| Find your portal or get help from an assistant | [START-HERE.html](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/download/v0.2.0-preview.4/START-HERE.html) includes the prompt and walkthroughs. |
| Make, update or reopen a record | [LongitudinalHealthVisualizer-v0.2.0-preview.4.html](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/download/v0.2.0-preview.4/LongitudinalHealthVisualizer-v0.2.0-preview.4.html) opens the editable offline viewer. Keep each person’s **.lhv** files separate. |

**More examples.** [Download the large synthetic EHR trials](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/download/v0.2.0-preview.4/V11-Synthetic-EHR-Trials-preview.4.zip) to explore kidney care, iron deficiency and juvenile arthritis. Extract the ZIP and open `START-HERE.html`. Each case includes a fictional export, a corrected report and a finished dashboard. The included practice codes are public. Never use them for personal records.

The fictional families have unusually long care histories. Their experiences do not predict anyone else’s outcome. Try [reading a coded report](docs/fictional-reports.md) or [following the emergency handoff](docs/episodes.md).

The gallery shows how a fictional family reviewed medication records. If you import a practice case into the offline viewer, review the medication entries again. Keep practice records separate from personal ones. Practice exports carry a fictional label.

**Have a FHIR export?** Choose **Start a record** → **FHIR** → **Full record · FHIR R4**. Select one person’s JSON export and choose **Review file**. The viewer reads supported entries on your device without Python or a separate conversion file. Check the person, issuing system, counts, dates, omissions and any corrections before **Apply reviewed package**. For updates, reopen your verified record, choose **Add data** → **FHIR** and select the later file. See [supported fields and limits](docs/fhir.md).

**Practice saving and updating.** The preview kit includes four ready-to-import files in `practice-json/` for three fictional families. Use the offline viewer for this exercise.

1. Choose **Start a record** → **Package**, select `gut-before.json` and choose **Review package**. Check the source, visit links and warnings. Confirm the review and choose **Apply reviewed package**.
2. Save an encrypted copy, lock and reopen it. Choose **Add data** → **Package** and review `gut-after.json`. Under **Decisions**, check the correction and choose **Use incoming and retain prior version**. Apply the update. Open **History** → **View prior result** for the original comment. The [outdated field](docs/gut-case.md) stays out of the calculations. The total stays at 2,652 results.
3. Save and verify the update. Start a separate record for each of `move.json` and `heart.json`.

| Question | Where to start in the preview |
| --- | --- |
| How does this reading compare with earlier days? | Open **Changes** and check the eligible measurements behind the [calculations](docs/metrics.md). |
| What happened around more than one visit? | In **Compare visits**, check the [visit windows](docs/episodes.md) and linked results. The next blood draw may have happened before discharge. Check the visit notes before confirming a follow-up. |
| Why are there separate charts for similar tests? | Review the original source, method, unit, specimen and [classification rules](docs/dimensions.md). |
| Can I check an earlier estimate or a goal in our care plan? | Open **Calculations**. Check the [inputs and limits](docs/estimates.md) first. Only use a goal and dates the care team documented. These comparisons are temporary. |
| What was recorded about a treatment? | In **Medications** → [Compare treatment dates](docs/treatments.md), check **Completed administrations**. An order alone can’t confirm a dose. The next reading can fall outside the selected dates. Timing alone can’t explain a change. |
| Can I bring visits and results in together? | [Follow a question across two visits](docs/intake.md#follow-a-question-through-a-large-export). Choose **FHIR** → **Full record** for a supported [FHIR export](docs/fhir.md) with panels and reports. Check the [clinical document guide](docs/documents.md) for XML or ORU. |
| What if my records come from several places? | First review each chart separately. The optional [multiple-source steps](docs/multi-source.md) require a private file listing the sources you verified. Each keeps its own identity. |
| Can I find a coded test by a familiar name? | In **Changes**, review [local mappings](docs/localmap.md) for this session. A display label never joins measurements or changes the reported value. |

Choose **Save encrypted file** to keep the results and notes you select for the brief, your visit settings and confirmed visit pairs. If you’ve compared treatment dates, the file also keeps the sources and tests you chose. Confirm those sources again after reopening. Search filters and visit-only questions aren’t saved. Save lasting questions in **Clinical Notes**.

**Keep personal files private.** Packages and all CSVs are unencrypted. **Changes** → **Export for re-import** creates a [CSV for the viewer](docs/imports.md#csv) with current manual, CSV and basic FHIR results only. **Export all results** includes every current result across all dates and can contain original patient identifiers, comments and calculations. **Compare visits** → **Export comparison** covers the selected measurement and visit windows. These two analytical tables cannot be imported. Keep the encrypted `.lhv` to reopen the full record.

## Change viewer versions safely

1. Keep the original viewer and verified `.lhv` together. Try an invented record first. Then use **Open encrypted file** in the new viewer to open a **copy** of your record.
2. Compare counts, dates, corrections, visit links and **My focus** with the original. If anything differs unexpectedly or the copy won’t open, return to the original pair.
3. Save a separate encrypted file, lock and reopen it. Repeat the checks. Keep both pairs. Older viewers may reject records with corrected collection details, package data or saved focus settings.

Keep using the same import method for overlapping reports. Earlier CSV or basic FHIR results still lack the source identifiers used by **Full record** and **Package**. Importing those reports again through either option can fail or count a draw twice. Start a separate record to combine providers.

## Make your first private record

1. Open `LongitudinalHealthVisualizer-v0.2.0-preview.4.html` from your extracted kit in a full browser on a private device. If a preview shows inactive buttons, open the file on a computer. **Explore demo** lets you practice. Choose **Exit demo** before starting your own record.
2. Choose **Start a record**. Use a separate file and private folder for each person. For a [package](docs/intake.md) or a supported [FHIR file](docs/imports.md), import it first so the record uses the supplied identity. To begin with a question instead, choose **Note** → **Question**, enter an alias and your question, then choose **Add note**. When a report arrives, choose **Add data** in that same record.
3. Choose **Save encrypted file**, enter a unique passphrase privately and choose **Download .lhv**. Locate the file before choosing **File saved**. Keep the passphrase separately. **There is no autosave or passphrase reset.**
4. Choose **Lock** → **Open encrypted file**. Open the new `.lhv`, check your entry and keep a protected backup. For future updates, start with this verified record and its matching viewer. Keep the earlier pair until you have checked the new one.

The HTML viewer runs offline. The `.lhv` file holds your record. Check where downloads and backups go. Keep all personal files outside GitHub and the software folder, including encrypted copies. The viewer has no live portal connection. Sign in yourself and verify whose chart is open before downloading a report.

## What would you like to understand?

| Family question | Where to look |
| --- | --- |
| Has a result changed? | In **Trends**, select a test and open a point. Compare the collection time, unit and source with the report. Check **History** for corrections. |
| What happened around a visit? | Open **Care timeline**. In **Clinical Notes**, check which reports actually link to the visit. A shared date alone cannot explain a change. |
| What are we waiting for? | Add a **Missing report** note. An order alone leaves the result unknown. |
| What should we ask at the next appointment? | Compare a medication entry with its dated source in **Medications**. Save lasting questions in **Clinical Notes** and review your selections in **Prepare for Visit**. |

Select up to eight series in **Trends**. Open **My focus** and type a question or choose **Saved question** → **Copy to focus**. Leave dates unchecked to include future additions. Choose **Use this view**, then save the encrypted file.

**Wrong collection date?** In **Results**, open the date and choose **Correct result** for a basic result. [Check similar entries and the visit link](docs/imports.md#correct-a-collection-date) before applying. For results imported with **Full record** or **Package**, use a corrected file through the same option. **Summary** selects a result for **Prepare for Visit**. **Link to a visit** records a connection supported by the report.

**Print brief** → **Download summary** produces a separate **unencrypted** visit summary. Match the new filename on screen to your download, review the actual copy and check the print preview before sharing. Ask the care team about interpretation and treatment.

## Guides and downloads

- Use `START-HERE.html` for a portable guide with the prompt, ten portal routes, a paper option and a records request you can adapt.
- [Portal walkthroughs](docs/portals.md) explain where to look. Menus vary by practice. Check [supported imports](docs/imports.md) for your viewer version. Practice with [fictional files](examples/synthetic/README.md).
- [Reference index](resources/INDEX.md) and [clinical groups](clinical/groups.md) explain terms and help you find a test. The [enrichment guide](docs/enrichment.md) explains how the preview adds context to observations.
- [Privacy and recovery](docs/privacy.md) explains what each file contains. [Security reporting](SECURITY.md) covers software problems.
- [Assistant instructions](AGENTS.md) and [step-by-step workflow](docs/agent-workflow.md) cover permissions, checks and updates.

## Build from source

Use the [matching source tag](https://github.com/littlejoeyc/longitudinalhealthvisualizer/tree/v0.2.0-preview.4) or the source folder included with this kit. `src/index.html` is a template. To skip the build, use the ready-to-open HTML files at the top level of the extracted kit.

Use the matching source tree with the gallery included. With Python 3.9 or later and Node.js 20 or later, run these commands from its root. Choose a fresh output directory outside the checkout.

```sh
python3 -B scripts/verify.py --require-gallery
python3 -B scripts/build.py ../viewer-output
```

This preview build writes the matching offline viewer, `Practice-Gallery.html`, `START-HERE.html` and `SHA256SUMS.txt`. See [Contributing](CONTRIBUTING.md) for checks, review and license requirements.

## Licenses

Original software uses [0BSD](LICENSES/0BSD.txt). Original documentation, assistant instructions, independently written clinical groupings and invented examples use [CC0-1.0](LICENSES/CC0-1.0.txt) where the project holds the rights. See [license scope](LICENSE) and [third-party notices](THIRD_PARTY_NOTICES.md).

[LOINC attribution and names](THIRD_PARTY_NOTICES.md#loinc) · [Official LOINC notice, section 10.1](https://loinc.org/kb/license#:~:text=This%20material%20contains%20content%20from%20LOINC)
