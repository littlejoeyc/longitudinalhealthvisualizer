# Dashboard interaction checks

Use these developer checks with a clean checkout containing only fictional examples and public resources. CI and the release kit exercise the browser and document suites below. Keep test dependencies outside the project. Failure diagnostics may include paths, dialog text and assertions. Do not publish raw logs.

## Prepare a separate test environment

Use Python 3.13 and Node.js 24 LTS for current verification. The locked test environment overrides parse5 to 8.1.1 (with entities 9.0.0) to address GHSA-wp8c-jm64-5g84; Node.js 24 supports loading its ES modules from CommonJS. Older test results document compatibility only. The check was tested with Node.js 25.6.1, Python 3.9.6 and [jsdom 26.1.0](https://github.com/jsdom/jsdom/tree/26.1.0). jsdom is an optional developer dependency under its [MIT license](https://github.com/jsdom/jsdom/blob/26.1.0/LICENSE.txt). No copy of the package or its dependencies ships in the source kit or viewer. Use a trusted installation outside the checkout. Review your tooling and its dependencies before use.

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
node qa/clinical.cjs
node qa/xdm.cjs
node qa/cda-results.cjs
node qa/cda-notes.cjs
node qa/cda-batch.cjs
node qa/cda-reconciliation.cjs
node qa/cda.cjs
```

The full-record test exercises direct FHIR intake with fictional linked visits. The mobile check exercises the section menu and chart navigation. The other checks cover repeats, replays, automatic file handling, manual corrections, question-first starts and visit links. The review check exposes test controls in memory only. They use invented data and temporary test passwords.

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
3. Start with **Import medical records** and AutoSave off. A changed import should prompt you to protect the dashboard. Cancel and confirm that unsaved work remains. Choose **Save**. Test mismatched passwords and the 15-character minimum. Check masking and **Show password** for a generated password. Store it separately and confirm. Select **Use manual saving instead** if offered. Choose **Save dashboard**. Repeat with **Other file option** and **Download .lhv**.
4. At **Choose the file that you just downloaded.** check the expected filename. Cancel the picker, select a different copy and try a wrong password. Check the pending work remains available. Confirm **Retry download** clears the verification field and uses the same password for the new download. Test **Start over** with a new password. Select its download from disk, enter the new password and choose **Verify and lock**. Check the verified filename on the dedicated confirmation screen. Repeat with **Verify and view my results** and check the reopened data in the same tab.
5. Note the filename and Copy ID before closing. Reopen the verified dashboard. In a separate correction exercise, save a focus question, tests, visit links, a visit pair, brief selections and an administration comparison. Repeat manual verification. Reopen and check the earlier result, saved choices and required fresh treatment check. Edit once and confirm the unsaved status. A different chart must inherit none of these choices.
6. Inspect the exported CSV, one-page brief and separate detailed print summary. Verify that selective printing excludes unselected records. Keep all unencrypted outputs local.
7. Check the browser’s network panel while opening, navigating, saving and reopening. Investigate any external request or browser error. Record only reproducible steps with invented data. Exclude passwords from captures and logs.

See the [release checklist](release-checks.md) for the remaining gates.

## Review the three fictional dashboards

| Case | First comparison | Scatter pairs | Detail to inspect |
| --- | --- | ---: | --- |
| Crohn’s | Ward sodium 133 → 135 → 136 → 138 | 74 | Add the linked emergency visit. Its sodium is 131. The transfer-day CRP has no clock time. |
| Mobility | Hospital CRP 39.6 → 78.2 → 43.7 → 19.4 | 8 | The assisted walk at 37 cm/s has its own series. Both wheelchair trips lack walking counts. |
| Cardiac | Center B CRP 79 → 103 → 58 → 27 | 4 | Check the culture follow-up dated April 27. Compare scans only within the same center. |

The chart stops a line when two readings are more than 730 days apart, a dated procedure or surgery falls between them, or an intervening episode has a linked treatment on its opening day. This is a display convention. Other interventions can occur in the record. A continuous line cannot establish a response. Scatter charts call attention to fewer than ten pairs as a reading aid. There is no sample size at which these plots demonstrate a cause.

Test printed summaries from each read-only and editable case. The editable practice files need a fresh review of current medications. Both modes must label invented material, including continuation blocks of long notes. Confirm that the older package cannot overwrite an existing corrected result even if you open the corrected file first. Check controls in a narrow window and press Home and End while the table region has focus.


## Save and recovery checks

Use only invented data. Test guided setup separately from direct import. Save a name or alias with and without a birth date, reopen and confirm the profile before adding files. Separately verify the optional empty save.

### Safari walkthrough for a new import

These checks require the actual built file in Safari with the macOS picker and downloads on disk. Record passed, failed or untested for each step. Use generated examples. Keep passwords and local paths out of evidence.

1. Open the blank HTML. Choose **Get started** → **Myself**. Pick one outer MyChart folder with **Choose MyChart folder**. Confirm that a clear source needs no manual typing. Repeat with **Someone I help** and **Choose ZIP or XML files**.
2. Compare person, source, documents, dates and omissions with the invented originals. Check a mixed-person selection stops. Check cancellation leaves the open dashboard unchanged.
3. Confirm once and save a populated dashboard with no earlier empty download. Try a wrong file and password. Verify the correct file, test both completion actions separately and reopen the verified file from disk after closing the tabs.
4. In **Trends**, compare repeated exceptions, same-day draws, changed or missing limits and an in-range latest result with the reports. Verify explicit visit links and the visit brief. Treat timing alone as inconclusive.
5. Choose **Add data**. Reimport the same folder and check for duplicates and unexpected additional charts. Repeat from an earlier verified dashboard with a custom source label. Add a follow-up export, save and reopen the newer copy.

### Connected saving where available

1. Where available, choose **Save and enable AutoSave**. Reject a nonempty file. Choose a new HTML name, try a wrong password, then choose **Verify and enable AutoSave** with the stored password. Confirm the filename and connected state.
2. Choose **Create Backup** before updating. Exclude pending edits from the backup. A confirmed import should update the connected file without another password prompt. Check the saved time, reopen after quitting, reconnect the same file and test denied permission.
3. Cancel **Save As** both before and after a write. Check the previous destination, resumed mode and any unverified file. Pause AutoSave and verify manual saving works.
4. Change the disk copy from another tab. Check that the stale tab cannot overwrite the newer file. Recover with **Save As** under another name. Test the manual steps above in browsers without direct writing.

The clinical and document suites listed above use the matching offline starter. Check the distinction between molecular testing and kidney filtration, exact lookups, reference search and absence of network requests.
