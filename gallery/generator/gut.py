# SPDX-License-Identifier: 0BSD
"""Crohn's disease. All dates, observations and narrative are invented (CC0-1.0)."""

GI = "Pediatric gastroenterology"
LAB = "Clinic lab"
NUTRITION = "Pediatric nutrition"
HEM = "Pediatric hematology"

# Checkpoints from the earlier example. Add standing height, MCV, platelets,
# albumin, ESR and encounter context. CRP, hemoglobin and stool remain upstream.
CHECKPOINTS = {
    "2016-04-08": (117.1, 74, 503, 3.3, 41, "Biopsies and imaging fit Crohn’s disease of the last part of the small bowel and parts of the colon. At seven, the child has lost weight and misses class with cramps. The family starts a weekly pain log."),
    "2016-07-19": (118.3, 77, 395, 3.9, 22, "Back on family meals after formula feeding. Two days of pain interrupted play this week. Weight is up, but the team wants another stool result before assuming the inflammation has settled."),
    "2016-10-18": (119.6, 79, 341, 4.1, 16, "Weight has risen again. There was one painful afternoon this week. Review of blood counts and iron stores will help decide how long iron is needed."),
    "2017-04-17": (122.6, 82, 302, 4.2, 10, "Eating and attendance have improved. The family brought a week with no pain days and asks how to keep the school plan in place for occasional symptoms."),
    "2017-10-16": (125.4, 82, 314, 4.3, 12, "One brief cramp after lunch, no overnight diarrhea. Growth continues along the recent trajectory. The team keeps the current maintenance treatment."),
    "2018-04-12": (128.1, 83, 347, 4.1, 14, "Appetite varies on treatment days. Clinicians reviewed nausea, height gain and the earlier stool result with the family, then arranged repeat monitoring."),
    "2018-10-10": (130.2, 81, 423, 3.7, 29, "Loose stools and pain have returned. Weight is just 0.3 kg above April. A stool sample has gone for testing. The team arranges a bowel assessment before deciding on a change."),
    "2019-01-09": (131.4, 82, 390, 3.9, 20, "The child reports one pain day after the first infusions. Growth and the next stool test will help assess the response beyond this week’s symptoms."),
    "2019-04-08": (132.9, 83, 321, 4.2, 12, "No pain days this week. The infusion team records a better appetite. The clinic reviews blood and stool trends and keeps both maintenance medicines for now."),
    "2019-10-21": (136.1, 84, 299, 4.3, 8, "Fewer absences for symptoms, but nausea after methotrexate still disrupts weekends. The team reviews whether both medicines are still useful and checks the liver panel."),
    "2020-04-17": (139.6, 84, 309, 4.2, 12, "Annual growth review finds continued gains in height and weight. One brief pain day, no change in stool frequency. Infusions continue with safety blood work."),
    "2020-10-15": (142.9, 85, 301, 4.3, 10, "A full school week without cramps. The infusion nurse and family review how school can accommodate the time away for treatment."),
    "2021-04-13": (146.6, 84, 348, 4.1, 16, "A late afternoon cramp resolved after rest. Weight and height continue to rise. The team asks for the next log to include time of day and bowel changes."),
    "2021-10-11": (150.1, 83, 329, 4.2, 14, "One pain day without nighttime symptoms. Appetite and energy vary after school. The family and team agree to compare later logs with stool and blood tests."),
    "2022-04-11": (152.9, 81, 382, 3.9, 23, "Afternoon pain is interrupting class. Hemoglobin has fallen since autumn. A stool sample has gone for inflammation and infection testing. The team orders a drug level before the next infusion."),
    "2022-07-08": (153.9, 80, 419, 3.8, 26, "Pain now occurs on three days in a week, often toward the end of the infusion interval. The team collects another pre-infusion sample and requests small bowel imaging."),
    "2022-10-07": (154.6, 78, 462, 3.6, 33, "Weight has barely changed in six months. Pain returned despite an earlier change in infusion timing. The team checks iron stores and revisits nutrition support."),
    "2023-01-19": (155.1, 76, 492, 3.5, 40, "Some lunches come back untouched. Blood in the stool has recurred. The team requests repeat infection testing and endoscopy, with hematology input for falling hemoglobin."),
    "2023-04-11": (155.5, 75, 508, 3.3, 43, "Five pain days and further weight loss despite a brief improvement in February. The team asks the lab to trace the absent stool result and arranges an earlier clinical review."),
    "2023-07-10": (156.0, 73, 551, 3.1, 52, "Care review for six pain days, fatigue and declining weight. Active disease on imaging and the June drug report support changing maintenance therapy. The team reviews the amended blood count separately."),
    "2023-10-10": (156.7, 76, 443, 3.7, 25, "Three months after the care review, most school days are manageable. The teen still feels tired after school. The team checks for persistent anemia and requests a separate review of the stool result."),
    "2024-01-10": (157.6, 79, 386, 3.9, 20, "This is a new blood draw. Hemoglobin is 11.3 g/dL, still low on this report. The team reviews the limited response to iron and the remaining bowel symptoms."),
    "2024-04-15": (158.8, 81, 357, 4.1, 15, "Weight and hemoglobin have risen since the care review. The team tracks fatigue alongside iron studies and plans surveillance of the colon given the time since diagnosis."),
    "2024-10-15": (161.2, 83, 307, 4.2, 11, "The teen has more energy after class and completed a full week of activities. The team reviews growth, recent biopsies and tolerance of injections."),
    "2025-04-10": (163.1, 85, 293, 4.3, 10, "One uncomfortable day on a school trip without bleeding or nighttime stools. The team documents the limits of a one-week log and keeps the existing monitoring plan."),
    "2025-10-08": (164.7, 84, 358, 4.0, 17, "The family brings a log with two pain days and occasional loose stools. The team checks the new stool sample for signs of infection and inflammation before changing treatment."),
    "2026-01-07": (165.3, 85, 314, 4.2, 12, "One pain day over the break. Appetite is back and weight is up. The cause of the autumn symptoms is still uncertain. The teen wants to lead the next medication review."),
    "2026-04-08": (166.0, 86, 298, 4.3, 9, "At age 17 the log covers a week without pain. Growth and hemoglobin have improved, but a symptom-free week cannot establish lasting bowel healing. The team and teen review ongoing monitoring and transfer plans."),
}

