# Sequential rehearsal 1 · Crohn's disease

**Source:** independently invented gallery digestive history, generated tables and authored report context. The FHIR bundle is a synthetic, offline simulation; it is not a claim about a particular MyChart download. No personal record inputs.

## Iteration

- Ran the ordinary Python batch check and conversion on the mock export rather than importing the prepared gallery fixture directly.
- Reconciled 3,080 readings and every explicit visit link. Values, dates, source names, flags, status, panel and numeric reference intervals matched. The raw importer safely withheld 2,768 local-clock fields without an offset, and the unit of the absent stool measurement. An earlier corrected reading also carried source interval limits while its measurement was absent. Retained these original authored fields only in the fictional source adapter; never supplied an invented offset or number.
- Kept the complete authored narrative and medication review context alongside the parsed measurements. The raw FHIR document descriptions are not complete report bodies. The full fictional handoff has 234 entries compared with 229 structured import entries.
- Passed the reconciled package through the same Python agent classifier; verified the CLI output equals the gallery adapter output. Saved the earlier record and applied the correction; a replay added or changed nothing.
- Used the production viewer's package review, source ledger, label validation, Web Crypto vault and portable shell to save and authenticate the protected HTML. Incorrect password rejected. A browser UI/layout review remains separate.

## Results

| Measure | Raw FHIR route | Full practice adapter |
| --- | ---: | ---: |
| Result components | 3,080 | 3,080 |
| Lab records (includes missing) | 2,858 | 2,858 |
| Numeric records | 3,079 | 3,079 |
| Labeled components | 3,080 | 3,080 |
| Linked components | 3,080 | 3,080 |
| Encounters | 201 | 201 |
| Clinical entries | 229 | 234 |

The final protected copy has 3,080 current records, 234 clinical entries, one earlier version in History, and 3,080 navigation labels. Replaying the same export adds or updates zero records. The prototype saved file is approximately 68.8 MB because it carries the complete offline reference indexes. Actual encrypted bytes vary due to the random salt and initialization vector; the Python handoff and table are deterministic.

## Carry into the next walkthrough

Make the correct route easy to choose based on the actual export format, with a single public starting point. Keep Python optional; explain the difference between a raw clinical export and a richer local adapter. Never request a user to choose among inconsistent values, infer an absent clock/offset, or convert a missing or qualitative result into a number. Recheck duplicate imports and saved copies each time.
