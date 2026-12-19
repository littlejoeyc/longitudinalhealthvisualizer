# SPDX-License-Identifier: 0BSD
"""A fictional preterm infant grows up using a walker and a wheelchair.

The clinical storyline and invented observations are CC0-1.0. No care schedules
or treatment thresholds should be inferred from these dates or values.
"""
from datetime import date, timedelta
from random import Random
from math import log10


BIRTH = date(2011, 9, 8)
NICU = 'Newborn intensive care'
THERAPY = 'Therapy team'
SCHOOL = 'School team'


def newborn(c):
    """Most of the laboratory history belongs to this one hospitalization."""
    def day(d):
        return (BIRTH + timedelta(days=d)).isoformat()

    v = c.visit(day(0), 'Admission',
                'Born at 25 weeks and one day, weighing 730 g. Breathing support, IV nutrition and later treatment of bowel inflammation prolonged the stay. Discharge followed a period of steady breathing and feeding.',
                'Neonatology', NICU, 'Very early birth', end=day(119))

    def record(d, text, kind='Clinical note', topic='Very early birth'):
        return c.note(v, day(d), kind, text, topic=topic)

    record(0, 'The infant needed a breathing tube and a ventilator shortly after birth. The team gave surfactant for respiratory distress and checked blood gases through an arterial line after adjustments.', 'Treatment')
    record(0, 'Started IV nutrition with close glucose and salt checks. A blood culture was sent before antibiotics. No culture result was available at admission.', 'Clinical note', 'Feeding')
    caffeine = record(1, 'The neonatal team started caffeine for pauses in breathing. The infant still needed the ventilator. Staff continued to record pauses and heart rate changes.', 'Treatment', 'Breathing')
    c.review(caffeine, 'Caffeine citrate', 'historical', 'Started for pauses in breathing during the neonatal stay.',
             monitoring='Staff tracked pauses, heart rate and breathing support.', followUp='The November 25, 2011 note records the end of caffeine after a period without significant pauses.', group='Newborn care')
    record(2, 'Blood culture showed no growth at review. The team stopped the initial antibiotics. They adjusted IV fluids as sodium rose and started small milk feeds through a tube.', 'Treatment', 'Feeding')
    record(3, 'The team treated early jaundice with light therapy. A change in ventilator support led to repeat gas checks. The infant still needed IV nutrition.')
    record(5, 'The red cell count had fallen while the infant was on the ventilator. Staff gave a red cell transfusion after the morning sample and reviewed the later hemoglobin.', 'Treatment', 'Anemia')
    record(6, 'Bilirubin had fallen and light therapy ended. Staff planned a repeat check for a rebound. The arterial line came out after the last gas of the day.')
    record(7, 'Head ultrasound showed brightness around the fluid spaces of the brain. The significance was uncertain and a repeat scan was arranged.', 'Report', 'Development')
    record(9, 'After a brief rise, bilirubin began falling again. Staff advanced milk slowly because the abdomen sometimes became full after feeds.')
    record(11, 'An attempt to move to support through the nose ended after repeated pauses and a rise in carbon dioxide. The team replaced the breathing tube and rechecked gases.', 'Treatment', 'Breathing')
    record(14, 'The morning sample showed anemia and oxygen needs had risen. Staff gave red cells and reassessed breathing and hemoglobin later that day.', 'Treatment', 'Anemia')
    record(17, 'The team moved to nasal pressure support. Carbon dioxide varied with mask leaks, so staff checked mask fit and repeated a gas.', 'Treatment', 'Breathing')
    record(20, 'Milk feeds now provided the full nutrition plan. The team stopped the first course of IV nutrition and watched feeding tolerance.', 'Treatment', 'Feeding')
    record(23, 'Pauses increased overnight. Milk feeds had taken longer, and the team was watching abdominal findings and breathing closely.')
    bowel = record(24, 'Blood in the stool and a swollen abdomen prompted an urgent film. Gas in the bowel wall supported necrotizing enterocolitis. The team stopped milk, drained the stomach, sent cultures and started IV antibiotics. Surgery reviewed the infant.', 'Treatment', 'Bowel illness')
    c.review(bowel, 'IV antibiotics for bowel illness', 'historical', 'Started while the team assessed inflamed bowel and possible infection.',
             monitoring='Abdominal exams, films, cultures, platelets and blood gases.', followUp='The October 11, 2011 review records improved films and completion of antibiotics without an operation.', group='Newborn care')
    record(24, 'The infant needed the breathing tube again. Staff placed an arterial line for frequent gas checks and started IV fluids. The first repeat showed persistent acidity.', 'Treatment', 'Breathing')
    record(25, 'The team restarted IV nutrition. Platelets fell further, lactate began to fall and the abdomen remained swollen. Anemia during ventilation prompted another red cell transfusion after the morning sample.', 'Treatment', 'Bowel illness')
    record(26, 'Blood cultures remained negative at review. The team continued antibiotics for the bowel findings. The film showed no free air and the surgeons continued bedside reviews.', 'Clinical note', 'Bowel illness')
    record(27, 'The latest gas showed less acidity and the platelet count began to recover. Milk remained on hold while the bowel recovered.', 'Clinical note', 'Bowel illness')
    record(29, 'Less swelling and no new gas in the bowel wall on follow-up imaging. The team removed the arterial line late in the day. Heel samples continued during ventilator changes.', 'Report', 'Bowel illness')
    record(31, 'Repeat head ultrasound showed small cysts in the white matter on both sides. Staff discussed developmental follow-up with the family. The scan could not predict an individual outcome.', 'Report', 'Development')
    record(33, 'Abdominal exams and films had improved enough to complete the antibiotic course today. The surgical team recorded no operation during the episode.', 'Treatment', 'Bowel illness')
    record(34, 'Small milk feeds resumed by tube. Staff tracked stools, abdominal size and glucose while IV nutrition continued.', 'Treatment', 'Feeding')
    record(37, 'The breathing tube came out. The infant remained on nasal pressure support, with occasional pauses. Staff reassessed ventilation after the change.', 'Treatment', 'Breathing')
    record(40, 'Feeds advanced more slowly after two episodes of vomiting. The abdomen remained soft. The team checked direct bilirubin and liver tests during the second period of IV nutrition.', 'Clinical note', 'Feeding')
    record(45, 'More frequent pauses and a further fall in hemoglobin led to a red cell transfusion. Staff continued to monitor breathing after the transfusion.', 'Treatment', 'Anemia')
    record(48, 'Milk again supplied the full feeding plan. Staff stopped IV nutrition and tracked direct bilirubin as feeds increased.', 'Treatment', 'Feeding')
    record(53, 'A follow-up eye exam showed immature retinal vessels. The eye team arranged repeat exams while the infant remained in hospital.', 'Report', 'Development')
    record(56, 'Milk fortification continued. The dietitian reviewed mineral results and growth as the team moved toward less nasal pressure.', 'Clinical note', 'Feeding')
    record(62, 'An attempt at lower flow brought more breathing effort. Staff returned to the previous support and arranged another gas.', 'Treatment', 'Breathing')
    record(65, 'Pauses and pallor accompanied anemia on the morning count. Staff gave red cells, then checked breathing and hemoglobin again.', 'Treatment', 'Anemia')
    record(70, 'More than a week after the first attempt to lower support, the infant settled on low-flow oxygen. The team reviewed the next steps for bottle feeding.', 'Clinical note', 'Breathing')
    record(76, 'Still using oxygen at 36 weeks of postmenstrual age. The neonatal team documented bronchopulmonary dysplasia, a lung condition associated with very early birth.', 'Clinical note', 'Breathing')
    off = record(78, 'Staff stopped caffeine after several days without important breathing pauses. Monitoring continued during sleep and feeds.', 'Treatment', 'Breathing')
    c.review(off, 'Caffeine citrate', 'inactive', 'Stopped after the team reviewed the pattern of breathing pauses.',
             monitoring='Continued observation in the nursery.', followUp='No restart was recorded before discharge on January 5, 2012.', group='Newborn care')
    record(82, 'Bottle feeds led to tiring and brief falls in oxygen. The feeding team tried shorter feeds with breaks. The remaining milk went through the nose tube.', 'Clinical note', 'Feeding')
    record(88, 'A room-air trial ended when oxygen levels fell during sleep. Low-flow oxygen resumed. The next review included another gas.', 'Treatment', 'Breathing')
    record(92, 'Stable breathing in room air on the repeat trial. Staff continued watching during feeds and overnight.', 'Clinical note', 'Breathing')
    record(97, 'The eye team saw further vessel growth and no indication for a procedure. Another exam was booked.', 'Report', 'Development')
    record(104, 'MRI near the due date showed white matter injury around both ventricles. The family accepted referral for early developmental support. The timing and cause of the injury remain uncertain.', 'Report', 'Development')
    record(109, 'The last feeds by tube were this week. The family practiced bottle pacing with the feeding team.', 'Clinical note', 'Feeding')
    record(115, 'The discharge review covered interval growth, the blood count and the earlier bilirubin rise. Family and team arranged a weight and feeding check.', 'Clinical note', 'Feeding')
    iron = record(119, 'Discharged in room air with paced bottle feeds. Oral iron was on the discharge plan after anemia of prematurity. The pediatrician agreed to recheck the blood count and intake.', 'Treatment', 'Anemia')
    c.review(iron, 'Oral iron', 'historical', 'Included in the infant discharge plan.', monitoring='Feeding history and follow-up blood counts.',
             followUp='On September 14, 2012 the pediatrician documented the end of supplementation.', group='Newborn care')

    for d, kg, length, head in [
        (0, .730, 32, 22.8), (4, .650, None, None), (10, .745, 33, 23.4),
        (17, .860, 34.5, 24.2), (24, .945, 35, 25), (31, .990, 35.6, 25.5),
        (40, 1.155, 37, 26.8), (48, 1.310, 38.5, 27.8), (56, 1.515, 40, 28.6),
        (65, 1.735, 41.5, 29.7), (76, 2.020, 43, 30.8), (88, 2.335, 45, 32),
        (97, 2.560, 46.5, 32.9), (104, 2.775, 47, 33.3), (115, 3.065, 48.5, 34.1),
        (119, 3.165, 49, 34.4)]:
        growth(c, v, day(d), NICU, kg, length, head)

    def lab(d, panels, time='05:20', **values):
        c.lab(v, day(d), panels, time=time, source='Newborn laboratory', profile='preterm', **values)

    # Separate specimens for the nursery analyzer. The schedule changes after
    # extubation, during the bowel illness and as respiratory support tapers.
    # Each line states day offset, collection hours, story pCO2, bicarbonate,
    # lactate, sodium and hemoglobin before small within-day variation.
    gases = [
        (0,  [1,3,6,9,13,17,22], 54, 21, 3.1, 136, 15.8),
        (1,  [2,6,11,15,20], 48, 21, 2.0, 140, 14.9),
        (2,  [1,5,10,16,22], 47, 21, 1.8, 145, 13.7),
        (3,  [3,8,14,19], 53, 22, 1.7, 147, 12.9),
        (4,  [1,7,13,19], 51, 22, 1.6, 143, 11.7),
        (5,  [2,9,18], 48, 23, 1.7, 140, 10.3),
        (6,  [1,7,13,21], 48, 23, 1.5, 138, 13.2),
        (7,  [3,9,15,21], 52, 23, 1.6, 136, 12.9),
        (8,  [4,12,20], 52, 24, 1.4, 137, 12.5),
        (9,  [5,17], 49, 24, 1.5, 138, 11.9),
        (10, [6,18], 47, 24, 1.4, 137, 11.6),
        (11, [4,11,14,19], 54, 25, 2.0, 135, 11.2),
        (12, [2,10,18], 49, 24, 1.6, 136, 10.6),
        (13, [4,15], 52, 25, 1.5, 137, 10.3),
        (14, [4,17], 51, 25, 1.7, 138, 9.6),
        (15, [5,19], 48, 25, 1.4, 137, 12.5),
        (16, [5,17], 49, 25, 1.5, 136, 12.2),
        (17, [4,12,18], 53, 25, 1.6, 137, 11.9),
        (18, [6,17], 55, 26, 1.6, 135, 11.6),
        (19, [5], 52, 26, 1.4, 134, 11.2),
        (20, [5,16], 51, 25, 1.4, 136, 11.0),
        (21, [5], 49, 25, 1.3, 137, 10.8),
        (22, [6,19], 52, 26, 1.6, 136, 10.6),
        (23, [5,21], 54, 25, 2.1, 135, 10.3),
        (24, [2,5,8,11,15,19,23], 47, 18, 3.9, 132, 9.8),
        (25, [3,7,11,15,19,23], 45, 19, 2.9, 133, 8.9),
        (26, [4,8,13,18,22], 47, 21, 2.2, 135, 11.9),
        (27, [3,9,15,21], 48, 22, 1.8, 136, 11.7),
        (28, [4,10,16,22], 49, 23, 1.6, 137, 11.3),
        (29, [5,12,20], 50, 24, 1.7, 138, 11.1),
        (30, [4,12,20], 53, 25, 1.6, 137, 11.1),
        (31, [3,11,19], 53, 25, 1.4, 136, 10.9),
        (32, [5,13,21], 51, 25, 1.5, 135, 10.7),
        (33, [6,18], 49, 25, 1.3, 137, 10.6),
        (34, [4,17], 52, 26, 1.6, 136, 10.5),
        (35, [5,18], 53, 26, 1.5, 137, 10.3),
        (36, [4,16], 50, 26, 1.5, 136, 10.2),
        (37, [5,12,19], 55, 26, 1.7, 135, 10.1),
        (38, [5,17], 54, 27, 1.5, 136, 10.0),
        (39, [5], 52, 27, 1.4, 137, 9.8),
        (40, [4,15], 54, 27, 1.7, 135, 9.7),
        (41, [6], 53, 26, 1.6, 136, 9.5),
        (42, [5], 54, 27, 1.4, 136, 9.3),
        (43, [5], 55, 27, 1.5, 137, 9.2),
        (44, [6,21], 56, 27, 1.9, 136, 8.9),
        (45, [4,18], 54, 27, 1.8, 136, 8.5),
    ]
    rng = Random(2501)
    for d, hours, pco2, bicarb, lactate, na, hb in gases:
        arterial = d < 7 or 24 <= d <= 29
        label = 'Arterial whole blood' if arterial else 'Capillary whole blood'
        for hr in hours:
            time = '%02d:%02d' % (hr, rng.choice([1,7,11,16,24,27,34,42,49,53]))
            co2 = pco2 + rng.randint(-4, 4)
            if d == 11:
                co2 = {4:48, 11:62, 14:70, 19:51}[hr]
            ph = round(6.1 + log10((bicarb + rng.uniform(-1.0, 1.0))/(.03 * co2)), 2)
            extra = {'po2': rng.randint(54, 79)} if arterial else {}
            lab(d, 'agas' if arterial else 'gas', time, ph=ph, pco2=co2, **extra)
            if not arterial and hr != hours[0] and d not in (11, 14, 17, 37, 45):
                continue
            rise = {5:3.2, 14:3.1, 25:3.2, 45:3.0}.get(d, 0) if hr >= 15 else 0
            sugar = 124 if 24 <= d <= 26 else 101 if d < 6 else 89
            for test, value, unit in [
                ('Sodium', na + rng.choice([-1,0,0,1]), 'mmol/L'),
                ('Potassium', round(rng.uniform(4.0,5.4),1), 'mmol/L'),
                ('Ionized calcium', round(rng.uniform(1.11,1.32),2), 'mmol/L'),
                ('Glucose', sugar + rng.randint(-18, 24), 'mg/dL'),
                ('Lactate', round(lactate + rng.uniform(-.3,.3),1), 'mmol/L'),
                ('Hemoglobin', round(hb + rise + rng.uniform(-.25,.25),1), 'g/dL')]:
                c.result(v, day(d), test, value, unit, 'Nursery analyzer', specimen=label,
                         panel='Bedside blood chemistry', time=time, lab=True)
    # As the infant grows, gas-only checks replace the larger bedside panel.
    for d, time, ph, pco2 in [
        (46,'05:24',7.34,54), (47,'06:10',7.33,56), (49,'04:58',7.36,50),
        (51,'05:31',7.32,56), (53,'05:03',7.35,52), (55,'05:50',7.34,54),
        (58,'05:12',7.36,50), (62,'16:15',7.30,61), (63,'05:00',7.34,54),
        (65,'05:41',7.33,56), (65,'18:24',7.36,53), (68,'05:36',7.36,51),
        (70,'16:21',7.34,52), (73,'04:41',7.36,50), (76,'05:38',7.35,51),
        (81,'05:12',7.37,48), (88,'14:53',7.34,52), (92,'10:04',7.38,46)]:
        lab(d, 'gas', time, ph=ph, pco2=pco2)
    lab(65, 'hb', '18:24', hb=11.6)

    # Count trends before and after transfusions and around bowel inflammation.
    # Differential only on specified collections. Additional reviews used Hb alone.
    for d, hb, mcv, wbc, plt, neut in [
        (0,15.9,112,8.5,177,42), (1,14.8,111,11.9,168,58), (3,12.8,110,13.3,180,None),
        (5,10.4,109,14.4,195,None), (8,12.4,104,12.1,212,None),
        (11,11.3,104,13.5,242,53), (14,9.5,103,12.6,285,None),
        (17,11.8,100,10.3,313,None), (21,10.7,101,9.6,336,None),
        (24,9.7,99,5.3,143,58), (25,8.8,99,4.2,89,52), (26,11.8,97,6.1,96,52),
        (27,11.6,98,8.7,116,54), (28,11.2,97,12.8,157,59),
        (30,11.0,97,14.3,206,55), (33,10.6,98,11.7,341,48),
        (37,10.0,97,10.5,434,None), (40,9.6,98,11.2,452,38),
        (45,8.5,97,10.1,409,37), (56,10.0,95,9.5,378,None),
        (65,8.4,96,10.6,367,34), (76,10.3,93,9.1,336,None),
        (92,9.4,93,8.2,389,None), (115,10.7,91,9.5,367,None)]:
        options = {'neut':neut} if neut is not None else {}
        lab(d, 'cbc diff' if options else 'cbc', '01:18' if d == 0 else '05:20',
            hb=(hb,'L') if hb < 9 else hb, mcv=mcv, wbc=wbc,
            plt=(plt,'L') if plt < 120 else plt, **options)
    for d, time, hb, plt in [(24,'15:23',9.4,112),(25,'20:01',12.0,84),(26,'16:33',11.7,101)]:
        lab(d, 'hb plt', time, hb=hb, plt=(plt,'L'))
    for d, crp in [(1,1.7), (11,1.2), (24,18), (25,68), (26,53), (28,24), (30,11), (33,4), (40,2.7)]:
        lab(d, 'crp', crp=(crp,'H') if crp>10 else crp)

    # IV nutrition, fluid shifts and recovery. Each tuple has the actual
    # intended number of separate components, without duplicate bilirubins.
    liver = {
        # total and direct bilirubin, albumin, protein, AST, ALT and ALP
        5:(3.7,.4,2.5,4.1,34,10,264), 12:(3.2,.6,2.6,4.2,36,14,323),
        19:(2.2,.7,2.7,4.3,32,16,361), 24:(2.1,.8,2.4,4.0,59,19,343),
        33:(2.4,1.2,2.5,4.2,54,25,386), 40:(2.7,1.7,2.7,4.3,70,38,445),
        47:(2.6,1.6,2.8,4.6,63,35,503), 56:(1.8,1.1,3.0,4.8,54,30,527),
        76:(.9,.4,3.3,5.0,46,28,436), 115:(.4,.1,3.7,5.4,33,23,356)}
    for d, na, co2, bun, cr, sugar, ca, phos in [
        (0,136,21,12,.76,107,8.3,5.2), (1,141,22,19,.89,116,8.0,4.9),
        (2,145,22,26,1.02,102,8.6,4.4), (3,147,22,30,1.08,126,9.1,4.0),
        (4,142,22,29,1.03,110,9.3,4.3), (5,140,23,27,.97,93,9.4,4.8),
        (6,138,24,23,.94,98,9.6,4.9), (8,137,24,19,.87,99,9.7,5.1),
        (10,137,25,17,.79,88,9.5,5.3), (11,135,25,18,.77,103,9.6,5.4),
        (12,136,24,17,.76,89,9.7,5.6), (15,137,25,16,.68,77,9.5,5.5),
        (17,136,26,14,.63,91,9.7,5.6), (19,134,26,13,.61,78,9.9,5.8),
        (24,132,18,21,.67,123,8.8,5.0), (25,133,19,25,.72,138,8.6,4.8),
        (26,135,22,24,.68,113,9.0,4.5), (27,136,22,20,.61,94,9.2,4.6),
        (28,137,24,19,.55,87,9.3,4.8), (29,138,25,17,.51,86,9.7,5.1),
        (31,136,25,15,.49,96,9.5,5.2), (33,137,26,16,.48,89,9.8,5.5),
        (35,137,27,17,.47,99,9.6,5.3), (37,135,27,15,.45,85,9.5,5.5),
        (40,135,27,15,.44,79,9.4,5.2), (43,137,28,14,.43,91,9.7,5.3),
        (47,136,27,12,.42,86,9.5,5.2), (49,136,28,11,.39,82,9.7,5.5),
        (56,137,27,10,.37,93,9.8,5.4), (65,136,28,12,.36,88,9.7,5.6),
        (76,137,27,9,.32,75,9.9,5.9), (115,139,25,8,.27,81,9.8,6.0)]:
        options = {}
        if d in liver:
            b, direct, albumin, protein, ast, alt, alp = liver[d]
            options.update(bili=b, direct_bili=(direct,'H') if direct>1 else direct,
                           albumin=albumin, protein=protein, ast=ast, alt=alt, alp=alp)
        lab(d, 'cmp direct_bili mg phos' if options else 'bmp mg phos',
            '11:32' if d==0 else '05:20', na=(na,'H') if d==3 else na, co2=co2, bun=bun,
            cr=cr, glucose=sugar, ca=ca, phos=phos, **options)
    for d, value in [(1,3.7),(2,5.3),(3,6.4),(4,5.0),(6,3.0),(7,4.2),(8,4.7),(9,4.3),(10,3.8)]:
        lab(d, 'bilirubin', bili=value)
    for d, mg in [(1,77),(2,116),(3,139),(4,151),(12,129),(19,101),(26,135),
                  (27,144),(28,158),(29,163),(33,144),(40,131),(47,112)]:
        c.result(v, day(d), 'Triglycerides', mg, 'mg/dL', 'Newborn laboratory',
                 specimen='Serum', panel='IV nutrition', time='05:20', lab=True)
    for d, sugar in [(0,79),(1,92),(2,121),(3,118),(4,115),(5,104),(6,99),(7,107),(8,83),
                     (10,98),(12,104),(14,94),(16,91),(18,83),(20,72),(24,132),(25,121),
                     (26,119),(27,87),(28,103),(30,90),(32,97),(34,88),(36,92),(38,80),
                     (40,83),(42,79),(44,85),(46,90),(48,75),(49,79)]:
        c.result(v, day(d), 'Glucose', sugar, 'mg/dL', 'Nursery meter', specimen='Capillary whole blood',
                 panel='Feeding and IV transitions', time='21:39', lab=True)