# Additional blood collections. Each tuple records the reason for testing,
# followed by hemoglobin, MCV, platelets, albumin, CRP and ESR. No date filling.
INTERIM = {
    "2016-03-18": ("Persistent loose stools and slowing weight gain prompt a blood count and inflammatory tests. Primary care sends the child to gastroenterology.", 11.1, 75, 468, 3.4, 16, 37),
    "2016-05-06": ("The dietitian reviews intake during formula feeding. Fewer loose stools, but fatigue remains. The team checks early response and medication safety.", 11.0, 75, 461, 3.6, 13, 32),
    "2016-06-03": ("Nighttime stools have stopped. The team checks inflammation and nutrition before beginning the return to ordinary food.", 11.4, 76, 417, 3.8, 8, 27),
    "2017-01-20": ("Winter blood work checks for changes in blood counts and liver tests on methotrexate. Appetite has held up through a recent cold.", 12.3, 81, 320, 4.2, 3, 12),
    "2017-07-14": ("Safety blood work before a family trip. No new bleeding or prolonged pain. The family has a plan for medication access while away.", 12.5, 82, 292, 4.3, 2, 8),
    "2018-01-12": ("Brief nausea after injections, no reported diarrhea. The team compares blood counts and liver tests with autumn.", 12.5, 83, 324, 4.2, 3, 10),
    "2018-07-09": ("Weight gain has slowed over the summer. The team checks for a change in inflammation as well as medication tolerance.", 12.2, 82, 356, 4.0, 5, 17),
    "2018-11-02": ("First infliximab infusion after confirmation of recurrent bowel inflammation. The family asks about symptoms that might interrupt a treatment visit.", 11.7, 80, 451, 3.6, 15, 32),
    "2018-12-14": ("Appetite has improved since the first infusion. The nurse documents remaining cramps, and the team checks the blood trend before the next phase of treatment.", 11.9, 81, 408, 3.8, 9, 26),
    "2019-02-08": ("First maintenance infusion. There are still occasional loose stools. The team obtains a drug level before treatment and reviews blood markers.", 12.2, 82, 362, 4.1, 5, 17),
    "2019-07-29": ("Summer infusion with safety tests while on combined therapy. The child missed a camp activity because of nausea after a separate injection.", 12.7, 84, 309, 4.2, 2, 9),
    "2020-01-13": ("Maintenance infusion after methotrexate stopped. The family reports less weekend nausea. The team repeats liver tests with routine blood work.", 12.7, 84, 316, 4.2, 3, 10),
    "2020-06-29": ("Infusion with interval blood work. The family asks about the gap between a quiet symptom log and the last elevated stool marker.", 12.9, 84, 322, 4.2, 3, 12),
    "2021-02-04": ("Infusion safety review. A short spell of poor appetite resolved before the visit. The team checks for a sustained change in the blood results.", 13.0, 85, 321, 4.2, 4, 14),
    "2021-08-03": ("Infusion visit with a blood count and chemistry tests. No recent missed meals. The child starts keeping part of the log independently.", 13.2, 85, 303, 4.3, 3, 10),
    "2022-01-18": ("Winter infusion review. The family mentions occasional cramps during the week before treatment. The team compares blood trends and asks about recurrence.", 12.6, 83, 355, 4.1, 6, 18),
    "2022-05-10": ("Pain now recurs most weeks. The team checks drug exposure and inflammatory markers at the infusion visit after the stool marker rose in April.", 12.0, 80, 401, 3.8, 10, 25),
    "2022-08-19": ("First infusion at the shorter interval. There was a brief stretch of improved appetite. The team checks whether the blood trend has changed too.", 12.0, 80, 387, 3.9, 8, 21),
    "2022-11-11": ("Ongoing fatigue despite extra nutrition support. The team draws an infliximab level before treatment and repeats blood and liver tests.", 11.3, 78, 471, 3.6, 19, 36),
    "2022-12-23": ("Infusion review for blood streaks in the stool. The team checks the anemia and moves up the winter clinic assessment.", 11.2, 77, 486, 3.5, 20, 38),
    "2023-02-03": ("Blood collection before the infusion because weight continues to fall. The team compares drug exposure with earlier results and reviews the pending endoscopy.", 11.0, 76, 497, 3.4, 22, 41),
    "2023-03-17": ("The teen reports fewer nighttime stools after a period of formula feeding. The team checks for improvement before the next infusion.", 11.4, 77, 439, 3.7, 13, 33),
    "2023-05-25": ("Post-discharge review. The teen is drinking and passing urine regularly again. Abdominal pain and poor appetite persist. The team repeats electrolyte and inflammation tests.", 10.5, 75, 519, 3.3, 23, 44),
    "2023-06-09": ("The teen reports more pain well before this infusion. A blood sample taken before treatment goes for drug and antibody testing. Nutrition support continues.", 10.4, 74, 535, 3.2, 27, 48),
    "2023-08-11": ("First month on the new medicine. Stools are less frequent, but there is still blood on some days. Blood work includes a pre-injection drug level.", 10.5, 74, 501, 3.3, 18, 38),
    "2023-09-08": ("At the start of school the teen can manage morning classes but struggles through lunch. The team reviews blood results and requests another iron assessment.", 10.6, 75, 478, 3.5, 10, 31),
    "2023-11-17": ("Fatigue persists despite fewer cramps. The team reviews blood counts and iron stores after the autumn iron infusion, alongside continuing bowel symptoms.", 11.1, 78, 405, 3.8, 5, 22),
    "2024-02-16": ("Early review after further iron treatment. The teen can stay for an afternoon club but reports tiring on stairs. The team checks for persistent inflammation and anemia.", 11.7, 80, 370, 4.0, 4, 18),
    "2024-07-12": ("Pre-procedure review of nutrition and blood counts ahead of planned colon surveillance. The family reports improved appetite over the school break.", 12.4, 82, 328, 4.2, 3, 13),
    "2025-01-15": ("Winter maintenance review. The teen now keeps a reminder for injections and reports no recent missed treatments. The team checks medication safety and the blood trend.", 13.0, 84, 308, 4.2, 3, 12),
    "2025-07-14": ("Summer review before travel. The team checks how the teen manages medication storage and compares laboratory results with the spring visit.", 13.3, 85, 310, 4.3, 2, 11),
    "2025-11-07": ("Repeat assessment after the return of cramps. Bleeding has not been reported. The team checks blood markers and drug exposure and requests another stool sample.", 13.0, 84, 331, 4.1, 5, 14),
}

