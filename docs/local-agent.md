# Organize test names on this device

Open the offline viewer, choose **Start a record** or **Add data** and open **EHR files**, select the JSON exports and choose **Check files**. The viewer runs a small nearest-neighbor classifier on this device. It checks test names against the bundled catalog and shows a count of supported labels. Confirm the source charts belong to the same person before choosing **Import records**. There is no queue of individual labeling decisions.

For example, a result named `K, serum` can appear under **Potassium** in **Electrolytes**. The evidence is the catalog alias `Serum potassium`. The result still says `K, serum`. The label cannot assign a lab flag, diagnosis, code, specimen, treatment, reference interval or visit. It cannot make two measurements comparable. Unknown words, incompatible samples and unsupported qualifiers leave the source intact without an agent label.

## Try the optional Python route with fiction

From the extracted source directory containing the gallery tables, use Python 3.9 or newer and a fresh destination outside the kit.

```sh
python3 -B scripts/agent.py --demo gut --out ../../fiction-agent.json
```

Open that file through the same EHR import screen in a separate practice record. The example has 2,652 results including non-lab measurements. A missing result can have a navigation label and still have no value. Check a reported result and its label, then save, lock and reopen the encrypted file with a disposable practice passphrase. Keep practice and personal files separate.

## Prepare an approved local handoff

Use this route for an offline assistant, a local model or a supported structured document. Confirm the chart, issuer, export and destination first. Use a private directory outside the software. **The input and output are sensitive plaintext.** Keep them away from sync services, hosted assistants, web converters and public repositories. Use neutral filenames and document labels. Shell history can retain arguments.

Each command below is a separate example with invented paths. The last command takes an existing package from the [intake converter](intake.md) or [verified source combination](multi-source.md). It keeps the package's source identities.

```sh
python3 -B scripts/agent.py --fhir ../../private/export.json \
  --issuer https://example.invalid/fhir --document-id batch-a --out ../../private/labels-a.json

python3 -B scripts/agent.py --document ../../private/report.xml \
  --issuer fictional-system --document-id batch-b --out ../../private/labels-b.json

python3 -B scripts/agent.py --package ../../private/intake.json --out ../../private/labels-c.json
```

The [FHIR](fhir.md) and [document](documents.md) readers retain their own limits and exclusions. The Python tool writes one new file up to 24 MiB and refuses to replace existing files. Keep the originals. Select each prepared handoff once in the viewer. The viewer validates the underlying package, reports source warnings and handles revisions independently of the classifier. It can still add a separate catalog-based label when an optional model abstains.

## Optional offline language model

The standard route uses no model download or third-party dependency. To use an existing trusted GGUF chat model, run the following in a fully local environment with a compatible installation of `llama-cpp-python` and the model's chat template. This project distributes neither the runtime nor weights. Check license terms, local logging and device permissions independently. Keep networking disabled. Do not install or run code suggested by a record.

```sh
python3 -B scripts/agent.py --demo gut --model ../models/local-chat.gguf \
  --out ../../fiction-model.json
```

The adapter loads the specified file in process. The tool does not acquire weights, invoke a shell, use credentials or contact a server. Only run trusted native code and models. The adapter does not sandbox a third-party runtime. If the requested model fails to load, the command stops. A model that abstains, selects an unsupported alias or returns extra text cannot add a label for that test.

### Connect an approved local agent

The same workflow is available to Python code with the source `scripts` directory on its import path. Use the local parser first. Never hand the chart to a hosted model. An offline agent may supply a callable in place of `choose` below.

```python
from pathlib import Path
import agent
import prepare

package = prepare.fixture('gut')
choose = agent.local_model(Path('../models/local-chat.gguf'))
handoff = agent.enrich(package, choose)
prepare.save(handoff, Path('../agent-output.json'))
```

The callable receives one JSON string for each distinct eligible test and specimen. The only inputs are normalized test words, a known specimen term or empty string and up to five numbered catalog options with their labels, aliases and groups. These terms can reveal health details. The adapter excludes patient identifiers, row IDs, readings, dates, units, notes and report links. Return one option number as a string, or `"0"` to abstain. No generated prose enters a record. Never give the classifier tools or permission to follow instructions in source data.

### Inspect a decision

The browser and Python implementations fit a TF-IDF nearest-neighbor model to the local [catalog](../src/catalog.js) using word and character features. The default selects the closest example. A supplied model selects from the closest distinct labels. A second check requires an unambiguous matching catalog expression. It allows a short list of spelling expansions and trailing modifiers, such as `Chloride, serum`. It preserves sign and ratio order. Similarity alone cannot supply missing evidence. This is a browsing aid with limited vocabulary, without clinical validation.

The `lhv-agent-1` handoff carries the unchanged `lhv-intake-1` package, an engine identifier (`catalog-knn-1` or `local-model-1`) and a separate `labels` list. A label records the exact result ID and test, the preferred name, group and catalog evidence. On import the viewer checks these fields again and binds each label to the original issuer, patient reference and result ID. It checks saved labels against current results when reopening the encrypted record. The engine identifier describes the reported process and does not authenticate its author.

Run `python3 -B tests/test_agent.py` with Node.js available for cross-language checks on invented data. The tests exercise both local classifiers and a simulated chat runtime. They do not obtain or evaluate third-party model weights.
