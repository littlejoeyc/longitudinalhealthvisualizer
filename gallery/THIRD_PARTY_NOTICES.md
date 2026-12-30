# Origins and reference sources

The three fictional cases in this edition are original, procedural examples. The [reproduction guide](README.md#reproduce-the-examples) lists their inputs and verification steps. The source includes no earlier case tables. The illustrations are original vector drawings made for these stories. See [license scope](LICENSE), [0BSD](LICENSES/0BSD.txt) and [CC0-1.0](LICENSES/CC0-1.0.txt).

The [digestive](docs/gut.md), [mobility](docs/move.md) and [heart](docs/heart.md) guides explain the scenarios. The [reading list](docs/earlier-sources.md) provides background. It supplies no observations, patient charts or quotations to the generator. Sources and product names retain their own terms. No endorsement is implied.

The following links provide background for the synthetic panel code. They do not prescribe the invented values or intervals.

- MedlinePlus describes [comprehensive](https://medlineplus.gov/lab-tests/comprehensive-metabolic-panel-cmp/) and [basic](https://medlineplus.gov/lab-tests/basic-metabolic-panel-bmp/) panels.
- University of Iowa references illustrate [age variation](https://www.healthcare.uiowa.edu/path_handbook/appendix/heme/pediatric_normals.html) and [INR](https://www.healthcare.uiowa.edu/path_handbook/Appendix/Heme/INR.html).
- NCBI Bookshelf covers [red cell indices](https://www.ncbi.nlm.nih.gov/books/NBK260/) and [serum total carbon dioxide](https://www.ncbi.nlm.nih.gov/books/NBK308/). A [blood gas methods article](https://pmc.ncbi.nlm.nih.gov/articles/PMC9596322/) gives context for calculated bicarbonate.

Python and Node.js standard libraries are used only in local generation and verification. The browser provides native graphics and optional clipboard support. The current build runs in a dedicated read-only mode. Its packaged site does not import personal files, read patient accounts or call an assistant. A user who opens an external reading link separately contacts its publisher.

## LOINC

This material contains content from LOINC. Copyright © Regenstrief Institute, Inc. and the Logical Observation Identifiers Names and Codes (LOINC) Committee. Regenstrief Institute, Inc. owns the U.S. registered trademark LOINC®. The LOINC license makes this material available free of charge. [LOINC copyright notice and license, section 10.1](https://loinc.org/kb/license#:~:text=This%20material%20contains%20content%20from%20LOINC)

The hosted gallery and the offline examples share a terms panel. Selected fictional results use LOINC identifiers. The main kit’s THIRD_PARTY_NOTICES.md lists those identifiers with their corresponding names. The project’s CC0 and 0BSD terms cover its original work only. Retain the notice on each download page and in the terms of any hosted copy.

## Optional hosting

Cloudflare Pages is a separate hosting service. Its [service terms](https://www.cloudflare.com/terms/) and [privacy policy](https://www.cloudflare.com/privacypolicy/) apply separately from the project licenses. Cloudflare may process request metadata such as IP addresses and routing information when visitors open the hosted gallery. The offline HTML runs without the hosting service.

The upload contains only the fictional `index.html` and the `_headers` rules. Keep [Web Analytics](https://developers.cloudflare.com/pages/how-to/web-analytics/), script injection and content rewriting disabled so the served HTML matches the reviewed file. The gallery bundles no Cloudflare client library.
