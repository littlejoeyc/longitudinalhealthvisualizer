# Crohn’s disease and the school lunch break

This fictional child wants to finish lunch with friends. The family keeps a week of pain counts before each clinic visit. Sometimes symptoms and lab results move together. At other visits they move in different directions. The example leaves the reasons open.

## Four places to explore

| Visit | What to compare |
| --- | --- |
| March 13, 2019 | The family logged one pain day in both January and March. Stool calprotectin rose from 187 to 462 µg/g. |
| September 21, 2022 | The clinic corrected hemoglobin from 12.7 to 11.7 g/dL. The November 16 sample really did measure 12.7 g/dL. Check the date and revision before counting a sample. |
| April 3, 2024 | Pain interrupted lunch during a week with five pain days. The stool result was 74 µg/g and C-reactive protein was 1.2 mg/L. The diary and tests answer different questions. |
| April 14–16, 2025 | A hospital stay for dehydration spans the emergency visit and the ward. Compare the potassium readings across the handoff. Use sodium to see how the starting value changes when you include emergency care. |

The hospital lab reports sodium of 131 mmol/L at 10:36, 133 at 13:42 and 135 at 21:08 on the transfer day. The next two mornings show 136 and 138. Intake separates emergency care from the ward at 11:46. The first C-reactive protein report names the admission and has no collection time, so its position relative to the transfer remains unknown.

Clinic lab and Hospital lab results form separate series. The clinic has 74 paired hemoglobin and C-reactive protein draws. A missing stool result on May 10, 2017 stays blank because the sample label was incomplete. The family log covers a week even when its end date matches a blood draw.

## How the example was made

[The case generator](../generator/gut.py) creates the calendar, story events, measurements and notes in memory. It starts on September 9, 2015. A sequence of 73 visits starts October 28 and advances eight weeks at a time. Each clinic visit has a call two days later. Nutrition and school contacts follow separate repeating schedules. The last call and medication review are dated November 13, 2026.

The writer chose the dates, story changes, values, correction, missing sample and transfer for these exercises. The generator uses no patient records, shifted timelines or external case tables. Test labels, units and medication names use ordinary clinical terminology. [The panel generator](../generator/panels.py) fills unspecified components using reproducible variation and derives related blood-count indices. Selected story values override its defaults. The regular calendar, symptom counts and simple growth increments are deliberate simplifications.

Ten medication reviews link to dated source notes. Four historical entries have no visit prompts. The other six include questions in both family and teen wording. Two of those six medicines are current, two are inactive and two need confirmation. The priorities arrange discussion topics. The example offers no treatment schedule, clinical thresholds or explanation for an individual result.

[The case checks](../tests/gut.py) verify source separation, paired draws, story links, medication evidence, and the transfer and correction examples. Run `python3 -B gallery/build.py --check gut` from the project root to check the in-memory course without writing practice tables.
