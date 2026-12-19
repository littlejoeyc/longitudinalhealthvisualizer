# Combining verified sources

The offline viewer can bring files from several providers into one record. You can start with one provider and add another later. No manifest or Python setup is needed for **EHR files**.

**Stop if you are unsure whether any chart belongs to the person.** Two systems may assign the same number to different people, or different numbers to the same person. A matching name, alias, date or result cannot establish chart ownership.

## Verify each chart first

1. Sign in privately and check the selected person at each source. Keep originals and protected copies in a separate private folder for each person.
2. Open **Import medical records** → **EHR files**. To add a provider or update a record, open the latest verified encrypted file and choose **Add data** → **EHR files**.
3. Select one or more [FHIR R4 JSON exports](fhir.md), [ordinary packages](intake.md) or [local agent handoffs](local-agent.md). Files are checked automatically. If a source is missing, keep the batch selected and fill in the [verified system](fhir.md#identify-the-source) for the indicated file. Choose **Check files** and repeat if needed. Replacing the selection clears prior answers. Keep practice and previously combined packages separate from ordinary files.
4. At **Confirm source charts**, check each original source and the open record. If they all belong together, tick the box and choose **Import records**. If uncertain, close the window.
5. When **Protect your record** appears, [save and verify the new copy](privacy.md#save-a-copy-you-can-reopen). Keep the previous verified copy. Open your new HTML dashboard directly next time. For later updates you can add files from just the provider with new records.

## What stays separate

The viewer may assign a local alias when adding the first export or combining providers. Original source references stay in the encrypted record. The software distinguishes result, note and episode identifiers by issuer and chart. It preserves separate series across issuers. If one provider copied another provider’s report, both may appear. They may describe a single draw.

Up to 20 issuing systems can share a record. Each file should contain one chart from one system. An inconsistent chart identifier for the same issuer stops the batch. Keep the originals and ask the issuer to clarify. Never edit identifiers to force a match. The viewer combines exports and packages. It cannot merge two encrypted dashboards. See [revisions, withdrawals and size limits](intake.md#reconciliation-and-limits).

## Optional Python workflow for local agents

A trusted offline helper can still prepare a combined JSON package using `scripts/combine.py`. Use this only when a separate combined file is useful. The source list, packages and output are **unencrypted**. Keep them outside the software, hosted services and synced folders. This path reads ordinary `lhv-intake-1` packages. For individual agent handoffs, use the viewer directly.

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
python3 -B scripts/combine.py --manifest ../../private/manifest.json --out ../../private/combined.json --confirm-same-person
```

Import the combined file alone through **EHR files**. Confirm the original charts. Follow **Protect your record** to [save and verify your changes](privacy.md#save-a-copy-you-can-reopen). Intermediate files remain unencrypted.

## Add corrections and later exports

To regenerate a combined package with the Python tool, keep the same `localId` and approved issuer and patient roster. Include unchanged providers, recheck the originals and use a fresh path. Add the resulting file alone through **Add data** → **EHR files**. For an additional provider, use an ordinary source export through the viewer. A changed provider list changes the generated package identity.

The Python tool checks consistency and recorded approvals. A manifest cannot authenticate a provider or establish ownership. Its limit is 128 KiB. Python accepts up to 24 MiB of source packages and produces a package up to 24 MiB, with at most 5,000 results and 1,000 clinical entries. The viewer’s [combined record limits](intake.md#reconciliation-and-limits) apply independently.
