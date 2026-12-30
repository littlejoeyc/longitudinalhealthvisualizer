# Sequential rehearsal 3 · Repaired tetralogy of Fallot

**Source:** independently authored public cardiac history, including a second referral center, community and school observations. This third branch inherits the first two rehearsals. No patient's records were used.

## Run and iterate

1. Generate the mock FHIR R4 portal file and invoke the ordinary `agent.py --batch` check, then prepare its numbered handoff.
2. Compare the handoff with the independently authored original source tables. The raw reader returned every 2,341 result component and all 120 encounters, but only 166 clinical entries. An additional 19 authored entries and 2,195 local clocks without offsets needed the separate authored source adapter. A real family must supply original evidence; never invent missing context.
3. Run the ordinary `agent.py --package` enrichment on the reconciled package and export the denormalized tables. Creatinine remains distinguishable by Center A, Center B and community laboratory. Arterial and venous pH and lactate remain separate. Cardiac measures such as right ventricular size and valve leakage preserve their original source and measurement identities across the two centers. The classifier retains 519 blood-gas/lactate rows without a grounded navigation label.
4. Exercise the actual viewer's package review, label validation, ledger, encryption and portable HTML writer. Reopen the protected record and reject an incorrect password. Replaying the same source adds or updates nothing.
5. Generate the read-only hosted gallery directly from the same canonical Python packages and labels used for all three protected saves. Keep the offline starter and its clinical reference data unchanged. The hosted gallery contains only public invented records and is not an EHR import tool.

## Final results

| Measure | Raw FHIR route | Full practice adapter |
| --- | ---: | ---: |
| Result components | 2,341 | 2,341 |
| Lab components | 2,171 | 2,171 |
| Numeric components | 2,341 | 2,341 |
| Grounded navigation labels | 1,822 | 1,822 |
| Unlabeled observations retained | 519 | 519 |
| Explicitly linked components | 2,341 | 2,341 |
| Encounters | 120 | 120 |
| Clinical entries | 166 | 185 |

The flat results CSV has 31 columns and 2,341 data rows; the clinical entry CSV has 18 columns and 185 data rows. The separate visit inventory has 120 rows. The encrypted HTML is approximately 67.6 MB. Authenticated reopen reproduced the complete record; the incorrect password failed.

Across the three rehearsals: 7,550 result components, 564 clinical entries, 430 encounters and 6,600 grounded navigation labels. 950 observations remain searchable without an agent label. One authoritative correction remains in the first case's history. No identical-file replay added or changed records.

## Family-facing lessons

- Start with the complete structured export, not a screenshot or a PDF summary. Use the standard offline browser workflow first; local Python is optional for supported mixed structured exports and an offline AI helper.
- Check coverage before import. Keep unknown classifications, local clock precision, source-specific measurements and unlinked observations. Report omitted notes and attachments plainly.
- Prepare once, import once. Do not import both original and numbered handoff. Confirm ownership privately; create a unique password, save, verify, and keep the prior copy.
- The synthetic scripts provide an end-to-end reproducible example, not a universal MyChart converter. The public disposable password is not suitable for any personal data.
- The three complete encrypted files include the full offline toolkit. The hosted read-only gallery instead packages their canonical source and labels with the compact viewer, not personal import controls or the large offline dictionaries.

See [the complete walkthrough](rehearse.md) and [the local Python workflow](local-agent.md).
