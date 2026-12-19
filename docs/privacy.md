# How to keep your record private

Use the downloaded viewer on a private device. Keep each person’s originals, encrypted record and backups in a separate private folder outside GitHub. Check the browser’s download location and any automatic backups before you begin.

**If you use a hosted assistant, ask for directions only.** Keep records, identifying details, screenshots and sign-in information off the chat. An assistant that can use files on your computer may still send data to an online service. When unsure, use only the [public guide](../START-HERE.md) and invented examples.

## Know what each file contains

| File | Contents | Handling |
| --- | --- | --- |
| Viewer HTML | Offline application, styles, vector artwork and fictional demo | Keep a trusted blank copy. Reopening the application does not automatically reopen a record. |
| Public gallery and offline gallery HTML | Fictional dashboards for practice | Keep real records and personal details out of both. Opening the public site contacts its host. |
| Source reports | Potentially identifying records in their original formats | Use one private folder per child. Never store these in a source checkout or support ticket. |
| Saved .lhv | Encrypted results, history, notes, medication reviews and optional focus | Protect the file, use a long unique passphrase and check a second copy before discarding a previous one. |
| Visit summary HTML | Only selected results, note text and chosen questions, in readable form | A selected source, date, code or note can identify someone. Check print headers, filenames, destination and recipients. |
| CSV template | Header only | A filled template is an unencrypted record. |

The downloaded viewer runs in the tab and has no account, remote storage service, analytics or background sync. It reads files you choose. It does not prevent the browser, device, cloud backup service, extensions, keyboard services, print service, clipboard, screen capture or an agent from seeing data those systems can access. Use a trusted private device. Disable unwanted sync. Close the record and any exported summaries when done.

## Save a copy you can reopen

1. Choose **Save encrypted file**. Enter a unique passphrase of at least 12 characters twice. Store the passphrase separately from the record. The viewer has no autosave or passphrase reset.
2. Choose **Download .lhv**. Find the exact filename shown on screen. If it’s missing, check your browser’s downloads and use **Retry download** while the record is still open. Choose **File saved** only when you see the file.
3. Choose **Lock** → **Open encrypted file** and open the new copy in the matching viewer. Check the record, a known result or note, the latest dates and any saved focus. Keep a protected backup and retain your previous verified copy.
4. To update the record, reopen that verified file. If it fails to open, check the viewer version and filename and try your protected backup. Keep the original reports. Never send the file or passphrase to a helper for recovery.

## What encryption protects

The versioned lhv-1 file uses the browser's Web Crypto API. PBKDF2-HMAC-SHA-256 with 600,000 iterations and a fresh random 16-byte salt derives a 256-bit key from the exact UTF-8 passphrase. AES-GCM uses a separate random 12-byte nonce, a 128-bit authentication tag and the format label as additional authenticated data. Each save generates new parameters. The file reveals its format and approximate size. It does not include the passphrase.

A modified or incorrectly unlocked record should fail closed. The format has no recovery key, password reset, automatic backup or external timestamp authority. An older intact file can still be opened. Verify the latest date and counts after reopening. A lost passphrase or damaged sole copy cannot be recovered by this project.

Lock clears current UI state and selections. It cannot securely erase process memory or remove downloaded files. Do not rely on a closed tab to prove that a browser retained nothing. Save before locking. Reopening requires the saved file and passphrase. Previous results remain inside the encrypted history. The separate visit summary excludes that history, the patient alias and per-result notes. It includes selected standalone notes verbatim.

## Which details persist

- The encrypted record may include **My focus**, the question and chosen test keys, optional dates, source metadata, visit links including selected result identifiers, encounter type and end date, saved medication reviews and both versions of any wording entered in those reviews. Older viewers can reject these fields. Keep the matching viewer with a verified record and retain earlier copies.
- The active visit selection, choice of wording and visit-only draft text stay in the open session. Lock clears them. Record edits clear temporary questions. Save lasting questions separately in Clinical Notes. Editing or deleting a note replaces it in the current file, with no note revision archive. Keep dated entries when earlier wording matters.
- **Print brief** writes the chosen result details, selected note text and chosen questions to a new readable file with a random filename suffix. Check that exact download. Source text can contain identifiers even though the alias field, private result comments, focus, unselected questions and revision history are omitted.
- An agent or hosting service has its own access and retention policies. For private data use approved local processing or directions only. Keep families’ records out of GitHub, public demos and hosted agents. Opening online resources can disclose ordinary connection details to those sites.

## Before publication

1. Work in a private, isolated development directory using only invented fixtures. No patient-based examples or personal metadata. Never connect a directory used for care to a Git remote.
2. Run the source inventory, content tests, synthetic checks and two deterministic builds. Inspect each line of the outgoing diff, all paths, SVG metadata, fixture origins, documentation links, workflow permissions, archive members and author and committer identities. Include historical refs. Reject unexplained content, private paths and encoded blobs. Use a verified noreply Git identity.
3. Open the exact HTML on a trusted browser. Inspect desktop and narrow layouts, keyboard navigation, mode isolation and network activity. Try a missing value, a correction, duplicate and conflicting inputs, mixed aliases and an uncertain date. Save a synthetic record, reopen it, alter the ciphertext and check rejection. Confirm selection starts empty and excluded items stay out of the downloaded summary and its source.
4. Ask an independent reviewer to compare the inventory, privacy findings, license evidence and exact hashes. Record owner approval before pushing. A local scanner is an aid. The hosted workflow is a secondary check after public disclosure.
5. Use one branch named `main`. Tag the approved `main` revision. Check that the downloaded release bytes match the local manifest. See [reporting and response](../SECURITY.md) if something goes wrong.

The project makes no certification of clinical accuracy, privacy-law compliance or suitability for any individual case.
