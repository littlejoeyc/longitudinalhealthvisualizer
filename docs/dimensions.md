# What belongs on the same chart?

**EHR files** automatically applies [local agent labels](local-agent.md) when the bundled catalog supports them. Additional mapping rules are optional tools for a trusted local helper. Families can skip them.

**Search broadly. Compare carefully.** A search for “anemia” can find two different tests. Neither the search term nor a shared unit establishes that the measurements can be combined. Select a result and check its original report, sample, method and unit.

## What the viewer adds

| Question | Evidence | Effect |
| --- | --- | --- |
| How was it reported? | Original test name, supplied code, unit, source, specimen and available method | The source fields stay intact. A blank code stays blank. |
| Where can I find it? | [Catalog](../clinical/groups.md) match, broad specialty, related specialties, body system, subgroup and search topics | Navigation only. An unrecognized or conflicting sample can leave a result under **Other**. |
| What does the code mean? | The supplied system and identifier, or the original local token | A recognized system name identifies its vocabulary. The viewer can search selected fixed editions. Check the original code and version. |
| Can I follow a trend? | Exact label, unit, source, specimen and code for one chart. Local packages also carry method, issuing system and any separate coding system. | Keep a different observation body site, method, source or unit in a separate series. Unknowns require review. Panel, name or code alone cannot establish equivalence. With an explicit, structurally valid supplied LOINC identity and otherwise identical context, the exact broad labels “Blood”, “Blood specimen” and “Blood specimen (specimen)” share a series. Coding conflicts still exclude readings from calculations. This never maps them to serum, plasma, whole blood, venous or arterial blood. |
| Was a value missing? | An explicit absence in a report | A unitless absence can mark a gap in a single matching series. If two units could fit, keep the absence separate. Never supply a unit or value. |

For example, the catalog suggests **Hemoglobin** for **Hgb**. That helps readers find both labels. The chart still keeps the reported labels separate. If an assay changed under the same label and the method is absent from the export, the viewer cannot detect that change. Compare the originals before interpreting a trend. A display category does not identify the ordering clinician, establish a diagnosis or recommend care.

