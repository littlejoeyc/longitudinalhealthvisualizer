# Review a local mapping

**EHR files** automatically applies [local agent labels](local-agent.md) when the bundled catalog supports them. Additional mapping rules are optional tools for a trusted local helper. Families can skip them.

Use this optional step when a report already contains a code and a trusted local reference explains an unfamiliar test name. The viewer can place the entry under a familiar label for browsing. It keeps the reported name, value and units. Matching a code does not establish that two tests can share a trend.

## Try it with fiction first

1. In a fresh offline viewer, start a separate practice record from this fictional CSV. Keep all practice files in a new folder outside the software. Read-only demos have no mapping controls.
2. Save the JSON below separately as a UTF-8 text file with a `.json` extension. It contains one invented decision for this CSV. Do not reuse it for a personal chart.
3. Open **Changes → Local mappings → Choose mapping file**. Select the JSON and choose **Review matches**. Expect one result. Check its source, code, panel, specimen, label and reference version. If anything differs from the original, cancel.
4. For this exercise, check the confirmation and choose **Use in this session**. Open the result to inspect its classification. Search Trends for **Hemoglobin**. The original report still says **Invented cell assay** and `<1.20` remains a bound.
5. Choose **Clear mappings** in Changes to restore the default catalog. Locking and reopening also clears the decisions. The JSON file remains on the device.

```csv
patient,date,test,value,unit,source,code,specimen,panel
Patient/Practice,2025-05-12,Invented cell assay,<1.20,g/dL,Fictional center,urn:example:codes|r,Whole blood,Panel
```

```json
{
  "format": "lhv-map-1",
  "rules": [
    {
      "issuer": "",
      "source": "Fictional center",
      "test": "Invented cell assay",
      "code": "urn:example:codes|r",
      "system": "",
      "unit": "g/dL",
      "specimen": "Whole blood",
      "method": "",
      "panel": "Panel",
      "label": "Hemoglobin",
      "version": "Example 1",
      "evidence": "Fictional dictionary entry",
      "reviewed": true
    }
  ]
}
```

## Prepare a decision privately

The person reviewing a mapping needs the original, the issuing organization's definitions and any [authorized terminology](dimensions.md). Keep files, codes, evidence, editions and decisions away from public repositories, search services and hosted assistants. A file can contain private information even if it has no patient field. The viewer cannot confirm who reviewed a mapping or whether its source is accurate.

| Rule field | What to supply |
| --- | --- |
| `issuer`, `source` | Exact issuing namespace from a local package and original source label. Basic CSV has no issuer. |
| `test`, `code`, `system` | Copy the reported test and code exactly. If a package carries a separate system, include it. The example has the system embedded in the code and no separate system. A bare code requires a system. |
| `unit`, `specimen`, `method`, `panel` | Match the exact context. An empty string matches only an absent field. It never means “any.” |
| `label` | A preferred label in the [catalog](../src/catalog.js) compatible with the specimen. Never invent a code from a name. |
| `version`, `evidence`, `reviewed` | Reference edition, local locator and the recorded decision `true`. No website opens and no imported instructions run. |
| Optional `toUnit` | Request a separate display copy only when the source and scale have been checked. See [supported scales](dimensions.md#local-developer-interface). |

Use 1 to 200 rules in one UTF-8 JSON file up to 1 MiB. Each required text field is limited to 500 characters. Match spelling, punctuation and case. Keep the input filename neutral. There are no credentials, formulas or wildcard fields. The viewer rejects duplicate keys, duplicate decisions, invalid structures and inconsistent labels within a single series. If a series spans different panels, each panel may need its own verified rule. Leave conflicts unresolved until the source is clear.

## Optional rescaling

Basic CSV lacks a separately coded unit, method and issuer. Use a source package with all required context for this option. Specify a supported `toUnit` only if the supplied unit code agrees exactly with the reported unit. A rule with no eligible copies stops the preview. Remove that optional field to review the label alone. A second checkbox asks you to confirm the scale changes.

Check the example conversion against the original before continuing. The separate copy uses a decimal scale factor. Reference limits move by the same factor and a qualifier stays attached. Missing and qualitative entries receive no numeric value. The original chart, calculations and source values retain their units.

Only rules with matching current results can become active. Loading another reviewed set replaces the current set. Keep the original reference decisions separately and repeat the review after updates. Saving an encrypted record does not save these temporary rules. **Export all results** includes mapping evidence, labels and rescaled values in separate columns of an unencrypted CSV. Clear the mappings first to omit these local decisions. Keep any exports private.