# Actual illustrative administrations. An infusion is not automatically a draw.
INFUSIONS = {
    "2018-11-02", "2018-12-14", "2019-02-08", "2019-04-08", "2019-07-29",
    "2020-01-13", "2020-06-29", "2020-10-15", "2021-02-04", "2021-04-13",
    "2021-08-03", "2022-01-18", "2022-05-10", "2022-07-08", "2022-08-19",
    "2022-11-11", "2022-12-23", "2023-02-03", "2023-03-17", "2023-06-09",
}
INFUSIONS_ONLY = {
    "2018-11-16": "Second treatment completed. The family reports no delayed rash or breathing symptoms after the first visit.",
    "2019-06-03": "Maintenance treatment completed. No recent fever reported. The family and nurse coordinate the next visit with summer camp.",
    "2019-09-23": "The child tolerated the infusion. The nurse forwards concerns about weekend nausea to the prescribing team.",
    "2019-11-18": "Treatment completed while methotrexate remains on hold. The nurse confirms that separate liver tests are booked.",
    "2020-03-09": "The family reports no missed school for pain since January. The nurse documents completion of the infusion.",
    "2020-05-04": "Infusion completed after an interval symptom screen. The family and nurse confirm the new appointment arrangements.",
    "2020-08-24": "Treatment completed before the school term. The family requests an attendance letter for the next appointment.",
    "2020-12-10": "The child reports no recent pain or bleeding. The nurse records an uneventful infusion before the winter break.",
    "2021-06-08": "No reaction during this infusion. The family asks when the next blood draw will be needed.",
    "2021-09-28": "Treatment completed. The nurse records an occasional loose stool and confirms the upcoming clinic visit.",
    "2021-11-23": "The child describes one cramp late in the treatment interval. The nurse notes the timing for the clinic team.",
    "2022-03-15": "Infusion completed. The nurse forwards a report of more frequent afternoon cramps for an earlier clinic review.",
    "2022-09-30": "The family reports that the stretch of relief after August was short. Treatment completed with a clinic review arranged for the next week.",
    "2023-04-28": "The teen still reports cramps and fatigue. Treatment proceeds after clinician review. The team requests additional imaging for the persistent symptoms.",
}
# Iron status varies independently of symptoms, especially around iron infusions.
# Ferritin, iron and total binding capacity. Saturation follows the reported pair.
IRON = {
    "2016-04-08": (9, 24, 393), "2016-07-19": (16, 52, 364), "2016-10-18": (34, 79, 332),
    "2017-04-17": (38, 82, 319), "2018-04-12": (31, 69, 334), "2018-10-10": (26, 47, 338),
    "2019-04-08": (37, 83, 326), "2020-04-17": (44, 78, 323), "2021-04-13": (39, 70, 335),
    "2022-04-11": (22, 51, 354), "2022-07-08": (18, 42, 366), "2022-10-07": (13, 34, 378),
    "2022-11-11": (17, 37, 365), "2023-01-19": (11, 27, 387), "2023-03-17": (118, 50, 318),
    "2023-04-11": (66, 30, 310), "2023-06-09": (24, 25, 320), "2023-07-10": (13, 21, 346),
    "2023-08-11": (96, 36, 313), "2023-10-10": (24, 34, 356), "2023-11-17": (133, 57, 321),
    "2024-01-10": (38, 47, 352), "2024-02-16": (124, 72, 317), "2024-04-15": (76, 70, 331),
    "2024-10-15": (53, 86, 337), "2025-04-10": (46, 79, 320), "2025-10-08": (35, 62, 349),
    "2026-04-08": (42, 81, 326),
}
VITAMINS = {
    "2016-04-08": (19, 408), "2016-10-18": (29, 493), "2017-04-17": (31, 462),
    "2018-04-12": (28, 419), "2019-04-08": (34, 520), "2020-04-17": (30, 474),
    "2021-04-13": (32, 466), "2022-04-11": (27, 412), "2022-10-07": (24, 386),
    "2023-04-11": (18, 352), "2023-10-10": (27, 381), "2024-04-15": (31, 410),
    "2025-04-10": (33, 432), "2026-04-08": (30, 439),
}
LEVELS = {
    "2019-02-08": ("Infliximab", 8.2), "2022-05-10": ("Infliximab", 4.6),
    "2022-07-08": ("Infliximab", 3.1), "2022-11-11": ("Infliximab", 4.0),
    "2023-02-03": ("Infliximab", 3.3), "2023-06-09": ("Infliximab", 0.4),
    "2023-08-11": ("Adalimumab", 9.7), "2023-10-10": ("Adalimumab", 8.9),
    "2025-11-07": ("Adalimumab", 9.1),
}


def band(value, low, high):
    """Intervals on selected fictional reports only. No runtime flag inference."""
    flag = "L" if value < low else "H" if value > high else ""
    return value, flag, low, high


def profile(day):
    return "teen" if day >= "2022-04-08" else "child"


def counts(day, hb, mcv, plt):
    low = 12 if day >= "2021-04-08" else 11.5
    return dict(hb=band(hb, low, 15.5), mcv=band(mcv, 78 if low == 12 else 76, 95),
                plt=band(plt, 150, 450), rdw=round(13.2 + max(0, 82-mcv)*0.55, 1))


def scheduled_labs(c, visit, day, hb, mcv, platelets, albumin, crp, esr):
    time = ["08:16", "09:07", "10:36", "13:24", "14:13"][int(day[-2:]) % 5]
    tests = "cbc diff cmp crp esr"
    values = counts(day, hb, mcv, platelets)
    values.update(albumin=band(albumin, 3.5, 5.0), crp=band(crp, 0, 5), esr=band(esr, 0, 20))
    if crp >= 15:
        values.update(wbc=round(8.4 + crp / 8, 1), neut=63+int(crp/5))
    if day == "2019-10-21":
        values.update(alt=band(77, 8, 35), ast=band(58, 12, 42))
    if day in IRON:
        ferritin, iron, tibc = IRON[day]
        tests += " ferritin iron tibc"
        values.update(ferritin=band(ferritin, 15, 150), iron=iron, tibc=tibc)
        c.result(visit, day, "Transferrin saturation", round(100*iron/tibc), "%", LAB,
                 "Serum", "Iron studies", time, lab=True, note="Reported with iron and binding capacity.")
    if day in VITAMINS:
        vitamin_d, b12 = VITAMINS[day]
        tests += " vitd"
        values.update(vitd=band(vitamin_d, 20, 60))
        c.result(visit, day, "Vitamin B12", b12, "pg/mL", LAB, "Serum", "Nutrition", time, lab=True)
    if day in LEVELS:
        drug, level = LEVELS[day]
        c.result(visit, day, drug + " trough", level, "µg/mL", "Drug monitoring lab", "Serum",
                 "Biologic monitoring", time, lab=True, note="Collected before treatment. Any antibody findings appear separately in the notes.")
    if day in {"2023-03-17", "2023-08-11", "2023-11-17", "2024-02-16"}:
        tests += " phos retic"
    c.lab(visit, day, tests, time=time, source=LAB, profile=profile(day), **values)


