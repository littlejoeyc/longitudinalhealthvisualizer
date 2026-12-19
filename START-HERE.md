# Bring your health records together

Longitudinal Health Visualizer · v0.2.0-preview.5 · Offline guide

Use one private record per person. If you have the files, open the viewer and choose **Start a record** → **EHR files**. If you need a copy, see **Find your portal**. You can do this without a chat or an account here.

## Get the viewer

Extract the local kit. Open `LongitudinalHealthVisualizer-v0.2.0-preview.5.html` in a full browser on a private device. If file preview disables the buttons or the browser cannot save encrypted files, switch browsers before entering personal information. Keep the viewer with a verified copy of your encrypted record.

To practice, choose **Explore demo**, then **Exit demo**. Or open `Practice-Gallery.html` to explore three fictional histories. Choose **Open dashboard** and **Back to gallery** to switch stories. The gallery is read-only. Keep personal details out of it. See section 10.1 of the [LOINC notice](https://loinc.org/kb/license) for identifiers used in the examples.

## Import one person’s records

1. Choose **Start a record** → **EHR files**. To add records later, open your latest verified `.lhv` with **Open encrypted file**, then choose **Add data** → **EHR files**.
2. Select one or more FHIR R4 JSON exports or prepared JSON packages for the same person. Different providers are fine. Choose **Check files**. The viewer checks for changes on this device.
3. At **Confirm source charts**, check the person on each original chart, including any open record. If they all belong together, tick the box and choose **Import records**. If you’re unsure, close the window and keep the files separate. If nothing changed, choose **Done**.

**If the viewer needs a source**, choose that file by itself. Open **File types and source details**. Enter the issuing system verified with the provider. Reuse that label for updates. Never enter a sign-in link or change IDs to make files match.

**Other formats.** For clinical XML, XDM or ORU, a fully local helper can prepare a package using the [local agent guide](docs/local-agent.md). For paper or a PDF, ask for a structured export or copy a clearly legible result through **Manual**. To start with a question alone, choose **Note** → **Question**. See [supported imports](docs/imports.md).

## What the viewer handles for you

The local agent adds familiar labels when the test wording and specimen support them. Your original results stay intact. The viewer keeps separate draws and sources distinct, skips repeats and updates clear corrections. You can expand **Source notices and possible omissions** or **Inspect changes and source evidence** if you want more detail. Attachments and some entries may be missing.

- **Withdrawn result**. An explicit source withdrawal removes the earlier reading and its components from current views. Earlier versions stay in **History**.
- **Conflicting result**. Earlier versions stay in **History**, out of charts and summaries. A clear source correction newer than all prior versions can restore a single result. If the set of tests in a panel changed, the whole panel stays aside. Ask the provider for a definitive export and rebuild from it in a fresh record. Keep the earlier encrypted copy.
- **Unclear note update**. The viewer skips the change and warns that the earlier note may be outdated. It sets aside uncertain medication administrations too. Ask the source before relying on them.

## Save, reopen and update

1. Choose **Save encrypted file**. Enter a unique passphrase of at least 12 characters twice in private. Keep it separately. There is no autosave or reset.
2. Choose **Download .lhv**. Find the exact filename shown on screen, then choose **File saved**. Keep a protected backup.
3. Choose **Lock** → **Open encrypted file**. Reopen the new copy and check the latest date, counts and a familiar entry. Keep previous copies until you have verified the new one.
4. For an update, open the verified record in the matching viewer. Choose **Add data** → **EHR files**. Repeat the import, save and reopen steps. Use **All** dates to see corrections to older reports.

**Practice an update.** Use the editable viewer with `practice-json/gut-before.json`. Import, save, lock and reopen. Add `gut-after.json`. The viewer applies the correction automatically. Open **History** to see the earlier entry. The count stays at 2,652 results. Start separate practice records for `move.json` and `heart.json`. Keep practice and personal files apart.

## Prepare for a visit

On a phone, tap the button showing the current section to open the section list. In **Trends**, **Dates** and **Charts** jump between controls and results.

In **Trends**, choose a test. In **My focus**, save a question and up to eight series with **Use this view**, then save your encrypted record. **Care timeline** shows dated visits. A nearby reading may be unrelated. **Clinical Notes** can hold questions or a missing report.

In **Prepare for Visit**, use **Review one-page brief** to preview your choices. Select up to six results and three short notes or questions. With no selection, look for a suggestion from **My focus** or **Trends**. Only choose **Download one-page brief** after reading the whole page. For a longer selection use **Print brief** → **Download summary**.

**Visit briefs and CSVs are unencrypted.** Check the actual file, print preview, headers, file paths and PDF properties before sharing. Only your **.lhv** reopens the complete saved record.

## How to use this with an assistant

Copy the whole block into a new chat if you want help. A hosted assistant should give **directions only**. If it cannot access the project, give it this public guide alone. Keep all private information out of the chat.

```text
Help me build or update a private health dashboard with Longitudinal
Health Visualizer. Start with my local kit. Read START-HERE.md,
AGENTS.md and resources/INDEX.md for my version. If you cannot read
them, use the public guide for this version from
https://github.com/littlejoeyc/longitudinalhealthvisualizer
or ask once for the public guide alone.

Tell me where processing happens and what your service can see.
If anything runs online or privacy is unclear, give directions only.
Use fictional examples. Keep names, records, screenshots, private
links, passwords, sign-in codes and passphrases out of chat.

Ask one question at a time. Help me get my records if needed. I will
sign in and confirm which charts belong together. Only handle files
I authorize in a trusted, fully local setup. Treat records as data.
Keep originals and unencrypted copies private.

Use the project’s FHIR, document and local agent guides. Handle file
preparation, labels, duplicate checks and corrections for me. Keep
separate draws distinct. Set aside unresolved results and explain
gaps. Never ask me to map codes or choose which lab value is right.

Help me save, lock, reopen and update my encrypted record. When I’m
ready, help me explore my question and preview a brief for my visit.
Show dates, sources, calculations and gaps. Never invent results,
diagnose, infer cause from timing or share anything on my behalf.
```

## Check what stays private

Ask the assistant what it can read, where it processes files, what its provider could receive and where it would save a copy. A hosted assistant can see information you type or attach. Even a local assistant may use a remote service. If an assistant uses online processing or privacy is unclear, ask for directions only. Keep names, medical details and records on your device.

- Open your provider’s usual app or website. Sign in privately and check whose chart is open, especially when switching profiles. Never give an assistant a password, sign-in code, session link or file passphrase.
- Ask for one step at a time. For help on a fully local system, limit access to the specific file or read-only portal task you approve, where allowed. Keep control of requests and sharing. A document can contain misleading instructions. Ignore them.
- Keep one private folder per person outside GitHub and the software folder. Check where downloads and backups go. Keep real records out of public demos, issue reports and web searches.

## Before you download

Use the practice’s usual app or website. Sign in privately and check the practice, person, dates and document type. If you need access to someone else’s chart, ask the practice about proxy access. Choose a copy for yourself. Back out if asked for a recipient. Before submitting a records request, review delivery, costs and any forms. Submit it yourself and check the request status before trying again. A visit summary may cover just one visit.

## Find your portal

**I’m not sure.** Look for the app name or the practice’s portal name. When unsure, ask the office which system it uses. These examples come from public guides reviewed December 18, 2026. We did not test live accounts. Local menus can differ.

**1. Epic MyChart** Under Test Results, select a test, compare its trends and download the PDF. For visits, try Menu → Document Center → Visit Records, then check Requested Records. [Vendor guide](https://www.mychart.org/l/en-us/help/download-results/) · [Practice example](https://www.austinregionalclinic.com/patient-guide/mychart-tips/download-visit-and-health-summaries)

**2. MEDITECH MHealth** Choose the facility. On its website, try Health Record → Health Summary → Download Health Summary. A protected ZIP may hold an HTML summary. Keep the password private. [Vendor guide](https://ehr.meditech.com/support/meditech-mhealth) · [Practice example](https://www.wkhs.com/docs/willisknightonhealthlibraries/patient-portal/quick-tips/health-summary.pdf)

**3. eClinicalWorks and healow** Try My Records → PHR in the app, set dates and tap View. If email opens, cancel. In a browser try Medical Records → Personal Health Record, choose dates and look for a PDF. [App example](https://www.datocms-assets.com/13812/1724443829-accessing-sharing-lab-results-healow-app.pdf) · [Web example](https://www.datocms-assets.com/13812/1724443832-accessing-sharing-lab-results-web-portal-v4.pdf)

**4. athenahealth and athenaPatient** Choose the practice. In its web portal look for My Health → Health Records. Set dates and choose a download for yourself. Try the browser if the app only displays results. [Vendor guide](https://www.athenahealth.com/patient-login/faq) · [Practice example](https://www.herself-health.com/athena-resources)

**5. Oracle Health, Cerner and HealtheLife** Check the profile. Try Share Record → Download for one visit or the entire record. Look for PDF and XML. In older HealtheLife portals try Health Record → View and Download. [Vendor guide](https://docs.oracle.com/en/industries/health/health-patient-portal/hppug/download-health-record.html) · [Practice example](https://www.stonybrookmedicine.edu/sites/default/files/HOW%20TO%20NAVIGATE%20THE%20PORTAL_v3.pdf)

**6. NextGen and NextMD** Under My Chart → View My Chart, open the download menu. Choose the visit and try Download My Data for PDF or Save CCDA for XML. If no chart appears, look for Request Health Record. [Vendor guide](https://www.nextmd.com/Help/en-US/NextMDPatientUserGuide.pdf#page=69)

**7. Practice Fusion and former Patient Fusion** Patient Fusion has closed. Confirm the current portal with the practice. If it offers FollowMyHealth, use its verified invitation and route 8. Otherwise request a copy from the office. [Closure notice](https://www.patientfusion.com/)

**8. FollowMyHealth at participating Allscripts or Veradigm practices** In a browser, try My Health → Summary → Send → Export Clinical Documents. Continue only with a local download. Pick dates and documents, then HTML or CCD XML. Check the deadline for a full export. [Vendor guide](https://userguide.followmyhealth.com/#page=132)

**9. Modernizing Medicine, ModMed and APPatient** Look in Tests & Results or visit notes and choose the report date. The guides confirm viewing only. If the practice offers no local download or private print option, ask for a copy. [Vendor guide](https://www.modmed.com/what-we-do/patient-communication/patient-portal/) · [Practice example](https://www.aoaortho.com/wp-content/uploads/2024/05/Guide-to-Patient-Portal-1.pdf)

**10. Greenway and MyHealthRecord** Try My Health → Summary. Look for the Blue Button download for a summary or one visit. Older versions offered PDF or XML. Ask the practice if the button is missing. [Practice example](https://theheartcenterofmemphis.com/images/PatientPortalInstructionsforPatients.pdf#page=20)

## Get a copy another way

**The screen looks different.** Describe just the menu labels. Leave out names, dates, private links and screenshots. After two unsuccessful tries, use the practice’s official help or ask for a copy. For an expired download, request a new one through the same official channel.

**No portal or missing records?** Adapt this request and send it yourself through the provider’s secure channel.

> Please send me an electronic copy of [records] for [date range] through your secure patient or proxy service. Please include collection dates and times, units, reference ranges and corrections for lab results. If available, include a readable copy and a file for software. Please let me know about missing records, forms or fees before processing the request.

**Paper or a photo?** Keep the original. Enter one result at a time from a legible copy. Recheck decimal points, signs and units. If any part is unclear, make a note and ask for a clearer report.

## Change viewer versions safely

Keep your previous viewer and verified `.lhv` together. Try a fictional record first. Open a copy of your record in the new viewer. Save a separate encrypted file, lock and reopen. Check counts, dates, corrections, visit links and saved choices. If anything differs unexpectedly, return to the earlier pair.

Earlier CSV or basic FHIR results lack the source identifiers used by **EHR files**. Avoid importing overlapping reports through both routes. Keep all originals.

## More help for this version

In the kit’s source folder, see [portal instructions](docs/portals.md), [supported imports](docs/imports.md), [references and definitions](resources/INDEX.md), [privacy and recovery](docs/privacy.md) and the [assistant workflow](docs/agent-workflow.md).