def growth(c, v, d, source, kg, cm=None, head=None):
    if kg is not None:
        c.result(v, d, 'Weight', kg, 'kg', source, panel='Growth')
    if cm is not None:
        is_length = d < '2014-01-01'
        c.result(v, d, 'Recumbent length' if is_length else 'Height', cm, 'cm', source, panel='Growth',
                 note='' if is_length else 'Standing with support. Posture can affect the measurement.')
    if head is not None:
        c.result(v, d, 'Head circumference', head, 'cm', source, panel='Growth')


def feeding(c):
    admit = c.visit('2012-05-17', 'Admission',
                    'An infant with a history of chronic lung disease arrived with a fever, wet cough, poor intake and labored breathing. A chest film showed an opacity at the right lung base. The team treated pneumonia and dehydration.',
                    'Pediatrics', 'Children’s ward', 'Breathing and feeds', end='2012-05-23')
    def lab(d, time, panels, **values):
        c.lab(admit, '2012-05-%02d' % d, panels, time=time, profile='infant', **values)

    lab(17, '10:32', 'vgas lactate', ph=7.28, pco2=54, lactate=2.7)
    lab(17, '10:44', 'cbc diff cmp crp', wbc=(20.4,'H'), neut=68, plt=396, hb=10.8, mcv=81,
        crp=(62,'H'), na=146, co2=23, bun=23, cr=.37, glucose=113, albumin=3.6, bili=.3)
    lab(17, '15:21', 'vgas', ph=7.32, pco2=49)
    lab(17, '19:42', 'na k cl co2', na=143, k=4.1, cl=109, co2=23)
    tx = c.note(admit, '2012-05-17', 'Treatment',
                'High-flow oxygen and IV fluids started on arrival. The team gave IV antibiotics for pneumonia. Feeds by mouth were held because of breathing effort and coughing with bottles. Aspiration was one possible contributor.')
    c.review(tx, 'Antibiotics for pneumonia', 'historical', 'Started in hospital while cultures and a feeding review were pending.',
             monitoring='Breathing effort, oxygen need and fluid intake.', followUp='The ward recorded completion of the course on May 23, 2012.', group='Infant admission')
    lab(18, '05:41', 'cbc diff bmp crp', wbc=16.5, neut=59, plt=345, hb=10.1, mcv=82, crp=(76,'H'),
        na=142, co2=24, bun=14, cr=.29, glucose=85)
    lab(18, '05:50', 'vgas', ph=7.35, pco2=46)
    c.note(admit, '2012-05-18', 'Clinical note',
           'Breathing eased and urine output picked up. C-reactive protein rose on the first repeat despite the easier breathing. Staff restarted tube feeds and reduced IV fluid.')
    lab(19, '05:23', 'bmp', na=139, co2=25, bun=11, cr=.27, glucose=91)
    c.note(admit, '2012-05-19', 'Clinical note', 'The team moved to low-flow oxygen. The blood culture had shown no growth so far. A feeding specialist saw coughing during a small bottle trial.')
    lab(20, '06:40', 'cbc diff crp', wbc=11.4, neut=40, plt=431, hb=10.3, mcv=82, crp=(24,'H'))
    c.note(admit, '2012-05-20', 'Clinical note', 'Fever settled and the repeat inflammation marker fell. The infant remained on tube feeds while the team arranged a swallow study.')
    c.note(admit, '2012-05-21', 'Report', 'A video swallow study showed some thin liquid entering the airway. The study could not establish the cause of the pneumonia. The team planned supervised feeding practice alongside tube feeds.', specialty='Feeding therapy', source='Swallow team')
    c.note(admit, '2012-05-23', 'Treatment', 'Antibiotic course completed. Breathing comfortably in room air. The family practiced using the temporary feeding tube and arranged follow-up with the feeding team.')
    return admit