def add_checkpoints(c, visits):
    by_day = {}
    for row in c.anchors:
        by_day.setdefault(row["Date"], {})[row["Measure"]] = row
    assert by_day.keys() == CHECKPOINTS.keys()
    for day in sorted(set(CHECKPOINTS) | set(INTERIM) | set(INFUSIONS_ONLY)):
        anchor = day in CHECKPOINTS
        infusion = day in INFUSIONS or day in INFUSIONS_ONLY
        if anchor:
            height, mcv, plt, albumin, esr, reason = CHECKPOINTS[day]
            rows = by_day[day]
            hb = float(rows["Hemoglobin"]["Value"])
            crp = float(rows["C-reactive protein"]["Value"])
        elif day in INTERIM:
            reason, hb, mcv, plt, albumin, crp, esr = INTERIM[day]
        else:
            reason = INFUSIONS_ONLY[day]
        specialty = "Primary care" if day == "2016-03-18" else GI
        kind = "Infusion" if infusion else "Clinic" if anchor else "Follow-up"
        v = visits[day] = c.visit(day, kind, reason, specialty, "Infusion center" if infusion else "Clinic",
                                  "Infliximab" if infusion else "Digestion and growth")
        if infusion:
            # The medication administration is distinct from the encounter summary.
            stage = {"2018-11-02": "First", "2018-11-16": "Second", "2018-12-14": "Third"}.get(day, "Maintenance")
            addendum = " Drug monitoring sample collected before treatment." if day in LEVELS else ""
            c.note(v, day, "Treatment", stage + " infliximab infusion given." + addendum,
                   topic="Infliximab", status="Administered", author="Infusion nurse")
        if day in INFUSIONS_ONLY:
            continue
        scheduled_labs(c, v, day, hb, mcv, plt, albumin, crp, esr)
        if not anchor:
            continue
        c.result(v, day, "Height", height, "cm", "Clinic", panel="Growth")
        for name in ("Weight", "Pain days", "Stool calprotectin"):
            row = rows[name]
            meta = {}
            if name == "Pain days":
                meta = dict(panel="Weekly log", note="Family count of days with stomach pain in the preceding seven days.")
            elif name == "Weight":
                meta = dict(panel="Growth")
            elif not row["Value"]:
                meta = dict(lab=True, panel="Intestinal inflammation", status="missing",
                            note="No report in this export. Collection time and result unknown.")
            else:
                # Reporting flags in this fictional series are distinct from treatment targets.
                # Home collection has its own clock, separate from the clinic blood draw.
                minutes = 370 + (int(day.replace("-", "")) * 23) % 105
                collected = f"{minutes//60:02d}:{minutes%60:02d}"
                meta = dict(lab=True, panel="Intestinal inflammation", flag="H" if float(row["Value"]) > 120 else "",
                            high=120, time=collected, note="Same stool assay across visits. Collection date may precede review.")
            c.result(v, day, name, row["Value"], row["Unit"], row["Source"], row["Sample"], **meta)
        if rows["Hemoglobin"]["Status"] == "Corrected":
            c.correct(day, "Hemoglobin", 11.3)
            # The earlier report also marked 11.3 low against its printed interval.
            c.history[-1]["flag"] = "L"
    for n in c.original_notes:
        if n["Source"] == "Family":
            day = n["Date"]
            c.note(visits[day], day, "Family observation", n["Note"], source="Family log",
                   specialty="Family", author="Family", topic="Daily life", status="Reported")
        elif n["Type"] in {"Missing", "Correction"}:
            day = n["Date"]
            missing = n["Type"] == "Missing"
            c.note(visits[day], day, "Missing report" if missing else "Report", n["Note"],
                   "Laboratory medicine", LAB, "Stool calprotectin" if missing else "Hemoglobin",
                   "Missing" if missing else "Corrected", "Laboratory reviewer")

