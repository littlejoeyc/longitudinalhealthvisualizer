# Longitudinal Health Visualizer · Version 1 release candidate · v1.0.0-rc.4

Start with START-HERE.html in the extracted kit on a desktop browser. The hosted gallery is for fictional examples only. Keep all private files outside the kit, repository and synced folders.

This edition includes three new practice histories. The gallery README explains how to reproduce them. Start each in a blank viewer. Their source labels end in `-v2` and keep earlier practice records separate.

[LOINC notice and license, section 10.1](https://loinc.org/kb/license#:~:text=This%20material%20contains%20content%20from%20LOINC) · [Public project](https://github.com/littlejoeyc/longitudinalhealthvisualizer)

## What changed

The rc.4.2 maintenance release improves MyChart trend display without changing original records: compact clinical-document source aliases, explicit provenance disclosure, strictly bounded LOINC-backed specimen label normalization, numeric-without-unit review, and fit-to-selected-series timelines. The Python rehearsal histories use the same corrected public viewer and guide.

In the blank viewer, choose **Get started** → **Myself** or **Someone I help**. Select a MyChart download, check the person and source, then choose **Yes, add these records**. You can save after importing. An empty save is optional. For updates, unlock the latest verified file and choose **Add data**.

For a manual save choose **Save dashboard**. Select the file you just downloaded and enter the saved password. Choose **Verify and view my results** to keep working in the tab or **Verify and lock** to finish. Keep the tab open if verification fails. Safari manual saves create new copies. Protect each file and keep a verified backup.

In **Trends**, **Results worth discussing** helps you find readings outside their reported limits on at least two dates in the selected period. One date can contain multiple draws. A later reading in range does not erase earlier readings. Compare the dates, values, units and limits with the original reports.

The MyChart review separates repeats, entries ready for comparison, held versions and skipped candidates. Expand the review sections for category counts, reasons for exclusions and technical details. Check **Record review** after saving.

The XML reader keeps eligible nested answers with their parent measurement and preserves source text separately. It can recover supported panel measurements, bounded values, encounter information and additional narrative sections. It does not infer missing units or turn a planned visit into an event.

Keep your earlier verified dashboard. To evaluate the revised XML reader, use a fresh dashboard and the original export. To carry an older record forward, choose **Open a saved dashboard** in the new blank viewer and save a new verified copy. Check overlapping clinical summaries for changed identifiers, duplicate entries and disputed results.

Use **Choose MyChart folder** to check an entire extracted download or **Choose ZIP or XML files** for clinical XML or its archive. Match the source to the original. Keep an earlier custom label for updates and stop if the source is unclear.

The reader converts supported clinical XML offline. It keeps searchable text separate from measured results, checks available metadata, and flags unsupported or conflicting content. An export can omit information. Never assume that the dashboard contains the full chart. Keep your original files and verify an updated copy before retiring an older one.

Review the contents of mixed archives before importing. You can choose to import supported JSON while keeping other documents for separate review. An issued report, a structured result and a searchable attachment are counted separately. A missing body can leave a title with no searchable content.

Look up an original finding to check its evidence. The viewer keeps panel membership, structured identifiers and device issuers distinct. A browsing group helps you find measurements. It does not combine series, infer diagnoses or establish that someone has a genetic variant.

**Clinical findings and offline dictionaries** separates coded observations, molecular findings and typed answers. The direct EHR file reader now captures selected procedure, device, vaccine and questionnaire fields. See source/docs/clinical-reference.md for coverage and limits.

Open **Record review** after an import to check source coverage, contacts, medication histories, searchable passages and original terms. The viewer includes searchable LOINC 2.83 laboratory terms, a medication index and condition references. Use **Conditions to check** to review uncertain entries. See source/docs/enrichment-review.md in the kit. Keep a verified older copy before upgrading.

Choose **Help me get my records** if you still need a download. Sign in separately. The viewer cannot access your portal. Menus and downloads vary by provider. For direct import, use **Import medical records**.

Check the save status after importing. **AutoSave on** updates the connected file. Back up first and wait for the saved time before closing. For a manual download, select **Use manual saving instead** if offered. Verify the file and read the receipt before closing. Keep the password separately. There is no password reset.

In the extracted kit, see `source/docs/imports.md` for file limits and `source/docs/privacy.md` for recovery. The suggested dates for an update reflect your earlier requests. Check for missing reports and older corrections.

## Retained protections

- Check revisions with different timestamp fields before relying on them. Inspect the original if a measurement was held. Older exports may have omitted a collection site. Reimport from the source to restore missing details.
- Check the specimen collection site as well as the observation site. Resolve contradictory test labels, identifiers or interpretations with the source. A blank statistic can mean that the comparison was withheld.
- Review the full visit summary before download. Keep temporary questions as notes if they need to survive a restart. Check automatic download and backup locations before exporting any plaintext.
- The ORU converter supports scoped delete and wrong-result notices. Verify the affected result is absent after import, including when other results arrived with the notice. Stop and reconcile any rejected or unmatched update. **Separate earlier copies retain their previous contents. AutoSave changes the connected file.** Reconcile the affected result with the issuer before using a prior dashboard. Recheck older imports with the originals. Older viewers can reject new metadata.
- The viewer distinguishes calendar days and instants. It checks selected test codes for contradictions. Unknown codes still require source review. Estimates are optional historical comparisons.
- Check the Copy ID against your manual receipt after reopening. It labels encrypted contents. A backup can share the ID and a later write can change it. Keep track of your latest copy separately.

## Practice a second visit

Start with an empty viewer. Under EHR files import the two files beginning with 1 in two-providers. These are two invented charts for one fictional person. After verifying a protected save, reopen it and add 2-North-update.json. Expect 2,399 current results including the corrected 4.2. One North result is withdrawn. The South record remains at 1,200 results. Compare the example brief. Use a separate dashboard for each of the three other practice cases. Four files cover these three cases because the two gut packages show successive exports for one person.

## Review status

This candidate is for evaluation. Keep your previous verified dashboard and original exports. Do not infer clinical validation or physical phone support from the simulated checks. Test a copy before adopting a new viewer and keep your previous verified file. Only the two files produced by scripts/pages.py are intended for the public gallery.

## Reproduce the century test

Use Node 24 with the pinned interaction test dependencies from the release checks. Run from the source root. These commands use invented records. Start with 2,000 results on modest devices. Larger runs can require several gigabytes of memory.

```sh
node --expose-gc --max-old-space-size=3200 qa/stress.cjs mixed 160000
node --expose-gc --max-old-space-size=3200 qa/stress.cjs dom 100000
node --expose-gc --max-old-space-size=2000 qa/stress.cjs stream 1000000
```

The first run checks 1926 through 2025, full replay, an overlapping correction, encrypted reopening and a repeated update. The second uses a simulated desktop viewer. The third measures only streaming CSV parsing and duplicate staging. Repetitive fictional data compresses unusually well. No test establishes that arbitrary portal exports or all devices can reach the application limits.
