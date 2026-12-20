# How to keep your record private

Use the trusted offline viewer from the **v0.2.0-preview.13** kit or the repository’s `offline` folder on a private device. Keep each person’s original exports, saved dashboards and backups in a separate private folder outside GitHub, the kit and synced folders. Check where downloads and backups go before you begin.

The online gallery has fictional cases only. A private viewer or dashboard served from a remote website disables private file and password controls. Open your trusted local download instead.

**A saved dashboard is one HTML file with a viewer and an encrypted record.** Only open the HTML directly if you made it yourself and trust the copy. HTML can run code. If you are unsure, open your trusted copy of `LongitudinalHealthVisualizer-v0.2.0-preview.13.html` instead. Choose **Open encrypted file** and select the saved `.html` or `.lhv`. The viewer reads the encrypted record as data without running code from the selected file.

**If you use a hosted assistant, ask for directions only.** Keep records, identifying details, screenshots and sign-in information out of chat. An assistant that can use files on your computer may still send data to an online service. When unsure, use only the [public guide](../START-HERE.md) and invented examples.

## Save a copy you can reopen

**Save and enable AutoSave** appears in supported desktop browsers such as Chrome and Edge. Choose a new, private HTML filename. Never replace the blank viewer. Store the actual name with your password separately. Enter the saved password and choose **Verify and enable AutoSave**. When the header shows **AutoSave on** and your filename, keep working in this tab. Next time open that file, unlock it, choose **Enable AutoSave**, select that same file and allow editing. Check the name before proceeding.

**Manual saving** is available in Safari and Firefox and as a fallback. Choose **Save dashboard** to download a new encrypted file. Select that download in the viewer, enter its password and choose **Verify and lock**. Look for **File verified**. Close this tab and open the file named on the receipt from now on. Keep the previous copy until you have reopened the new one. Never use the browser’s Save Page command.

**When updating**, use **Create Backup** first. It downloads a dated copy of the last saved record with the same password, excluding pending edits. Keep it private and test it. **Save** writes immediately when connected. Otherwise it starts a new save. **Save As** creates a separate file with a fresh password. Cancelling returns to the previous mode. Store backups carefully. Synced folders and automatic backups may make extra copies.

AutoSave waits about five seconds after completed edits and starts immediately after confirmed imports. Wait for the saved time and no unsaved changes before closing. Temporary questions are excluded. A crash can lose pending edits. If saving stops, keep the tab open and use **Save As** with a new filename. Compare both copies before continuing. Only edit in one tab on one device. There is no password reset.

**Manual mode walkthrough**

**Protect your record** opens after a changed import or a new manual result. After other edits or **Cancel**, choose **Save**. **Check the AutoSave status. There is no password reset.** Manual saving makes a new copy. Save any visit-only questions you want to keep in **Clinical Notes** before locking.

1. Stop screen sharing and remote control. Choose **Create a password for me** → **Show password**. Or choose **Use my own password** and enter a unique password of at least 15 characters twice. Never reuse your portal password.
2. Store the password under the filename shown, separately from the record. Use a trusted password manager or paper in a secure place. Include all capital letters and hyphens. Tick **I saved this password separately.** Choose **Save dashboard**.
3. At **Check your download**, find the filename shown in your browser’s downloads. Select the new `.html` in the viewer, or drag that one file into the box. Enter the password from your separate copy. Choose **Verify and lock**. Close this tab and reopen the verified file.
4. Look for **File verified**. Record the **Copy ID** and actual downloaded filename with the password in your separate password manager. Mark the latest verified entry for each person there. The browser can rename a file or save it automatically. Compare the ID after unlocking to identify the copy even after a rename. This short label comes from the encrypted record. It does not prove the file is trusted or the newest. No device-wide list of files is kept. Keep that dashboard, a protected backup and your previous verified copy. Save again after any changes. Use the viewer’s download controls. The browser’s Save Page command can capture private information and won’t verify your record.

