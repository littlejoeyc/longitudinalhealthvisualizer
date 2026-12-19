# Family health examples · V4

Ask your AI to use the [open-source project](https://github.com/littlejoeyc/longitudinalhealthvisualizer) to make one downloadable, password-protected HTML dashboard per person. Explore the [fictional gallery](https://longitudinal-health-visualizer.pages.dev/) first. This folder also contains the older standalone demonstration, **dist/Family_Health_Demos_V4.html**. The gallery is the starting point. Choose any of the three families. Nothing needs to be installed to explore the examples. Use **Gallery** to switch cases and clear your selections.

The stories are fictional. Each shows a family with a long, unusually involved care history. A useful dashboard can start with one report or a single question. No particular test count, course of illness, treatment choice or outcome is implied.

## Three places to start

| Example | Start in Care timeline | Check the source |
| --- | --- | --- |
| [Crohn’s disease](docs/gut.md) | Compare the July and October 2023 pain logs and stool results. Open the dehydration episode and look at its follow-up. | One stool report is missing. A corrected hemoglobin value replaces an earlier version. The later draw is a separate measurement. |
| [Spastic cerebral palsy](docs/move.md) | See what the child needed to get to class. Compare the school route with the therapy test, then explore recovery after surgery. | Trips using a wheelchair are not zero-break walks. The test with hands-on help stays separate. Most labs predate the diagnosis. |
| [Repaired tetralogy of Fallot](docs/heart.md) | Compare imaging and exercise at the same center. Open the return to hospital after surgery and see what the team checked. | A scan and a child’s experience can change differently. The rhythm report remains unverified. |

Choose a highlighted visit or search by year, type, topic or test. **Care & follow-up** contains the dated decisions. **Results** shows the linked measurements. **Compare dates** places nearby observations alongside them and identifies confirmed links. In **Trends**, select tests or groups. Advanced mode opens event markers and synchronized date controls. Source detail, Clinical Notes, Medications, History and the visit brief all use the same case.

The chart may begin with a test whose first measurement occurs years after birth. Use **Fit to data** to see its actual reporting period. Use **All** to restore the full history. A marker on an old test can be its last reported flag even if years have passed. Flags describe the reports. They cannot establish urgency.

## Reading the numbers

| Example | Numeric lab components | Lab days | Encounters | Urgent or unplanned encounters | Other notes | Medication reviews |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Crohn’s disease | 2,567 | 70 | 129 | 2 | 85 | 12 |
| Spastic cerebral palsy | 2,195 | 79 | 146 | 2 | 87 | 13 |
| Repaired tetralogy of Fallot | 2,130 | 48 | 123 | 6 | 95 | 9 |

Each current reported numeric component counts once, including calculated indices. Panels from the same sample contain multiple components. Counts exclude 463 non-lab measurements, three missing results and a superseded value. A reported time is not a count of needles or specimens. The laboratory totals for the second and third examples include 1,958 components during newborn intensive care and 1,591 across two early cardiac admissions, respectively. Their quieter years have much less testing. The first example includes extended treatment monitoring.

Visits include documented therapy, school, remote and hospital encounters. A multiday admission counts once. An emergency assessment and admission may belong to the same illness. The acute count is a subset of encounters, not a count of separate complications. Additional notes and medication reviews are counted separately from the encounter narrative. Follow-up notes may carry a later date than the encounter they discuss.

The code generates internally related values. For example, red cell indices share inputs. A numerical correlation can be built into the examples. Neither the size of a dataset nor a sequence of events establishes a cause. Assignment of labels, medication status and clinical decisions belongs to these stories alone. No clinician has validated these records.

## Files and privacy

The hosted and offline galleries display fictional records only. Opening the hosted site sends ordinary connection details to the hosting service. Keep real data out of its search fields, GitHub, public examples and issue reports. The prompt is copied only if you choose it. The assistant is a separate service. Use a hosted assistant for directions only. A downloaded visit brief or results CSV is unencrypted and contains fictional material only. The CSV button exports all tests in the date window, independently of search and test filters.

- **data/** contains current results, encounters, notes including medication review fields, and prior results for each case. The two empty history files have headers. The link from a result to an encounter is the exact identifier in the _visit field. The _lab field distinguishes laboratory components from other measurements. Missing components remain identifiable.
- **anchors/** contains the shorter fictional source tables for the three stories. These are regression fixtures. Do not append them to the new data tables.
- **shared/** holds an offline viewer source snapshot. The compiler uses a read-only subset. **src/** holds the gallery, care timeline and illustrations. The private viewer and the gallery use the same timeline and chart modules.
- **generator/** contains the three scenarios and panel builder. Changes to a file in data/ alone will be overwritten on rebuild. **docs/** documents the principles, sources and limitations. See [notices](THIRD_PARTY_NOTICES.md) and [licensing](LICENSE).

## Reproduce the result

Use a clean copy, Python 3.9 or newer and Node.js 20 or newer. Only standard libraries are required. The build regenerates the data and HTML in this source tree. Run these commands from the extracted directory, with assertions enabled.

```sh
python3 -B build.py --check
python3 -B build.py
python3 -B pack.py --verify
```

To refresh the checksums and create a new source archive after a reviewed change, run `python3 -B pack.py --package ../../Family_Health_Demos_V4_Source.zip` from the repository’s gallery directory. Choose an unused path outside the source tree. Run the verification again.

The checks cover age-profile and panel consistency, chart series, links to encounters, every observation against the viewer schema, correction history, status, prompts and source attribution. **tests/browser.js** is a supplementary browser-runner script for an isolated fictional page, with its findings in window.results. It does not run as part of the viewer. Recheck actual devices before promising support.

## Prepare the public gallery

After the checks above, run these commands from the repository’s `gallery/` directory. Use a fresh output folder outside the repository. Both steps run locally.

```sh
python3 -B host.py ../../gallery-output
python3 -B host.py --check ../../gallery-output
```

The folder must contain exactly two files. `index.html` is the verified fictional gallery. Cloudflare Pages reads [`_headers`](https://developers.cloudflare.com/pages/configuration/headers/) to set response headers. The check compares both files with a fresh build and rejects extra files.

With explicit authorization, use [Cloudflare Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) to upload only that checked folder. Keep the source archive, offline record viewer and personal files out of the upload. Leave Web Analytics, script injection and HTML rewriting disabled. After deployment, compare the served HTML with `index.html`, verify the response headers and try each story. See [hosting terms and privacy](THIRD_PARTY_NOTICES.md#optional-hosting).