# Each additional contact has its own reason and disposition. A report alone
# lives in the notes, even if it was signed on a different day.
CONTACTS = (
    ("2016-02-26", "Clinic", "Primary care", "Abdominal pain", "Cramps have recurred over several weeks. The family mentions looser stools and tighter plans around bathroom access. Primary care arranges a weight check and reassessment."),
    ("2016-03-24", "Consultation", GI, "Diagnostic workup", "Nighttime stools, anemia and elevated inflammation markers prompt upper endoscopy and ileocolonoscopy with biopsies. Stool studies so far have found no intestinal pathogen."),
    ("2016-04-01", "Endoscopy", GI, "Diagnostic workup", "The upper examination shows no ulcers. Patchy ulcers involve the terminal ileum and right colon. The endoscopist sends tissue from several sites for review."),
    ("2016-04-05", "Imaging", "Pediatric radiology", "Diagnostic workup", "MR enterography shows a short inflamed segment of the terminal ileum. No abscess, fistula or upstream dilation is seen. The biopsy report is still pending."),
    ("2016-04-11", "Consultation", NUTRITION, "Formula feeding", "Dietitian and family agree on a course of exclusive enteral nutrition. Formula will provide all food during this period. They work out how to manage drinks discreetly at school."),
    ("2016-04-28", "Telehealth", NUTRITION, "Formula feeding", "The child dislikes having a drink apart from classmates at lunch. With school staff the family arranges a seat with friends. Intake and stool frequency will be reviewed next week."),
    ("2016-06-13", "Follow-up", NUTRITION, "Meals", "As ordinary foods return, breakfast is easier than lunch. The dietitian and family plan a gradual return to eating in the cafeteria and continue tracking intake."),
    ("2016-08-26", "Clinic", "Primary care", "School", "The school plan includes bathroom access and missed lesson arrangements. The family asks that the health log stay private."),
    ("2017-03-03", "Follow-up", NUTRITION, "Meals", "The family stopped packing several foods out of concern about pain. The dietitian reviews how to keep lunch varied while documenting any recurring symptoms."),
    ("2017-09-08", "Clinic", "Primary care", "School", "Attendance is more regular. The family and school nurse agree to retain flexible bathroom breaks during longer outings."),
    ("2018-05-11", "Telehealth", GI, "Nausea", "Nausea clusters on injection weekends. The team reviews folic acid use and the effects on meals. There is no persistent vomiting in the log."),
    ("2018-10-19", "Endoscopy", GI, "Recurrent symptoms", "Ileocolonoscopy shows recurrent ulcers near the junction of the small and large bowel. Biopsies are taken after the initial stool infection tests return negative."),
    ("2018-10-26", "Consultation", GI, "Infliximab", "The team reviews active disease on biopsy and limited weight gain despite methotrexate. The family discusses infusion visits, infection risks and the alternative of another course of formula."),
    ("2019-05-10", "Follow-up", NUTRITION, "Meals", "The child eats most of lunch again and wants to join camp. The dietitian reviews how nausea after injections has affected the weekend meal pattern."),
    ("2019-10-02", "Imaging", "Pediatric radiology", "Infliximab", "Follow-up bowel MRI shows less thickening in the terminal ileum. It shows no new narrowing. The clinic plans to review the benefits and burdens of two medicines."),
    ("2020-02-20", "Clinic", "Primary care", "Preventive care", "The family brings the vaccination record and current medication list. Primary care coordinates questions about vaccines during biologic therapy with gastroenterology."),
    ("2020-09-18", "Telehealth", NUTRITION, "Meals", "Lunch times changed with the new school routine. The dietitian reviews appetite and how the family can keep track of growth between clinic measurements."),
    ("2021-03-10", "Clinic", "Primary care", "Preventive care", "The child wants to know which symptoms belong in the log. Primary care reviews privacy, sleep, energy and participation in physical education."),
    ("2022-05-18", "Telehealth", GI, "Infliximab", "April stool calprotectin was 322 µg/g. Infection testing was unrevealing. The pre-infusion drug level is lower than in 2019. The team reviews timing and schedules a repeat before treatment."),
    ("2022-07-25", "Imaging", "Pediatric radiology", "Recurrent symptoms", "Bowel MRI shows renewed thickening and enhancement at the terminal ileum, with no abscess or fixed obstruction. The findings go to the infusion team."),
    ("2022-10-13", "Consultation", NUTRITION, "Meals", "The teen skips lunch to avoid needing the bathroom in class. The dietitian works with school staff on a private plan for bathroom access and extra nutrition."),
    ("2022-10-24", "Urgent", GI, "Focal pain", "New right lower abdominal pain prompts a same-day assessment. The teen is drinking, with localized tenderness but no guarding. The team arranges urgent ultrasound and surgical review."),
    ("2022-10-26", "Follow-up", GI, "Focal pain", "The sharp pain has eased. Cramping with meals persists. The team reviews the ultrasound with the family and arranges repeat drug monitoring at the next infusion."),
    ("2022-11-21", "Telehealth", GI, "Infliximab", "The infliximab level remains low for this teen and antibodies were not detected. Pain has returned despite shorter intervals. The prescriber adjusts treatment and plans to check the response."),
    ("2023-01-27", "Consultation", HEM, "Anemia", "Hemoglobin and iron stores have fallen despite the oral iron trial. The team considers both iron deficiency and inflammation. The teen describes nausea and fatigue climbing the school stairs."),
    ("2023-02-10", "Endoscopy", GI, "Recurrent symptoms", "There are ulcers at the ileum and scattered inflamed patches in the colon. The endoscopist takes biopsies. The stool panel including C. difficile was negative."),
    ("2023-02-17", "Consultation", NUTRITION, "Formula feeding", "The teen chooses another period of formula feeding with the care team as a temporary way to address active disease and limited intake. A private space at school is arranged."),
    ("2023-03-24", "Telehealth", NUTRITION, "Meals", "The teen reports fewer nighttime symptoms but feels isolated at lunchtime. The dietitian reviews the return to shared meals and continuing supplemental drinks."),
    ("2023-04-19", "Follow-up", GI, "Recurrent symptoms", "Cramping increased again after the short improvement. The team arranges abdominal imaging and asks for the missing calprotectin report. The earlier drop in blood markers did not settle the question of bowel inflammation."),
    ("2023-05-08", "Imaging", "Pediatric radiology", "Recurrent symptoms", "MR enterography shows persistent active ileal inflammation. The radiologist sees no abscess or upstream dilation. The team considers alternatives to the current maintenance drug."),
    ("2023-05-30", "Telehealth", NUTRITION, "Recovery at home", "The teen is able to drink regularly again. Smaller portions are easier to finish than the usual packed lunch. The dietitian reviews the plan for returning to school."),
    ("2023-06-21", "Consultation", GI, "Loss of response", "The team reviews the June drug report and ongoing symptoms with the family. They discuss another anti-TNF medicine and an alternative drug class. Prior benefit and new antibodies influence the choice."),
    ("2023-07-14", "Teaching visit", "Clinical pharmacy", "Adalimumab", "The teen and caregiver practice the injection technique and review storage, travel and whom to contact with concerns. A clinician observes the first adalimumab injection."),
    ("2023-08-25", "Follow-up", NUTRITION, "School", "The teen worries about leaving class for the bathroom. The school agrees to an exit pass. The dietitian and family review portions and a plan for breakfast on school days."),
    ("2023-10-17", "Telehealth", GI, "Stool calprotectin", "The family asks whether less pain means the bowel has healed. The team reviews the still-high stool result alongside the blood test, fatigue and growth, then requests bowel ultrasound."),
    ("2023-11-03", "Imaging", "Pediatric radiology", "Stool calprotectin", "Ultrasound still shows some thickening and blood flow in the terminal ileum. The team discusses what the scan can and cannot show about the bowel lining."),
    ("2024-01-12", "Consultation", HEM, "Anemia", "The new hemoglobin result and iron studies show only partial improvement. The family reports that fatigue is still limiting activity. Hematology reviews additional iron treatment."),
    ("2024-03-12", "Follow-up", NUTRITION, "Growth", "The teen is eating with friends again. The dietitian reviews recovery of weight and continued height gain and asks which school activities remain hard."),
    ("2024-08-02", "Endoscopy", GI, "Surveillance", "Surveillance ileocolonoscopy shows a small residual erosion near the ileum and no visible ulcers in the colon. Biopsies are sent for inflammation and dysplasia review."),
    ("2024-08-16", "Telehealth", GI, "Surveillance", "The family discusses mild residual ileal inflammation on biopsy despite less pain. The team continues the current therapy and follows stool markers and growth."),
    ("2025-03-18", "Clinic", "Adolescent medicine", "Transfer planning", "The teen practices describing the diagnosis, prior infusions and current injections. The family lists which tasks the teen wants to take over."),
    ("2025-10-17", "Telehealth", GI, "Recurrent symptoms", "October calprotectin rose from the spring level. The stool pathogen panel was negative. The teen and team arrange a repeat sample and another pre-injection drug level."),
    ("2026-03-03", "Consultation", "Adolescent medicine", "Transfer planning", "The teen asks to lead the next visit and requests a summary for future adult care. Timing of the transfer and the next surveillance examination are still open."),
)

