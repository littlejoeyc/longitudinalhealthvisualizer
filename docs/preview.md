# V16 review build · v0.2.0-preview.14

Start with START-HERE.html in the extracted kit on a desktop browser. The hosted gallery is for fictional examples only. Keep all private files outside the kit, repository and synced folders.

[LOINC notice and license, section 10.1](https://loinc.org/kb/license#:~:text=This%20material%20contains%20content%20from%20LOINC) · [Public project](https://github.com/littlejoeyc/longitudinalhealthvisualizer)

## What changed

In **Guide me step by step**, create a profile with a name or alias and an optional birth date. Save and verify the dashboard before requesting records. If you already have files, **Import medical records** still works directly. Sign in separately. The viewer cannot access your portal. Menus and downloads vary by provider.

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

This is a corrective preview. Do not infer clinical validation or physical phone support from the simulated checks. Test a copy before adopting a new viewer and keep your previous verified file. Only the two files produced by scripts/pages.py are intended for the public gallery.

## Reproduce the century test

Use Node 24 with the pinned interaction test dependencies from the release checks. Run from the source root. These commands use invented records. Start with 2,000 results on modest devices. Larger runs can require several gigabytes of memory.

```sh
node --expose-gc --max-old-space-size=3200 qa/stress.cjs mixed 160000
node --expose-gc --max-old-space-size=3200 qa/stress.cjs dom 100000
node --expose-gc --max-old-space-size=2000 qa/stress.cjs stream 1000000
```

The first run checks 1926 through 2025, full replay, an overlapping correction, encrypted reopening and a repeated update. The second uses a simulated desktop viewer. The third measures only streaming CSV parsing and duplicate staging. Repetitive fictional data compresses unusually well. No test establishes that arbitrary portal exports or all devices can reach the application limits.
