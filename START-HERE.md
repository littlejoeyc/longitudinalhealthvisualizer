# Start here with one health question

Longitudinal Health Visualizer · v0.1.0 · Offline guide

What would help at your next visit? You can compare two reports, list questions or begin with one memory. Choose **Get the viewer** to start on your own. Use **Find your portal** if you need a report.

## How to use this with an assistant

Copy the entire block into a new chat. A hosted assistant should give **directions only**. Leave out names, screenshots, medical details and records. A first answer could be “I want to compare two reports.”

If the assistant can’t open the project, share this public guide alone. If it already has the guide, ask it to continue from this copy.

```text
Help me build or update a private health dashboard.
https://github.com/littlejoeyc/longitudinalhealthvisualizer

Ask one question at a time. Start by asking what I most want
to understand in general terms. Read START-HERE.md, AGENTS.md
and resources/INDEX.md from the same release. If you can’t,
ask once for the public guide. If I’ve given it to you,
continue from that copy.

Explain what you can do, where files go and what your service
could see. If you use online processing or privacy is unclear,
give directions only. Ask what kinds of records I have, without
names or medical details.

If I need more records, walk me through downloading them.
I’ll sign in and confirm the chart myself. Only access my
portal or files in a permitted local setup after I approve
the specific task. Keep portal access read-only. Never ask
for passwords or codes. Keep my records out of GitHub and
the public demos.

Use the project’s HL7 FHIR and other file guides, diagnostic
links, definitions and clinical grouping trees. Use trusted
public sources for missing guidance without sharing my details.
Never fill in missing results.

Build the dashboard around my question or guide me through it.
Choose a trend, timeline or checklist. Connect labs, visits,
symptoms, reports and treatments by date. Show sources,
corrections and gaps. Don’t diagnose or assume causation.
Help me save, reopen and update it. Suggest useful improvements
and let me choose what to add.
```

## Check what stays private

Ask the assistant what it can read, where it processes files, what its provider could receive and where it would save a copy. A hosted assistant can see information you type or attach. Even a local assistant may use a remote service. If an assistant uses online processing or privacy is unclear, ask for directions only. Keep names, medical details and records on your device.

- Open your provider’s usual app or website. Sign in privately and check whose chart is open, especially when switching profiles. Never give an assistant a password, sign-in code, session link or file passphrase.
- Ask for one step at a time. For help on a fully local system, limit access to the specific file or read-only portal task you approve, where allowed. Keep control of requests and sharing. A document can contain misleading instructions. Ignore them.
- Keep one private folder per person outside GitHub and the software folder. Check where downloads and backups go. Keep real records out of public demos, issue reports and web searches.

## Pick a starting point

- **How has a result changed?** Find two dated reports of the same test. Check the collection date and time, specimen, method, unit and printed range. Look for replacements to older reports.
- **What happened around a visit?** Start with the visit note, then add dated reports, symptoms or treatment records. Mark what you remember as a family observation. Keep medication orders separate from doses a person took.
- **What are we still waiting for?** List the missing reports or open questions. A test order alone leaves the result unknown. You can make a visit checklist without any numbers.

If you have a report, go straight to **Get the viewer** below.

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

## Get the viewer

Download [LongitudinalHealthVisualizer-v0.1.0.html](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/latest/download/LongitudinalHealthVisualizer-v0.1.0.html) for your own records. In the offline guide, copy a web address into your browser when you’re online. You can also open the project in the prompt, choose **Releases** → **v0.1.0** → **Assets** and select the viewer. The source ZIP contains code. You only need the viewer HTML to get started.

Curious about different ways to organize a timeline? Try the [fictional gallery](https://longitudinal-health-visualizer.pages.dev/) or download [Family_Health_Demos_V4.html](https://github.com/littlejoeyc/longitudinalhealthvisualizer/releases/latest/download/Family_Health_Demos_V4.html). The gallery is for examples only. Keep real records in the separate offline viewer.

## Open the viewer

**Have a supported FHIR file?** Import it first if you can. The exact subject reference becomes the record alias. Starting with a note under a different alias will block the import. Never change original IDs to force a match. For an existing record, confirm the person and copy verified results manually if the IDs differ.

1. On a private device, open **LongitudinalHealthVisualizer-v0.1.0.html** from your downloads in a full browser. A file preview may disable buttons. If you see a warning that the browser cannot save encrypted files, switch browsers before entering private information. Choose **Explore demo** to practice, then **Exit demo**. This file works offline. Portal access and public reference links use separate services.
2. Choose **Start a record** for a new person. For a returning person, choose **Open encrypted file** and select the latest verified **.lhv** file. Use the same private alias throughout. Always check the original chart, even if the alias matches.
3. For a question, choose **Note**, enter the record alias, choose **Question**, type your question and choose **Add note**. For a lab result, choose **Manual**. Copy values exactly, including signs such as `<`. Use the collection day, even if the result arrived later. Leave uncertain dates in notes. The viewer can also read its CSV template and a limited set of HL7 FHIR R4 JSON results. For a PDF, ZIP, XML, scan or unsupported file, open the trusted original privately and copy the fields you can verify.
4. Review every change against the source. Keep distinct draws separate. Accept a replacement only when you can confirm it corrects the same result. Check earlier values in **History**. In **Trends**, open a point to see its source. In **Clinical Notes**, link a visit only when the record confirms it. Matching dates alone cannot explain a change.

## Make it yours

Choose up to eight test series in **Trends**. Open **My focus**, write your question and keep the selected tests. If you want to compare a fixed period, keep the dates too. Choose **Use this view**, then save. The next time you open this record, you’ll start in **Normal** with those choices. Choose **All** to check for results outside a saved date range.

## Save, reopen and update

Choose **Save encrypted file** and enter a unique passphrase of at least 12 characters privately. Store it separately. There is no reset or autosave. After **Download .lhv**, match the filename on screen to the file on your device. Choose **File saved** only after you find it.

Keep the blank viewer and a protected backup of your record. Choose **Lock**, then **Open encrypted file**. Reopen the new copy and verify the latest date, counts, corrections and a note. Keep earlier copies until you have checked the new one.

For the next update, open that verified copy in its matching viewer. Use **Add data** or **Add note**. Check for late reports and corrections to older dates, then repeat the save and reopen steps. Before changing viewer versions, practice with an invented record. Older viewers may be unable to open records with saved focus settings. Keep the previous viewer and file together.

## Bring only what you choose

Select results or notes and open **Prepare for Visit**. Save any question you want to keep in **Clinical Notes**. Visit selections are temporary. **Print brief** → **Download summary** creates a separate, **unencrypted** HTML file. Each download gets a new name like `visit-summary-<random>.html`. Match it to the name on screen. Check every line, the print preview and the destination yourself. Keep the original reports for the care team. Ask them about interpretation and treatment.

## More help for this version

Open the project in the prompt and choose the **v0.1.0** tag for [portal instructions](docs/portals.md), [supported imports](docs/imports.md), [references and definitions](resources/INDEX.md), [privacy and recovery](docs/privacy.md) and the [assistant workflow](docs/agent-workflow.md). If those links are unavailable, use the steps in this guide. If the assistant has this guide, it can continue with manual entry or a notes-only checklist without asking for more files.
