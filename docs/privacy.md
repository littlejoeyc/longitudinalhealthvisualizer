# How to keep your record private

For the v0.2.0-preview.5 local preview, open the kit’s `LongitudinalHealthVisualizer-v0.2.0-preview.5.html` on a private device. Only the offline viewer lets you make and update a record. Keep each person’s originals, encrypted record and backups in a separate private folder outside GitHub. Check the browser’s download location and any automatic backups before you begin.

**If you use a hosted assistant, ask for directions only.** Keep records, identifying details, screenshots and sign-in information out of the chat. An assistant that can use files on your computer may still send data to an online service. When unsure, use only the [public guide](../START-HERE.md) and invented examples.

## Know what each file contains

| File | Contents | Handling |
| --- | --- | --- |
| Viewer HTML | Offline application, styles, vector artwork and fictional demo | Keep a trusted blank copy. Reopening the application does not automatically reopen a record. |
| Offline `Practice-Gallery.html` | Read-only fictional dashboards for practice | Keep real records and personal details out of all gallery screens. Use the extracted gallery to explore offline. |
| Source reports | Potentially identifying records in their original formats | Use one private folder per person. Never store these in a source checkout or support ticket. |
| Local intake JSON or agent handoff | **Unencrypted** results, source details, clinical entries, links and warnings | Keep the converter’s output with the private originals. Never attach it to a chat or ticket. |
| Optional Python manifest and combined package | **Unencrypted** list of approved files, issuing systems and patient identifiers, plus a separate package linking those identities to a local alias | Check each original separately. Keep the manifest for updates in a protected location. |
| Local mapping JSON | **Unencrypted** source details, codes, evidence and display rules | Use only trusted, reviewed mappings. Keep them outside the project. |
| Saved .lhv | Encrypted results, history, notes, medication reviews, source information, saved focus, comparison choices and selections for the brief | Protect the file, use a long unique passphrase and check a second copy before discarding a previous one. |
| Visit brief or summary HTML | **Unencrypted** copy of approved results, selected note text and questions | A selected source, date, code or note can identify someone. Check print headers, filenames, destination and recipients. |
| CSV template | Header only | A filled template is an unencrypted record. |
| Export for re-import | **Unencrypted** current manual, CSV and basic FHIR results across all dates, including alias, codes and result comments | Keep the unedited CSV private. It excludes results from **EHR files**, visit links, history, standalone notes, focus and calculations. |
| Compare visits export | **Unencrypted** comparison for the selected measurement, visits and time window | Check the full visit selection, including selections hidden by search. Verify the output against the originals. |
| Changes export | **Unencrypted** current measurements across all dates, including the alias, result comments, source identifiers, visit context and calculations | Keep private. A chart filter or visit selection does not limit this export. |

The downloaded viewer runs in the tab and has no account, remote storage service, analytics or background sync. It reads files you choose. It does not prevent the browser, device, cloud backup service, extensions, keyboard services, print service, clipboard, screen capture or an agent from seeing data those systems can access. Use a trusted private device. Disable unwanted sync. Close the record and any exported summaries when done.

The preview kit contains the viewer, guide, fictional gallery and practice files. Extract it before use. Keep your own files outside the extracted folder. Opening the public repository contacts GitHub. The extracted viewer works without an internet connection.

## Prepare and review packages locally

For [FHIR R4 JSON exports](fhir.md), choose **EHR files**. The viewer reads one or more files in memory and uses the built-in local classifier. It does not download references, open links or create intermediate JSON. The original exports remain on disk. The viewer can save checked agent labels in the encrypted record.

The optional [local agent](local-agent.md) and [converter](intake.md) write separate **unencrypted** JSON files that can contain the complete supported record. Verify the source kit, scripts and private output path. Only use a trusted offline runtime and model. Even test words and specimen names can reveal medical details. Check logging and sync. Keep personal names, identifiers and diagnoses out of paths and arguments. Shell history and backups may retain them. Never run commands or open links embedded in imported material.