SAFETY = {
    # Hemoglobin, MCV, platelets, ALT and AST at the start and later hold.
    "2016-04-25": (10.9, 74, 489, 19, 26, "Initial blood count and liver tests after starting methotrexate. The family reports mild nausea but no vomiting."),
    "2016-05-20": (11.2, 76, 441, 24, 31, "Repeat liver and blood count checks during early maintenance treatment. The child is finishing more of the planned formula."),
    "2016-06-17": (11.4, 76, 405, 23, 27, "Safety check as ordinary meals return. There are no new concerns about bruising or mouth sores."),
    "2016-08-30": (11.8, 78, 370, 21, 29, "Interval blood count and liver checks before the school term. Nausea still clusters after some injections."),
    "2019-10-30": (12.9, 84, 302, 49, 39, "Repeat blood work while methotrexate is on hold. The liver enzymes are falling, but the reason for the change remains uncertain."),
    "2019-11-22": (12.7, 84, 307, 27, 29, "The liver enzymes are back inside this lab’s ranges. The team reviews the earlier nausea and the burden of continued combination treatment."),
}


def add_contacts(c, visits):
    for day, kind, specialty, topic, reason in CONTACTS:
        visits[day] = c.visit(day, kind, reason, specialty, topic=topic)
    for day, (hb, mcv, plt, alt, ast, reason) in SAFETY.items():
        v = visits[day] = c.visit(day, "Follow-up", reason, GI, "Clinic", "Methotrexate")
        c.lab(v, day, "cbc diff alt ast", time="10:22", source=LAB, profile=profile(day),
              alt=band(alt, 8, 35), ast=band(ast, 12, 42), **counts(day, hb, mcv, plt))


def urgent_care(c, visits):
    urgent = visits["2022-10-24"]
    c.lab(urgent, "2022-10-24", "cbc diff cmp crp", "15:31", LAB, "teen",
          wbc=11.6, neut=74, albumin=3.6, crp=band(19, 0, 5), **counts("2022-10-24", 11.5, 78, 453))
    c.note(urgent, "2022-10-24", "Report", "Ultrasound shows thickening near the end of the small bowel. The appendix appears normal. No fluid collection or bowel dilation is seen.",
           "Pediatric radiology", "Imaging service", "Focal pain", "Final")
    c.note(urgent, "2022-10-24", "Treatment", "The pediatric surgeon and clinic team repeat the abdominal exam after observation. Pain eases and the teen is drinking. They defer surgery, review warning symptoms with the family and arrange reassessment in two days.",
           topic="Focal pain", author="Urgent care clinician")
    c.note(urgent, "2022-10-26", "Clinical note", "Follow-up added to the October 24 urgent record. At the return visit the sharp pain had eased. Persistent meal-related cramps and C-reactive protein of 19 mg/L on the urgent visit keep ongoing inflammation under review.",
           topic="Focal pain", author="Gastroenterologist")

    day = "2023-05-15"
    v = visits[day] = c.visit(day, "Admission", "Frequent diarrhea, vomiting, dizziness and scant urine. The teen cannot keep enough fluid down. The team admits the teen for dehydration and electrolyte losses and checks for infection or obstruction.",
                              "Inpatient pediatrics", "Hospital", "Dehydration", end="2023-05-17")
    c.lab(v, day, "cbc diff cmp mg phos crp", "12:16", "Hospital lab", "teen",
          wbc=13.2, neut=78, albumin=band(3.3, 3.5, 5), crp=band(28, 0, 5), na=band(132, 135, 145),
          k=band(3.1, 3.5, 5), cl=103, co2=band(16, 22, 29), bun=band(27, 7, 20),
          cr=0.89, glucose=85, mg=1.7, phos=3.6, **counts(day, 11.1, 75, 541))
    c.note(v, day, "Treatment", "An oral fluid trial failed. The inpatient team gave intravenous fluids and replaced potassium after confirming urine output. They monitored ongoing losses and repeated the electrolyte panel that evening.",
           topic="Dehydration", author="Admitting clinician", status="Given")
    c.lab(v, day, "bmp", "19:42", "Hospital lab", "teen", na=135, k=3.6, cl=105, co2=band(20, 22, 29), bun=20, cr=0.75)
    c.note(v, day, "Report", "Ultrasound again shows an inflamed segment of the small bowel without dilation or a visible abscess. The team continues serial examinations.",
           "Pediatric radiology", "Hospital", "Dehydration", "Final")
    c.lab(v, "2023-05-16", "bmp mg phos", "06:28", "Hospital lab", "teen", na=138, k=3.8, cl=105,
          co2=23, bun=13, cr=0.66, mg=1.9, phos=3.9)
    c.note(v, "2023-05-16", "Clinical note", "Potassium rose from 3.1 to 3.6 and then 3.8 mmol/L. The teen is passing urine regularly and tolerating oral fluids. The team weans intravenous fluids. Stool pathogen testing including C. difficile is negative.",
           topic="Dehydration", author="Inpatient clinician")
    c.note(v, "2023-05-17", "Clinical note", "Discharged after a night off intravenous fluids. Loose stools continue. The cause of the abrupt vomiting remains uncertain. The discharge plan includes a clinic visit on May 25 for weight, hydration, electrolytes and ongoing bowel symptoms.",
           topic="Dehydration", author="Discharge clinician", status="Discharge summary")


