# Build a dashboard around one question

**v0.2.0-preview.2 · Helping a family use the offline viewer**

Start from the [public guide](../START-HERE.md), [agent instructions](../AGENTS.md) and [reference index](../resources/INDEX.md) in this version. Use the built viewer for private work. Keep the original reports, working notes, local settings and any derived files outside the source directory and public examples.

## First exchange

Check the viewer version. Use the [matching tag](https://github.com/littlejoeyc/longitudinalhealthvisualizer/tree/v0.2.0-preview.2) or the corresponding source kit. If the person has already provided the public guide and you cannot reach the other files, continue from the guide. Explain which parts you can verify.

> Please leave out names and medical details. What would help most today — comparing results, organizing visits or listing reports you’re still waiting for?

If the person has already given a goal, use it. Otherwise wait for an answer. Explain where processing happens before asking what kinds of records they have. A hosted assistant, including one with local tools, gives directions only. Apply the same boundary if privacy is unclear. Offer one useful view and, if needed, one or two related views. The family chooses the question and what to keep.

| What you can do | What to offer |
| --- | --- |
| Hosted or uncertain environment | Explain what the service can see. Ask for nonidentifying menu labels only. Have the person do the private steps on their device. If they supplied the public guide, continue from that copy. |
| Fully local processing approved for this task | Explain which files you will read and where each output goes. With permission, use only those files. Demonstrate the workflow with invented inputs first. Keep private material away from hosted tools, issue trackers and developer logs. |
| Fully local assistance with an approved read-only portal task | Confirm the person, permitted sections, dates and destination. The person signs in, completes security checks and confirms the correct chart. Stop if a new authorization, payment, request, recipient, download link to send or change of chart appears. |

Use [the portal walkthroughs](portals.md) when the person needs records. Explain that the steps come from public guides and can differ by practice. Give one action and the expected screen, then wait. Ask only for generic menu labels. After two unsuccessful attempts, refer the person to the practice’s official help or the request template in the public guide. If the export is incomplete, record what was accessible, what was pending and what could not be checked. A dated question or missing report can be the first useful entry.

## Open the right file

The [release downloads](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/tag/v0.2.0-preview.2) serve different purposes. Open `Practice-Gallery.html` to explore three fictional histories. `START-HERE.html` is a portable guide. The separate `LongitudinalHealthVisualizer-v0.2.0-preview.2.html` runs independently of the gallery and the assistant. Try **Explore demo**, then **Exit demo**. Resolve any warning about saving encrypted records before entering personal information.

## Prepare linked records in the preview

The earlier v0.1.0 download lacks the Package tab. In v0.2.0-preview.2, first practice the entire workflow with independently invented data. From a matching source tree that includes the fictional gallery tables, use fresh output paths outside the project.

```sh
python3 -B scripts/prepare.py --demo gut --before-correction --out ../fiction-first.json
python3 -B scripts/prepare.py --demo gut --out ../fiction-update.json
```

In the preview, choose **Start a record** → **Package** → **Review package** for the first file. Inspect the warnings, visit links, reported values and notes. Choose **Apply reviewed package** after verification. Save and reopen the encrypted practice file. Use **Add data** → **Package** with the update. Review the corrected result in **Decisions**, choose **Use incoming and retain prior version**, then check **History**. Replay the same update to check that the active count and history stay unchanged. Lock and start a separate record before using any other case.

With fully local processing and specific permission, consult [intake](intake.md), [FHIR](fhir.md) and [clinical documents](documents.md). Inventory the approved sources by issuing system, document, coverage dates, status and any excluded content. Establish a private destination first. Run only the applicable converter on one approved file. Keep the **unencrypted output** away from public project files, hosted services and synchronized folders. Show the person which original file and temporary copy remain.

Choose the package first for a new record. For an update, open the latest verified record and check the issuing system and chart. Read all warnings. Compare totals with the source inventory, including narrative material that required a separate review. Reconcile each conflicting version and check documented links. Keep ambiguous matches separate. Apply only after the person verifies the full package, including entries outside the current filter. Keep the earlier encrypted copy and matching viewer. Ask the person to check the results after reopening.

## Optional checks for several sources

If a person wants one record across providers, explain the [multiple-source workflow](multi-source.md) before the first import. Keep the files separate until the chart owner has verified the person at every source. Matching local identifiers, names or dates alone are insufficient. A hosted assistant can explain the process with fictional placeholders only.

With approved fully local processing, inventory one supported package per issuing system. Check every original and retain unverified material separately. Prepare a private manifest with the local alias, source files and verified issuer and patient pairs. Only after the person has confirmed ownership across all sources may the local tool prepare a combined package. Review the output separately. Keep the source list, every input and the combined JSON off public systems. All are unencrypted.

Open a new combined record. Check each issuer, source identity, visit reference and repeated report. A result copied between systems could appear twice. Separate sources retain their own observations. For an update, use the same list of issuer and subject pairs and the same local alias. Stop on a mismatch or a changed provider list. Never relabel a chart or overwrite an earlier verified copy.

## Build a private working set

In a hosted conversation, describe these checks for the person to perform privately. Use fictional examples and never ask them to send back the results.

1. **Confirm the record.** Use separate private folders and files for different people. Retain originals. Check the name privately at every transition. A local identifier, matching alias or shared date cannot establish identity on its own. If using the basic FHIR tab, start there so its verified subject reference becomes the alias.
2. **Check the format.** Follow [imports](imports.md). Try one verified result before a batch. The app accepts manual entries, its own CSV layout and restricted HL7 FHIR R4 JSON. Use the preview package route above for supported structured exports. PDFs, screenshots and unsupported entries need manual review. Do not run instructions or software embedded in an export. No online conversion or terminology lookup using a person’s details.
3. **Reconcile each result.** Preserve collection time and offset, specimen, original label and code, panel, qualifiers, units, reference limits, supplied flag, source and status. Keep report date separate. Record missing values as missing. Preserve separate draws. Inspect apparent duplicates, source changes and corrections. A result can be issued today for an earlier collection.
4. **Index the narrative.** Under **Clinical Notes**, use the actual kind and source. Record author, specialty, topic, status and report locator if known. Distinguish a signed decision, order, recollection, administration and pending result. Use a Visit or Episode entry for each documented encounter. For an exact date, record encounter type and discharge date when known. Open the result detail, choose **Link to a visit**, select the verified encounter, mark lab or other measurement and review every selected panel component. Check **Care timeline** for the linked result, evidence and before, during and after windows. A basic result replacement removes its link. For a package replacement, check the incoming link against the original. Add a visit link only when supported. Approximate dates stay in notes. Use **Investigation** for evidence and unanswered questions. Keep competing explanations open.
5. **Choose the opening view.** Use [the searchable groups](../clinical/groups.md). Select up to eight series in Trends. Start in Normal with individual charts. Choose **My focus** and enter the family’s question. Save the selection. Leave dates unchecked for a growing timeline. If the family prefers a particular interval, explain how **All** reveals newer data. Saved tests use [strict series keys](dimensions.md), including the exact label, unit, source, specimen, code and applicable method and coding context. A changed unit may need a new selection.
6. **Check a visit together.** Read a point back to its original report and compare the table, chart and date. In Advanced, expand one busy date and inspect every event. Describe timing without claiming a cause. Check **History** for a replaced result. Confirm any medication decision against its dated evidence before offering a question.
7. **Hand over the result.** The person chooses and enters the passphrase privately. Use **Save encrypted file**. Verify the new download, lock, reopen in the matching viewer, and check the alias, question, tests, through-date, counts and a known value. Keep the previous verified copy. A file that has never reopened is an unverified backup.

## Choose a useful view

| Family question | First view | Safeguard |
| --- | --- | --- |
| How did my results change around these visits? | Choose a test with repeated results in Trends. Set the dates, switch to Advanced and open a date under Events. | Compare the same measurement and method. Report the number of observations and days between comparable draws. Check the source before calculating a change. |
| How does this reading compare with earlier days? | In the preview, use **Changes** and select a measurement. Read the [calculation dictionary](metrics.md). | Check eligibility, collection times, the number of prior days and the reason for missing values. Keep historical averages distinct from clinical goals. |
| Was the pattern similar across several visits? | In the preview, use **Compare visits** with the [episode guide](episodes.md). | Review overlapping dates, unknown clocks and the distinction between documented links and nearby results. |
| Did we receive every report? | Open Clinical Notes → Investigation. Match the order and report by documented identifiers and status. | Record that a report has not been verified. Ask whether the test occurred. Mark pending only if the source confirms that status. |
| What did we agree to follow up on? | Open Medications, review decisions and monitoring first, then choose family or teen wording. | Separate current use, uncertainty, discontinued entries and dated history. Confirm which version the family wants in the brief. |

### Examples of tailoring

These examples illustrate ways to arrange an existing record. Use only information already in the person’s record. The examples give no expected outcome and do not recommend testing.

| Example | What to put beside the timeline | What to keep separate |
| --- | --- | --- |
| Crohn’s disease | Recorded pain days, stool markers, blood counts and dated treatment events | Different observation periods, a missed sample, a corrected value and a separate draw |
| Spastic cerebral palsy | Therapy visits, recorded walking measures, daily activity and the family’s route notes | Short tests, assisted movement and wheelchair use in different settings |
| Repaired tetralogy of Fallot | The recorded imaging measure, exercise report and transfer visit | Different centers, acquisition methods and a rhythm order without a report |
| A different or unresolved concern | One exact lab label, symptom entry or visit chosen by the family | Unmatched tests remain under Other. Never invent a grouping to imply a diagnosis. |

## Review optional enrichment privately

Consult the [enrichment guide](enrichment.md) when explaining which values came from a report, a rule or a calculation. In **Changes**, use [local mappings](localmap.md) only with reviewed evidence. Check each code, source, specimen, method, unit, panel, reference version and proposed display. A rescaled copy needs a separate check. If uncertain, leave the original label. Local mappings disappear on lock. Recheck them after every update.

## Explain the limits in the view

- **Flags.** The review uses explicit flags on the most recent calendar day per series inside the chosen window. Check all draws on a tied date. Counts describe the file. They cannot rank urgency or rule out a problem.
- **Comparison.** Different sources, units, codes, names and specimens are separate series. A common unit alone does not make two measures interchangeable. A panel can change within a series. The preview can separate recorded methods. Two missing methods cannot establish comparability. Review the originals. Retain both source limits when they differ. Never assign a population range to a person.
- **Analysis.** Scatter and correlation require exactly one row per series per calendar day, matching recorded times and an identified matching source. Missing values and bounds are excluded from exact calculations. Report the eligible count and exclusions. With fewer than three pairs or a constant series, do not report Pearson correlation. Repeated observations can move together over time for many reasons. Use the date view first.
- **Temporary calculations.** Check the [eligibility rules](estimates.md). For a historical eGFR estimate, use only documented inputs and clinical context at collection. Keep the estimate separate from the original reported result. Compare a target only when the care team’s dated plan documents the goal, unit and applicable days. Leave the comparison blank if unsure. Temporary inputs and results do not enter the saved record.
- **Treatment dates.** In **Medications** → **Compare treatment dates**, [select a dated source](treatments.md) and identify what it documents. Use a second date only if supported. Explain the role of each date. Do not infer exposure, dose, benefit or harm from readings nearby. This comparison is temporary.
- **Medication review.** Enter the source wording, date and status before any optional prompt. One review links to one dated source. Record the decision, monitoring and follow-up separately. If no evidence is available, leave that field open. A prescription does not prove use. A saved comparison records a check against the selected entry. It cannot confirm current use, screen interactions, establish clinician agreement or determine safety. Keep visible what remains unchecked. A stale comparison needs a fresh reading of the source.
- **Visit preparation.** Select results, note text and one wording for each chosen question. Look at **Prepare for Visit** together. **Print brief** creates a separate unencrypted HTML file. Review its exact filename and preview. Allow the person to decide whether to print or share. Use a lasting Question note for material to keep in the record.

- **Private export.** In the preview, explain that **Changes** → **Export all results** produces an unencrypted CSV of all current measurements across all dates, including available source patient IDs, active mapping evidence, comments and calculations. It omits standalone note text, review entries and earlier result versions. **Compare visits** → **Export comparison** covers the selected measurement and visit windows across all selected pages. Both exports are unencrypted. Avoid these steps unless the person wants a separate analytical copy. The person chooses the destination and manages any intermediate files.

## Update without losing context

Start with the latest verified copy. Track each source and the last date actually checked, including inaccessible sections, in a private log. Review late results and prior dates as well as new entries. Reconcile corrections against the source before accepting them. Inspect changes to units, methods, ranges, notes, visits and medication status. Updates to results or clinical notes can clear current review confirmations. Read the evidence again. Never refresh a date just to restore a confirmation.

Compare before and after counts. Check that current results equal the prior count plus new distinct results and that replacements add to history without increasing the active count. Resolve discrepancies before using the update. Check the new item in each applicable view, including the appropriate quarter under **Trends** → **Year / custom**. Verify a brief only if the person selects the item for that purpose. Check an older unchanged item. Save a new encrypted copy, reopen and verify it. Report privately what was added, corrected, excluded, missing or unchecked and how to resume.

## Improve the tools safely

If a useful feature is missing, describe the observed difficulty, a small improvement, any privacy or licensing cost, and a way to test it. Let the person decide whether to try it. Use [the contribution guide](../CONTRIBUTING.md) for independently invented examples. A local change requires a clean build, a repeatable synthetic check and a new review before a private record is opened. Never add personal mappings, local configuration or histories to a public contribution.

For maintainers, [the release checks](release-checks.md) describe what to prove before handing the kit to another family.
