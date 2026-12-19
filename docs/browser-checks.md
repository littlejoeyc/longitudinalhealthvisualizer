# Optional dashboard interaction check

Use this developer check with the full public checkout, including its fictional gallery. The standard verification suite, viewer and local converters run independently of this check.

## Prepare a separate test environment

The check was tested with Node.js 25.6.1, Python 3.9.6 and [jsdom 26.1.0](https://github.com/jsdom/jsdom/tree/26.1.0). jsdom is an optional developer dependency under its [MIT license](https://github.com/jsdom/jsdom/blob/26.1.0/LICENSE.txt). No copy of the package or its dependencies ships in the source kit or viewer. Use a trusted installation outside the checkout. Review your tooling and its dependencies before use.

The following optional setup command downloads packages. Run it only on a development machine with no patient files. From the project root, use a separate, fresh tools directory next to the checkout. Skip this step if you already have the tested dependency.

```sh
npm install --prefix ../lhv-tools --ignore-scripts --no-audit --no-fund --save-exact jsdom@26.1.0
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

The full-record test exercises direct FHIR intake with fictional linked visits. The mobile check exercises the section menu and chart navigation. The other checks cover repeats, replays, automatic file handling, manual corrections, question-first starts and visit links. The review check exposes test controls in memory only. The others run the built script unchanged. They use invented data and temporary test passphrases.

The main check accepts no paths or records. It builds the viewer and creates fresh fictional intake packages in a private temporary directory. It runs the viewer’s own inline JavaScript in a simulated document. Only run it from a trusted, reviewed checkout. The script intercepts document resource requests and common network APIs, uses Node Web Crypto, captures downloads in memory and removes its temporary directory on normal exit or a handled test failure.

The script tests two different files.

- **Practice-Gallery.html** opens each case in one session and returns to the first case. It checks guided visits, search and reset, result details, comparisons, correction history and the matching family question in Trends. It verifies that leaving a case clears the previous selection and search, and that no private record upload or save controls appear.
- **Offline viewer** checks file selection, chart confirmation, importing records, opening the source details, independently checking exported CSV values and source links, exporting selected visit comparisons, viewing trends, saving a focus question, comparing visits and browsing the care timeline. It saves and reopens encrypted records with disposable passphrases, verifies a historical correction and tests unchanged replay.

A successful run reports the number of rows, columns, saves, runtime errors and attempted requests.

## What still needs a real browser

jsdom simulates file selection, dialogs, scroll methods and download capture. Setting window widths does not test the rendered layout. A pass does not establish browser compatibility, a working operating-system file picker, successful disk downloads, keyboard usability or printing.

Use only the fictional packages in a clean browser profile for these additional checks.

1. Open the built viewer offline at desktop and narrow widths. Check both themes, 200% zoom, visible focus and horizontal scrolling inside wide tables.
2. Tab through file selection, **Check files**, **Confirm source charts**, optional evidence search and **Import records**. On a phone, open and close the section list, jump to **Dates** and **Charts** in **Trends**, and swipe across a wide matrix. Verify keyboard focus returns after closing a dialog. Test several readings on the same day.
3. Choose **Save encrypted file**, verify the actual download, lock the viewer, reload the HTML and open that exact file. Check the saved question, selected tests, visit links and earlier result. Save a visit pair, selected brief items and an administration comparison. Reopen the file and verify the selections and the required fresh treatment check. Open a different chart and confirm that none of those choices carried over.
4. Inspect the exported CSV, one-page brief and separate detailed print summary. Verify that selective printing excludes unselected records. Keep both unencrypted outputs local.
5. Check the browser’s network panel while opening, navigating, saving and reopening. Investigate any external request or browser error. Record only reproducible steps with invented data.

See the [release checklist](release-checks.md) for the remaining gates.

## Review the three fictional dashboards

| Case | First comparison | Scatter pairs | Detail to inspect |
| --- | --- | ---: | --- |
| Crohn’s | Hospital sodium 132 → 135 → 138 | 61 | Add the linked emergency evaluation. The 28 mg/L hospital CRP has an admission link but no time on transfer day. |
| Mobility | Hospital CRP 62 → 76 → 24 | 6 | Keep the assisted 29 cm/s test separate. The two wheelchair trips have no walking counts. |
| Cardiac | Center B CRP 83 → 76 → 51 → 32 | 4 | Show 14 and 3 as later follow-up. Look for the November 30 culture. Check the break across valve replacement. |

The chart stops a line when two readings are more than 730 days apart, a dated procedure or surgery falls between them, or an intervening episode has a linked treatment on its opening day. This is a display convention. Other interventions can occur in the record. A continuous line cannot establish a response. Scatter charts call attention to fewer than ten pairs as a reading aid. There is no sample size at which these plots demonstrate a cause.

Test printed summaries from each read-only and editable case. The editable practice files need a fresh review of current medications. Both modes must label invented material, including continuation blocks of long notes. Confirm that the older package cannot overwrite an existing corrected result even if you open the corrected file first. Check controls in a narrow window and press Home and End while the table region has focus.
