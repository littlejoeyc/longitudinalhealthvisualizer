# How to keep your record private

For the [v0.2.0-preview.2 public preview](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/tag/v0.2.0-preview.2), open the downloaded `LongitudinalHealthVisualizer-v0.2.0-preview.2.html` on a private device. Only the offline viewer lets you make and update a record. Keep each person’s originals, encrypted record and backups in a separate private folder outside GitHub. Check the browser’s download location and any automatic backups before you begin.

**If you use a hosted assistant, ask for directions only.** Keep records, identifying details, screenshots and sign-in information off the chat. An assistant that can use files on your computer may still send data to an online service. When unsure, use only the [public guide](../START-HERE.md) and invented examples.

## Know what each file contains

| File | Contents | Handling |
| --- | --- | --- |
| Viewer HTML | Offline application, styles, vector artwork and fictional demo | Keep a trusted blank copy. Reopening the application does not automatically reopen a record. |
| [Public gallery](https://longitudinal-health-visualizer.pages.dev/) and offline `Practice-Gallery.html` | Read-only fictional dashboards for practice | Keep real records and personal details out of all gallery screens. Opening the public site contacts its host. Use the downloaded gallery to explore offline. |
| Source reports | Potentially identifying records in their original formats | Use one private folder per child. Never store these in a source checkout or support ticket. |
| Local intake JSON | **Unencrypted** results, source details, clinical entries, links and warnings | Keep the converter’s output with the private originals. Never attach it to a chat or ticket. |
| Multiple-source manifest and combined package | **Unencrypted** list of approved files, issuing systems and patient identifiers, plus a separate package linking those identities to a local alias | Check each original separately. Keep the manifest for updates in a protected location. |
| Local mapping JSON | **Unencrypted** source details, codes, evidence and display rules | Use only trusted, reviewed mappings. Keep them outside the project. |
| Saved .lhv | Encrypted results, history, notes, medication reviews, optional focus and source information | Protect the file, use a long unique passphrase and check a second copy before discarding a previous one. |
| Visit summary HTML | Only selected results, note text and chosen questions, in readable form | A selected source, date, code or note can identify someone. Check print headers, filenames, destination and recipients. |
| CSV template | Header only | A filled template is an unencrypted record. |
| Compare visits export | **Unencrypted** comparison for the selected measurement, visits and time window | Check the full visit selection, including selections hidden by search. Verify the output against the originals. |
| Changes export | **Unencrypted** current measurements across all dates, including the alias, result comments, source identifiers, visit context and calculations | Keep private. A chart filter or visit selection does not limit this export. |

The downloaded viewer runs in the tab and has no account, remote storage service, analytics or background sync. It reads files you choose. It does not prevent the browser, device, cloud backup service, extensions, keyboard services, print service, clipboard, screen capture or an agent from seeing data those systems can access. Use a trusted private device. Disable unwanted sync. Close the record and any exported summaries when done.

The preview kit contains the viewer, guide, fictional gallery and practice files. Extract it before use. Keep your own files outside the extracted folder. Visiting the release page or downloading files contacts GitHub. Once downloaded, the viewer works without an internet connection.

## Prepare and review packages locally

Use an approved copy of the matching [source kit](../README.md#build-from-source) on a device you trust. Check the origin and version of the script, viewer and guide before opening an export. Use only the source file you intended to read. The [local converter](intake.md) prepares a separate JSON file for review. A successful conversion leaves both the original and the unencrypted package on the device. Even an alias derived from a source identifier can link several files to the same person.

Keep personal names, identifiers and diagnoses out of filenames and command arguments. Shell history, terminal logs and backup services can retain them. Never run commands from an imported record, open an embedded link or send a source excerpt to an online assistant. If the assistant’s processing crosses the device boundary or you cannot tell, use it for instructions about fictional examples only.

For [several issuing systems](multi-source.md), the private source list can connect a person's identities across providers. The combined record keeps original identifiers for traceability. A local alias does not anonymize these files. Check the chart separately for every source and avoid combining uncertain records.

Verify the person, issuer, coverage, omissions and revisions against the originals before applying a package. Keep the prior encrypted copy and viewer. After saving and reopening the new copy, decide whether to keep the intermediate JSON. Review the downloads folder, trash, synced copies and backups separately. Locking the viewer leaves these files untouched.

## Export only what you mean to share

For a visit, use **Prepare for Visit** and inspect the actual downloaded summary. For private analysis, **Changes** → **Export all results** → **Download private CSV** saves every current result across all dates. The CSV omits standalone clinical notes, medication reviews and earlier result versions. It can include the record alias, original patient and result identifiers, comments, document labels, collection timestamps, accession numbers, source codes, visit links and details from any active mapping, including its evidence and separately rescaled copies. It is unsuitable as a backup. Use the encrypted file to reopen and update the record.

In **Compare visits** → **Export comparison**, check the selected measurement, visits across all pages and time window. Confirm the unencrypted copy only if needed, then choose **Download comparison CSV**. A result may appear once for each overlapping window. The linked-only setting applies inside a visit and to uncertain times. Before and after can still include nearby readings linked elsewhere. The file uses temporary row labels and omits the alias, free-text notes and medication decisions. Dates, visit types, values and source details can still identify a person. Neither CSV replaces an encrypted record.

If you need a spreadsheet, import the CSV locally as text. Check for changed dates, stripped zeros, rounded measurements or formulas. Avoid shared devices and cloud spreadsheet services. Keep only copies you intend to retain and choose their locations deliberately.

## Save a copy you can reopen

1. Choose **Save encrypted file**. Enter a unique passphrase of at least 12 characters twice. Store the passphrase separately from the record. The viewer has no autosave or passphrase reset.
2. Choose **Download .lhv**. Find the exact filename shown on screen. If it’s missing, check your browser’s downloads and use **Retry download** while the record is still open. Choose **File saved** only when you see the file.
3. Choose **Lock** → **Open encrypted file** and open the new copy in the matching viewer. Check the record, a known result or note, the latest dates and any saved focus. Keep a protected backup and retain your previous verified copy.
4. To update the record, reopen that verified file. If it fails to open, check the viewer version and filename and try your protected backup. Keep the original reports. Never send the file or passphrase to a helper for recovery.

For a package update, compare the earlier and incoming entries in the preview. Resolve each conflict privately. Check the revised result, visit associations and saved view, then verify the new encrypted copy after reopening. An omitted item does not remove the saved one.

## What encryption protects

The versioned lhv-1 file uses the browser's Web Crypto API. PBKDF2-HMAC-SHA-256 with 600,000 iterations and a fresh random 16-byte salt derives a 256-bit key from the exact UTF-8 passphrase. AES-GCM uses a separate random 12-byte nonce, a 128-bit authentication tag and the format label as additional authenticated data. Each save generates new parameters. The file reveals its format and approximate size. It does not include the passphrase.

A modified or incorrectly unlocked record should fail closed. The format has no recovery key, password reset, automatic backup or external timestamp authority. An older intact file can still be opened. Verify the latest date and counts after reopening. A lost passphrase or damaged sole copy cannot be recovered by this project.

Lock clears current UI state and selections. It cannot securely erase process memory or remove downloaded files. Do not rely on a closed tab to prove that a browser retained nothing. Save before locking. Reopening requires the saved file and passphrase. Previous results remain inside the encrypted history. The separate visit summary excludes that history, the patient alias and per-result notes. It includes selected standalone notes verbatim.

## Which details persist

- The encrypted record may include **My focus**, the question and chosen test keys, optional dates, source metadata, visit links including selected result identifiers, encounter type and end date, saved medication reviews and both versions of any wording entered in those reviews. Older viewers can reject these fields. Keep the matching viewer with a verified record and retain earlier copies. A record updated in the preview can contain a source ledger an older viewer cannot open.
- **Calculations** inputs and comparisons are temporary. This includes any birth date used to display age, a goal entered from a care plan and a historical kidney estimate. **Compare treatment dates** also creates a temporary view. The underlying source entries remain in the record. Save questions you want to revisit separately in Clinical Notes.
- [Local mappings](localmap.md) apply only during the current session. Lock clears the active rules. The mapping file and any CSV already downloaded remain on the device.
- The active visit selection, choice of wording and visit-only draft text stay in the open session. Lock clears them. Record edits clear temporary questions. Save lasting questions separately in Clinical Notes. Editing or deleting a manually written note replaces it in the open record without an internal revision archive. For package entries, use a corrected package or a separate note. The preview keeps replaced imported entries and source details in the encrypted record. Keep dated entries when earlier wording matters.
- **Print brief** writes the chosen result details, selected note text and chosen questions to a new readable file with a random filename suffix. Check that exact download. Source text can contain identifiers even though the alias field, private result comments, focus, unselected questions and revision history are omitted.
- An agent or hosting service has its own access and retention policies. For private data use approved local processing or directions only. Keep families’ records out of GitHub, public demos and hosted agents. Opening online resources can disclose ordinary connection details to those sites.

## Before publication

1. Work in a private, isolated development directory using only invented fixtures. No patient-based examples or personal metadata. Never connect a directory used for care to a Git remote.
2. Run the source inventory, content tests, synthetic checks and two deterministic builds. Inspect each line of the outgoing diff, all paths, SVG metadata, fixture origins, documentation links, workflow permissions, archive members and author and committer identities. Include historical refs. Reject unexplained content, private paths and encoded blobs. Use a verified noreply Git identity.
3. Open the exact HTML on a trusted browser. Inspect desktop and narrow layouts, keyboard navigation, mode isolation and network activity. Try a missing value, a correction, duplicate and conflicting inputs, mixed aliases and an uncertain date. Save a synthetic record, reopen it, alter the ciphertext and check rejection. Confirm selection starts empty and excluded items stay out of the downloaded summary and its source.
4. Ask an independent reviewer to compare the inventory, privacy findings, license evidence and exact hashes. Record owner approval before pushing. A local scanner is an aid. The hosted workflow is a secondary check after public disclosure.
5. Use one branch named `main`. Tag the approved `main` revision. Check that the downloaded release bytes match the local manifest. See [reporting and response](../SECURITY.md) if something goes wrong.

The project makes no certification of clinical accuracy, privacy-law compliance or suitability for any individual case.
