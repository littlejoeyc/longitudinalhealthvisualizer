# Combining verified sources

Use this optional, local procedure to see records from two or more issuing systems in one private dashboard. Start a **new** combined record. The ordinary import path continues to reject a different issuing system.

**Stop if you are unsure whether a chart belongs to the person.** Shared local identifiers can point to different people. Different identifiers can point to the same person. The software cannot determine ownership by comparing names, dates, aliases or clinical results.

## Verify each chart first

1. Confirm the person and your authority to view each chart. Sign in and check the selected person yourself. Compare each export with its originating account and the original report. Recheck dates and the assigning system. A helper may handle private data only in an approved, fully local setting.
2. Follow [local intake](intake.md) to prepare one ordinary package per issuing system. Check **each** package separately against its original, including omitted sections and any unresolved identity issues. Keep the originals and existing encrypted files untouched.
3. In a separate private folder, place only the approved input packages and a new UTF-8 JSON manifest. Use short, neutral filenames. The manifest, inputs, combined output, analytical exports and any backups of these files can contain **unencrypted health information**. Keep them outside the project, public gallery and hosted services. Check local permissions, command history, backups and syncing.

If existing personal records contain manual notes or prior corrections, retain those files. This step reads packages and cannot combine encrypted dashboards or recover separate manual edits.

## Write the manifest privately

The example below is invented. Use the exact `patient` and `issuer` strings from each independently checked input package. Set a verification flag to true only after checking the associated chart. If the person has not approved the combined record, keep separate dashboards.

```json
{
  "format": "lhv-combine-1",
  "localId": "practice-42",
  "samePersonVerified": true,
  "sources": [
    {
      "file": "first.json",
      "issuer": "Example practice",
      "patient": "Patient/A",
      "verified": true
    },
    {
      "file": "second.json",
      "issuer": "Example hospital",
      "patient": "Patient/B",
      "verified": true
    }
  ]
}
```

- Choose a new, private `localId` of 8–40 ASCII letters, digits, underscores or hyphens. Keep it stable and unique for this person. Avoid names, contact details and patient identifiers. The combined alias will be `Local/practice-42` in this example.
- List 2–20 distinct issuers. Each input must be a separate, ordinary `.json` file beside the manifest. Names may contain ASCII letters, digits, hyphens, underscores and interior periods. Paths, links, nested packages and repeat issuers are rejected. Keep original issuer and patient strings unchanged even if two providers happen to use the same alias.
- Each input must be self-contained. Referenced visits and medication evidence must be in the same input. Omit unresolved links for separate review when preparing the individual source. Never manufacture a time, source or identifier to force a match.

## Build and review

From the matching source kit, run this command only after the person and each source have been verified privately. Substitute the approved local manifest and a **new** output path in the same private folder. No existing file is overwritten.

```sh
python3 -B scripts/combine.py --manifest ../private/manifest.json --out ../private/combined.json --confirm-same-person
```

Open the matching offline viewer. Choose **Start a record** → **Package**, select the combined JSON file and choose **Review package**. Verify the roster and source entries again. Review warnings and results from both providers, especially dates covered by both exports. Check each questionable observation against its originals. The same reported test may have been copied between providers. The converter preserves both source records. Do not assume these represent independent draws.

Apply the reviewed package. Verify source details, clinical entries, visit links, counts and at least one known result from each provider. Choose the family’s opening question and tests. Save an encrypted `.lhv` copy, lock and reopen it. Keep original files and the matching viewer until the new record is verified. The intermediate files remain unencrypted after saving.

## Add corrections and later exports

Prepare updated source packages. Keep the same `localId` and the same approved issuer and patient roster. Retain a checked package for each unchanged provider. Recheck the charts and the exact identifiers in the manifest. Use a new output path, run the command again and open the latest verified combined record. Choose **Add data** → **Package**.

The preview skips exact replays and recognized prior versions. It asks for a decision on changes to entries with stable identifiers. Check corrections, changed units, revised notes, links and saved tests before saving a new copy. An omitted entry is never an instruction to delete it. If an issuing system changes, a source alias changes or another provider is needed, start a separate combined record after fresh checks. Keep the previous verified history available.

## What stays separate

The combined package uses its own local namespace tied to the roster. A private `origins` section retains the source issuer, original subject reference and original observation, note and episode identifiers. Local identifiers distinguish records and links across providers. A different input order or filename does not change those identifiers. Historical revisions retain their source. The viewer keeps measurements from different issuers in separate series. A calendar match remains descriptive.

This is a local review workflow. An assertion in a manifest cannot authenticate an export or prove chart ownership. The tool checks consistency and recorded approvals. It does not contact a provider, request records, infer a person, remove duplicate reports across providers or select a clinical interpretation.

The manifest limit is 128 KiB. The combined input limit is 24 MiB. The output must also fit in 24 MiB before it reaches the viewer. Up to 5,000 current results and 1,000 current notes can be combined, subject to the [record and history limits](intake.md#reconciliation-and-limits). A large combined record may need a narrower, independently checked scope.