**For a data-only copy**, open **Other file option** in **Protect your record** and tick the `.lhv` option before storing the password. Choose **Download .lhv** and verify that file in the same way. Keep the matching viewer with it.

The password protects the record in that one download. Original exports stay as they were. Prepared JSON, CSVs and HTML visit briefs remain unencrypted.

**With an assistant**, keep screen access paused. The helper can ask “Do you see **File verified**?” A yes or no is enough. Never send the file, password, filename or a screenshot. To [practice the steps](intake.md#try-the-whole-update-with-fiction-first), use the editable viewer and a fictional package.

## Reopen, change a password or fix a failed save

- **Encryption unavailable?** Leave the tab open and keep the originals safe. Open the viewer in a full browser with Web Crypto before entering more data. Unsaved work stays in the first tab.
- **Missing download?** Keep the tab open. Check the browser’s download folder and permissions. Choose **Retry download**. The password stays the same. Update the filename where you stored the password and select the new download.
- **Verification failed?** Leave the record open. Check that you picked this save’s download and entered the stored password exactly. If you lost the password, choose **Start over** at the download check and save a new copy.
- **Returning later?** Open your own trusted, verified HTML dashboard in a full browser. At **Unlock dashboard**, enter the password for that copy and choose **Unlock**. AutoSave updates the selected file in place. Manual saves create a new file. Check the dates before adding data.
- **Opening an earlier file or switching viewers?** In a trusted blank viewer, choose **Open encrypted file**. Select the saved dashboard or a data-only `.lhv`, enter its password and choose **Unlock**. If that fails, check the filename, password and viewer version, then try your protected backup.
- **Changing a password?** While the record is open, choose **Save As** and verify a new copy with a new password. Older copies and backups still use their original passwords, including those with 12–14 characters.
- **Locked out?** There is no reset or recovery key. Without a working file and its password, return to an earlier verified copy you can open or rebuild from original reports. Edits made since that copy may be lost.

## Know what each file contains

| File | Contents | Handling |
| --- | --- | --- |
| Blank viewer HTML | Offline application, styles, artwork and three fictional cases | Keep a trusted blank copy for new records and for reading a saved file as data. |
| Saved dashboard HTML | Viewer plus the encrypted record, including results, history, notes, medication reviews, sources, saved focus, comparisons and selections for a brief | Only open your own trusted file directly. Keep a protected backup and store the password separately. |
| Offline `Practice-Gallery.html` | Read-only fictional dashboards for practice | Keep real records and personal details out of all gallery screens. Use the extracted gallery to explore offline. |
| Source reports | Potentially identifying records in their original formats | Use one private folder per person. Never store these in a source checkout or support ticket. |
| Local intake JSON or agent handoff | **Unencrypted** results, source details, clinical entries, links and warnings | Keep the converter’s output with the private originals. Never attach it to a chat or ticket. |
| Optional Python manifest and combined package | **Unencrypted** list of approved files, issuing systems and patient identifiers, plus a separate package linking those identities to a local alias | Check each original separately. Keep the manifest for updates in a protected location. |
| Local mapping JSON | **Unencrypted** source details, codes, evidence and display rules | Use only trusted, reviewed mappings. Keep them outside the project. |
| Optional `.lhv` | The same encrypted record, without the viewer | Keep a matching viewer. Use **Open encrypted file** to unlock it. |
| Visit brief or summary HTML | **Unencrypted** copy of approved results, selected note text and questions | A selected source, date, code or note can identify someone. Check print headers, filenames, destination and recipients. |
| CSV template | Header only | A filled template is an unencrypted record. |
| Export for re-import | **Unencrypted** current manual, CSV and basic FHIR results across all dates, including alias, codes and result comments | Keep the unedited CSV private. It excludes results from **EHR files**, visit links, history, standalone notes, focus and calculations. |
| Compare visits export | **Unencrypted** comparison for the selected measurement, visits and time window | Check the full visit selection, including selections hidden by search. Verify the output against the originals. |
| Changes export | **Unencrypted** current measurements across all dates, including the alias, result comments, source identifiers, visit context and calculations | Keep private. A chart filter or visit selection does not limit this export. |

The trusted viewer runs in the tab and has no account, remote storage service, analytics or background sync. It reads files you choose or the encrypted record inside your dashboard. Browser history, the download list and backups may still show filenames. Browser extensions, keyboard services, print services, clipboard tools, screen sharing and assistants may see private details. Use a trusted device. Disable unwanted sync. Close the record and any exported summaries when done.

The preview kit contains the viewer, guide, fictional gallery and practice files. Extract it before use. Keep your own files outside the extracted folder. Opening the public repository contacts GitHub. The extracted viewer works without an internet connection.

## Prepare and review packages locally

For [FHIR R4 JSON exports](fhir.md), choose **Import medical records** → **EHR files**. The viewer checks one or more files in memory as soon as you select them and uses the built-in local classifier. It does not download references, open links or create intermediate JSON. The original exports remain on disk. The viewer can save checked agent labels in the encrypted record.

The optional [local agent](local-agent.md) and [converter](intake.md) write separate **unencrypted** JSON files that can contain the complete supported record. Verify the source kit, scripts and private output path. Only use a trusted offline runtime and model. Even test words and specimen names can reveal medical details. Check logging and sync. Keep personal names, identifiers and diagnoses out of paths and arguments. Shell history and backups may retain them. Never run commands or open links embedded in imported material.

With [multiple providers](multi-source.md), the viewer can link source charts without an external manifest. It keeps the original identifiers in the protected record even if it assigns a local alias. The optional Python manifest can also connect a person’s identities across providers. Treat both as identifying.

At **Confirm source charts**, confirm only after checking that all originals and the open record belong to the same person. Keep uncertain charts separate. After verifying your download, review which intermediate files you need to retain. Check downloads, trash, backups and synced copies separately. Lock leaves those files untouched.

## Export only what you mean to share

Before downloading a CSV or either HTML summary, confirm you reviewed its contents and your browser’s download destination. A synced folder or automatic backup can copy the readable file elsewhere. Change the destination first if needed.

For a visit, choose **Prepare for Visit** → **Review one-page brief**. Check every entry before **Download one-page brief**. With no selections, a suggestion may include your saved focus question and up to six recent results from one series. Suggestions leave your saved selections unchanged. Check the actual download, print preview, page count, headers, paths and PDF metadata. For longer lists use **Print brief** → **Download summary**.

For private analysis, **Changes** → **Export all results** → **Download private CSV** saves every current result across all dates. Large tables are prepared on demand in memory. Only a requested export writes an unencrypted CSV, up to 64 MiB. The CSV omits standalone clinical notes, medication reviews and earlier result versions. It can include the record alias, original patient and result identifiers, comments, document labels, collection timestamps, accession numbers, source codes, visit links and details from any active mapping, including its evidence and separately rescaled copies. It is unsuitable as a backup. Use the encrypted file to reopen and update the record.

In **Compare visits** → **Export comparison**, check the selected measurement, visits across all pages and time window. Confirm the unencrypted copy only if needed, then choose **Download comparison CSV**. A result may appear once for each overlapping window. The linked-only setting applies inside a visit and to uncertain times. Before and after can still include nearby readings linked elsewhere. The file uses temporary row labels and omits the alias, free-text notes and medication decisions. Dates, visit types, values and source details can still identify a person. Both analytical CSVs are unsuitable for re-import. Keep their original columns intact.

To transfer only [basic results](imports.md#csv), choose **Changes** → **Export for re-import**. Check the excluded count and the destination. Reopen your complete record with the verified dashboard or the separate encrypted `.lhv` copy. If you need a spreadsheet, import an analytical CSV locally as text. Check for changed dates, stripped zeros, rounded measurements or formulas. Avoid shared devices and cloud spreadsheet services. Keep only copies you intend to retain and choose their locations deliberately.

The viewer applies supported corrections automatically. Withdrawn results and conflicting readings remain in encrypted history and leave current views. A clear source correction newer than every earlier version can resolve a single result. If a panel’s component set changed, rebuild from a definitive export in a fresh record. A skipped clinical update can leave an earlier entry visible with a warning. Ambiguous medication administrations are set aside. An omitted item alone removes nothing.

## What encryption protects

The viewer can create a file password on this device with Web Crypto. It chooses 20 random characters from 32 symbols and adds four hyphens to make the groups easier to copy. If you choose your own, use at least 15 characters excluding leading and trailing spaces. Keep all spaces when reopening. The file check compares the downloaded bytes with the new encrypted copy and opens it with the password entered again before confirming the save. It cannot tell where you stored the password or whether you made a backup.

Both formats use the same encrypted record format (`lhv-1` or gzip compressed `lhv-2` for larger records when supported) and the browser’s Web Crypto API. PBKDF2-HMAC-SHA-256 with 600,000 iterations and a fresh random 16-byte salt derives a 256-bit key from the exact UTF-8 passphrase. AES-GCM uses a separate random 12-byte nonce, a 128-bit authentication tag and the format label as additional authenticated data. A new file uses a new salt. While unlocked, in-place writes reuse a nonextractable session key and salt with a fresh random nonce per write. Lock releases the session key and file handle. The file reveals its format and approximate size. It does not include the passphrase.

The trusted viewer rejects a wrong password or altered encrypted record. **File verified** means the download matched the copy just created and the saved password opened the record. It cannot establish that source reports are accurate or complete. Encryption covers the record, leaving the HTML program readable. Verification at save time cannot vouch for code in a later or unfamiliar copy. Use **Open encrypted file** from a trusted viewer when in doubt. The viewer has no automatic backup or external timestamp authority.

Lock clears the open page. It cannot securely erase process memory or remove downloaded files. Do not rely on a closed tab to prove that a browser retained nothing. Save before locking. Reopening requires the saved file and password. Previous results remain inside the encrypted history. The separate visit summary excludes that history, the patient alias and per-result notes. It includes selected standalone notes verbatim.

## Which details persist

- The encrypted record may include **My focus**, the question and chosen test keys, optional dates, source metadata, visit links including selected result identifiers, encounter type and end date, saved medication reviews and both versions of any wording entered in those reviews. Older viewers can reject these fields. Keep the matching viewer with a verified record and retain earlier copies. A package or [correction to collection details](imports.md#correct-a-collection-date) can also add history information that older viewers cannot open.
- **Calculations** inputs and comparisons are temporary. This includes any birth date used to display age, a goal entered from a care plan and a historical kidney estimate. For a completed treatment comparison, the encrypted file keeps the selected sources and tests. After reopening, check and confirm the sources again to see the updated results.
- [Local mappings](localmap.md) apply only during the current session. Lock clears the active rules. The mapping file and any CSV already downloaded remain on the device.
- A **Saved question** copied to **My focus** becomes a separate copy. Editing the original note leaves the focus wording unchanged. **Summary** selects an item for a brief. A documented visit link stays in the encrypted record independently of that selection.
- The encrypted file keeps the results and notes you select for the brief. It also keeps your visit comparison settings and confirmed visit pairs. Review them after reopening. Search filters, unconfirmed suggestions and source confirmations for treatment comparisons stay out of the file.
- Questions entered with **Add a visit question** appear only in the brief. The wording you pick for the brief from a medication review is also temporary. Both versions stay in the saved review. Editing the record sets these drafts aside in **Prepare for Visit**. Check each question before including it again or discarding it. Locking or closing the viewer clears both selected and pending drafts. Save questions you want to keep in **Clinical Notes**.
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
