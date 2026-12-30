# Fictional practice histories

Open `Practice-Gallery.html` from the matching kit to try these examples. Choose **Back to gallery** to switch stories. The gallery cannot open personal records. For your own data, use the [blank viewer](../offline/LongitudinalHealthVisualizer-v1.0.0-rc.4.html) and [guide](../START-HERE.md).

## Three things to try

| Story | Start here | Look for |
| --- | --- | --- |
| [Crohn’s disease](docs/gut.md) | Compare the lunch diary with lab trends. | A missing stool report, a corrected blood count and a separate draw with the same number as the earlier version. |
| [Spastic cerebral palsy](docs/move.md) | Follow the trip from the cafeteria to the school radio studio. | A short test with hands-on assistance has its own series. Wheelchair trips have no walking count. |
| [Repaired tetralogy of Fallot](docs/heart.md) | Follow a student's goal of running the last leg of a relay. | Compare scans and exercise reports within each center. Check the timing of a valve procedure and a separate admission for pneumonia. |

In **Care timeline**, open a highlighted visit. Use **Compare dates** to inspect nearby measurements and visit links. In **Trends**, choose tests to see how they change. Use **Fit to data** for the selected tests or **All** for the full course.

## What the viewer counts

| Example | Lab components | Lab days | Encounters | Current observations | Medication reviews |
| --- | ---: | ---: | ---: | ---: | ---: |
| Crohn’s disease | 2,857 | 77 | 201 | 3,080 | 10 |
| Spastic cerebral palsy | 2,071 | 79 | 109 | 2,129 | 10 |
| Repaired tetralogy of Fallot | 2,171 | 63 | 120 | 2,341 | 10 |
| **Total** | **7,099** | **219** | **430** | **7,550** | **30** |

Counts use the corrected versions. A panel can produce many lab components from one sample. Current observations include other measurements and three missing entries. Lab days are summed across the three cases. The generator creates 429 encounters. The practice importer separates an emergency assessment from the inpatient stay, giving 430 in the viewer.

## How we made the examples

The second set of practice histories replaces all three earlier stories. We wrote new schedules, notes, values and event links for the examples. Each generator creates its history from code. No earlier CSVs, personal records, shifted patient timelines, online services or model training are inputs. The illustrations are local drawings. The [background reading](docs/earlier-sources.md) is separate from the sample records.

- [Course](generator/course.py) creates encounters, source notes, reviews and measurements. The [digestive](generator/gut.py), [mobility](generator/move.py) and [cardiac](generator/heart.py) scripts specify dates, events and selected values.
- [Panels](generator/panels.py) fills in components using fixed defaults and deterministic variation keyed by case, date, time, source, profile and component. Related measurements can share calculated inputs. Apparent correlations can reflect how we generated the data.
- [Preparation](../scripts/prepare.py) creates local practice packages from the generated tables. It adds the emergency handoff, [correction exercise](../docs/gut-case.md) and [selected report fields](../docs/fictional-reports.md). It checks medication evidence against dates and revisions.
- The builder checks each table against fresh output before embedding the prepared records in the viewer and the read-only gallery. The new practice aliases and issuing systems end in `-v2`. Start a new practice record when switching generations. Keep older practice dashboards separate.

The values, report limits and care decisions illustrate software behavior. These fictional courses have no clinical validation and cannot establish treatment effects.

## Reproduce the examples

From a clean source checkout with Python 3.13 and Node.js 24 LTS, run the following commands at the repository root. These steps need only the standard libraries. Use a new output directory outside the checkout.

```sh
python3 -B gallery/build.py --reproduce
python3 -B gallery/pack.py --verify
python3 -B scripts/build.py ../practice-build
```

The first command generates all three cases in memory, runs the case and viewer checks and compares the 12 CSVs and coverage summary byte for byte. The second verifies the gallery manifest. The last creates the viewer, guide, read-only gallery and checksums. Open the new `Practice-Gallery.html` locally.

To regenerate the tables after editing a case, run `python3 -B gallery/build.py` without arguments. It creates `gallery/data/` if absent. Review the code, outputs and counts before using `python3 -B gallery/pack.py --refresh`. Repeat both checks above. Follow the [contributor instructions](../CONTRIBUTING.md) for the starter files, test suite and site review. A matching checksum alone cannot establish the origin of the data.

The [site staging instructions](../CONTRIBUTING.md#check-the-public-gallery) cover the two allowed site files. Keep the editable viewer, source folder and kit off the practice site.
