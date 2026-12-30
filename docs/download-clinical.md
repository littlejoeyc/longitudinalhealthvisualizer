# Download the clinical reference inputs

[Rebuild guide](rebuild-enrichment.md) · [File sizes and SHA-256 values](../resources/enrichment-inputs.json) · [Third-party notices](../THIRD_PARTY_NOTICES.md)

These 12 sources supply **17 files** for the December 2026 reference snapshot. Together the raw inputs take 1,713,997,776 bytes. Reserve additional space for the other dictionaries, build output and working files.

Create a directory named `refs` inside the external input root. Save each linked response body under the exact relative path shown. Keep ZIP and TGZ archives intact. Disable automatic archive expansion and preserve capitalization, line endings, encoding, headers and byte order marks. For HTML and text, use a direct HTTP download to avoid browser modifications. For example, with a POSIX shell in the external input root, this downloads the pinned UCUM XML.

```sh
mkdir -p refs
curl --fail --location --output refs/ucum.xml \
  'https://raw.githubusercontent.com/ucum-org/ucum/9ac2633c10bf14b19b666d6e53c9bfb9d195575d/ucum-essence.xml'
```

Some publishers replace files at the same URL. CMS pages, the CDC flat files and openFDA feeds are especially sensitive to this. Compare the staged bytes with the manifest before running the builders. When the download changes, recover the exact archived edition or treat the replacement as a new version requiring review. The links alone cannot guarantee recovery of an older snapshot.

## Providers and places of service

