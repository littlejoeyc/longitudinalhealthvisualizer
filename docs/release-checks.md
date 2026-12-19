# Release checks for v0.1.0

Use only invented records for these checks. Keep dated results privately with the version, commit, hashes, tested platform, reviewer and unresolved limitations. A build passing these checks does not authorize publication.

## Reproduce the release

1. Check out the [v0.1.0 tag](https://github.com/littlejoeyc/longitudinalhealthvisualizer/tree/v0.1.0) or extract its source archive into a new empty folder. Disconnect it from all personal records and prior version history. Review the complete file list, including hidden files, against the allowlist in [verify.py](../scripts/verify.py). Verify license scope and source provenance before running any code.
2. Run `python3 -B scripts/verify.py --require-gallery` from the source root. It checks the inventory, content, prompt, internal links, portal routes, tests, policies and deterministic output. No installed package tree is needed. Review each warning or failure before continuing.
3. Run `python3 -B scripts/build.py ../viewer-output` with a fresh destination. Compare both files with the SHA-256 manifest. For the source archive, run `python3 -B scripts/verify.py --require-gallery --package ../LongitudinalHealthVisualizer-v0.1.0-source.zip`. Repeat from the extracted archive and compare the exact bytes.
4. Run the [gallery checks](../CONTRIBUTING.md) separately. Review the exact files produced for hosting. Confirm that the gallery has only invented content and that no private record, upload workflow, source archive or development material is served.
5. Read the built guide and viewer on a trusted desktop and a narrow screen. Check the actual target device’s file picker as well as layouts. Use a browser with scripting and Web Crypto. A file preview might show controls without making them work.

## Acceptance walkthrough

| Area | Expected behavior |
| --- | --- |
| Opening the project | Copy the prompt from the README, quick start and built guide. Each matches `PROMPT.txt` in full. An assistant without repository access can continue from the public guide alone. A hosted assistant gives directions only. No portal task starts automatically. |
| Finding records | Check all ten routes in the built guide against the public source index and the detailed guide. Confirm the review date, local variations and fallback for an unfamiliar screen. Avoid live accounts and personal information. |
| Gallery | Open a fictional story, select a visit, inspect results and return to Gallery. Check that switching stories clears previous selections. Compare the hosted version with the standalone HTML. |
| Offline operation | Running offline leaves all core controls usable. The blank viewer, guide and selected brief request no network resources. Check recorded requests and persistent storage in an isolated test profile. |
| Fictional example | Use [the expected observations](../examples/synthetic/README.md). The practice file is read-only. Exit it before starting a private record. No demo data appears in the new record. |
| Trends | Use Normal, individual charts, a combined view and Advanced. Compare two compatible tests, then mixed units. Check date presets, a custom period, aligned controls, zoom, reset, flags, repeated draws, a gap and a bound. Check keyboard navigation, dark mode, pointer targets and a narrow viewport. |
| Analysis | Try scatter, correlation, heatmap and distribution. Verify a source detail, eligible count, constant sample and missing-time exclusion. Check that a single day with multiple draws cannot inflate a correlation. |
| Provenance | Keep same-day and explicitly linked visits distinct. Filter notes by source and status. Check an order without a report and a note without an exact date. A replaced value is absent from current results and remains in History. |
| Medication review | Compare two dated records with the same label. Review the source before choosing optional wording. Changing or deleting evidence must hide the earlier prompts until rechecked. Check a new clinical result too. A historical group still opens each dated entry. |
| Persistence | Start with a question only. Add a result, set My focus, choose tests and dates, save, lock and reopen. Verify data, focus and empty visit selections. Check an earlier compatible file and rejection of changed content, a wrong passphrase and a different alias. |
| Visit preparation | Select a result, a note and one optional question. Inspect the actual unencrypted file for just the intended data. Confirm a second brief has a different name. Inspect print preview for page headers, file paths and clipping. |
| Updates | Check a duplicate, conflicting value, changed unit, late correction and new collection. Reconcile original reports, pending items and counts, then reopen a second saved copy. |

## Check the downloads

Before release, review the link destinations and compare filenames and hashes with the reviewed files. After an authorized publication, test public access from a signed-out browser. Compare downloaded bytes with the local release files. Verify each route from the [README](../README.md), including the gallery and the matching source tag. Repeat these checks when changing the latest release.

| Asset | Expected first use |
| --- | --- |
| `LongitudinalHealthVisualizer-v0.1.0.html` | Open locally, try **Explore demo**, then **Exit demo** and **Start a record** with a fictional question. |
| `START-HERE.html` | Navigate the guide offline, copy the entire prompt, expand each portal and check the displayed web addresses. |
| `Family_Health_Demos_V4.html` | Open the gallery offline, try a fictional story and switch back to the gallery. |

## Check the deployed gallery

After a deployment, the repository owner can select **Actions → Verify public offline build → Run workflow** on `main`. This option is available on the current branch. It uses a GitHub runner to request the public gallery once, without credentials or redirects. It checks the HTML against a fresh build, verifies seven response headers and rejects a response that sets a cookie. It never publishes files.

Review the final step in the run. A skipped step gives no assurance about the site. If the check fails, first compare the deployed version with the selected commit. Then review the headers and check for changes to the served page. This check covers one response. Test navigation separately in a signed-out browser. Automatic push and pull request checks do not contact the gallery.

## Publication is a separate decision

Inspect the final source, release bytes, workflow permissions, repository history and author metadata with an independent reviewer. Confirm third-party restrictions, accessibility, family-facing language, and any clinical claims. Keep tests, advice and source links current. Record which devices were physically tested. Defer release if identities, scope, rights or results are unclear. Require the owner’s approval for the exact material. A public example site must stay separate from the private viewer and record workflow.
