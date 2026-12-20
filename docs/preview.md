# V15 review build · v0.2.0-preview.13

Start with START-HERE.html in the extracted kit on a desktop browser. The hosted gallery is for fictional examples only. Keep all private files outside the kit, repository and synced folders.

[LOINC notice and license, section 10.1](https://loinc.org/kb/license#:~:text=This%20material%20contains%20content%20from%20LOINC) · [Public project](https://github.com/littlejoeyc/longitudinalhealthvisualizer)

## What changed

**Save and enable AutoSave** appears in supported desktop browsers such as Chrome and Edge. Choose a new, private HTML filename. Never replace the blank viewer. Store the actual name with your password separately. Enter the saved password and choose **Verify and enable AutoSave**. When the header shows **AutoSave on** and your filename, keep working in this tab. Next time open that file, unlock it, choose **Enable AutoSave**, select that same file and allow editing. Check the name before proceeding.

**Manual saving** is available in Safari and Firefox and as a fallback. Choose **Save dashboard** to download a new encrypted file. Select that download in the viewer, enter its password and choose **Verify and lock**. Look for **File verified**. Close this tab and open the file named on the receipt from now on. Keep the previous copy until you have reopened the new one. Never use the browser’s Save Page command.

**When updating**, use **Create Backup** first. It downloads a dated copy of the last saved record with the same password, excluding pending edits. Keep it private and test it. **Save** writes immediately when connected. Otherwise it starts a new save. **Save As** creates a separate file with a fresh password. Cancelling returns to the previous mode. Store backups carefully. Synced folders and automatic backups may make extra copies.

AutoSave waits about five seconds after completed edits and starts immediately after confirmed imports. Wait for the saved time and no unsaved changes before closing. Temporary questions are excluded. A crash can lose pending edits. If saving stops, keep the tab open and use **Save As** with a new filename. Compare both copies before continuing. Only edit in one tab on one device. There is no password reset.

V15 starts with all available history and suggests overlapping updates from confirmed export windows. Read the capacity and archive limits in [Imports](imports.md). In this preview the gallery links to the v15 branch. Change both links and their checks together before a main release. Ten portal examples and a records-office request help locate downloads. The guide uses fixed local instructions and does not access accounts, run a model or contact a server. Sign in separately. Menus and file availability vary.

## Retained protections

- Check revisions with different timestamp fields before relying on them. Inspect the original if a measurement was held. Older exports may have omitted a collection site. Reimport from the source to restore missing details.
- Check the specimen collection site as well as the observation site. Resolve contradictory test labels, identifiers or interpretations with the source. A blank statistic can mean that the comparison was withheld.
- Review the full visit summary before download. Keep temporary questions as notes if they need to survive a restart. Check automatic download and backup locations before exporting any plaintext.
- The ORU converter supports scoped delete and wrong-result notices. Verify the affected result is absent after import, including when other results arrived with the notice. Stop and reconcile any rejected or unmatched update. **Separate earlier copies retain their previous contents. AutoSave changes the connected file.** Reconcile the affected result with the issuer before using a prior dashboard. Recheck older imports with the originals. Older viewers can reject new metadata.
- The viewer distinguishes calendar days and instants. It checks selected test codes for contradictions. Unknown codes still require source review. Estimates are optional historical comparisons.
- Check the copy ID after saving and reopening. An ID identifies a file without ranking copies by freshness. Keep a private record of which file supersedes which. Keep plaintext exports separate.

## Practice a second visit

Start with an empty viewer. Under EHR files import the two files beginning with 1 in two-providers. These are two invented charts for one fictional person. After verifying a protected save, reopen it and add 2-North-update.json. Expect 2,399 current results including the corrected 4.2. One North result is withdrawn. The South record remains at 1,200 results. Compare the example brief. Start a new record before switching to the four independent practice files. The two gut packages are successive exports from one fictional case.

## Review status

This is a corrective preview. Do not infer clinical validation or physical phone support from the simulated checks. Test a copy before adopting a new viewer and keep your previous verified file. Only the two files produced by scripts/pages.py are intended for the public gallery.

## Reproduce the century test

Use Node 24 with the pinned interaction test dependencies from the release checks. Run from the source root. These commands use invented records. Start with 2,000 results on modest devices. Larger runs can require several gigabytes of memory.

```sh
node --expose-gc --max-old-space-size=3200 qa/stress.cjs mixed 160000
node --expose-gc --max-old-space-size=3200 qa/stress.cjs dom 100000
node --expose-gc --max-old-space-size=2000 qa/stress.cjs stream 1000000
```

The first run checks 1926 through 2025, full replay, an overlapping correction, encrypted reopening and a repeated update. The second uses a simulated desktop viewer. The third measures only streaming CSV parsing and duplicate staging. Repetitive fictional data compresses unusually well. No test establishes that arbitrary portal exports or all devices can reach the application limits.