| Save as | Download | What to check |
| --- | --- | --- |
| `refs/npi.zip` | [CMS NPPES monthly V2, December 14, 2026](https://download.cms.gov/nppes/NPPES_Data_Dissemination_December_2026_V2.zip) | Select the full monthly dissemination archive on the [NPI files page](https://download.cms.gov/nppes/NPI_Files.html). It includes `npidata_pfile_20050523-20261213.csv`. The weekly update and deactivation files alone cannot reproduce it. |
| `refs/pos` | [CMS Place of Service Code Set](https://www.cms.gov/medicare/coding-billing/place-of-service-codes/code-sets) | Preserve the HTML response with no filename extension. This snapshot was retrieved December 19, 2026 and the page showed a February 17, 2026 modification date. The parser expects 52 code rows. |

[The provider builder](../scripts/provider_index.py) reads the main NPPES CSV directly. It keeps identifier links, reported taxonomy assignments and primary flags, dates and selected organizational information. The raw archive also contains contact information. Keep it outside the repository. The separate [NUCC taxonomy](https://www.nucc.org/index.php/code-sets-mainmenu-41/provider-taxonomy-mainmenu-40/csv-mainmenu-57) label download is excluded. Check NUCC terms before commercial use of its code set.

## Devices and product classifications

| Save as | Download | What to check |
| --- | --- | --- |
| `refs/udi.zip` | [FDA GUDID full XML release, December 1, 2026](https://accessgudid.nlm.nih.gov/release_files/download/gudid_full_release_20261201.zip) | On [NLM AccessGUDID](https://accessgudid.nlm.nih.gov/download), choose the full XML ZIP. The pinned release contains 212 XML parts. Repacking or reordering them can change the result. |
| `refs/fda.zip` | [openFDA device classification](https://download.open.fda.gov/device/classification/device-classification-0001-of-0001.json.zip) | This [classification feed](https://open.fda.gov/apis/device/classification/) contains one JSON file. The pinned metadata date is December 16, 2026 and the file has 7,108 product classifications. |

[The device builder](../scripts/device_index.py) reads primary device identifiers, issuers, labeling fields and product codes. It excludes GMDN terms. The classification feed uses product codes to supply context. Retain the [openFDA terms](https://open.fda.gov/terms/) and [license](https://open.fda.gov/license/). Manufacturer and brand names belong to their owners.

## Immunizations and social screening

For the [CDC Immunization Information Systems code sets](https://www2a.cdc.gov/vaccines/iis/iisstandards/vaccines.asp?rpt=cvx), choose **Flat File**. The December 19, 2026 snapshot used six pipe-delimited files. Save all six without their original `.txt` extensions. The table gives the expected number of data rows after parsing.

| Save as | CDC download | Rows |
| --- | --- | ---: |
| `refs/cvx` | [CVX vaccine codes](https://www2a.cdc.gov/vaccines/iis/iisstandards/downloads/cvx.txt) | 290 |
| `refs/mvx` | [MVX manufacturer codes](https://www2a.cdc.gov/vaccines/iis/iisstandards/downloads/mvx.txt) | 89 |
| `refs/VG` | [Vaccine groups](https://www2a.cdc.gov/vaccines/iis/iisstandards/downloads/VG.txt) | 258 |
| `refs/TRADENAME` | [Product names mapped to CVX and MVX](https://www2a.cdc.gov/vaccines/iis/iisstandards/downloads/TRADENAME.txt) | 225 |
| `refs/cvx_vis` | [CVX to vaccine information statement links](https://www2a.cdc.gov/vaccines/iis/iisstandards/downloads/cvx_vis.txt) | 548 |
| `refs/get_all_ndc_display2` | [NDC unit-of-sale and unit-of-use links](https://www2a.cdc.gov/vaccines/iis/iisstandards/downloads/NDC/get_all_ndc_display2.txt) | 618 |

Keep the header in the last file. The build skips it and selects only unit-of-sale NDC11, unit-of-use NDC11 and CVX code. The filename ending in `2` is significant. Only the selected relationships enter the dictionary. The source file also includes CPT fields, which are excluded from the output.

Save the [HL7 Gravity Project SDOH Clinical Care package](https://packages.fhir.org/hl7.fhir.us.sdoh-clinicalcare/3.0.0) as `refs/sdoh.tgz`. HL7 International publishes [version 3.0.0](https://hl7.org/fhir/us/sdoh-clinicalcare/3.0.0/en/) under CC0-1.0. The builder reads 24 category entries from `package/ValueSet-SDOHCC-ValueSetSDOHCategory.json`. The separate screening and nutrition grouping also requires the pinned `labs/Loinc.csv` under the same input root.

## Procedures and service categories

| Save as | Download | Contents used by the builder |
| --- | --- | --- |
| `refs/pcs.zip` | [CMS FY 2027 ICD-10-PCS tables and index](https://www.cms.gov/files/zip/2027-icd-10-pcs-code-tables-index.zip) | The October 2026 base release contains `icd10pcs_tables_2027.xml`. Select the tables and index archive on the [CMS editions page](https://www.cms.gov/medicare/coding-billing/icd-10-codes). The April update and code-list archive differ. |
| `refs/ccsr.zip` | [AHRQ HCUP CCSR for ICD-10-PCS v2027.1](https://hcup-us.ahrq.gov/toolssoftware/ccsr/PRCCSR_v2027-1.zip) | The [procedure grouping tool](https://hcup-us.ahrq.gov/toolssoftware/ccsr/prccsr.jsp) includes `PRCCSR_v2027-1.csv`. |
| `refs/pcl.zip` | [AHRQ HCUP Procedure Classes Refined v2027.1](https://hcup-us.ahrq.gov/toolssoftware/procedureicd10/PClassR_v2027-1.zip) | The [class mapping tool](https://hcup-us.ahrq.gov/toolssoftware/procedureicd10/procedure_icd10.jsp) includes `PClassR_v2027-1.csv`. |
| `refs/hc.zip` | [CMS October 2026 Alpha-Numeric HCPCS](https://www.cms.gov/files/zip/october-2026-alpha-numeric-hcpcs-file.zip) | Choose the [quarterly archive](https://www.cms.gov/medicare/coding-billing/healthcare-common-procedure-system/quarterly-update) with `HCPC2026_OCT_ANWEB_09232026.txt`. The fixed-width text is required. |
| `refs/rbcs.csv` | [CMS Restructured BETOS Classification System RY 2026](https://data.cms.gov/sites/default/files/2026-09/c35bb6b7-501d-4c27-ae29-514386dc8919/RBCS_Taxonomy_Final_RY26_20260731.csv) | Save the original `RBCS_Taxonomy_Final_RY26_20260731.csv` with its header and encoding. If the link moves, look for this filename in the [CMS catalog](https://data.cms.gov/provider-summary-by-type-of-service/provider-service-classifications/restructured-betos-classification-system). |

The builder expands the FY 2027 tables into 79,256 codes and adds historical procedure entries from the AHRQ mappings. The resulting index has 82,510 procedure entries. It keeps 8,770 HCPCS Level II codes with a letter prefix other than D followed by four digits, plus the matching latest RBCS assignments. It excludes CPT and dental codebooks.

## Units of measure

Save [UCUM essence XML 2.3, December 8, 2026](https://raw.githubusercontent.com/ucum-org/ucum/9ac2633c10bf14b19b666d6e53c9bfb9d195575d/ucum-essence.xml) as `refs/ucum.xml`. This 84,949-byte source at the pinned commit matches the original input. The builder compresses the entire file unchanged. The Unified Code for Units of Measure is copyright © Regenstrief Institute, Inc. Keep the [copyright notice, license and disclaimer of warranties](https://ucum.org/license) with copies.

## Build order

Run the [rebuild workflow](rebuild-enrichment.md) after staging every source group. Generate the provider and device blocks from the two full ZIPs on every fresh build. The `provider` and `devices` files are intermediate products tied to the current compiler’s filtering and compression rules. Reusing old copies can silently change the final bytes. The [clinical builder](../scripts/clinical_index.py) reads these blocks, the remaining reference files, the genetics directory and the laboratory input to produce `resources/clinical.json`.
