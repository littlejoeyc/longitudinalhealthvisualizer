# Longitudinal Health Visualizer

Compare lab results, review visits and prepare questions for your child’s care team. Start with one note.

**[Explore fictional dashboards](https://longitudinal-health-visualizer.pages.dev/)** · [Download the gallery](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/latest/download/Family_Health_Demos_V4.html) · **[Download the offline viewer](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/latest/download/LongitudinalHealthVisualizer-v0.1.0.html)** · [Follow the quick start](docs/quick-start.md)

Use the gallery for examples only. Open the offline viewer for your own records. No account or installation needed.

## Get help from an assistant

Copy this whole block into a new chat. A hosted assistant should give **directions only**. Keep names, records, screenshots and sign-in details out of the chat.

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

[Plain-text prompt](PROMPT.txt) · [Public guide](START-HERE.md) · [Find your portal](docs/portals.md)

Try answering the first question with “I want to compare two reports.” If the assistant can’t read the project, give it the public guide alone. You can also use the viewer without an assistant.

## Try it with a fictional family

Open the [online gallery](https://longitudinal-health-visualizer.pages.dev/) or [download Family_Health_Demos_V4.html](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/latest/download/Family_Health_Demos_V4.html) and open it in a browser to explore offline.

Choose **Open dashboard** on a story. Select a highlighted visit in **Care timeline**, then try **Results** or **Compare dates**. Choose **Gallery** to switch stories.

The [examples](gallery/README.md) include the gallery source and instructions.

## Make your first private record

1. Open [LongitudinalHealthVisualizer-v0.1.0.html](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/latest/download/LongitudinalHealthVisualizer-v0.1.0.html) from your downloads in a full browser. If you see a preview with inactive buttons, try opening the file on a computer. **Explore demo** lets you practice. Choose **Exit demo** before starting your own record.
2. Choose **Start a record**. Use a separate file and private folder for each person. If you plan to import a supported FHIR file, [start with that file](docs/imports.md) so the record uses its exact subject reference. Otherwise try **Note** → **Question**, enter an alias and your question, then choose **Add note**.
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

**My focus** in **Trends** keeps your question and up to eight selected test series. Leave the dates unchecked to include future additions. Choose **Use this view**, then save the encrypted file. Older viewers may be unable to open records with saved focus settings.

**Print brief** produces a separate **unencrypted** visit summary. Match the new filename on screen to your download, review the actual copy and check the print preview before sharing. Ask the care team about interpretation and treatment.

## Guides and downloads

- [Download START-HERE.html](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/latest/download/START-HERE.html) for a portable guide with the prompt, ten portal routes, a paper option and a records request you can adapt.
- [Portal walkthroughs](docs/portals.md) cover public instructions. Menus vary by practice. [Supported imports](docs/imports.md) covers manual entry, the viewer’s CSV template and a limited subset of HL7 FHIR R4 JSON. Practice with [fictional files](examples/synthetic/README.md).
- [Reference index](resources/INDEX.md) and [clinical groups](clinical/groups.md) explain terms and help you find a test.
- [Privacy and recovery](docs/privacy.md) explains what each file contains. [Security reporting](SECURITY.md) covers software problems.
- [Assistant instructions](AGENTS.md) and [step-by-step workflow](docs/agent-workflow.md) cover permissions, checks and updates.

## Build from source

The [v0.1.0 release](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/tag/v0.1.0) contains the ready-to-open downloads for this first public version. To reproduce it, use the [v0.1.0 source tag](https://github.com/littlejoeyc/longitudinalhealthvisualizer/tree/v0.1.0). The `main` branch can move ahead. **Code → Download ZIP** contains source files, and `src/index.html` is a template.

With Python 3.9 or later and Node.js 20 or later, run these commands from the source root. Choose a fresh output directory outside the checkout.

```sh
python3 -B scripts/verify.py --require-gallery
python3 -B scripts/build.py ../viewer-output
```

The build writes the offline viewer, `START-HERE.html` and `SHA256SUMS.txt`. See [Contributing](CONTRIBUTING.md) for checks, review and license requirements.

## Licenses

Original software uses [0BSD](LICENSES/0BSD.txt). Original documentation, assistant instructions, independently written clinical groupings and invented examples use [CC0-1.0](LICENSES/CC0-1.0.txt) where the project holds the rights. See [license scope](LICENSE) and [third-party notices](THIRD_PARTY_NOTICES.md).
