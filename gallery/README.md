# Fictional practice cases

[Explore three cases](https://longitudinal-health-visualizer.pages.dev/) or open Practice-Gallery.html from a matching kit. Use Back to gallery to change cases. Keep private records out of these examples.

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
| Crohn’s disease | 2,567 | 70 | 130 | 3 | 85 | 12 |
| Spastic cerebral palsy | 2,195 | 79 | 146 | 2 | 87 | 13 |
| Repaired tetralogy of Fallot | 2,130 | 48 | 123 | 6 | 95 | 9 |

Each current reported numeric component counts once, including calculated indices. Panels from the same sample contain multiple components. Counts exclude 463 non-lab measurements, three missing results and a superseded value. A reported time is not a count of needles or specimens. The laboratory totals for the second and third examples include 1,958 components during newborn intensive care and 1,591 across two early cardiac admissions, respectively. Their quieter years have much less testing. The first example includes extended treatment monitoring.

Visits include documented therapy, school, remote and hospital encounters. A multiday admission counts once. An emergency assessment and admission may belong to the same illness. The acute count is a subset of encounters, not a count of separate complications. Additional notes and medication reviews are counted separately from the encounter narrative. Follow-up notes may carry a later date than the encounter they discuss.

The code generates internally related values. For example, red cell indices share inputs. A numerical correlation can be built into the examples. Neither the size of a dataset nor a sequence of events establishes a cause. Assignment of labels, medication status and clinical decisions belongs to these stories alone. No clinician has validated these records.

## Build and verify the fictional inputs

The original Crohn’s tables contain 129 encounters, including two urgent or unplanned encounters. The dashboard adds a separate emergency assessment before the May 15 admission. The table above counts the prepared dashboard.

From the repository root run `python3 -B gallery/build.py` to regenerate the fixture tables and exercise the current viewer schema. Run `python3 -B gallery/pack.py --verify` to check the closed inventory. A maintainer can refresh reviewed fixture hashes with `python3 -B gallery/pack.py --refresh`. Check every changed file before accepting its hash.

## Publish only the reviewed gallery

Use [the single production recipe](../CONTRIBUTING.md#check-the-public-gallery). Only scripts/pages.py can stage the public site. Never upload this directory or the editable viewer. The earlier V4 renderer and host command remain in the archived revision. See [hosting terms](THIRD_PARTY_NOTICES.md#optional-hosting).