def early_visits(c):
    # Each entry is a separate encounter. Co-occurring services are noted in
    # the narrative instead of duplicating the visit.
    entries = [
        ('2012-01-06','Pediatrics','Checked weight the day after discharge. The family described long feeds with breaks and continued iron.',3.18,49),
        ('2012-01-12','Feeding therapy','The infant tired near the end of a bottle. The family practiced pauses and brought the feeding log.',3.30,None),
        ('2012-01-19','Ophthalmology','Retinal vessels had developed further. The eye team arranged one more check in the nursery screening program.',None,None),
        ('2012-02-03','Pediatrics','Reviewed the nursery anemia and recent growth. The pediatrician kept the iron plan after the follow-up count.',3.82,52),
        ('2012-02-16','Ophthalmology','The eye team closed the intensive retinal screening series and arranged a later vision review.',None,None),
        ('2012-03-01','Pulmonology','No oxygen used at home. The family noticed noisy breathing late in a feed and agreed to a feeding review.',4.29,54.5),
        ('2012-03-22','Developmental pediatrics','Around three months past the due date, head control was emerging. The team saw less varied leg movement and referred to early therapy.',4.67,56),
        ('2012-04-10','Physical therapy','The infant turned more easily toward one side during floor play. The therapist and family tried supported positions for reaching.',None,None),
        ('2012-04-26','Feeding therapy','Cough with faster bottle flow. The infant finished a short observed feed with pauses. The team arranged another review.',5.1,None),
        ('2012-05-25','Pediatrics','Breathing stayed comfortable after discharge. The tube shifted during one feed, and the family reviewed the home support plan with nursing.',5.32,59),
        ('2012-06-07','Feeding therapy','The family brought a log of tube feeds and supported oral practice. Intake varied with fatigue. The team postponed a larger oral trial.',5.61,None),
        ('2012-06-28','Developmental pediatrics','At about six months corrected age, leg stiffness limited rolling and sitting. The team reviewed the earlier scan and referred to neurology.',5.94,61.5),
        ('2012-07-12','Neurology','Examination showed brisk reflexes and increased tone in both legs. The team discussed a high likelihood of cerebral palsy and continued early therapy.',None,None),
        ('2012-07-27','Physical therapy','Worked on rolling to reach toys and sitting with support. The family preferred floor play to longer sessions in a seat.',None,None),
        ('2012-08-09','Feeding therapy','A repeat video study showed no airway entry during a small, paced trial with the selected flow. The team kept tube support for longer feeds.',6.52,None),
        ('2012-09-14','Pediatrics','Recent food intake and the infant blood count were reviewed as the family prepared to use the tube less often.',6.91,65),
        ('2012-10-04','Occupational therapy','A more supportive seat freed both hands for play. The therapist checked the tray height and side supports with the family.',None,None),
        ('2012-10-25','Feeding therapy','The family reported three weeks of adequate oral intake on the specialist plan. The team removed the nose tube and arranged a weight check.',7.34,None),
        ('2012-11-09','Pediatrics','Weight had risen since tube removal. The family reported occasional coughing on tired days and kept the feeding appointment.',7.47,67),
        ('2012-12-13','Neurology','Persistent bilateral leg stiffness, brisk reflexes and delayed motor skills supported a clinical diagnosis of bilateral spastic cerebral palsy. The team discussed a range of possible mobility options.',None,None),
        ('2013-01-15','Rehabilitation','The family wanted stable sitting for meals and room to reach for toys. Rehabilitation arranged a seating and supported-standing assessment.',None,None),
        ('2013-02-05','Orthopedics','The first hip surveillance film showed both hips seated. The team recorded hip movement and arranged follow-up through growth.',None,None),
        ('2013-03-14','Pediatrics','Reviewed growth and feeding after the first winter without the tube. The family still used the feeding plan for drinks.',8.56,72.5),
        ('2013-04-09','Physical therapy','Practiced moving from side sitting to a supported kneel. Stiffness was more noticeable when tired.',None,None),
        ('2013-06-11','Feeding therapy','Cough was less frequent during observed cup practice. The family kept a supported seat and pauses for longer meals.',None,None),
        ('2013-08-22','Rehabilitation','Supported stepping was easier with ankle support. The team discussed braces and ways to move independently at floor level.',None,None),
        ('2013-10-03','Orthotics','Fitted ankle-foot braces. The family practiced fastening the straps and arranged a skin and fit review.',None,None),
        ('2013-11-07','Orthotics','A red mark beneath one strap resolved after the brace was removed. The orthotist changed the strap position.',None,None),
        ('2013-12-12','Developmental pediatrics','Two years past the due date. The child moved around the floor and sat to play, using both hands to pull to a supported stand.',9.87,79),
        ('2014-01-21','Physical therapy','The child tried two walking frames. A rear frame left room to reach forward to a play table.',None,None),
        ('2014-03-04','Orthopedics','Hip movement remained similar at this review. The team discussed keeping hip checks separate from decisions about walking aids.',None,None),
        ('2014-05-07','Occupational therapy','The family explored wheeled seating for outdoor play. A lower footrest gave better support during turns.',None,None),
        ('2014-06-23','Pediatrics','Reviewed growth and meal length. The child ate family meals with adapted seating and still tired on busy days.',11.23,85),
        ('2014-08-26','Rehabilitation','A rear walker helped with a few steps between play stations. The family requested a wheelchair trial for preschool outings.',None,None),
        ('2014-10-09','Occupational therapy','Tried a small manual wheelchair at preschool. The child could reach both wheels and wanted help on the ramp.',None,None),
        ('2014-12-04','Physical therapy','Practiced moving between the chair and a play bench with assistance. The family chose a lower bench at home.',None,None),
        ('2015-02-12','Orthotics','Growth had made the braces short at the toes. The team took new measurements and checked shoe space.',None,None),
        ('2015-04-16','Rehabilitation','The child used the walker across a small room and the chair for the playground path. Preschool asked about an easier doorway.',None,None),
        ('2015-06-11','Occupational therapy','Practiced opening the preschool door with the walker nearby. The teacher arranged extra room around the handle.',None,None),
        ('2015-08-24','Pediatrics','Discussed starting school and meal breaks. The family wanted the child to reach play areas with friends.',13.8,96)]
    for d, specialty, text, kg, cm in entries:
        kind = 'Therapy' if specialty.endswith('therapy') else 'Clinic'
        v = c.visit(d, kind, text, specialty, specialty+' team', 'Early development')
        growth(c, v, d, 'Growth clinic', kg, cm)
        if d == '2012-02-03':
            c.lab(v,d,'cbc retic',source='Clinic lab',profile='infant',hb=10.9, mcv=88, retic=3.3, plt=388)
            c.note(v,d,'Clinical note','Hemoglobin was close to the last nursery count. The family brought the discharge list and confirmed iron use.')
        if d == '2012-09-14':
            c.lab(v,d,'cbc ferritin',source='Clinic lab',profile='infant',hb=11.8, mcv=80, ferritin=31, plt=351)
            n = c.note(v,d,'Treatment','After reviewing the blood count and iron intake from feeds, the pediatrician recorded the end of the infant iron supplement.')
            c.review(n,'Oral iron','inactive','The pediatrician ended the infant course at this review.',
                     monitoring='Reviewed hemoglobin, ferritin and the feeding plan.',followUp='The team reviewed weight on October 25 and November 9, 2012 during the transition off tube feeds.')