def add_treatments(c, visits):
    def decision(day, name, state, summary, action, monitoring, follow, family="", teen="", priority="later", group=""):
        ref = c.note(visits[day], day, "Treatment", summary, topic=name, author="Prescribing clinician", status="Documented")
        c.review(ref, name, state, action, monitoring, follow, family, teen, priority, group=group)

    decision("2016-04-08", "Methotrexate", "historical",
             "The family chose formula for the initial treatment. The clinician started methotrexate for maintenance with folic acid and arranged early blood counts and liver tests.",
             "Start maintenance treatment to reduce the risk of recurrent inflammation after formula feeding.",
             "Review nausea, blood counts and liver enzymes.", "The first safety check was booked for April 25.")
    decision("2016-10-18", "Oral iron", "historical",
             "The clinician ended the early course of oral iron after hemoglobin rose to 12.1 g/dL and ferritin to 34 ng/mL.",
             "Stop the initial supplementation course.", "Continue periodic iron studies.", "Recheck during the next spring growth review.")
    decision("2018-10-26", "Infliximab", "historical",
             "Active ileal and colonic disease recurred during methotrexate therapy. The team and family chose infliximab with temporary continuation of methotrexate to reduce antibody risk. The team reviewed infection screening before the first infusion.",
             "Add infliximab after recurrence with poor weight gain.", "Review growth, blood and stool markers and infusion tolerance.",
             "First administration planned for November 2.")
    decision("2019-10-21", "Methotrexate", "historical",
             "The prescriber paused methotrexate after ALT rose to 77 U/L and AST to 58 U/L. The child also described recurrent nausea. Other causes for the enzyme changes remained possible.",
             "Hold while evaluating the liver test changes.", "Repeat ALT and AST on October 30.", "Reassess the need for two medicines after another blood draw.")
    decision("2019-11-22", "Methotrexate", "inactive",
             "The team stopped methotrexate and its accompanying folic acid after the hold. The liver tests had improved. The team weighed recurrent nausea against improved bowel findings on combined therapy.",
             "Continue infliximab alone after stopping methotrexate.", "Review liver tests at the next infusion with blood work.",
             "Revisit nausea in January. The cause of the liver changes is uncertain.")
    decision("2022-07-15", "Infliximab", "historical",
             "The July sample collected just before infusion had a lower drug level than in May, with no antibodies detected. Symptoms recurred late in the interval and stool calprotectin rose. The team brought infusions closer together.",
             "Shorten the interval in light of symptoms, blood and stool markers and falling drug exposure.",
             "Compare symptoms and markers with drug levels at follow-up.", "Reassess bowel symptoms at the August infusion.")
    decision("2022-10-07", "Oral iron", "historical",
             "The team restarted oral iron after falling hemoglobin, smaller red cells and low iron stores. The teen preferred to try treatment at home. A blood count and iron tests were booked for November.",
             "Try oral replacement for recurrent iron deficiency.", "Check nausea, intake, iron studies and hemoglobin.",
             "Reassess the route if anemia continues.")
    decision("2023-01-27", "Oral iron", "inactive",
             "Hematology stopped the oral trial after nausea and little improvement in iron studies. The teen and family agreed to intravenous replacement during continuing inflammation.",
             "End the oral trial because of poor tolerance and persistent anemia.",
             "Follow hemoglobin and iron stores with inflammation markers.", "An infusion was arranged for February.")
    decision("2023-07-10", "Infliximab", "inactive",
             "The team stopped infliximab. June testing showed little circulating drug and high antibodies to infliximab. Imaging still showed active disease and the earlier adjustments had not restored a sustained response.",
             "Stop after loss of benefit, considering the drug report together with symptoms, growth and imaging.",
             "Review bowel symptoms, weight and blood counts during the transition.", "Last recorded infusion was June 9. The clinic selected a replacement therapy.")
    decision("2023-07-14", "Adalimumab", "historical",
             "First observed adalimumab injection after the July care review and repeat infection screen. The initial years of benefit from infliximab favored another drug in its class. Prior nausea and liver changes weighed against restarting methotrexate.",
             "Change to an injectable maintenance treatment after loss of response to infliximab.",
             "Assess tolerability, pre-injection drug level, pain, weight and inflammation.",
             "The family arranged August blood work and review of injection technique.")
    for day, reason in (
        ("2023-02-16", "Anemia persisted during the oral iron trial and active bowel symptoms limited intake."),
        ("2023-07-18", "Iron stores had fallen again and the corrected hemoglobin was 10.3 g/dL."),
        ("2023-10-19", "The teen was still tired after class. Hemoglobin had risen only slightly and iron availability remained low."),
        ("2024-01-18", "There was partial recovery in the separate January sample, but fatigue continued and iron availability was still limited."),
    ):
        v = visits[day] = c.visit(day, "Infusion", reason + " Hematology reviewed the course with the family and checked for reactions during treatment.", HEM, "Infusion center", "Anemia")
        c.note(v, day, "Treatment", "Intravenous iron given. " + reason + " The team arranged a blood count, iron studies and a phosphorus check at follow-up.",
               topic="Intravenous iron", status="Administered", author="Infusion nurse")
    decision("2024-04-15", "Intravenous iron", "inactive",
             "No additional iron infusion was planned at this visit. Iron stores had risen after the January infusion, although hemoglobin remained just below the lab’s lower limit. The team planned another blood count.",
             "Pause further infusions while following the blood count and bowel inflammation.",
             "Compare the July blood count with spring and repeat iron studies in autumn.", "Review fatigue separately from the laboratory response.",
             "Which results would help explain fatigue if it comes back?", "What could we check if I get tired on the stairs again?", "next")
    decision("2026-04-08", "Adalimumab", "active",
             "The clinician and teen reviewed the injection log and agreed to continue adalimumab. The recent symptom trend, growth and earlier labs were encouraging. The date of the next bowel assessment remained open.",
             "Continue the recorded maintenance medicine with specialist follow-up.", "Track symptoms, growth, safety blood work and stool calprotectin together.",
             "The teen asked who will arrange the next bowel assessment during transfer to adult care.",
             "What would help us tell whether the bowel lining has healed?", "I feel better. How can we tell what’s happening inside my bowel?", "first")


