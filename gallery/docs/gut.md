# Crohn’s disease | How do my symptoms compare with my test results?

This fictional history follows a child from an evaluation for cramps in February 2016 through a visit at age 17 in April 2026. All people, reports, intervals and treatment decisions are invented. The example shows one possible course. It cannot predict how a child will do or establish which treatment caused a change.

## Start with the October 10, 2023 visit

The teen is getting through more school days and still feels tired afterward. The family wants to know whether the lining of the bowel has healed.

| Measure and source | July 10 | October 10 |
| --- | ---: | ---: |
| Family count of pain days in the past week | 6 | 2 |
| C-reactive protein in blood | 31 mg/L | 6 mg/L |
| Stool calprotectin | 1,260 µg/g | 548 µg/g |
| Hemoglobin | 10.3 g/dL | 10.8 g/dL |
| Clinic weight | 42.8 kg | 43.3 kg |

The stool marker was still high. The October 13 report and October 17 follow-up call describe the result after collection. Ultrasound in November still showed a thickened segment of bowel. In August 2024 the biopsy report described mild remaining inflammation in the last part of the small bowel. Those later findings describe different dates. They cannot tell us exactly what the lining looked like the previous October.

## Follow the decisions

- **2016–2019.** At age seven the child had Crohn’s disease involving the end of the small bowel and parts of the colon. The team and family chose a period of formula feeding and started methotrexate to keep inflammation under control. Recurrent ulcers and limited weight gain led to infliximab infusions in 2018. Nausea and higher liver enzymes prompted a methotrexate hold in 2019. The team later stopped it. The records leave the cause of the enzyme changes open.
- **2022.** Pain was interrupting class by April. The team checked for infection, reviewed growth and measured medication levels just before infusions. A shorter interval was followed by brief improvement. Sharp pain on October 24 led to urgent imaging, surgical review and observation. The pain eased without surgery, but meal-related cramps persisted.
- **May 15–17, 2023.** Vomiting and diarrhea made it difficult to keep fluids down. The hospital team gave intravenous fluids and replaced potassium. Potassium rose from 3.1 to 3.6 mmol/L that evening and to 3.8 the next morning. The teen went home drinking again. Loose stools continued. The May 25 visit checked hydration and ongoing inflammation.
- **July 2023–2024.** The team weighed persistent symptoms, imaging, poor growth, low circulating infliximab and antibodies against the drug. The first observed adalimumab injection followed on July 14. The anemia history runs alongside this change. Oral iron had been hard to tolerate. After intravenous iron, the team followed the blood count and iron studies because fatigue and anemia continued.
- **2025–2026.** A few symptoms returned in autumn. The November 7 stool order, November 10 collection and November 14 review are separate events. A week without pain in April 2026 left the teen asking who would arrange the next bowel examination during the transition to adult care.

## What the counts mean

The dashboard shows 130 encounters, including a separate emergency assessment before admission, and 2,567 numeric laboratory components on 70 dates. They come from 70 timed blood collections and 28 timed stool collections. Blood and serum tests from the same collection share a time. A hospital draw and an evening recheck on May 15 are separate. Several days have both blood and stool results. The record gives no count of needle sticks or tubes.

| Panel or group | Numeric components |
| --- | ---: |
| 68 complete blood counts, 10 components each | 680 |
| 68 white cell differentials, percentages and absolute counts | 680 |
| 62 comprehensive metabolic panels, 14 components each | 868 |
| 2 basic metabolic panels, 8 components each | 16 |
| Other blood and serum tests, including inflammation, iron, nutrition and drug levels | 295 |
| Stool calprotectin | 28 |
| **Total** | **2,567** |

A laboratory component may be an index calculated from other results on the same report. The 84 growth measurements and family log entries, one absent report and superseded result are outside this total. Four blood counts appear in each of 2017, 2020 and 2021. In 2023 there are twelve amid worsening symptoms, an admission and treatment changes. Several infusion visits have no laboratory results. The schedule and specific panel choices belong to this story.

### Keep the original evidence distinct

The generator retains all five series at the 28 dates in the earlier example, including the April 11, 2023 gap in stool calprotectin. The missing entry has no collection time or numeric value. In the practice history, the earlier July 10 hemoglobin entry shows 11.3 g/dL in a comment. Its numeric field is empty. The corrected 10.3 g/dL counts once. The 11.3 g/dL on January 10, 2024 is a different draw. The earlier summary omitted drug names. The expanded example adds fictional source notes, drug decisions, explicit sample times and selected laboratory intervals. It uses serum for C-reactive protein and whole blood for the blood count. The family’s weekly log remains a separate source.

The dates of treatment decisions, collection, reporting and follow-up can differ. A later note may explicitly refer back to an earlier encounter. Gaps between readings carry no assumed values. The invented laboratory flags describe individual reports. They cannot define treatment goals or the importance of a finding.

## Clinical background and limits

These works informed the design. The example reproduces no study records, tables, clinical scores or treatment algorithms. Original narrative and invented data are CC0-1.0. Original code is 0BSD. The linked works retain their own terms.

- The [ESPGHAN revised Porto criteria, 2014](https://pubmed.ncbi.nlm.nih.gov/24231644/) informed the combination of upper and lower endoscopy, biopsy reports and imaging of the small bowel.
- [ECCO and ESPGHAN, 2021](https://academic.oup.com/ecco-jcc/article/15/2/171/5918800) informed the formula feeding, maintenance choices, review of drug levels with antibody findings and the distinction between symptoms, stool markers and bowel healing.
- [NASPGHAN health supervision, 2012](https://naspghan.org/files/documents/pdfs/training/curriculum-resources/ibd/NASPGHAN_Health_Supervision_in_Pediatric_IBD.pdf) informed the attention to growth, liver tests and blood counts. The paper describes limited pediatric evidence for the timing of methotrexate safety checks. The fictional intervals illustrate variation over time.
- The [ESPGHAN position paper on childhood gastrointestinal anemia, 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC11874238/) informed the distinction between iron deficiency and inflammation, oral tolerance and monitoring after intravenous iron. This later review provides background for the example.
- The [Royal Children’s Hospital dehydration guideline](https://www.rch.org.au/clinicalguide/guideline_index/Dehydration/) informed the admission with poor fluid tolerance, electrolyte changes and reassessment.
- MedlinePlus describes [blood counts](https://medlineplus.gov/lab-tests/complete-blood-count-cbc/), [white cell differentials](https://medlineplus.gov/lab-tests/blood-differential/) and [comprehensive metabolic panels](https://medlineplus.gov/lab-tests/comprehensive-metabolic-panel-cmp/). Report formats and reference intervals vary by laboratory.

Run `python3 -B build.py --check gut` from the gallery source directory to verify the original values, timing, correction, panel calculations, visit links, medication evidence and counts.