**Find coded tests.** The viewer checks 71 additional LOINC identifiers against the [embedded laboratory reference](../THIRD_PARTY_NOTICES.md#loinc) for browsing. For example, ALT (1742-6) can appear under **Liver & proteins** and BUN (3094-0) under **Kidney function**. A supplied label, specimen, method, unit or edition that the viewer cannot verify can leave a result under **Other**. A valid unit can fall outside the reference examples. Read the original before drawing conclusions. These groups never fill in missing fields, merge measurements or qualify a result for a calculator.

By default a private trend fits the selected series dates; **All** includes all dated entries in the record. The observed min–max card states the actual exact-reading dates. Clinical-document source aliases are display only: open the card or a reading to inspect original identifiers and specimen wording. Choose **Numeric result without unit** to find retained numeric source strings with no reported unit. These are never plotted or calculated.

Choose **Has text results** in Trends to find qualitative entries. On the timeline, choose a **T** to read the source text. A separate **×** marks an explicitly missing result. Neither supplies a number, and each interrupts a line in its own series. Text results can carry an explicit report flag. A flagged entry is a reason to read the report and cannot establish clinical urgency.

If a supplied unit and its code disagree, review them before comparing. Those entries retain their original display unit, remain separate from other series and are excluded from numerical comparisons. A difference can arise from a spelling convention. Leave the original intact.

A reported FHIR body site also separates series and missing-result matches. Local mapping rules without a body site do not apply to observations with a specified site. See [observation timing and source coding](fhir.md#observation-context-and-timing).

## Review recent flags

Each clinical group in Trends shows a count of source-flagged results for the last 90 calendar days of the record. The window ends on the latest observed or collected date across the record, even if the chart is filtered. The total counts results, so several draws from the same day can contribute. A group with no flags may have little or no data. Contradictory interpretation codes and flags can remain unclassified. Check the [comparison rules](metrics.md#what-counts) and original report. These counts help locate reports and do not rank medical urgency.

## Use an authorized reference privately

A family can use the viewer without installing terminology. For additional verification, a local developer or authorized data steward can use the following process.

1. Start from the [resource index](../resources/INDEX.md). Check the issuing organization's documentation first. Record the system, code, version, dates and jurisdiction. If those disagree, retain the discrepancy and ask the issuer.
2. Obtain a matching edition from its publisher under applicable terms. Keep reference files and mappings in a private location outside the project. Never send a record-derived search, code, date, identifier or filename to an external service.
3. Check the exact source entry and context locally. Keep the edition, locator, reviewer and review date with the private decision. Leave the original record available. Recheck any revised report, changed method or edition before reusing the decision.
4. Test a rule on independent fiction. Check a near miss, a conflicting sample, a missing unit and a changed method. Keep unresolved cases visible. Do not publish local mappings or copy protected vocabulary definitions into the project.

| Reference | What to check with a local copy |
| --- | --- |
| [LOINC](https://loinc.org/downloads) | The supplied observation code, specimen, measurement, timing, scale and method. Never generate a code from a label. |
| [UCUM](https://ucum.org/ucum) | The exact case-sensitive unit, quantity and dimension. Keep source punctuation and units. |
| [SNOMED CT](https://www.snomed.org/get-snomed) | The applicable edition, concept status, clinical context, negation and uncertainty. |
| [ICD-10-CM files](https://www.cdc.gov/nchs/icd/icd-10-cm/files.html) and [ICD-11](https://www.who.int/standards/classifications/classification-of-diseases) | Jurisdiction, effective dates and the classification supplied by the source. Retain each edition separately. |
| [RxNorm files](https://www.nlm.nih.gov/research/umls/rxnorm/docs/rxnormfiles.html) | The recorded identifier, product, ingredients, strength and form. Keep orders, administrations and reported use distinct. |
| [DailyMed label downloads](https://dailymed.nlm.nih.gov/dailymed/spl-resources.cfm) | Match the exact product and dated label revision before citing a label. A label cannot confirm a person's treatment or explain a trend. |

## Local developer interface

[Dimensions](../src/dimensions.js) operates on validated observations and optional metadata. It makes no requests. The viewer checks supported identifiers before proposing a catalog label. A person can [review a local mapping file](localmap.md) for the open session. The following developer interface uses the same rules in memory. Never execute code from a clinical document.

- `Dimensions.describe(row, meta)` returns the original label, preferred navigation label, group, specialty, secondary specialties, system, subgroup, topics, supplied coding, basis, review concerns and searchable terms. The field `system` is a browsing category. The separate `codingSystem` identifies the supplied terminology.
- `Dimensions.key(row, meta)` returns an exact chart key within one record. Record identity and observation revision matching are independent. `Dimensions.gaps(rows, getMeta)` partitions unitless absences into linked, ambiguous and unmatched entries using original row references.
- `Dimensions.reviewed(rules)` checks explicit, versioned decisions and builds a local lookup handle. A rule must match the original issuer, source, spelling, code, coding system, unit, specimen, method and panel exactly. Use an empty string for a missing context field. Missing identifiers, unclear evidence and duplicate keys cannot form rules. The selected navigation label must be a catalog name compatible with the sample.
- `Dimensions.describe(row, meta, handle)` can return the reviewed navigation label, evidence and version. It cannot reassign an original code, rewrite a chart key or merge readings.

An independently invented example for a locally reviewed scale change follows. Use the same form without `toUnit` for navigation alone.

```js
const rules = Dimensions.reviewed([{
  issuer: 'Fictional service', source: 'Fictional center', test: 'Invented cell assay',
  code: 'urn:example:codes|r', system: 'urn:example:codes', unit: 'g/dL',
  specimen: 'Whole blood', method: 'Example method', panel: 'Panel',
  label: 'Hemoglobin', version: 'Example 1', evidence: 'Fictional dictionary entry',
  reviewed: true, toUnit: 'mg/L'
}]);
const row = {
  source: 'Fictional center', test: 'Invented cell assay', code: 'urn:example:codes|r',
  unit: 'g/dL', specimen: 'Whole blood', panel: 'Panel', status: 'final',
  value: '<1.20', low: '.85', high: '2'
};
const meta = {
  issuer: 'Fictional service', system: 'urn:example:codes',
  method: 'Example method', unitCode: 'g/dL'
};
const display = Dimensions.describe(row, meta, rules);
const copy = Dimensions.rescale(row, rules, meta);
```

The result is a separate copy with `<12000`, limits `8500` and `20000`, unit `mg/L`, the original unit, power of ten, rule version and evidence. The source still reads `<1.20`. A qualified result remains a bound. Do not treat it as an exact value.

Only reviewed rules with an issuer, method, specimen and a matching source unit code allow rescaling. Supported scales within a single quantity family are `g/dL`, `g/L`, `mg/dL`, `mg/L`, `ug/L`, `ng/mL` for mass concentration and `mol/L`, `mmol/L`, `umol/L` for amount concentration. The helper moves the decimal point and retains the inequality. It excludes mass-to-molar conversion, arbitrary units, missing and qualitative results. It does not implement a general UCUM parser. A failed match returns no copy. The rule's review flag records a caller's decision and cannot verify its accuracy.

Run `node tests/lab-reference.cjs`, `node tests/dimensions.cjs` and `node tests/localmap.cjs` to check navigation, method changes, missing measurements and conversion boundaries using only invented records.
