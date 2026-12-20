# Origins and distribution · v0.2.0-preview.14

No external JavaScript, font, image pack, framework, terminology database, analytics script or portal interface ships in the offline HTML. Source code and SVG artwork are original. Scope is documented in [LICENSE](LICENSE).

| Source | Use and distribution decision |
| --- | --- |
| [Zero-Clause BSD](https://opensource.org/license/0bsd) and [Creative Commons Zero 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | License texts in LICENSES describe the treatment of original material. The applicable terms of other material remain separate. |
| [llama-cpp-python](https://github.com/abetlen/llama-cpp-python) | Optional local Python interface for a user-supplied GGUF model. No runtime or weights are bundled. Check the licenses of any separately installed software and model. |
| [HL7 FHIR R4 4.0.1](https://hl7.org/fhir/R4/license.html) | The direct reader and optional local adapter implement selected structures for observations, bundles and related clinical resources. Only original sample resources and code ship. No official validators, implementation guides, value sets or terminology tables are packaged. |
| [LOINC](#loinc) | The calculator checks six known identifiers for contradictions without assigning any new codes. Six test identifiers appear in the [fictional lab reports](docs/fictional-reports.md) and three section identifiers guide the [CDA reader](docs/documents.md). See the [notice and names](#loinc) below. |
| [UCUM](https://ucum.org/license) | The reader recognizes the system URI and checks consistency with a supplied unit. The local mapping option uses project-written decimal arithmetic for a narrow set of reviewed scale changes. No UCUM grammar, external conversion table or code library is included. No terminology version is assumed. |
| [MyChart](https://www.mychart.org/l/en-us/features/share/) | Link and independently written guidance only. No screens, logos, portal software or authentication code. Products and marks belong to their respective owners. |
| [Exchange and terminology directory](resources/INDEX.md) and [version and rights details](resources/index.json) | Links to HL7 C-CDA, V2, SMART and FHIR materials, UCUM, LOINC, ICD-10-CM, ICD-11, SNOMED CT and MedlinePlus. Original navigation guidance only. No terminology releases, official definitions, value sets, logos, crosswalks, validators or downloadable specifications. Obtain applicable permissions before any reuse. |
| [IHE XDM](https://profiles.ihe.net/ITI/TF/Volume1/ch-16.html), [HL7 CDA](https://hl7.org/cda/us/ccda/) and [HL7 v2](https://www.hl7.eu/HL7v2x/v251/std251/ch07.html) | Project-written readers for selected source structures. XDM discovery examines XML inside a bounded ZIP. Source section identifiers and message tags distinguish supported content. No conformance claim, publisher code, templates, terminology tables, official examples or schemas are included. |
| [RxNorm files](https://www.nlm.nih.gov/research/umls/rxnorm/docs/rxnormfiles.html) and [DailyMed](https://dailymed.nlm.nih.gov/dailymed/spl-resources.cfm) | NLM reference links only. No vocabulary files, product labels, drug data, logos or medication crosswalks are included. Review the [RxNorm terms](https://www.nlm.nih.gov/research/umls/rxnorm/docs/termsofservice.html), [NLM copyright guidance](https://www.nlm.nih.gov/copyright.html) and product-specific rights before reuse. |
| [Portal navigation](docs/portals.md) and [individual sources](resources/portals.json) | Ten original instructions informed by public vendor, practice and US government pages. Product names identify interfaces. No official manuals, images, patient sessions, account information or endorsements. Screen labels can differ. |
| [Search groups](clinical/groups.md) | Original search labels, synonyms and [browsing dimensions](docs/dimensions.md) help readers find reports. No external classification table or encoded diagnostic logic was imported. The references at the end provide optional background. |
| [Clinical background](clinical/kidney.md) | See the [methods guide](docs/estimates.md) for the project implementation and limits of derived values. [NIDDK pediatric equations](https://www.niddk.nih.gov/research-funding/research-programs/kidney-clinical-research-epidemiology/laboratory/glomerular-filtration-rate-equations/children-adolescents-young-adults) are a formula reference. No publisher software, figures, proprietary mappings or treatment recommendations ship. Review [NIDDK rights](https://www.niddk.nih.gov/copyright) and the underlying publications before reuse. |
| Fictional gallery, when included | The gallery has its own source inventory, acknowledgments and license scope in `gallery/MANIFEST.sha256`, `gallery/THIRD_PARTY_NOTICES.md` and `gallery/LICENSE`. Its original case illustrations and fictional records use CC0-1.0. The gallery is distributed separately from the private viewer HTML. |
| [Cloudflare Pages](https://www.cloudflare.com/terms/) | The hosted practice gallery uses Cloudflare to serve the fictional examples. Opening it can disclose request metadata, including an IP address, to the host. See [Cloudflare’s privacy policy](https://www.cloudflare.com/privacypolicy/). The downloaded practice gallery can run offline. |
| [Python](https://docs.python.org/3/license.html) and [Node.js](https://github.com/nodejs/node/blob/main/LICENSE) | Build and tests use the installed runtimes and their standard libraries. No binaries, package tree, browser runtime or standard-library source is distributed. If bundling changes, review the exact release and all nested notices. |
| [jsdom 26.1.0](https://github.com/jsdom/jsdom) | Required for interaction tests in CI and the release kit builder. The exact test dependency versions, integrity hashes and declared licenses are recorded in qa/deps/package-lock.json. The MIT-licensed test dependency and its dependency tree remain outside the distributed source and viewer. Check the installed version's license and notices if the packaging changes. |
| Browser APIs and GitHub Actions | Host facilities only. The workflow uses shell steps on the runner without imported actions or third-party release credentials. |

The offline guide, example, SVG plots, descriptive calculations, record protection interface, source validators and print template are original project work. No separately distributed runtime package is needed. The browser supplies [Web Crypto](https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API). The documentation links to outside pages under their own terms.

User imports may include identifiers and terminology supplied by other systems. Treat those as private source material. The project licenses do not authorize distribution of those imports or of derivative clinical exports.

## LOINC

This material contains content from [LOINC](https://loinc.org/). Copyright © Regenstrief Institute, Inc. and the Logical Observation Identifiers Names and Codes (LOINC) Committee. Regenstrief Institute, Inc. owns the U.S. registered trademark LOINC®. The [LOINC license](https://loinc.org/license) makes this material available free of charge.

[Read the official copyright and trademark notice in section 10.1](https://loinc.org/kb/license#:~:text=This%20material%20contains%20content%20from%20LOINC). The gallery and starter viewer show the attribution under Terms and attribution and in About. Private copies retain the attribution and show the notice address as text. The offline guide prints addresses for use when connected. The repository and guide link to it directly. Visit summaries are private, readable extracts of selected record material. Review redistribution rights before posting reports or exports. Keep that notice accessible from each download page and in the terms for online use. Section 8 addresses codes accompanying results in electronic records and messages. Sections 10 and 11 cover use in products and other distribution. The project’s 0BSD and CC0 terms apply only to original contributions.

### Distribution checklist

- On a release or download page, put the [official notice](https://loinc.org/kb/license#:~:text=This%20material%20contains%20content%20from%20LOINC) beside the download and check it while signed out. A repository link alone does not verify a separate asset page. Check the page for each distribution channel before offering a download there.
- For the hosted gallery, open Terms and attribution and About these examples. For an offline copy, open About this tool. Verify the attribution and license address survive a protected save and reopen with invented data.
- Distinguish electronic records and results messages under section 8 from software and documentation under section 10. A report that republishes terminology beyond individual results needs its own review. For redistribution of terminology files or fixed media, review the separate requirements in sections 9 and 10. No terminology table is supplied.
- Keep the original test labels alongside codes. A conflict check is not a terminology mapping service.

### Identifiers in this kit

The [practice generator](scripts/enrich_demo.py) pairs the six test identifiers below with fictional results. The [document reader](scripts/documents.py) recognizes the three CDA sections. Neither assigns codes to personal records. Each link opens the corresponding public term. The names identify the codes and do not replace the issuing lab’s wording, method or reference interval.

| Identifier | LOINC long common name | Use |
| --- | --- | --- |
| [2951-2](https://loinc.org/2951-2) | Sodium [Moles/volume] in Serum or Plasma | Fictional result |
| [2823-3](https://loinc.org/2823-3) | Potassium [Moles/volume] in Serum or Plasma | Fictional result |
| [2345-7](https://loinc.org/2345-7) | Glucose [Mass/volume] in Serum or Plasma | Fictional result |
| [1988-5](https://loinc.org/1988-5) | C reactive protein [Mass/volume] in Serum or Plasma | Fictional result |
| [718-7](https://loinc.org/718-7) | Hemoglobin [Mass/volume] in Blood | Fictional result |
| [777-3](https://loinc.org/777-3) | Platelets [#/volume] in Blood by Automated count | Fictional result |
| [30954-2](https://loinc.org/30954-2) | Relevant diagnostic tests/laboratory data note | CDA section |
| [8716-3](https://loinc.org/8716-3) | Vital signs note | CDA section |
| [46240-8](https://loinc.org/46240-8) | History of Hospitalizations+Outpatient visits Narrative | CDA section |