def surgery(c):
    pre = c.visit('2022-02-25', 'Clinic', 'The anesthesia team reviewed the early lung history and feeding difficulties before planned leg surgery. The child no longer needed breathing or feeding support.',
                  'Anesthesiology', 'Surgical team', 'Preoperative review')
    c.lab(pre,'2022-02-25','cbc bmp',time='13:32',hb=(12.9,'',11.5,15.5),mcv=86,wbc=6.8,plt=284,cr=.45)
    c.note(pre,'2022-02-25','Clinical note','The team reviewed the blood count and kidney tests. The family and team planned for possible surgical blood loss and assistance with transfers.')
    v = c.visit('2022-03-08','Planned admission',
                'Multilevel surgery included realignment of both thigh bones and soft tissue lengthening. Pain, nausea and anemia affected early recovery. The team arranged wheelchair access and transfer training before discharge.',
                'Orthopedics','Surgical team','Leg surgery',end='2022-03-14')
    def panel(d, time, panels, **kw):
        c.lab(v,'2022-03-%02d' % d,panels,time=time,**kw)
    panel(8,'10:12','agas lactate hb',ph=7.39,pco2=40,po2=158,lactate=1.1,hb=12.3)
    panel(8,'13:08','agas lactate hb',ph=7.34,pco2=41,po2=141,lactate=1.8,hb=10.1)
    panel(8,'17:02','cbc bmp',hb=(9.4,'L',11.5,15.5),wbc=13.9,plt=218,na=136,co2=22,cr=.46,glucose=127)
    n = c.note(v,'2022-03-08','Treatment','The team used regional pain relief and acetaminophen after surgery. Operative blood loss prompted repeat blood counts. Staff checked alertness and comfort before assisted transfers.')
    c.review(n,'Acetaminophen','historical','Used during the surgical admission with regional pain relief.',
             monitoring='Comfort at rest and during transfers.',followUp='The March 14, 2022 discharge plan was temporary. The family described occasional use separately on August 21, 2025.',group='Surgery and recovery')
    panel(9,'05:57','cbc bmp',hb=(8.5,'L',11.5,15.5),wbc=12.8,plt=202,na=(133,'L',135,145),co2=22,cr=.42,glucose=109)
    panel(9,'15:46','hb na',hb=(8.4,'L',11.5,15.5),na=(134,'L',135,145))
    n = c.note(v,'2022-03-09','Treatment','The child felt dizzy during the first transfer and vomited after breakfast. Staff helped the child rest, treated nausea with ondansetron and adjusted IV fluids. The repeat hemoglobin was similar to the morning value.')
    c.review(n,'Ondansetron','historical','Used for nausea after surgery.',monitoring='Food and fluid tolerance during recovery.',
             followUp='Nausea eased by March 10, 2022. The March 14 discharge list did not include it.',group='Surgery and recovery')
    panel(10,'06:02','cbc bmp',hb=(8.6,'L',11.5,15.5),wbc=10.7,plt=211,na=137,co2=24,cr=.43)
    c.note(v,'2022-03-10','Clinical note','Nausea eased, sodium rose and the child drank more. The team stopped IV fluids and continued to observe the anemia without a transfusion.')
    c.note(v,'2022-03-11','Clinical note','The family practiced assisted transfers with a board. Leg supports on the usual wheelchair needed adjustment before the ride home.',specialty='Occupational therapy',source=THERAPY)
    panel(12,'07:04','hb',hb=(9.0,'L',11.5,15.5))
    c.note(v,'2022-03-12','Clinical note','The repeat hemoglobin was higher. No dizziness during the short transfer session today. Fatigue still limited time out of bed.')
    c.note(v,'2022-03-14','Treatment','The family took home a loan wheelchair with leg supports and a short-term pain plan. The child left with assisted transfers, restricted weight bearing and orthopedic follow-up.')
    follow = c.visit('2022-04-01','Follow-up','The pediatrician reviewed fatigue and appetite after surgery. The child could stay up longer to see friends. The family still needed help with transfers.',
                     'Pediatrics','Primary care','Anemia after surgery')
    c.lab(follow,'2022-04-01','cbc retic',source='Clinic lab',time='10:46',hb=(10.9,'L',11.5,15.5),mcv=86,plt=396,wbc=7.8,retic=2.8)
    c.note(follow,'2022-04-01','Clinical note','The count had improved since discharge but hemoglobin remained below the lab interval. A follow-up count was arranged.')
    later = c.visit('2022-05-23','Follow-up','The family described fewer naps but fatigue after therapy. The pediatrician repeated the blood count to reassess postoperative anemia.',
                    'Pediatrics','Primary care','Anemia after surgery')
    c.lab(later,'2022-05-23','cbc',source='Clinic lab',time='15:13',hb=(12.5,'',11.5,15.5),mcv=85,wbc=6.5,plt=308)
    c.note(later,'2022-05-23','Clinical note','Hemoglobin was back inside this lab’s interval. The result did not explain how much energy the school day would take.')
    return v


