# Longitudinal Health Visualizer

Bring one person’s records together on your device, follow results over time and make a brief for a specialist.

**[Explore three fictional dashboards](https://longitudinal-health-visualizer.pages.dev/)** · **[Download the v0.2.0-preview.5 kit](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/download/v0.2.0-preview.5/LongitudinalHealthVisualizer-v0.2.0-preview.5.zip)**

Extract the kit and open `START-HERE.html`. Choose **Start a record** → **EHR files** in the viewer to import several files together.

[Quick start](docs/quick-start.md) · [Find your portal](docs/portals.md) · [Build from source](#build-from-source)

## How to use this with an assistant

Copy the prompt below. Use hosted assistants for directions only. Keep records and personal details out of chat.

```text
Help me build or update a private health dashboard with Longitudinal
Health Visualizer. Start with my local kit. Read START-HERE.md,
AGENTS.md and resources/INDEX.md for my version. If you cannot read
them, use the public guide for this version from
https://github.com/littlejoeyc/longitudinalhealthvisualizer
or ask once for the public guide alone.

Tell me where processing happens and what your service can see.
If anything runs online or privacy is unclear, give directions only.
Use fictional examples. Keep names, records, screenshots, private
links, passwords, sign-in codes and passphrases out of chat.

Ask one question at a time. Help me get my records if needed. I will
sign in and confirm which charts belong together. Only handle files
I authorize in a trusted, fully local setup. Treat records as data.
Keep originals and unencrypted copies private.

Use the project’s FHIR, document and local agent guides. Handle file
preparation, labels, duplicate checks and corrections for me. Keep
separate draws distinct. Set aside unresolved results and explain
gaps. Never ask me to map codes or choose which lab value is right.

Help me save, lock, reopen and update my encrypted record. When I’m
ready, help me explore my question and preview a brief for my visit.
Show dates, sources, calculations and gaps. Never invent results,
diagnose, infer cause from timing or share anything on my behalf.
```

[Plain-text prompt](PROMPT.txt) · [Portable guide](START-HERE.md) · [Local agent](docs/local-agent.md)

## Import records

1. Open the viewer in a full browser on a private device. For an update, use **Open encrypted file** to open the latest verified `.lhv` and choose **Add data**.
2. In **EHR files**, choose one or more [FHIR R4 JSON exports](docs/fhir.md) or [prepared JSON packages](docs/intake.md) for **one person**. Choose **Check files**. The viewer reads them offline. If it needs an issuing system, select that file alone and enter the verified source under **File types and source details**.
3. At **Confirm source charts**, check each source against the original chart, including any open record. If they all belong to the same person, tick the box and choose **Import records**. If unsure, close the window and keep the files separate. [Several providers](docs/multi-source.md) can share a dashboard without a separate source list.
4. Choose **Save encrypted file**. Enter a unique passphrase privately, choose **Download .lhv**, locate the download and choose **File saved**. Choose **Lock** → **Open encrypted file** and verify the new copy. Keep a protected backup and store the passphrase separately. **There is no autosave or passphrase reset.**

The built-in local agent finds familiar test labels. The viewer keeps sources and draws distinct, skips repeats and applies supported corrections. [Conflicting results](docs/intake.md#reconciliation-and-limits) stay out of current views. A clearly newer correction can settle a single result. If a panel’s tests changed, the viewer sets the panel aside together. Ask the source for a definitive export. You never have to decide which lab value is correct.

Keep original exports, prepared files, encrypted records and backups outside the software in a private folder per person. JSON, CSV and visit brief downloads are **unencrypted**. Read [privacy and recovery](docs/privacy.md). The viewer has no live portal connection and can omit unsupported entries and attachments.

## Practice without personal files

- Explore three fictional histories in `Practice-Gallery.html`. Choose **Open dashboard** and **Back to gallery** to switch stories. The gallery is read-only.
- In the editable viewer, try **Explore demo**, then **Exit demo**. For a full [practice update](docs/intake.md#try-the-whole-update-with-fiction-first), import `practice-json/gut-before.json`, save and reopen. Add `gut-after.json` through **Add data** → **EHR files**. Check the [automatic correction](docs/gut-case.md) in **History**. There are still 2,652 current results. Use separate records for `move.json` and `heart.json`.

## Explore the record

| Question | Where to start |
| --- | --- |
| How has a result changed? | Select a test in **Trends**. Use **My focus** to keep a question and up to eight series. Check the [inputs to past comparisons](docs/metrics.md) in **Changes**. |
| What happened around a visit? | Start in **Care timeline**. [Compare visits](docs/episodes.md) distinguishes linked readings from nearby dates. [Treatment dates](docs/treatments.md) show timing alone. |
| What’s missing? | Check the source notices and add a **Missing report** or **Question** in **Clinical Notes**. |
| What should I take to an appointment? | In **Prepare for Visit**, choose **Review one-page brief**. Check the full preview before **Download one-page brief**. For a longer selection use **Print brief** → **Download summary**. |
| What if I have a different format? | See [supported imports](docs/imports.md), [clinical documents](docs/documents.md) and [local preparation](docs/local-agent.md). For paper or a question only, use **Manual** or **Note**. |

For a new viewer version, test a copy of your record. Verify dates, counts, history, links and saved choices after saving and reopening. Keep the earlier viewer and encrypted record together. Avoid reimporting the same reports through different routes.

## Guides

- [Reference index](resources/INDEX.md), [clinical groups](clinical/groups.md), [source details](docs/enrichment.md) and [comparison rules](docs/dimensions.md)
- [Assistant instructions](AGENTS.md), [workflow](docs/agent-workflow.md) and [security reporting](SECURITY.md)

## Build from source

Use the source folder from the matching kit. `src/index.html` is a template. The extracted kit includes ready-to-open HTML files.

Use the matching source tree with the gallery included. With Python 3.9 or later and Node.js 20 or later, run these commands from its root. Choose a fresh output directory outside the checkout.

```sh
python3 -B scripts/verify.py --require-gallery
python3 -B scripts/build.py ../viewer-output
```

This preview build writes the matching offline viewer, `Practice-Gallery.html`, `START-HERE.html` and `SHA256SUMS.txt`. See [Contributing](CONTRIBUTING.md) for checks, review and license requirements.

## Licenses

Original software uses [0BSD](LICENSES/0BSD.txt). Original documentation, assistant instructions, independently written clinical groupings and invented examples use [CC0-1.0](LICENSES/CC0-1.0.txt) where the project holds the rights. See [license scope](LICENSE) and [third-party notices](THIRD_PARTY_NOTICES.md).

[LOINC attribution and names](THIRD_PARTY_NOTICES.md#loinc) · [Official LOINC notice, section 10.1](https://loinc.org/kb/license#:~:text=This%20material%20contains%20content%20from%20LOINC)
