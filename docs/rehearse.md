# Reproduce the public practice dashboards with the Python kit

These examples are invented independently from the three public generators. They never use a real person's records, anonymized patient data or a private dashboard. The raw FHIR files are **mock portal exports**, not copies of an Epic/MyChart export. MyChart download formats vary by organization. See [portal instructions](portals.md#1-epic-mychart).

## One walkthrough, from download to verified save

1. [Download the empty viewer](../offline/LongitudinalHealthVisualizer-v1.0.0-rc.4.html) using **Download raw file**. Open the downloaded HTML in a full desktop browser. For the optional Python route, download **Code → Download ZIP**, unzip it and open a local terminal at the extracted source directory. A GitHub login is not required for the public files.
2. Privately sign in to the correct provider, verify the person, and request a complete structured export. Keep the original ZIP, XML or JSON outside the software and any shared/synced folders. A PDF report alone is not the same as a complete structured history.
3. For the usual clinical ZIP/folder, the viewer accepts supported CDA/MyChart folders through **Get started → Choose MyChart folder** or **Choose ZIP or XML files**. No Python or AI is required. For the optional local AI/Python path, run [the batch check and preparation](local-agent.md#check-mixed-exports-in-one-pass) on the exact approved files, then import the numbered JSON handoffs via **Import medical records → EHR files**. Do not import both an original and its handoff.
4. Confirm the original chart(s), dates, skipped items and source warnings. Save the dashboard with a password created privately, verify the downloaded file, and keep the earlier version and originals. On a later update, unlock the latest copy and create a backup first.

Hosted AI tools can explain these public examples but must not receive actual health exports, identifiers, screenshots, passwords or logs.

## Rehearse with safe, fictional data

Use Python 3.9+ and a current desktop browser. A developer can also use Node.js 24 LTS to exercise the exact import and save functions without a user interface. From the source root, run these commands for the first independent example:

```sh
python3 -B scripts/rehearse.py gut --out ../practice-gut
node scripts/save-rehearsal.cjs gut ../practice-gut
```

The script creates a new folder outside the source checkout. It produces a mock FHIR R4 export, runs the ordinary Python batch check and preparation, then compares the structured export with the complete authored practice tables. The adapter retains explicitly authored local clock precision and narrative context not representable by the mock FHIR route. It cannot resolve a discrepancy in real records. It writes a reconciled intake, the agent-enriched JSON handoff, flattened results and clinical-entry CSVs, a visit inventory, and a synthetic coverage report. Unlabeled readings are retained; a missing visit link stays missing. The second command exercises the viewer's actual source-ledger import, repeated-export handling, password encryption, portable HTML save and authenticated reopen; it rejects an incorrect password. It does not simulate rendered browser layout.

Open the saved fictional HTML directly on your device using the **public, disposable practice-only password** `practice-demo`. This shared password is intentionally public and must never protect personal data. The practice reports and tables are unencrypted, although the records are all invented. For your own data, do not use the rehearsal scripts; use the documented input readers and choose a private password.

Rehearse the second example only after reviewing the first:

```sh
python3 -B scripts/rehearse.py move --out ../practice-move
node scripts/save-rehearsal.cjs move ../practice-move
```

## Recorded walkthroughs

- [Example 1: Crohn's disease](rehearsal-01-gut.md)

- [Example 2: Spastic cerebral palsy](rehearsal-02-move.md)