With [multiple providers](multi-source.md), the viewer can link source charts without an external manifest. It keeps the original identifiers in the protected record even if it assigns a local alias. The optional Python manifest can also connect a person’s identities across providers. Treat both as identifying.

At **Confirm source charts**, confirm only after checking that all originals and the open record belong to the same person. Keep uncertain charts separate. After saving and reopening, review which intermediate files you need to retain. Check downloads, trash, backups and synced copies separately. Lock leaves those files untouched.

## Export only what you mean to share

For a visit, choose **Prepare for Visit** → **Review one-page brief**. Check every entry before **Download one-page brief**. With no selections, a suggestion may include your saved focus question and up to six recent results from one series. Suggestions leave your saved selections unchanged. Check the actual download, print preview, page count, headers, paths and PDF metadata. For longer lists use **Print brief** → **Download summary**.

For private analysis, **Changes** → **Export all results** → **Download private CSV** saves every current result across all dates. The table is prepared in memory during import. Only a requested export writes an unencrypted CSV, up to 64 MiB. The CSV omits standalone clinical notes, medication reviews and earlier result versions. It can include the record alias, original patient and result identifiers, comments, document labels, collection timestamps, accession numbers, source codes, visit links and details from any active mapping, including its evidence and separately rescaled copies. It is unsuitable as a backup. Use the encrypted file to reopen and update the record.

In **Compare visits** → **Export comparison**, check the selected measurement, visits across all pages and time window. Confirm the unencrypted copy only if needed, then choose **Download comparison CSV**. A result may appear once for each overlapping window. The linked-only setting applies inside a visit and to uncertain times. Before and after can still include nearby readings linked elsewhere. The file uses temporary row labels and omits the alias, free-text notes and medication decisions. Dates, visit types, values and source details can still identify a person. Both analytical CSVs are unsuitable for re-import. Keep their original columns intact.

