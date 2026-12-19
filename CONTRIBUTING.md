# Contributing to Longitudinal Health Visualizer

A helpful change starts with a task someone can try using fictional data. For example, can a reader find both draws from one day, identify the corrected value and keep the earlier copy out of a visit brief?

Use the matching source folder in the local **v0.2.0-preview.8** kit. Edit source files and generate HTML with the build script. Keep the family workflow local and keep unpublished download links out of the guides.

## Keep private work separate

Work in a clean checkout that has never held records. Use the [invented examples](examples/synthetic/README.md) or write new fiction from scratch. Exclude actual records even when encrypted, anonymized, paraphrased or shifted to different dates. Keep local mappings, credentials, screenshots with personal data, logs, personal paths and private history outside this project.

Describe the expected behavior, what happened, the viewer version, browser and steps using invented data. For a possible exposure or security flaw, follow [SECURITY.md](SECURITY.md) and keep sensitive details out of public discussions.

## Make one reviewable change

1. Write a small fictional reproduction and a regression test in `tests/`. Cover the intended result, a nearby failure and a record with missing data. Check the source values before and after the operation.
2. Edit the viewer source in `src/`. The build combines local scripts, styles and artwork into one HTML file. Keep it usable offline. Avoid external requests, analytics, runtime dependencies, persistent browser storage and markup built from imported text.
3. Preserve reported labels, units, qualifiers, status, corrections and separate draws. Keep unsupported formats explicit. For a grouping or definition, follow the [reference guide](resources/INDEX.md). For portal changes, update [the route index](resources/portals.json). Run `python3 -B scripts/portals.py --write` and review the [portal walkthroughs](docs/portals.md) and [portable guide](START-HERE.md). Verify both with `python3 -B scripts/portals.py --check`.
4. Update the matching family and assistant instructions. If the [prompt](PROMPT.txt) changes, use the exact same words and line breaks in the [README](README.md), [portable guide](START-HERE.md) and [quick start](docs/quick-start.md). Match the bytes in the [gallery prompt](gallery/shared/PROMPT.txt) too and refresh the gallery inventories below. When adding a file, review its contents and purpose before adding its path to the explicit inventory in `scripts/verify.py`.
5. Check rights before introducing code, terminology, mappings, documents or assets, including embedded and indirect components. Record origin, version, use, applicable terms, required notices, restrictions and verification evidence in [third-party notices](THIRD_PARTY_NOTICES.md). Confirm how the terms apply to the source, viewer and exports. Exclude material without a clear right to distribute it.

## Keep the GitHub starter files reproducible

The only files allowed in `offline/` are the empty, matching viewer and guide. On changes to either, run `python3 -B scripts/build.py ../starter-check` with a fresh destination. Check the generated files before copying just `LongitudinalHealthVisualizer-v0.2.0-preview.8.html` and `START-HERE.html` into `offline/`. Review the two exact exceptions in `.gitignore` when changing versions. Never copy a downloads folder. Verification compares each starter byte for byte with a new build. Keep personal records outside the repository.

## Test locally

Use Python 3.9 or later and Node.js 20 or later with Web Crypto. The standard verification suite needs no installed packages. The [optional model](docs/local-agent.md) and [browser simulation](docs/browser-checks.md) have separate requirements. Run the following from the source root, choosing a new output directory outside the checkout.

```sh
python3 -B scripts/verify.py --require-gallery
python3 -B scripts/build.py ../viewer-output
```

The verifier checks the file inventory, screens text for sensitive patterns, runs the synthetic suites and compares two builds. A passing scan still requires human review. To run a single suite while working, try `node tests/notebook.cjs`.

### Check the public gallery

The gallery staging tool prepares the read-only `Practice-Gallery.html` from the preview build. From the source root, use a fresh directory outside the repository. These commands run locally and do not deploy the site.

```sh
python3 -B scripts/pages.py ../site
python3 -B scripts/pages.py --check ../site
```