def build(c):
    visits = {}
    add_checkpoints(c, visits)
    add_contacts(c, visits)
    urgent_care(c, visits)
    visits["2022-07-15"] = c.visit("2022-07-15", "Telehealth", "The infusion team discusses a lower pre-treatment level, later-interval pain and renewed bowel symptoms with the family. They agree to revise the visit schedule.", GI, topic="Infliximab")
    add_treatments(c, visits)
    for encounter, day, topic, text in (
        ("2016-04-01", "2016-04-06", "Diagnostic workup", "Biopsies show patchy chronic active inflammation in the terminal ileum and right colon. The pathology report goes to the gastroenterologist for comparison with imaging and infection tests."),
        ("2018-10-19", "2018-10-24", "Recurrent symptoms", "Tissue from the ileum and colon shows chronic active inflammation. The care team will review treatment options with the family."),
        ("2018-10-26", "2018-10-30", "Infliximab", "The clinic reviewed immunizations, tuberculosis testing and hepatitis B screening before the first infusion. No active infection was identified in that evaluation."),
        ("2023-02-03", "2023-02-09", "Infliximab", "The pre-infusion concentration remains low. The report describes a low level of antibodies to infliximab. The team plans repeat testing after the current treatment adjustment."),
        ("2023-02-10", "2023-02-15", "Recurrent symptoms", "The biopsy report describes persistent inflammation in the terminal ileum and parts of the colon. The team discusses a temporary course of formula feeding and repeat drug testing."),
        ("2023-06-09", "2023-06-16", "Infliximab", "The June 9 sample collected before infusion showed an infliximab level of 0.4 µg/mL. This assay reported high antibodies to infliximab. The clinic schedules a discussion of alternatives."),
        ("2023-07-10", "2023-07-13", "Stool calprotectin", "The stool sample collected at the care review measured 1,260 µg/g. The laboratory has still found no April report in this export. This July sample cannot fill the earlier gap."),
        ("2023-10-10", "2023-10-13", "Stool calprotectin", "Stool calprotectin fell from 1,260 to 548 µg/g and remains high on the report. C-reactive protein fell from 31 to 6 mg/L. Neither test alone can show that the bowel lining has healed."),
        ("2024-08-02", "2024-08-09", "Surveillance", "Biopsies showed mild residual inflammation in the terminal ileum and no dysplasia in the sampled colon. These findings describe the tissue sampled in August."),
    ):
        c.note(visits[encounter], day, "Report", text, topic=topic, status="Final", author="Reporting team")
    c.note(visits["2016-04-11"], "2016-04-11", "Clinical note", "The dietitian reviewed vitamin D intake and bone health after a low result on the first panel. The family and clinic planned to check the level again with the autumn nutrition review.", topic="25-hydroxyvitamin D")
    c.note(visits["2023-04-19"], "2023-04-19", "Clinical note", "Low vitamin D appeared again during a period of limited intake. The team asked the dietitian to review nutrition alongside the evaluation for persistent bowel inflammation.", topic="25-hydroxyvitamin D")
    c.note(visits["2016-06-03"], "2016-06-03", "Treatment", "The team started oral iron as the bowel symptoms improved. The low initial ferritin, small red cells and remaining fatigue informed this choice. The clinician arranged repeat iron studies in July.", topic="Oral iron")
    c.note(visits["2022-11-21"], "2022-11-21", "Treatment", "The prescriber intensified infliximab after continued low exposure and active symptoms. The team arranged repeat pre-infusion testing and discussed alternatives if the improvement was brief.", topic="Infliximab")
    c.note(visits["2023-04-19"], "2023-04-19", "Order", "Request sent for the April 11 stool report. No replacement result accompanies the request.", topic="Stool calprotectin", status="Requested")
    c.note(visits["2023-10-10"], "2023-10-10", "Treatment", "The team continued adalimumab while awaiting the stool report. The log shows two pain days, down from six, but fatigue still cuts short the teen’s evenings. Hemoglobin is only up from 10.3 to 10.8 g/dL. The team requested hematology review.", topic="Anemia", author="Gastroenterologist")
    c.note(visits["2023-10-10"], "2023-10-17", "Clinical note", "Follow-up added to the October 10 clinic record. During today’s call the family asked about the high stool marker despite less pain. The clinician requested ultrasound to look for ongoing inflammation. The blood and stool tests alone cannot confirm healing.", topic="Stool calprotectin", author="Gastroenterologist")
    c.note(visits["2023-10-10"], "2023-10-10", "Question", "The log went from six pain days to two. Why am I still tired after school, and does less stomach pain mean my bowel has healed?", topic="Pain days", source="Family log", author="Teen")
    c.note(visits["2025-11-07"], "2025-11-07", "Order", "Repeat stool calprotectin requested after the return of pain in October.", topic="Stool calprotectin", status="Ordered")
    c.result(visits["2025-11-07"], "2025-11-10", "Stool calprotectin", 182, "µg/g", LAB, "Stool",
             "Intestinal inflammation", "07:20", flag="H", high=120, lab=True,
             note="Separate collection after the November clinic review.")
    c.note(visits["2025-11-07"], "2025-11-14", "Clinical note", "The separate November stool sample was lower than October at 182 µg/g, still above the report limit. The team kept the current plan pending another review. The cause of the brief symptoms is unclear.", topic="Stool calprotectin")
    c.note(visits["2026-04-08"], "2026-04-08", "Question", "Who will arrange the next bowel examination as I move to adult care? I want to understand what the tests can tell us even when I feel well.", source="Family log", author="Teen", topic="Transfer planning", status="Open")
    c.stories = [
        dict(visitId=visits["2023-10-10"], title="How do my symptoms compare with my test results?",
             detail="From July 10 to October 10, pain fell from six days a week to two. Stool calprotectin fell from 1,260 to 548 µg/g but stayed high, and the teen still felt tired."),
        dict(visitId=visits["2023-05-15"], title="Dehydration during a flare",
             detail="The hospital team gave fluids and potassium when the teen could not keep drinks down. Potassium rose from 3.1 to 3.8 mmol/L by the next morning, while loose stools continued."),
        dict(visitId=visits["2023-07-10"], title="A correction and a treatment change",
             detail="The corrected hemoglobin was 10.3 g/dL. The team changed treatment after reviewing persistent symptoms, imaging and low drug levels with antibodies."),
        dict(visitId=visits["2026-04-08"], title="Taking the lead at visits",
             detail="The teen logged a week without pain and asked about the next bowel exam. Symptoms and lab results alone cannot establish healing."),
    ]
    c.focus = ["Pain days", "Stool calprotectin", "C-reactive protein"]
