# Your first dashboard

Longitudinal Health Visualizer · v0.2.0-preview.5 · Local kit

Extract the kit on a private device. Open `LongitudinalHealthVisualizer-v0.2.0-preview.5.html` in a full browser. If the buttons are inactive in a file preview, open the file in a browser on a computer. Resolve any warning about encrypted saving before opening personal files.

[Find your portal](portals.md) · [Other formats](imports.md) · [Optional help from an assistant](#optional-help-from-an-assistant)

## 1. Choose the files

For a new record, choose **Start a record** → **EHR files**. For an update, choose **Open encrypted file**, open your latest verified `.lhv` and choose **Add data** → **EHR files**.

Select one or several [FHIR R4 JSON exports](fhir.md) or [prepared JSON packages](intake.md) for the same person. Choose **Check files**. The viewer reads supported entries locally. A new provider can be added to an open record.

- **No files yet?** Sign in to your provider’s usual portal yourself. Check the chart and download a copy for yourself. Keep each person’s files in a separate private folder outside the kit. You can also start with **Note** → **Question**.
- **Try a fictional update first.** Select `practice-json/gut-before.json`. Complete steps 2 and 3, then add `gut-after.json`. The correction appears in **History**. The current count stays at 2,652 results. Keep practice and personal records separate.
- **Source missing?** Select that FHIR file alone. Under **File types and source details**, enter the [verified issuing system](fhir.md#identify-the-source) and reuse it for updates. Leave out credentials and sign-in links.

## 2. Confirm the person

At **Confirm source charts**, compare each listed chart with its original. Include the open record. If all belong to the same person, tick the box and choose **Import records**. If unsure, close the window and keep the files separate. If the record is unchanged, choose **Done**.

The viewer handles labels, repeats, supported corrections and source links. You can inspect changes or source notices without making individual lab decisions. Some attachments and unsupported entries may be absent. Keep the originals.

| If you see | What happened |
| --- | --- |
| Withdrawn result | The source withdrew an observation. Earlier readings and components move out of current views and into **History**. |
| Conflicting values | A clear source correction newer than every earlier version can restore a single result. When the set of tests in a panel changes, the viewer sets aside the entire panel. Rebuild from a definitive export in a fresh record and keep the earlier encrypted copy. |
| Changed clinical entry skipped | An earlier note may still be visible and out of date. The viewer sets aside uncertain medication administrations. Check with the source before relying on them. |

## 3. Save and check the copy

1. Choose **Save encrypted file**. Type a unique passphrase of at least 12 characters twice in private. Keep it separately. **There is no reset or autosave.**
2. Choose **Download .lhv**. Find the exact filename shown in the viewer. Check the destination and any automatic sync. Choose **File saved** once you see it.
3. Choose **Lock** → **Open encrypted file**. Open the new copy and verify the latest date, counts and a familiar entry. Keep a protected backup and the matching viewer.
4. For later updates, repeat steps 1–3 with the latest verified copy. Keep the previous viewer and file until you have tested the new pair.

## 4. Explore when you’re ready

**On a phone**, tap the button showing the current section to open the section list. In **Trends**, use **Dates** and **Charts** to move between controls and results without changing tests. Swipe sideways or use the arrows for wide data tables.

- **Trends** shows results over time. Choose up to eight series. Save a question or tests in **My focus** → **Use this view**, then save the encrypted record. Choose **All** to see results outside a saved date range.
- **Care timeline** shows dated visits. A nearby result may be unrelated. [Follow a question across two visits](intake.md#follow-a-question-through-a-large-export) or [compare treatment dates](treatments.md).
- **Clinical Notes** holds lasting questions and gaps. Visit-only questions are temporary.
- **Prepare for Visit** offers a **Review one-page brief** option for up to six results and three short notes or questions. Use **Summary** to select results. If you have no selections, look for a suggestion from **My focus** or **Trends**. A suggestion leaves your saved choices unchanged.

Read the full preview before **Download one-page brief**. For more entries, use **Print brief** → **Download summary**. Both files are **unencrypted**, as are JSON packages and all CSVs. Check the exact download, print headers, file paths and PDF properties before sharing. See [privacy and recovery](privacy.md).

## Optional help from an assistant

Copy the whole block. Give a hosted assistant only the [public guide](../START-HERE.md) and fictional examples. The [local agent](local-agent.md) can prepare supported clinical documents on an approved device.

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
