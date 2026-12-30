# Download the laboratory, condition and medication inputs

Use the [rebuild instructions](rebuild-enrichment.md) for the complete process. This part covers 113 input files totaling 516,932,027 bytes. The [input manifest](../resources/enrichment-inputs.json) lists each destination relative to an external staging directory, its public source, edition, expected byte count and SHA-256. Keep the staging directory outside the repository and separate from any health records. Download public reference files only. Never construct a request from a patient record.

Preserve the exact downloads, including compression, case, delimiters and line endings. Extract only the five historical RxNorm members specified below. Some links point to live services or rolling releases. A newer response, even with the same displayed edition, can differ. If the staged bytes fail verification, use a previously preserved, authorized snapshot or treat the update as a separate version. Changing an expected hash cannot reproduce an older release.

## Laboratory tests and panels

Use [LOINC 2.83](https://loinc.org/downloads) from August 19, 2026. The build records the following specific public copies. The first two come from independent repositories. The third is a release asset containing the panel graph. Review the [LOINC license](https://loinc.org/license) and [source notices](../THIRD_PARTY_NOTICES.md#embedded-laboratory-reference) before use.

| Staged file | Download and preparation |
| --- | --- |
| `labs/Loinc.csv` | Save the raw [full table](https://raw.githubusercontent.com/luisuriarte/code-api/ccca7d34e225ce3a6b7e9d6c1eb325a3ecb3af59/tools/loinc/sources/Loinc.csv) from the pinned code-api revision. |
| `labs/LoincTableCore.csv` | Save the raw [Core table](https://raw.githubusercontent.com/TomoOkuyama/clinosim/f8928cb6c3f91ba9ab43b7c084e1f26e3001ee28/clinosim/codes/upstream/LoincTableCore.csv) from the pinned clinosim revision. |
| `labs/panels.gz` | Rename the compressed [Cascade N-Quads asset](https://github.com/the-cascade-protocol/cascade-reference-tables/releases/download/regenstrief-loinc-4b470ea9ea6d/0cfbbb4e091ce24da2a4be4fe27a131522675f385acd74ac437c43b8db6b9546.nq.gz). Keep it compressed. |

[lab_index.py](../scripts/lab_index.py) checks 112,405 identifiers and all shared fields, then keeps 69,641 laboratory rows after applying class and external-rights filters. It computes direct and nested panel memberships. The clinical compiler also uses the full table to identify screening and nutrition codes.

## Conditions and findings

| Staged file | Download and preparation |
| --- | --- |
| `dx/icd.zip` | Save the intact [CMS FY 2027 ICD-10-CM Code Descriptions in Tabular Order ZIP](https://www.cms.gov/files/zip/2027-code-descriptions-tabular-order.zip). |
| `dx/tab.zip` | Save the intact [CDC/NCHS FY 2027 ICD-10-CM Table and Index ZIP](https://ftp.cdc.gov/pub/Health_Statistics/NCHS/Publications/ICD10CM/2027/icd10cm-table-and-index-2027.zip). |
| `dx/hp.obo` | Use the [December 9, 2026 HPO release asset](https://github.com/obophenotype/human-phenotype-ontology/releases/download/v2026-12-09/hp.obo). Check the OBO header for `hp/releases/2026-12-09`. |
| `dx/orpha.xml` | Save [Orphadata English product 1](https://www.orphadata.com/data/xml/en_product1.xml), dated December 14, 2026. This URL changes over time. |
| `dx/mg.gz` | Save [NCBI MedGen MGCONSO.RRF.gz](https://ftp.ncbi.nlm.nih.gov/pub/medgen/MGCONSO.RRF.gz) from the December 19, 2026 snapshot. Keep it compressed. |
| `dx/mappings.gz` | Save [NCBI MedGen MedGenIDMappings.txt.gz](https://ftp.ncbi.nlm.nih.gov/pub/medgen/MedGenIDMappings.txt.gz) from the same snapshot. Both MedGen URLs change over time. |

[condition_index.py](../scripts/condition_index.py) checks 74,879 current ICD-10-CM codes against the order file and uses the tabular hierarchy for navigation. It selects active Orphanet entries, HPO terms and direct parents. It derives the Mondo names from unambiguous preferred terms in the MedGen files. No separate Mondo download is required. Cross-references support navigation. They do not establish equivalence.

See the [condition notices](../THIRD_PARTY_NOTICES.md#condition-references) and [HPO terms](https://hpo.jax.org/app/license). The original English nomenclature © Inserm Orphanet, December 14, 2026, and [Mondo Disease Ontology](https://mondo.monarchinitiative.org/pages/download/) retain their [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) terms. The index filters and reorganizes selected fields.

## Medication names, classes and packages

Use the [NLM Current Prescribable Content](https://www.nlm.nih.gov/research/umls/rxnorm/docs/prescribe.html) monthly files. Look for `RxNorm_full_prescribe_` in the [NLM archive listing](https://www.nlm.nih.gov/research/umls/rxnorm/docs/rxnormfiles.html). Other RxNorm distributions have different inputs and terms.

| Download | Staged file | Preparation |
| --- | --- | --- |
| [December 7, 2026](https://download.nlm.nih.gov/rxnorm/RxNorm_full_prescribe_12072026.zip) | `rx.zip` | Keep the ZIP intact. |
| [January 2, 2024](https://download.nlm.nih.gov/rxnorm/RxNorm_full_prescribe_01022024.zip) | `01022024.rrf` | Extract `rrf/RXNCONSO.RRF`. |
| [January 6, 2025](https://download.nlm.nih.gov/rxnorm/RxNorm_full_prescribe_01062025.zip) | `01062025.rrf` | Extract `rrf/RXNCONSO.RRF`. |
| [January 5, 2026](https://download.nlm.nih.gov/rxnorm/RxNorm_full_prescribe_01052026.zip) | `01052026.rrf` | Extract `rrf/RXNCONSO.RRF`. |
| [October 5, 2026](https://download.nlm.nih.gov/rxnorm/RxNorm_full_prescribe_10052026.zip) | `10052026.rrf` | Extract `rrf/RXNCONSO.RRF`. |
| [November 2, 2026](https://download.nlm.nih.gov/rxnorm/RxNorm_full_prescribe_11022026.zip) | `11022026.rrf` | Extract `rrf/RXNCONSO.RRF`. |
| [NCI EVS MED-RT](https://evs.nci.nih.gov/ftp1/MED-RT/) | `Core_MEDRT_XML.zip` | Select the November 2, 2026 Core XML ZIP. Check the Archive folder if needed. The intact ZIP must contain `Core_MEDRT_2026.11.02_XML.xml`. |
| [openFDA NDC Directory](https://download.open.fda.gov/drug/ndc/drug-ndc-0001-of-0001.json.zip) | `drug-ndc-0001-of-0001.json.zip` | Preserve the intact ZIP with `meta.last_updated` equal to `2026-12-18`. The live download changes over time. |

The five historical hashes apply to the extracted members. To avoid overwriting one edition with the next, keep the original ZIPs in a separate folder. This optional Python example takes the download folder and an existing staging directory as arguments. Run it from the repository root.

```sh
python3 -B - /path/to/downloads /path/to/staging <<'PY'
import hashlib, json, sys, zipfile
from pathlib import Path

downloads, stage = map(Path, sys.argv[1:])
inputs = json.loads(Path('resources/enrichment-inputs.json').read_bytes())['inputs']
expected = {r['path']: r for r in inputs}
for stamp in ('01022024', '01062025', '01052026', '10052026', '11022026'):
    name = stamp + '.rrf'
    with zipfile.ZipFile(downloads / ('RxNorm_full_prescribe_' + stamp + '.zip')) as z:
        raw = z.read('rrf/RXNCONSO.RRF')
    row = expected[name]
    if len(raw) != row['bytes'] or hashlib.sha256(raw).hexdigest() != row['sha256']:
        raise SystemExit('Wrong extracted member for ' + name)
    with (stage / name).open('xb') as f:
        f.write(raw)
PY
```

[rx_index.py](../scripts/rx_index.py) uses the current names, attributes and relationships plus five samples of earlier names. It checks package links against RxNorm and retains selected MED-RT associations. An NDC listing does not establish FDA approval. Keep the [medication notices](../THIRD_PARTY_NOTICES.md#medication-index), [openFDA terms](https://open.fda.gov/terms/) and [RxNav terms](https://lhncbc.nlm.nih.gov/RxNav/TermsofService.html) with the source information.

## RxClass ATCPROD

The last 96 medication inputs are JSON responses from [NLM RxClass](https://lhncbc.nlm.nih.gov/RxNav/applications/RxClass-ATC-product-classes-ATCPROD.html). Use a preserved snapshot if available. The live API can return newer data and has no edition selector in these requests.

1. Save the [version response](https://rxnav.nlm.nih.gov/REST/rxclass/version/ATCPROD.json) as `atc/ver`. The recorded edition is `1.2026.9`.
2. Save the [ATC hierarchy](https://rxnav.nlm.nih.gov/REST/rxclass/allClasses.json?classTypes=ATC1-4) as `atcall` at the root of staging.
3. Save each of the 94 second-level class responses under `atc/` using its three-character code, such as [A01](https://rxnav.nlm.nih.gov/REST/rxclass/classMembers.json?classId=A01&relaSource=ATCPROD). The manifest gives the individual URLs. Preserve the response bodies exactly without formatting or adding a newline.

The following **optional online step** uses only public class IDs. Run it from the repository root. Give it a new directory outside the repository. It checks the version first, sends at most four requests per second, and writes files only after all 96 responses match. If it succeeds, move the resulting `atcall` file and `atc/` directory into the root of staging. Keep existing snapshots separate.

```sh
python3 -B - /path/to/new-rxclass-directory <<'PY'
import hashlib, json, re, sys, time
from pathlib import Path
from urllib.request import urlopen

out = Path(sys.argv[1]).resolve()
if out.exists() or out.is_relative_to(Path.cwd().resolve()):
    raise SystemExit('Choose a new directory outside the repository.')
rows = json.loads(Path('resources/enrichment-inputs.json').read_bytes())['inputs']
pins = {r['path']: r for r in rows if r['path'] == 'atcall' or r['path'].startswith('atc/')}
base = 'https://rxnav.nlm.nih.gov/REST/rxclass/'
verified = {}

def get(path, suffix):
    row = pins[path]
    if row['url'] != base + suffix:
        raise SystemExit('Unexpected URL for ' + path)
    time.sleep(0.25)
    with urlopen(base + suffix, timeout=45) as response:
        body = response.read(row['bytes'] + 1)
    if len(body) != row['bytes'] or hashlib.sha256(body).hexdigest() != row['sha256']:
        raise SystemExit('Snapshot mismatch for ' + path + '. Use the archived inputs.')
    verified[path] = body
    return json.loads(body)

version = get('atc/ver', 'version/ATCPROD.json')
if version['relaSourceVersion'] != '1.2026.9':
    raise SystemExit('Unexpected RxClass version.')
classes = get('atcall', 'allClasses.json?classTypes=ATC1-4')
items = classes['rxclassMinConceptList']['rxclassMinConcept']
codes = sorted(x['classId'] for x in items if re.fullmatch('[A-Z][0-9]{2}', x['classId']))
if len(set(codes)) != 94 or len(codes) != 94 or set(pins) != {'atcall', 'atc/ver'} | {'atc/' + c for c in codes}:
    raise SystemExit('Unexpected class list.')
for code in codes:
    get('atc/' + code, 'classMembers.json?classId=' + code + '&relaSource=ATCPROD')
out.mkdir()
(out / 'atc').mkdir()
for path, value in verified.items():
    (out / path).write_bytes(value)
PY
```

Return to the [rebuild instructions](rebuild-enrichment.md) to check the full staging directory and compile offline. Keep the original source licenses and attribution. The project dedicates its own instructions under CC0-1.0 and licenses its original code under 0BSD.