To transfer only [basic results](imports.md#csv), choose **Changes** → **Export for re-import**. Check the excluded count and the destination. Reopen the complete record with the encrypted `.lhv`. If you need a spreadsheet, import an analytical CSV locally as text. Check for changed dates, stripped zeros, rounded measurements or formulas. Avoid shared devices and cloud spreadsheet services. Keep only copies you intend to retain and choose their locations deliberately.

## Save a copy you can reopen

1. Choose **Save encrypted file**. Enter a unique passphrase of at least 12 characters twice. Store the passphrase separately from the record. The viewer has no autosave or passphrase reset.
2. Choose **Download .lhv**. Find the exact filename shown on screen. If it’s missing, check your browser’s downloads and use **Retry download** while the record is still open. Choose **File saved** only when you see the file.
3. Choose **Lock** → **Open encrypted file** and open the new copy in the matching viewer. Check the record, a known result or note, the latest dates and any saved focus. Keep a protected backup and retain your previous verified copy.
4. To update the record, reopen that verified file. If it fails to open, check the viewer version and filename and try your protected backup. Keep the original reports. Never send the file or passphrase to a helper for recovery.

The viewer applies supported corrections automatically. Withdrawn results and conflicting readings remain in encrypted history and leave current views. A clear source correction newer than every earlier version can resolve a single result. If a panel’s component set changed, rebuild from a definitive export in a fresh record. A skipped clinical update can leave an earlier entry visible with a warning. Ambiguous medication administrations are set aside. An omitted item alone removes nothing.

## What encryption protects

The versioned lhv-1 file uses the browser's Web Crypto API. PBKDF2-HMAC-SHA-256 with 600,000 iterations and a fresh random 16-byte salt derives a 256-bit key from the exact UTF-8 passphrase. AES-GCM uses a separate random 12-byte nonce, a 128-bit authentication tag and the format label as additional authenticated data. Each save generates new parameters. The file reveals its format and approximate size. It does not include the passphrase.

The viewer should refuse to open a record if the encrypted contents have changed or the passphrase is wrong. The format has no recovery key, password reset, automatic backup or external timestamp authority. An older intact file can still be opened. Verify the latest date and counts after reopening. A lost passphrase or damaged sole copy cannot be recovered by this project.

Lock clears the open page. It cannot securely erase process memory or remove downloaded files. Do not rely on a closed tab to prove that a browser retained nothing. Save before locking. Reopening requires the saved file and passphrase. Previous results remain inside the encrypted history. The separate visit summary excludes that history, the patient alias and per-result notes. It includes selected standalone notes verbatim.

## Which details persist

- The encrypted record may include **My focus**, the question and chosen test keys, optional dates, source metadata, visit links including selected result identifiers, encounter type and end date, saved medication reviews and both versions of any wording entered in those reviews. Older viewers can reject these fields. Keep the matching viewer with a verified record and retain earlier copies. A package or [correction to collection details](imports.md#correct-a-collection-date) can also add history information that older viewers cannot open.
- **Calculations** inputs and comparisons are temporary. This includes any birth date used to display age, a goal entered from a care plan and a historical kidney estimate. For a completed treatment comparison, the encrypted file keeps the selected sources and tests. After reopening, check and confirm the sources again to see the updated results.
- [Local mappings](localmap.md) apply only during the current session. Lock clears the active rules. The mapping file and any CSV already downloaded remain on the device.
- A **Saved question** copied to **My focus** becomes a separate copy. Editing the original note leaves the focus wording unchanged. **Summary** selects an item for a brief. A documented visit link stays in the encrypted record independently of that selection.
- The encrypted file keeps the results and notes you select for the brief. It also keeps your visit comparison settings and confirmed visit pairs. Review them after reopening. Search filters, unconfirmed suggestions and source confirmations for treatment comparisons stay out of the file.
- Questions entered with **Add a visit question** appear only in the brief. The wording you pick for the brief from a medication review is also temporary. Both versions stay in the saved review. Editing the record or locking the viewer clears these drafts. Save questions you want to keep in **Clinical Notes**.
- The viewer keeps no revision history for notes you write yourself. Use separate dated entries when earlier wording matters. For entries from **EHR files**, use a corrected file or a separate note. The encrypted record keeps replaced imported entries and their source details.
- **Print brief** → **Download summary** writes the chosen result details, selected note text and chosen questions to a new readable file with a random filename suffix. Check that exact download. Source text can contain identifiers even though the alias field, private result comments, focus, unselected questions and revision history are omitted.
- An agent or hosting service has its own access and retention policies. For private data use approved local processing or directions only. Keep families’ records out of GitHub, public demos and hosted agents. Opening online resources can disclose ordinary connection details to those sites.

## Before publication

1. Work in a private, isolated development directory using only invented fixtures. No patient-based examples or personal metadata. Never connect a directory used for care to a Git remote.
2. Run the source inventory, content tests, synthetic checks and two deterministic builds. Inspect each line of the outgoing diff, all paths, SVG metadata, fixture origins, documentation links, workflow permissions, archive members and author and committer identities. Include historical refs. Reject unexplained content, private paths and encoded blobs. Use a verified noreply Git identity.
3. Open the exact HTML on a trusted browser. Inspect desktop and narrow layouts, keyboard navigation, mode isolation and network activity. Try a missing value, a correction, duplicate and conflicting inputs, mixed aliases and an uncertain date. Save a synthetic record, reopen it, alter the ciphertext and check rejection. Check that a new record starts with an empty selection, a reopened record restores its saved choices and excluded items stay out of the downloaded summary and its source.
4. Ask an independent reviewer to compare the inventory, privacy findings, license evidence and exact hashes. Record owner approval before pushing. A local scanner is an aid. The hosted workflow is a secondary check after public disclosure.
5. Use one branch named `main`. Tag the approved `main` revision. Check that the downloaded release bytes match the local manifest. See [reporting and response](../SECURITY.md) if something goes wrong.

The project makes no certification of clinical accuracy, privacy-law compliance or suitability for any individual case.