Check that `../site` contains only `index.html` and `_headers`. Compare `index.html` byte for byte with `../viewer-output/Practice-Gallery.html`. Never put the viewer, guide, ZIP, practice packages or personal files in the site directory. If the reviewed digest fails, investigate the change. Review the rebuilt gallery, check all three stories and confirm that imports and private record controls are unavailable before updating `REVIEWED_SHA256` in [pages.py](scripts/pages.py).

### Test the offline files

Open the built viewer and `START-HERE.html` from the output directory. Check that the guide matches the source, the prompt copies cleanly and all ten portal routes expand offline. With invented data, check these tasks on desktop and a narrow screen.

- Navigate with the keyboard, switch themes and try long labels. Confirm the offline viewer makes no network requests.
- Select several exports under **EHR files** and verify one chart confirmation. Test another provider after reopening. Check a matched correction, unresolved versions, explicit withdrawal of panel components, skipped note update and replay. Test the local agent’s labels without changing reported values or combining series.
- Review repeated draws, a qualified value, a missing result, an older correction, incompatible units and mismatched aliases. Check the smallest and largest date windows, the table and the chart together.
- Link a visit and a source note, add an approximate date and change the source of a medication review. Confirm that changed or missing evidence stays visible.
- Choose **Practice a protected save**. Test both password choices. Try a wrong password and a previous download before verifying the correct copy. Verify once with **Verify and lock** and once with **Verify and keep working**. Reopen the fictional record. Check history, focus and dates. Test a prior supported file and keep the earlier viewer available. Verify that an incorrect passphrase and damaged test file fail to open.
- Select only a few entries. Inspect both visit brief downloads, their underlying HTML and print previews for unselected content. Confirm the one-page suggestion leaves saved selections unchanged. Lock and check that temporary selections clear.

## Refresh the fictional source material

The preview uses fictional tables, artwork and scripts from `gallery/`. Its standalone build is for checking those inputs only. Always use [the public gallery steps](#check-the-public-gallery) to stage the site.

When changing files under `gallery/`, follow [the gallery build instructions](gallery/README.md) to rebuild and package the source material. Review the changes to `gallery/SHA256SUMS.txt`. In `gallery/`, refresh the second inventory, which also covers that checksum file. This step uses only the entries that the gallery packager reviewed.

```sh
python3 -B - <<'PYTHON'
from pathlib import Path
from hashlib import sha256
import pack
files = pack.reviewed()
files['SHA256SUMS.txt'] = Path('SHA256SUMS.txt').read_bytes()
Path('MANIFEST.sha256').write_text(''.join(
    sha256(files[name]).hexdigest() + '  ' + name + chr(10)
    for name in sorted(files)
))
PYTHON
python3 -B pack.py --verify
```

Review both inventories before running the checks from the repository root. A matching digest confirms the bytes. Review the contents separately for privacy and accuracy.

## Review before transfer

Inspect all changed lines, filenames, file metadata, version history, author and committer identities, workflow permissions, licenses and generated outputs. Check the release version and the exact archive contents. The following command creates an allowlisted source ZIP at a new path outside the checkout. Keep it distinct from the ready-to-use `LongitudinalHealthVisualizer-v0.2.0-preview.8.zip`.

```sh
python3 -B scripts/verify.py --require-gallery --package ../LongitudinalHealthVisualizer-v0.2.0-preview.8-source.zip
```

Follow the [release checks](docs/release-checks.md). Ask an independent reviewer to compare the files and checksums. Local verification does not upload anything. Get explicit authorization before publishing. See [privacy and recovery](docs/privacy.md) for release safeguards.

Original software and tests use [0BSD](LICENSES/0BSD.txt). Original documentation, assistant instructions, independent groupings and invented examples use [CC0-1.0](LICENSES/CC0-1.0.txt) to the extent the project controls the rights. Preserve all applicable third-party terms. See [license scope](LICENSE).