def participation(c, operation):
    # Keep the original parent, classroom and therapist observations separate.
    # A formal school access review is a distinct visit only when documented.
    descriptions = [
        'Tried the short indoor walk with a walker. The child wanted an easy way to keep up with friends at playtime.',
        'Practiced starting at the classroom door. The child preferred to stop at the bench before the return trip.',
        'The child could turn the walker around a wider table. The therapist shared the setup with school staff.',
        'The therapist checked how walking with a bag changed balance. A basket left the handles free.',
        'The child chose the walker for a short game and asked for a push back to the room afterward.',
        'Tried two floor surfaces. The child wanted help with the lip between the carpet and tile.',
        'The child used the walker to join a group activity. The therapist checked space to park it within reach.',
        'Practiced stopping beside a desk. The child chose the chair for a longer outing later that day.',
        'The therapist repeated the short walk. School began a separate count of breaks on a longer hallway trip.',
        'The child paused on the return trip after the timed walk. The therapist kept the return separate from the test.',
        'The family reported more aching after full days. The therapist reviewed rest options between activities.',
        'The therapist reviewed a change in knee position with the rehabilitation team and requested a walking assessment.',
        'The child reported feeling tired before the afternoon bell. The therapist asked about recent changes in pain and brace fit.',
        'The therapist reviewed pacing after more days with leg pain. The child wanted both mobility options available.',
        'A short walk with the usual walker provided a comparison before surgery. The child asked about returning to school.',
        'The first short timed walk after surgery needed hands-on help. The therapist recorded it separately and reviewed wheelchair transfers.',
        'The child repeated the short walk and used the chair to reach class. The two trips had different demands.',
        'Turning the walker was still slow. The child wanted to try walking part of the way to lunch without a deadline.',
        'The therapist watched a turn at a mock doorway. The short test used the usual walker.',
        'The therapist recorded a short walk a year after surgery. The child asked for ways to stay alongside friends on busy days.',
        'The child chose a wider path to the activity room. The therapist recorded the straight walk separately from the longer trip.',
        'The child wanted to carry a project to class. The therapist tested safe storage on the walker and chair.',
        'The therapist repeated the short walk two years after surgery. The child still preferred the wheelchair for long outings.',
        'The new classroom had a heavy door. The child practiced positioning the walker while a friend held it open.',
        'The child reported needing more rests during a full day even though the short test changed little.',
        'The child asked to choose a walker or wheelchair each morning and keep the other available. The family wanted help with a detour to the science room.']
    walks = [r for r in c.anchors if r['Measure']=='Walking speed']
    assert len(walks) == len(descriptions)
    therapy = {}
    for r, text in zip(walks, descriptions):
        d = r['Date']
        therapy[d] = c.visit(d,'Therapy',text,'Physical therapy',THERAPY,'Short walk with walker')
    access = {}
    for d,text in [
        ('2019-09-09','The student chose the 50 m route between two fixed doorways. Staff agreed to count rest stops on walker trips and keep wheelchair journeys separate.'),
        ('2022-02-08','The student and team reviewed the 50 m route ahead of surgery. They identified a level entrance and room for a wheelchair near friends.'),
        ('2022-12-08','Back on the 50 m route with the walker, the student requested a seat near the middle. Staff planned more travel time between lessons.'),
        ('2023-03-08','At the one-year review the student preferred to leave with friends. The school team discussed how to make the route work when a class ran late.'),
        ('2024-03-08','At two years the team repeated the same 50 m walker route. The student still wanted the option to use a wheelchair. Staff reviewed access on busier days.')]:
        access[d] = c.visit(d,'School meeting',text,'School access',SCHOOL,'Getting to class')
    for r in c.anchors:
        d, test, value, unit, source = [r[k] for k in ['Date','Measure','Value','Unit','Source']]
        missing = r['Status']=='Wheelchair trip'
        if test=='Walking speed':
            v = therapy[d]
            if r['Status']=='Hands-on help':
                test = 'Walking speed with hands-on help'
                note = 'Walker and hands-on help during the short test. This result has its own series.'
            else:
                note = 'Short indoor test with a walker. Level of help unrecorded. The school trip is a separate observation.'
        elif test=='Leg pain days':
            v = None
            note = 'Family log of days with leg pain over seven days. Zero means no pain days were logged that week.'
        else:
            assert test=='School route breaks'
            v = access.get(d)
            if missing:
                note = 'Wheelchair trip. No walker count. Level of help unknown. Reported by the ' + source.lower() + '.'
            else:
                note = 'Usual 50 m school route with a walker. Level of help unrecorded. Only rest stops were counted.'
        c.result(v,d,test,value,unit,source,panel=r['Group'],note=note,status='missing' if missing else 'final')
    for r in c.original_notes:
        d, text, src = r['Date'],r['Note'],r['Source']
        if src == THERAPY:
            if r['Type']=='Missed visit':
                c.note(None,d,'Other',text,specialty='Physical therapy',source=src,topic='Missed visit')
                continue
            if d not in therapy:
                therapy[d] = c.visit(d,'Therapy',text,'Physical therapy',src,'Eight weeks of therapy')
                continue
            v = therapy[d]
        elif src == SCHOOL:
            v = access.get(d)
        elif src == 'Surgical team':
            v = operation
        else:
            v = None
        group = 'Family observation' if src=='Family' else 'Treatment' if src=='Surgical team' else 'Clinical note'
        c.note(v,d,group,text,source=src,topic='Getting to class' if src==SCHOOL else r['Type'])
    meeting = access['2024-03-08']
    c.note(meeting,'2024-03-08','Report',
           'On the same 50 m walker route, staff counted three breaks in February 2022, five in December 2022 and three in March 2023. The June and September 2022 trips were by wheelchair. Neither has a walking count.',
           topic='Earlier school trips')
    c.note(meeting,'2024-03-08','Family observation',
           'The student liked having enough time to chat on the way to class. On days with an assembly, the student preferred to bring the chair so the group could stay together afterward.',
           source='Student',topic='Time with friends')
    c.note(meeting,'2024-03-08','Clinical note',
           'The school team and therapist compared the short test with the hallway trip. A faster short walk could not tell them how much help the student needed in the hall. Staff agreed to keep both the walker and chair within reach.',
           topic='Access plan')
    return meeting,therapy['2025-09-09']


