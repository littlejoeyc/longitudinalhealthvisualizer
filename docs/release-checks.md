# Public preview release checks for v0.2.0-preview.4

Use only invented records for these checks. Keep dated results privately with the version, commit, hashes, tested platform, reviewer and unresolved limitations. A build passing these checks does not authorize publication.

## Reproduce the public preview

1. Start from the reviewed revision for the v0.2.0-preview.4 release. To reproduce it after publication, use the matching source tag. Work in a clean folder isolated from all personal records and prior version history. Review the complete file list, including hidden files, against the allowlist in [verify.py](../scripts/verify.py). Verify license scope and source provenance before running any code.
2. Run `python3 -B scripts/verify.py --require-gallery` from the source root. It checks the inventory, content, prompt, internal links, portal routes, tests, policies and deterministic output. No installed package tree is needed. Review each warning or failure before continuing.
3. Run `python3 -B scripts/build.py ../viewer-output` with a fresh destination. Compare the viewer, guide and practice gallery with the SHA-256 manifest. For the source archive, run `python3 -B scripts/verify.py --require-gallery --package ../LongitudinalHealthVisualizer-v0.2.0-preview.4-source.zip`. Repeat from the extracted archive and compare the exact bytes.
4. Run `python3 -B scripts/pages.py ../site` from the source root, then `python3 -B scripts/pages.py --check ../site`. Follow the [gallery checks](../CONTRIBUTING.md#check-the-public-gallery). Verify that the only files are `_headers` and `index.html`, and that the latter matches the reviewed `Practice-Gallery.html` byte for byte. Confirm that no private record, editable viewer, upload workflow, source archive or development material is served.
5. Read the built guide and viewer on a trusted desktop and a narrow screen. Check the actual target device’s file picker as well as layouts. Use a browser with scripting and Web Crypto. A file preview might show controls without making them work.

## Acceptance walkthrough

| Area | Expected behavior |
| --- | --- |
| Opening the project | Copy the prompt from the README, quick start and built guide. Each matches `PROMPT.txt` in full. An assistant without repository access can continue from the public guide alone. A hosted assistant gives directions only. No portal task starts automatically. |
| Finding records | Check all ten routes in the built guide against the public source index and the detailed guide. Confirm the review date, local variations and fallback for an unfamiliar screen. Avoid live accounts and personal information. |
| Gallery | Open a fictional story, select a visit, inspect results and choose **Back to gallery**. Check that switching stories clears previous selections. Confirm no real record can enter a fictional dashboard. Only compare a hosted version after a separately authorized deployment. |
| Offline operation | Running offline leaves all core controls usable. The blank viewer, guide and selected brief request no network resources. Check recorded requests and persistent storage in an isolated test profile. |
| Fictional example | Use [the expected observations](../examples/synthetic/README.md). The practice file is read-only. Exit it before starting a private record. No demo data appears in the new record. |
| Trends | Use Normal, individual charts, a combined view and Advanced. Compare two compatible tests, then mixed units. Check date presets, a calendar quarter, a custom period, aligned controls, zoom, reset, flags, repeated draws, a gap and a bound. Choose **One chart · range position** for three exact points on the lower limit, midpoint and upper limit. Expect −1, 0 and +1. Check keyboard navigation, dark mode, pointer targets and a narrow viewport. |
| Analysis | Try scatter, correlation, heatmap and distribution. Verify a source detail, eligible count, constant sample and missing-time exclusion. Check that a single day with multiple draws cannot inflate a correlation. |
| Provenance | Keep same-day and explicitly linked visits distinct. Filter notes by source and status. Check an order without a report and a note without an exact date. A replaced value is absent from current results and remains in History. |
| Medication review | Compare two dated records with the same label. Review the source before choosing optional wording. Changing or deleting evidence must hide the earlier prompts until rechecked. Check a new clinical result too. A historical group still opens each dated entry. |
| Persistence | Start with a question only. Add a result, set My focus, choose tests and dates, save, lock and reopen. Verify data, focus, visit pair choices and selected notes and results. Confirm that changed sources require review, that an unselected item stays out and that a different record starts without these selections. Check an earlier compatible file and rejection of changed content, a wrong passphrase and a different alias. |
| Visit preparation | Select a result, a note and one optional question. Inspect the actual unencrypted file for just the intended data. Confirm a second brief has a different name. Inspect print preview for page headers, file paths and clipping. |
| Updates | Check a duplicate, conflicting value, changed unit, late correction and new collection. Reconcile original reports, pending items and counts, then reopen a second saved copy. |

## Exercise the preview without a server

Use the [optional interaction check](browser-checks.md) for repeatable simulations and a real browser for layout, keyboard navigation, operating system file selection and download checks.

1. Follow the [package walkthrough](intake.md) for each of the three fictional cases. Start fresh each time. Verify visit labels, linked and unlinked measurements, notes and medication evidence. Confirm every source warning is visible. Check that a family can open a point from its visit and return to the same story.
2. Save and reopen the earlier fictional gut package. Offer the correction. Choose to keep the saved result first, then offer the update again and accept the correction. Check that the number of active rows stays fixed, with the earlier value in history. Replay each package and check counts again. Reject an unrelated case and a mismatched issuing system.
3. With invented [FHIR](fhir.md) and [clinical documents](documents.md), check that changes to reported collection times trigger review when the same source ID persists. Keep two distinct draws with identical collection details and distinct stable IDs. Check a unitless missing entry, a qualitative entry and an ambiguous encounter link. Compare the package with the originals. Close the review without applying and verify nothing changed.
4. Test [Changes](metrics.md) against independent arithmetic. Include two draws on one date, an inequality, a zero denominator, a missing day and a corrected report. Change the Trends filter and confirm prior-day windows still use the complete history. Verify that changing the method or unit cannot silently combine charts.
5. Use [Compare visits](episodes.md) for overlapping encounters, a date-only record and an encounter with an unknown end. Check a standalone episode that spans an emergency visit, admission and clinic return. Compare nearby readings with documented links and recheck the eligible first and last readings. Use [Calculations](estimates.md) with synthetic eligible and ineligible inputs. Check that temporary estimates never enter saved results or visit briefs.
6. Cancel each export before downloading. Confirm that there is no file. With invented data only, confirm both downloads. The unencrypted **Changes** export covers every current row. **Compare visits** covers the selected comparison. Inspect the [150 standard columns and the additional fictional practice marker](enrichment.md), the narrower comparison header, row counts, quoting and handling of text that could be read as a formula. Confirm the selected HTML visit brief still excludes history and private result comments.
7. With invented sources, follow the [multiple-source guide](multi-source.md). Test one verified source list, mismatched subject IDs, an unverified source and a changed list. Keep the original source IDs distinct. Reconcile each issuer after reopening and replaying an update.
8. Try [local mapping](localmap.md) with a matching and unmatched rule. Check a separately rescaled value against the original measurement. Confirm **Changes** exports active mapping details and that reopening a locked record clears the rules. Reopen a [saved treatment comparison](treatments.md) and verify that the source confirmation is unchecked. Check a temporary documented target. Confirm neither comparison becomes a reported result.
9. Ask a reviewer unfamiliar with the project to start with the prompt and complete an invented case without code changes. Verify the process from the public-guide fallback through opening, correcting, saving, locking and reopening. Record gaps and coverage limits. Do not claim testing on devices or workflows the reviewer did not use.

## Check the downloads

Before release, inspect the generated files offline and compare the filenames and hashes with the reviewed files. Restore the matching download links in the guide, quick start, README and assistant instructions for the v0.2.0-preview.4 release. After an authorized publication, test public access from a signed-out browser. Compare downloaded bytes with the local release files. Verify each route from the [README](../README.md), including the [hosted gallery](https://longitudinal-health-visualizer.pages.dev/) and the matching source tag. Repeat these checks when changing the release.

| Asset | Expected first use |
| --- | --- |
| `LongitudinalHealthVisualizer-v0.2.0-preview.4.zip` | Extract into an empty folder. Compare the three HTML files with the individual downloads. Check all four fictional packages in `practice-json/` against the reviewed copies. |
| `LongitudinalHealthVisualizer-v0.2.0-preview.4.html` | Open locally, try **Explore demo**, then **Exit demo** and **Start a record** with a fictional question. |
| `START-HERE.html` | Navigate the guide offline, copy the entire prompt, expand each portal and check the displayed web addresses. |
| `Practice-Gallery.html` | Open each of the three fictional dashboards offline. Confirm **Back to gallery** returns to the starting cards. Verify that no private record can be opened, started or imported. |

## Check the deployed gallery

After a deployment, the repository owner can select **Actions → Verify public offline build → Run workflow** on `main`. This option is available on the current branch. It uses a GitHub runner to request the public gallery once, without credentials or redirects. It checks the HTML against a fresh build, verifies seven response headers and rejects a response that sets a cookie. It never publishes files.

Review the final step in the run. A skipped step gives no assurance about the site. If the check fails, first compare the deployed version with the selected commit. Then review the headers and check for changes to the served page. This check covers one response. Test navigation separately in a signed-out browser. Automatic push and pull request checks do not contact the gallery.

## Publication is a separate decision

Inspect the final source, release bytes, workflow permissions, repository history and author metadata with an independent reviewer. Confirm third-party restrictions, accessibility, family-facing language, and any clinical claims. Keep tests, advice and source links current. Record which devices were physically tested. Defer release if identities, scope, rights or results are unclear. Require the owner’s approval for the exact material. A public example site must stay separate from the private viewer and record workflow.
