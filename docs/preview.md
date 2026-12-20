# V14 review build · v0.2.0-preview.12

Start with START-HERE.html in the extracted kit on a desktop browser. The hosted gallery is for fictional examples only. Keep all private files outside the kit, repository and synced folders.

[LOINC notice and license, section 10.1](https://loinc.org/kb/license#:~:text=This%20material%20contains%20content%20from%20LOINC) · [Public project](https://github.com/littlejoeyc/longitudinalhealthvisualizer)

## What changed

V14 starts with all available history and suggests overlapping updates from confirmed export windows. Read the capacity and archive limits in [Imports](imports.md). In this preview the gallery links to the v14 branch. Change both links and their checks together before a main release. Ten portal examples and a records-office request help locate downloads. The guide uses fixed local instructions and does not access accounts, run a model or contact a server. Sign in separately. Menus and file availability vary.

## Retained protections

- Check revisions with different timestamp fields before relying on them. Inspect the original if a measurement was held. Older exports may have omitted a collection site. Reimport from the source to restore missing details.
- Check the specimen collection site as well as the observation site. Resolve contradictory test labels, identifiers or interpretations with the source. A blank statistic can mean that the comparison was withheld.
- Review the full visit summary before download. Keep temporary questions as notes if they need to survive a restart. Check automatic download and backup locations before exporting any plaintext.
- The ORU converter supports scoped delete and wrong-result notices. Verify the affected result is absent after import, including when other results arrived with the notice. Stop and reconcile any rejected or unmatched update. **Previously saved records remain unchanged.** Reconcile the affected result with the issuer before using a prior dashboard. Recheck older imports with the originals. Older viewers can reject new metadata.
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