def rehabilitation(c):
    # Visits address specific needs. The long stretches without blood tests
    # reflect this family's priorities and the scope of the fictional record.
    entries = [
        ('2015-10-22','Orthopedics','Hip films showed stable coverage on both sides. The child reported no hip pain. The team arranged another growth review.'),
        ('2016-01-14','Orthotics','The child had a heel mark after school. The orthotist adjusted padding and arranged a shorter fit check.'),
        ('2016-02-04','Orthotics','The heel mark no longer appeared during a school morning. The child practiced using the new fastener.'),
        ('2016-05-11','Occupational therapy','A classroom chair left both feet dangling. The student tried a footrest while drawing with a friend.'),
        ('2016-11-17','Rehabilitation','Walker height had changed with growth. The therapist and clinician checked hand position and the team arranged new handles.'),
        ('2017-02-23','Orthopedics','Hip motion remained comfortable. Staff discussed leg rotation with the family and planned to watch it during growth.'),
        ('2017-06-01','Occupational therapy','The path to the school bus now included a slope. The family and therapist tried the wheelchair ramp and checked the seating supports.'),
        ('2017-11-08','Orthotics','The brace cuffs were short after growth. The child chose thinner socks for the trial fitting and the family arranged a replacement pair of braces.'),
        ('2018-01-17','Rehabilitation','The new braces fit in the classroom shoes. The student preferred the chair after lunch and wanted room to park it near the group table.'),
        ('2018-05-29','Orthopedics','Hip surveillance remained stable. The child showed less ankle movement with the knee straight. The clinician discussed a brace review.'),
        ('2018-10-11','Occupational therapy','With a deeper seat, the student could carry a lunch tray on the wheelchair table. The team checked clearance under school desks.'),
        ('2019-01-23','Rehabilitation','The playground entrance had a high threshold. The child wanted to reach the paved play area without waiting for a lift. Staff asked the school about access.'),
        ('2019-06-13','Orthotics','Checked ankle support during a turn with the walker. A new strap reduced slipping, and the family kept the old pair as a backup.'),
        ('2019-11-07','Orthopedics','The hips were comfortable on exam. The family described knee aching near the end of the school day. The team asked about timing at the next review.'),
        ('2020-02-06','Occupational therapy','The child tried a lighter backpack carried on the wheelchair and chose a desk close to an open aisle.'),
        ('2020-05-12','Telehealth','Long stretches sitting for lessons were uncomfortable. The therapist and family tried a different chair height at home.'),
        ('2020-10-08','Rehabilitation','Evening leg spasms sometimes interrupted sleep. The family chose a monitored trial for discomfort while continuing the school access plan.'),
        ('2020-11-12','Telehealth','The family noticed fewer night spasms and more sleepiness during morning lessons. The team reviewed whether the trade-off was worthwhile.'),
        ('2020-12-10','Rehabilitation','Morning alertness had returned. The child still had aches after a full school day and the family wanted to review brace comfort.'),
        ('2021-02-11','Orthotics','The braces left marks near the top after prolonged sitting. The orthotist reshaped the edges.'),
        ('2021-04-20','Orthopedics','Hip films remained stable. The clinician saw persistent knee bend and inward leg rotation during walking. The team requested gait analysis.'),
        ('2021-06-15','Gait assessment','Video showed bent knees in stance and inward rotation on both sides. The team discussed whether realignment might help comfort and what recovery would involve.'),
        ('2021-10-07','Rehabilitation','A trial of a different brace changed knee position but made sitting difficult. The child preferred the existing braces for school.'),
        ('2021-11-18','Orthopedics','Orthopedics compared the exam, walking assessment and pain log with the family. They discussed surgery, continued therapy and the option to wait.'),
        ('2022-01-11','Orthopedics','The family chose multilevel surgery after discussing the likely need for more help during recovery. Being with friends remained a priority.'),
        ('2022-02-18','Occupational therapy','At a home equipment visit, the family practiced assisted transfers. A loan chair would need extra leg room.'),
        ('2022-03-18','Physical therapy','At the first home visit after surgery the family practiced bed-to-chair transfers with a board. The wheelchair was the main way to move around.'),
        ('2022-03-24','Orthopedics','The incisions were healing. The team kept the existing restrictions until the next films and addressed a pressure point beneath a strap.'),
        ('2022-03-31','Occupational therapy','The child tried a desk with room for the leg supports. The school agreed to leave a clear path to the table.'),
        ('2022-04-12','Physical therapy','The child could help position the board for transfers. The therapist and family adjusted the setup for a narrower doorway.'),
        ('2022-04-21','Orthopedics','Films showed early healing at both thigh bones. The surgeon cleared a gradual return to supported standing with therapy.'),
        ('2022-04-26','Physical therapy','The child stood briefly with two adults assisting. The session ended early when the legs felt tired.'),
        ('2022-05-05','Physical therapy','The therapist helped the child shift weight between legs. The chair stayed close for breaks.'),
        ('2022-05-12','Orthotics','The team fitted braces for returning to upright activities. The therapist checked shoe fit before the next session.'),
        ('2022-05-19','Physical therapy','Practiced a few assisted steps between rails. The child chose a short second attempt after a rest.'),
        ('2022-05-26','Orthopedics','Interval healing allowed the team to advance supported walking. They planned a repeat film after the summer.'),
        ('2022-06-01','Physical therapy','Practiced starting with the walker and hands-on help. The family wanted the wheelchair at the end of the practice area.'),
        ('2022-06-22','Physical therapy','Practiced asking for help on turns. A therapy aide moved the chair close when the child needed a break.'),
        ('2022-07-14','Physical therapy','A wider turn was easier to manage. The child still wanted to use the chair for the longer trip out of the building.'),
        ('2022-08-18','Occupational therapy','The school team and child tried an accessible route from the bus. Two doors needed someone to hold them open.'),
        ('2022-09-22','Orthopedics','The films showed continued healing. The family described uneven stamina and asked about the time needed to change classes.'),
        ('2022-10-13','Physical therapy','The child walked a short section near the classroom and chose the wheelchair for the rest. No full walker route was attempted.'),
        ('2022-11-10','Rehabilitation','The child wanted to try the usual route again with a place to sit. The school and rehabilitation teams agreed to record stops without a time goal.'),
        ('2023-01-19','Rehabilitation','The family chose an eight-week therapy block to work on pacing, turns and asking for help. The team kept school trips separate from short tests.'),
        ('2023-04-13','Orthopedics','The child reported occasional soreness after busy afternoons. Films showed healed bone at the operative sites. The team planned ongoing review through growth.'),
        ('2023-05-04','Occupational therapy','A heavy door delayed the child on the walk to lunch. School staff tried a different entrance and invited feedback.'),
        ('2023-11-09','Rehabilitation','The child chose the chair for a museum trip and enjoyed staying with the group. An equipment review was arranged after a growth spurt.'),
        ('2024-01-25','Orthotics','The growing child needed longer footplates and more room in the shoes. The family selected a brace design that fit both pairs.'),
        ('2024-04-18','Orthopedics','Knee motion and hip coverage were reviewed two years after surgery. School participation and pain remained part of the follow-up plan.'),
        ('2024-10-10','Occupational therapy','The child practiced boarding the bus with the chair and asked to sit near friends. Staff tried moving the backpack away from the wheels.'),
        ('2025-01-16','Rehabilitation','A longer day of lessons left less energy for the trip home. The child wanted places to rest without having to leave class early.'),
        ('2025-04-24','Orthopedics','Leg aches were intermittent, without a new focal finding on exam. The clinician reviewed comfort, fit and the recent growth spurt.'),
        ('2025-05-15','Orthotics','The child tried a roomier brace after a pressure mark near the ankle. The family asked for a fit check before the new term.'),
        ('2025-08-21','Rehabilitation','The team reviewed brace fit and pain medicines for the new school year. The family asked to keep both the walker and wheelchair available.')]
    for d, label, text in entries:
        specialty = 'Rehabilitation' if label=='Telehealth' else label
        kind = 'Telehealth' if label=='Telehealth' else 'Therapy' if label.endswith('therapy') else 'Clinic'
        v = c.visit(d,kind,text,specialty,specialty+' team','Comfort and mobility')
        if d=='2020-10-08':
            n=c.note(v,d,'Treatment','The clinician and family started a trial of oral baclofen for spasms that disturbed sleep. They planned to review mornings at school as well as nights at home.')
            c.review(n,'Oral baclofen','historical','Trial for uncomfortable night spasms.',monitoring='Sleep, morning alertness and ease of moving around school.',
                     followUp='The family raised morning sleepiness on November 12, 2020.',group='Spasm treatment')
        if d=='2020-11-12':
            n=c.note(v,d,'Treatment','The team and family agreed to a supervised taper of baclofen because morning sleepiness interfered with lessons. They arranged a follow-up to review sleep and pain.')
            c.review(n,'Oral baclofen','historical','Planned a gradual withdrawal after the family described morning sleepiness.',
                     monitoring='School mornings and night spasms.',followUp='The December 10, 2020 review confirmed the end of the trial.',group='Spasm treatment')
        if d=='2020-12-10':
            n=c.note(v,d,'Clinical note','The family confirmed the supervised taper was complete. The child was more alert in class. Leg pain still varied with the day.')
            c.review(n,'Oral baclofen','inactive','Trial ended after review with the family.',monitoring='The team continued to ask about sleep, pain and comfort.',followUp='No restart appears in the August 21, 2025 rehabilitation list.')
        if d=='2025-08-21':
            n=c.note(v,d,'Clinical note','The family confirmed occasional acetaminophen use for leg aches after long days. The clinician kept it on the current list and asked which activities were still uncomfortable.')
            c.review(n,'Acetaminophen','active','The family reported occasional use for leg aches, and the team retained it on the list.',
                     monitoring='Pain days at home, time with friends and the need for rest.',followUp='The timing of individual uses is unknown. The pain log cannot establish an effect.',
                     question='How do we tell when leg pain is keeping our child from activities they enjoy?',teenQuestion='How can I explain which parts of my day hurt?',priority='first')
            n=c.note(v,d,'Clinical note','Ibuprofen appeared on an older school form. The family could not confirm whether the school still held it or whether it had been given. The team requested an updated school list.')
            c.review(n,'Ibuprofen','unclear','An older school form listed it. Availability and use remain unconfirmed.',
                     monitoring='The team requested the school medication record.',followUp='No reply appears in the supplied record.',
                     question='Which list matches what is actually available at school?',teenQuestion='Who can tell me what is on my school list?',priority='next')
    for d, kg, height, text in [
        ('2016-08-30',15.9,102,'The family asked about a school-day snack break and an accessible seat in the cafeteria.'),
        ('2017-08-21',18.2,108,'The family described good appetite and longer outings with the chair. The team reviewed vision follow-up.'),
        ('2018-08-27',20.3,113.5,'The child wanted more time outside at recess. Staff reviewed how to reach the play space.'),
        ('2019-08-29',22.4,119,'The school move involved a longer hall. The family asked staff about places to rest.'),
        ('2020-08-25',24.8,124,'Evening leg tightness was affecting sleep. The pediatrician arranged a rehabilitation visit.'),
        ('2021-08-30',27.3,128.5,'The clinician reviewed recent growth and asked about leg pain on days with more walking.'),
        ('2022-08-25',29.6,134,'The child stood with support for the height check. The clinician noted that posture had changed during recovery.'),
        ('2023-08-31',33.1,140,'The family discussed meal breaks and how fatigue affected participation after school.'),
        ('2024-08-27',38.8,147.5,'The family reported recent growth and asked the team to check brace and chair fit.'),
        ('2025-08-28',43.3,154,'The student raised a new detour to the science room. The family requested an accessibility review with school staff.')]:
        v=c.visit(d,'Clinic',text,'Pediatrics','Primary care','Growth and school')
        growth(c,v,d,'Growth clinic',kg,height)


def build(c):
    newborn(c)
    infant = feeding(c)
    early_visits(c)
    surgery_id = surgery(c)
    access, latest = participation(c, surgery_id)
    rehabilitation(c)
    c.note(latest,'2025-09-09','Question','Which route lets me get to science with friends on days when my legs are tired?',source='Student',topic='Getting to class')
    c.focus=['School route breaks','Walking speed','Leg pain days']
    c.stories=[
        dict(visitId=access,title='Getting to class with friends',
             detail='The school counted three breaks with the walker in March 2023 and one in March 2024 on the same 50 m route. The counts leave out how tiring the day felt.'),
        dict(visitId=surgery_id,title='Recovery after leg surgery',
             detail='Staff treated nausea and adjusted fluids while checking for anemia. The child went home with a wheelchair and help for transfers.'),
        dict(visitId=latest,title='A choice for busy days',
             detail='The student uses a walker between classes and chooses a wheelchair for longer trips. A detour to the science room is still a concern.'),
        dict(visitId=infant,title='Breathing and feeding in infancy',
             detail='The team treated pneumonia with oxygen and antibiotics. A swallow study showed liquid entering the airway, but it could not explain exactly why the baby became ill.')]
