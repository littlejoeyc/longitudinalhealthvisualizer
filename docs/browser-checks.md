# Dashboard interaction checks

Use this developer check with the full public checkout, including its fictional gallery. The core verification script, viewer and local converters run independently. CI and the release kit require all six simulations. Keep test dependencies outside the project.

## Prepare a separate test environment

Use Python 3.13 and Node.js 24 LTS for current verification. Older test results document compatibility only. The check was tested with Node.js 25.6.1, Python 3.9.6 and [jsdom 26.1.0](https://github.com/jsdom/jsdom/tree/26.1.0). jsdom is an optional developer dependency under its [MIT license](https://github.com/jsdom/jsdom/blob/26.1.0/LICENSE.txt). No copy of the package or its dependencies ships in the source kit or viewer. Use a trusted installation outside the checkout. Review your tooling and its dependencies before use.

The following optional setup command downloads packages. Run it only on a development machine with no patient files. From the project root, use a separate, fresh tools directory next to the checkout. Skip this step if you already have the tested dependency.

```sh
mkdir ../lhv-tools
cp qa/deps/package*.json ../lhv-tools/
npm ci --prefix ../lhv-tools --ignore-scripts --no-audit --no-fund
```

## Run offline

After reviewing the project and verifying the source, use the following command in a POSIX shell. Adjust the tools directory to match your installation. The temporary directory must be outside the source checkout.

```sh
export NODE_PATH="$PWD/../lhv-tools/node_modules"
node qa/workflow.cjs
node qa/review.cjs
node qa/correction.cjs
node qa/family.cjs
node qa/full-record.cjs
node qa/mobile.cjs
```

The full-record test exercises direct FHIR intake with fictional linked visits. The mobile check exercises the section menu and chart navigation. The other checks cover repeats, replays, automatic file handling, manual corrections, question-first starts and visit links. The review check exposes test controls in memory only. The others run the built script unchanged. They use invented data and temporary test passwords.

The main check accepts no paths or records. It builds the viewer and creates fresh fictional intake packages in a private temporary directory. It runs the viewer’s own inline JavaScript in a simulated document. Only run it from a trusted, reviewed checkout. The script intercepts document resource requests and common network APIs, uses Node Web Crypto, captures downloads in memory and removes its temporary directory on normal exit or a handled test failure.

The script tests two different files.

- **Practice-Gallery.html** opens each case in one session and returns to the first case. It checks guided visits, search and reset, result details, comparisons, correction history and the matching family question in Trends. It verifies that leaving a case clears the previous selection and search, and that no private record upload or save controls appear.
- **Offline viewer** checks file selection, chart confirmation, importing records, opening the source details, independently checking exported CSV values and source links, exporting selected visit comparisons, viewing trends, saving a focus question, comparing visits and browsing the care timeline. It saves, verifies and reopens encrypted records with disposable passwords, verifies a historical correction and tests unchanged replay.

A successful run reports the number of rows, columns, saves, runtime errors and attempted requests.

## What still needs a real browser

jsdom simulates file selection, dialogs, scroll methods and download capture. Setting window widths does not test the rendered layout. A pass does not establish browser compatibility, a working operating-system file picker, successful disk downloads, keyboard usability or printing.

Use only the fictional packages in a clean browser profile for these additional checks.

1. Open the built viewer offline at desktop and narrow widths. Check both themes, 200% zoom, visible focus and horizontal scrolling inside wide tables.
2. Tab through file selection, automatic checks, **Confirm source charts**, optional evidence search and **Import records**. On a phone, open and close the section list, jump to **Dates** and **Charts** in **Trends**, and swipe across a wide matrix. Verify keyboard focus returns after closing a dialog. Test several readings on the same day.
3. Confirm that a changed import opens **Protect your record**. **Cancel** must leave the changes open and unsaved. Choose **Save**. Choose **Use my own password**. Test mismatched entries and the 15-character minimum. Try **Create a password for me**, check masking and **Show password**, store the practice password separately and confirm. Choose **Save dashboard**. Repeat with **Other file option** and **Download .lhv**.
4. At **Check your download**, cancel the file picker, try a different save and try a wrong password. Confirm that the record stays open and unsaved. Check that **Retry download** changes the filename and keeps the password. Test **Start over** with a new password. Select its download from disk and re-enter the newly stored password. Choose **Verify and lock** and check for **File verified** on the welcome screen.
5. Reload the viewer and unlock the verified file. Check the saved question, selected tests, visit links and earlier result. Save a visit pair, selected brief items and an administration comparison. Choose **Verify and lock**, then reopen the new dashboard. Check that a new edit is marked unsaved. Verify another save, reopen and check the selections and the required fresh treatment check. Open a different chart and confirm that none of those choices carried over.
6. Inspect the exported CSV, one-page brief and separate detailed print summary. Verify that selective printing excludes unselected records. Keep all unencrypted outputs local.
7. Check the browser’s network panel while opening, navigating, saving and reopening. Investigate any external request or browser error. Record only reproducible steps with invented data. Exclude passwords from captures and logs.

See the [release checklist](release-checks.md) for the remaining gates.

## Review the three fictional dashboards

| Case | First comparison | Scatter pairs | Detail to inspect |
| --- | --- | ---: | --- |
| Crohn’s | Hospital sodium 132 → 135 → 138 | 61 | Add the linked emergency evaluation. The 28 mg/L hospital CRP has an admission link but no time on transfer day. |
| Mobility | Hospital CRP 62 → 76 → 24 | 6 | Keep the assisted 29 cm/s test separate. The two wheelchair trips have no walking counts. |
| Cardiac | Center B CRP 83 → 76 → 51 → 32 | 4 | Show 14 and 3 as later follow-up. Look for the November 30 culture. Check the break across valve replacement. |

The chart stops a line when two readings are more than 730 days apart, a dated procedure or surgery falls between them, or an intervening episode has a linked treatment on its opening day. This is a display convention. Other interventions can occur in the record. A continuous line cannot establish a response. Scatter charts call attention to fewer than ten pairs as a reading aid. There is no sample size at which these plots demonstrate a cause.

Test printed summaries from each read-only and editable case. The editable practice files need a fresh review of current medications. Both modes must label invented material, including continuation blocks of long notes. Confirm that the older package cannot overwrite an existing corrected result even if you open the corrected file first. Check controls in a narrow window and press Home and End while the table region has focus.


## Save and recovery checks

**Save and enable AutoSave** appears in supported desktop browsers such as Chrome and Edge. Choose a new, private HTML filename. Never replace the blank viewer. Store the actual name with your password separately. Enter the saved password and choose **Verify and enable AutoSave**. When the header shows **AutoSave on** and your filename, keep working in this tab. Next time open that file, unlock it, choose **Enable AutoSave**, select that same file and allow editing. Check the name before proceeding.

**Manual saving** is available in Safari and Firefox and as a fallback. Choose **Save dashboard** to download a new encrypted file. Select that download in the viewer, enter its password and choose **Verify and lock**. Look for **File verified**. Close this tab and open the file named on the receipt from now on. Keep the previous copy until you have reopened the new one. Never use the browser’s Save Page command.

**When updating**, use **Create Backup** first. It downloads a dated copy of the last saved record with the same password, excluding pending edits. Keep it private and test it. **Save** writes immediately when connected. Otherwise it starts a new save. **Save As** creates a separate file with a fresh password. Cancelling returns to the previous mode. Store backups carefully. Synced folders and automatic backups may make extra copies.

AutoSave waits about five seconds after completed edits and starts immediately after confirmed imports. Wait for the saved time and no unsaved changes before closing. Temporary questions are excluded. A crash can lose pending edits. If saving stops, keep the tab open and use **Save As** with a new filename. Compare both copies before continuing. Only edit in one tab on one device. There is no password reset.

Use fictional practice only. In Chrome and Edge cancel Save As during an edit, reopen after AutoSave, then edit the disk copy in another tab. Check that the stale tab stops and cannot overwrite the newer file. Deny access, keep the record open and recover to a new name. In Safari and Firefox try a different file and a wrong password, then select the real download and verify. Check the receipt filename and unlock the new copy.
