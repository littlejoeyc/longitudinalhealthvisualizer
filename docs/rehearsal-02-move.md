# Sequential rehearsal 2 · Spastic cerebral palsy

**Source:** independently authored public mobility history; no real patient records. Started from the verified first rehearsal's code and instructions. This is a mock FHIR portal export, not an Epic file-format certification.

## Iteration and findings

- The raw FHIR batch contained 2,129 readings with the same values, dates, source names, flags and classifications as the authored source. The importer retained 2,109 explicit visit links; 20 leg-pain diary entries had no documented visit link and were intentionally left unlinked.
- The raw reader used date-only structured timestamps where the source supplied a time but no timezone (2,071 rows). Two school-route records correctly had no numeric walking/break count because they describe wheelchair trips. The adapter preserved the original source clock and the documented missing-result units; it did not infer a count or a visit.
- The classifier supplied 1,698 grounded labels. The remaining 431 are blood-gas and lactate readings whose exact specimen strings are Capillary whole blood or Arterial whole blood. The conservative agent specimen vocabulary does not cover those strings; forcing a generic blood label would discard a clinically important distinction. They remain searchable by their source names and separate series.
- Added explicit counts and contexts for unlabeled rows in the synthetic report. Expanded the denormalized results table to join the documented visit and episode fields, and created a separate denormalized clinical-entry table and visit inventory. These joins never infer links from dates.
- Repeated the viewer's source-ledger replay, label validation, authenticated save and wrong-password check. Re-import added or changed nothing.

## Results

| Measure | Raw FHIR route | Full practice adapter |
| --- | ---: | ---: |
| Result components | 2,129 | 2,129 |
| Lab components | 2,071 | 2,071 |
| Numeric records | 2,127 | 2,127 |
| Grounded navigation labels | 1,698 | 1,698 |
| Unlabeled observations retained | 431 | 431 |
| Explicitly linked components | 2,109 | 2,109 |
| Encounters | 109 | 109 |
| Clinical entries | 136 | 145 |

The protected copy has 2,129 current records and 145 clinical entries, with zero artificial links or invented missing values. Each identical-file replay adds or updates zero records. The approximately 67.3 MB encrypted HTML was reopened and wrong-password access was rejected. The flattened results CSV has 31 columns and 2,129 rows; the separate clinical CSV has 18 columns and 145 rows.

## Carry forward

A complete family workflow needs coverage and omission explanations, not pressure to make every test fit a known group. Keep the raw source labels, collection precision, specimen, unit, qualifying context and explicit visit identity. In the next example verify that measurements and distinct series survive a second center's source data.
