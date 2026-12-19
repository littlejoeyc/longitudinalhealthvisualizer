# Origins and distribution · v0.1.0

No external JavaScript, font, image pack, framework, terminology database, analytics script or portal interface ships in the offline HTML. Source code and SVG artwork are original. Scope is documented in [LICENSE](LICENSE).

| Source | Use and distribution decision |
| --- | --- |
| [Zero-Clause BSD](https://opensource.org/license/0bsd) and [Creative Commons Zero 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | License texts in LICENSES describe the treatment of original material. The applicable terms of other material remain separate. |
| [HL7 FHIR R4 4.0.1](https://hl7.org/fhir/R4/license.html) | The reader implements a limited subset of the published Observation and Bundle structures. Only original sample resources and code ship. No official validators, implementation guides, value sets or terminology tables are packaged. |
| [UCUM](https://ucum.org/license) | The reader recognizes the system URI and checks consistency with a supplied unit. No specification, conversion table or code library is included. No terminology version is assumed. |
| [MyChart](https://www.mychart.org/l/en-us/features/share/) | Link and independently written guidance only. No screens, logos, portal software or authentication code. Products and marks belong to their respective owners. |
| [Exchange and terminology directory](resources/INDEX.md) and [version and rights details](resources/index.json) | Links to HL7 C-CDA, V2, SMART and FHIR materials, UCUM, LOINC, ICD-10-CM, ICD-11, SNOMED CT and MedlinePlus. Original navigation guidance only. No terminology releases, official definitions, value sets, logos, crosswalks, validators or downloadable specifications. Obtain applicable permissions before any reuse. |
| [Portal navigation](docs/portals.md) and [individual sources](resources/portals.json) | Ten original instructions informed by public vendor, practice and US government pages. Product names identify interfaces. No official manuals, images, patient sessions, account information or endorsements. Screen labels can differ. |
| [Search groups](clinical/groups.md) | Original search labels and synonyms help browse reports. No external classification table or encoded diagnostic logic was imported. The references at the end provide optional background. |
| [Clinical background](clinical/kidney.md) | Linked public references inform an original search index. No copied clinical table, calculation engine, proprietary mappings, diagnostic thresholds or care recommendations. |
| Fictional gallery, when included | The gallery has its own source inventory, acknowledgments and license scope in `gallery/MANIFEST.sha256`, `gallery/THIRD_PARTY_NOTICES.md` and `gallery/LICENSE`. Its original case illustrations and fictional records use CC0-1.0. The gallery is distributed separately from the private viewer HTML. |
| [Python](https://docs.python.org/3/license.html) and [Node.js](https://github.com/nodejs/node/blob/main/LICENSE) | Build and tests use the installed runtimes and their standard libraries. No binaries, package tree, browser runtime or standard-library source is distributed. If bundling changes, review the exact release and all nested notices. |
| Browser APIs and GitHub Actions | Host facilities only. The workflow uses shell steps on the runner without imported actions or third-party release credentials. |

The offline guide, example, SVG plots, descriptive calculations, record protection interface, source validators and print template are original project work. No separately distributed runtime package is needed. The browser supplies [Web Crypto](https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API). The documentation links to outside pages under their own terms.

User imports may include identifiers and terminology supplied by other systems. Treat those as private source material. The project licenses do not authorize distribution of those imports or of derivative clinical exports.
