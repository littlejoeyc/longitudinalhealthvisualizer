# V12.1 corrective build · v0.2.0-preview.9

Start with START-HERE.html in the extracted kit on a desktop browser. The hosted gallery is for fictional examples only. Keep all private files outside the kit, repository and synced folders.

[LOINC notice and license, section 10.1](https://loinc.org/kb/license#:~:text=This%20material%20contains%20content%20from%20LOINC) · [Public project](https://github.com/littlejoeyc/longitudinalhealthvisualizer)

## What changed

- Uncertain corrections stay on hold. Measurements at different body sites are separated. Structured interpretation codes, observation times and specimen times are preserved when supplied in supported forms.
- The optional ORU converter stops a batch on deletion or invalidation. **Previously saved records remain unchanged.** Reconcile the affected result with the issuer before using a prior dashboard. Recheck older imports with the originals. Older viewers can reject new metadata.
- The viewer distinguishes calendar days and instants. It checks selected test codes for contradictions. Unknown codes still require source review. Estimates are optional historical comparisons.
- Check the copy ID after saving and reopening. An ID identifies a file without ranking copies by freshness. Keep a private record of which file supersedes which. Keep plaintext exports separate.

## Practice a second visit

Start with an empty viewer. Under EHR files import the two files beginning with 1 in two-providers. These are two invented charts for one fictional person. After verifying a protected save, reopen it and add 2-North-update.json. Expect 2,399 current results including the corrected 4.2. One North result is withdrawn. The South record remains at 1,200 results. Compare the example brief. Start a new record before switching to the four independent practice files. The two gut packages are successive exports from one fictional case.

## Review status

This is a corrective preview. Do not infer clinical validation or physical phone support from the simulated checks. Test a copy before adopting a new viewer and keep your previous verified file. Only the two files produced by scripts/pages.py are intended for the public gallery.
