# Origins and reference sources

The original gallery artwork and selected measurements in the six anchor tables come from the earlier fictional family examples. The gallery uses a snapshot of the independently authored Longitudinal Health Visualizer modules in the [v0.1.0 source tree](https://github.com/littlejoeyc/longitudinalhealthvisualizer/tree/v0.1.0/gallery/shared). [License scope](LICENSE) and the [0BSD](LICENSES/0BSD.txt) and [CC0-1.0](LICENSES/CC0-1.0.txt) texts accompany this copy. No personal history, private dashboard, proprietary clinical mappings, third-party component library, remote font, external chart code, analytic service or portal connection is required.

The [Crohn’s disease](docs/gut.md), [cerebral palsy](docs/move.md) and [repaired tetralogy of Fallot](docs/heart.md) guides give background sources and explain choices. The [earlier reading list](docs/earlier-sources.md) documents the original examples. Original plots, synthetic values and narrative are authored for the examples. No clinical table, article text, patient file, source image or official terminology database is bundled. Sources, product names and standards retain their own terms. No endorsement is implied.

The following links provide background for the synthetic panel code. They do not prescribe the invented values or intervals.

- MedlinePlus describes [comprehensive](https://medlineplus.gov/lab-tests/comprehensive-metabolic-panel-cmp/) and [basic](https://medlineplus.gov/lab-tests/basic-metabolic-panel-bmp/) panels.
- University of Iowa references illustrate [age variation](https://www.healthcare.uiowa.edu/path_handbook/appendix/heme/pediatric_normals.html) and [INR](https://www.healthcare.uiowa.edu/path_handbook/Appendix/Heme/INR.html).
- NCBI Bookshelf covers [red cell indices](https://www.ncbi.nlm.nih.gov/books/NBK260/) and [serum total carbon dioxide](https://www.ncbi.nlm.nih.gov/books/NBK308/). A [blood gas methods article](https://pmc.ncbi.nlm.nih.gov/articles/PMC9596322/) gives context for calculated bicarbonate.

Python and Node.js standard libraries are used only in local generation and verification. The browser provides native graphics and optional clipboard support. The source snapshot contains the original viewer modules so maintainers can reproduce the display. The compiler selects a read-only subset. Its packaged site does not import personal files, read patient accounts or call an assistant. A user who opens an external reading link separately contacts its publisher.

## Optional hosting

Cloudflare Pages is a separate hosting service. Its [service terms](https://www.cloudflare.com/terms/) and [privacy policy](https://www.cloudflare.com/privacypolicy/) apply separately from the project licenses. Cloudflare may process request metadata such as IP addresses and routing information when visitors open the hosted gallery. The offline HTML runs without the hosting service.

The upload contains only the fictional `index.html` and the `_headers` rules. Keep [Web Analytics](https://developers.cloudflare.com/pages/how-to/web-analytics/), script injection and content rewriting disabled so the served HTML matches the reviewed file. The gallery bundles no Cloudflare client library.
