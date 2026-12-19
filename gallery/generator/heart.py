# SPDX-License-Identifier: 0BSD
"""An invented staged repair, transfer and valve follow-up. Synthetic data CC0-1.0."""
from datetime import date, timedelta
from math import log10
from random import Random

A, B = 'Center A', 'Center B'
TRANSFER = '2022-11-15'
SHUNT, REPAIR, VALVE = '2009-11-09', '2010-03-16', '2023-11-13'
CARD = 'Cardiology'
EARLY = 'Newborn shunt'
INFANT = 'Infant repair'
TEEN = 'Valve replacement'
GAP = 'Rhythm report'
RUN = 'Running and stamina'
PPS = 'Fluid around the heart'


def center(d):
    return A if d < TRANSFER else B


def labs(c, v, d, panels, time='08:00', **values):
    profile = ('newborn' if d < '2009-12-04' else 'infant' if d < '2010-11-04'
               else 'child' if d < '2022-11-04' else 'teen')
    c.lab(v, d, panels, time=time, source=center(d) + ' laboratory', profile=profile, **values)


def vitals(c, v, d, weight=None, sat=None, qrs=None, height=None, source=''):
    for test, val, unit, panel in [
        ('Weight', weight, 'kg', 'Growth'),
        ('Length' if d < '2011-11-04' else 'Height', height, 'cm', 'Growth'),
        ('Oxygen saturation', sat, '%', 'Pulse oximetry'),
        ('QRS duration', qrs, 'ms', 'Resting ECG')]:
        if val is not None:
            c.result(v, d, test, val, unit, source or center(d), panel=panel)


def therapy(c, v, d, text, drug, decision, monitoring, outcome, topic, state='historical', **options):
    n = c.note(v, d, 'Treatment', text, topic=topic)
    c.review(n, drug, state, decision, monitoring=monitoring, followUp=outcome, group=topic, **options)


def gases(c, v, d, draws, baseline):
    """One whole-blood panel per timed sample. O2 and lactate trace explicit phases."""
    source = center(d) + ' bedside'
    na, k, cl, co2, glucose, hb = baseline
    for draw in draws.split():
        # HHMM/oxygen/lactate. Optional Hb captures intraoperative dilution.
        stamp, oxygen, lac, *exception = draw.split('/')
        time = stamp[:2] + ':' + stamp[2:]
        r = Random(d + time)
        oxygen, lac = int(oxygen), float(lac)
        pco2 = r.randint(37, 44)
        bicarbonate = co2 - 1.1 + r.uniform(-0.9, 0.8)
        if d in (SHUNT, REPAIR, VALVE):
            bicarbonate = 24 - (lac - 1) * 1.25 + r.uniform(-0.8, 0.5)
        ph = round(6.1 + log10(bicarbonate / (0.03 * pco2)), 2)
        flagged = (lac, 'H') if lac >= 3 else lac
        c.lab(v, d, 'agas lactate', time=time, source=source, ph=ph, pco2=pco2,
              po2=oxygen, lactate=flagged)
        blood_hb = float(exception[0]) if exception else round(hb + r.uniform(-0.3, 0.3), 1)
        # The afternoon checks follow documented replacement during diuresis.
        blood_na = na + r.randint(-2, 1)
        blood_k = round(k + r.uniform(-0.3, 0.3), 1)
        if d == '2010-03-20':
            blood_k = {'0340':3.4, '0852':3.3, '1157':3.7, '1619':3.6, '2134':3.8}[stamp]
        panel = [
            ('Sodium', blood_na, 'mmol/L'),
            ('Potassium', blood_k, 'mmol/L'),
            ('Chloride', cl + r.randint(-1, 2), 'mmol/L'),
            ('Ionized calcium', round(r.uniform(1.11, 1.27), 2), 'mmol/L'),
            ('Glucose', glucose + r.randint(-9, 13), 'mg/dL'),
            ('Hemoglobin', blood_hb, 'g/dL')]
        for test, value, unit in panel:
            c.result(v, d, test + ' (arterial)', value, unit, source,
                     specimen='Arterial whole blood', panel='Arterial blood gas', time=time, lab=True)


def intensive(c, v, start, days):
    """Each row is one dated care note, selected central panels and any arterial runs."""
    for offset, (text, chem, blood, gas) in enumerate(days):
        d = (date.fromisoformat(start) + timedelta(days=offset)).isoformat()
        unit = 'Neonatology' if d < SHUNT else 'Cardiac intensive care'
        c.note(v, d, 'Clinical note', text, specialty=unit)
        na, k, cl, co2, bun, cr, glucose, mg = chem
        hb, wbc, plt, mcv, *neut = blood
        panels = 'bmp mg phos'
        values = dict(na=na, k=(k, 'L') if k < 3.5 else k, cl=cl, co2=co2, bun=bun,
                      cr=cr, glucose=glucose, mg=mg)
        if wbc:
            panels += ' cbc'
            values.update(hb=hb, wbc=wbc, plt=(plt, 'L') if plt < 130 else plt, mcv=mcv)
            if neut:
                panels += ' diff'
                values.update(neut=neut[0])
        time = {SHUNT:'15:26', REPAIR:'15:26', VALVE:'14:51', '2023-11-14':'05:42'}.get(d, '06:12')
        labs(c, v, d, panels, time, **values)
        gases(c, v, d, gas, (na, k, cl, co2, glucose, hb))


def newborn(c):
    d = '2009-11-04'
    v = c.visit(d, 'Admission', 'Cyanosis soon after birth. The neonatal ICU echo showed tetralogy of Fallot with severe obstruction to blood flow toward the lungs. The team planned a temporary shunt before repair.',
                'Neonatology', A, EARLY, '2009-11-20')
    vitals(c, v, d, 3.04, 72, height=49)
    therapy(c, v, d, 'The NICU started alprostadil to keep the duct open while the surgical team assessed pulmonary blood flow.',
            'Alprostadil', 'Bridge to the newborn operation.', 'Breathing, oxygenation and circulation in intensive care.',
            'Stopped when the shunt was in place on November 9.', EARLY)
    # Chemistry: Na, K, Cl, total CO2, BUN, creatinine, glucose, Mg.
    # Blood: Hb, WBC, platelets, MCV, optional differential neutrophil percentage.
    intensive(c, v, d, [
        ('The initial low oxygen reading led to arterial monitoring. Lactate fell as circulation stabilized. Breathing pauses required ventilation.',
         (137,4.8,104,21,8,.76,76,1.9), (17.8,19.4,229,105,62),
         '0550/32/4.2 0735/36/3.1 1011/40/2.6 1508/42/2 2133/43/1.8'),
        ('The duct remained open on echo. The ICU adjusted breathing support and followed blood gases and urine output.',
         (138,4.6,104,23,10,.69,89,2), (17.2,16.8,221,105),
         '0154/41/1.9 0617/43/1.7 1158/42/1.5 1653/44/1.6 2230/41/1.4'),
        ('The surgical review favored a staged approach because little blood crossed the narrowed outlet. Ventilation continued after apnea.',
         (139,4.3,105,23,11,.57,86,1.9), (16.8,14.1,216,104),
         '0412/42/1.5 1205/40/1.6 1959/44/1.4'),
        ('Small tube feeds started. The bedside team checked perfusion with feeding and reduced breathing support.',
         (138,4.1,104,24,10,.50,85,1.8), (16.6,None,None,None),
         '0350/43/1.4 1114/41/1.6 2018/44/1.3'),
        ('Surgery reviewed the branch pulmonary arteries. The infant remained on ductal support and ventilation pending surgery.',
         (137,4.4,103,24,9,.45,92,1.9), (16.5,12.2,239,103,47),
         '0434/41/1.5 1254/43/1.3 2110/42/1.6'),
        ('Surgery placed a modified systemic-to-pulmonary artery shunt. Alprostadil stopped. The ICU followed shunt flow, blood pressure and oxygen delivery through the evening.',
         (140,4.1,108,21,11,.44,125,2), (14.7,17.4,172,102,71),
         '0224/42/1.5/16.4 0751/43/1.4/16.5 0933/39/2.2/15.7 1107/45/3.1/14.7 1252/49/3.6 1513/48/3.2 1746/46/2.7 2050/45/2.4 2328/45/2.1'),
        ('Brisk flow through the shunt accompanied pulmonary congestion. The team adjusted fluids and ventilator settings and watched lactate while reducing circulatory support.',
         (139,4.2,106,23,15,.53,109,1.9), (14.3,16.1,156,102),
         '0158/49/2.2 0435/52/2.3 0736/50/2.1 1104/47/1.8 1507/45/1.6 1850/46/1.7 2248/44/1.4'),
        ('The shunt remained open on echo. Bilirubin was lower. Congestion persisted, so the ICU began diuresis and tracked electrolytes.',
         (138,3.8,103,25,17,.51,99,1.8), (14.1,13.8,167,101),
         '0312/46/1.5 0719/48/1.6 1122/45/1.5 1615/44/1.4 2212/46/1.5'),
        ('The team removed the breathing tube and followed the transition to nasal support. Feeds resumed by tube as breathing eased.',
         (137,3.6,100,26,16,.46,92,1.8), (13.9,12.1,193,101),
         '0537/45/1.4 1047/46/1.6 1643/43/1.5 2225/45/1.3'),
        ('Nasal support decreased. The team reviewed potassium and urine output during diuresis and checked oxygenation on less support.',
         (136,3.7,99,27,15,.41,87,1.9), (13.8,None,None,None),
         '0440/44/1.4 1153/42/1.5 2016/44/1.2'),
        ('The infant was breathing without added support. After a final sample, the team removed the arterial line and transferred care to the ward.',
         (137,3.9,100,26,14,.38,90,2), (13.8,11.2,244,100),
         '0616/43/1.3')])
    for day, value in [('06',7.3), ('08',10.1), ('11',7.2)]:
        labs(c, v, '2009-11-' + day, 'bilirubin', '06:12', bili=value)
    for day, time, pt, inr, ptt, fib in [('08','06:12',14.4,1.2,39,253),('09','15:26',16.8,1.4,47,185)]:
        labs(c, v, '2009-11-' + day, 'pt inr ptt fibrinogen', time, pt=pt, inr=inr, ptt=ptt, fibrinogen=fib)
    therapy(c, v, SHUNT, 'After bleeding settled, the surgical team documented heparin while the infant could not take antiplatelet medicine by mouth.',
            'Heparin', 'Temporary protection against a clot in the shunt.', 'Clotting times, platelets and drain output.',
            'The ICU recorded a switch to aspirin with feeds on November 12.', EARLY)
    for day, time, value in [('09','2242',54),('10','0435',59),('10','1104',56),('10','1850',57),
                             ('11','0719',55),('12','0537',52)]:
        labs(c, v, '2009-11-' + day, 'ptt', time[:2]+':'+time[2:], ptt=value)
    therapy(c, v, '2009-11-12', 'Aspirin replaced the heparin infusion as feeds resumed. The discharge plan included an aspirin review before the next operation.',
            'Aspirin for the shunt', 'Prevent shunt clotting between procedures.', 'The team reviewed bleeding and shunt flow at follow-up.',
            'The shunt was removed during the March 2010 repair. That indication ended.', EARLY)
    labs(c, v, '2009-11-16', 'bmp mg', cr=.36, k=3.8, co2=26)
    labs(c, v, '2009-11-19', 'cbc bmp', hb=13.6, mcv=100, wbc=10.9, plt=337, cr=.35)
    c.note(v, '2009-11-16', 'Clinical note', 'The ward stopped the short course of diuretic as the chest cleared. Slow feeds still needed tube support.')
    c.note(v, '2009-11-19', 'Clinical note', 'Oral feeds now cover the planned volume. Counts and electrolytes reviewed before discharge.')
    c.note(v, '2009-11-20', 'Treatment', 'The team arranged close checks of weight, feeding and oxygen levels until repair. The family practiced using the home scale and oximeter.')
    vitals(c, v, '2009-11-20', 3.15, 84)


def between_operations(c):
    for d, kind, weight, sat, text in [
        ('2009-11-23','Pediatrics',3.18,84,'The infant finished small bottles slowly. A weight check was booked before the weekend.'),
        ('2009-11-27','Feeding team',3.23,83,'Feeds often took most of a waking period. The feeding team tried a different nipple and pacing.'),
        ('2009-12-01','Surgery',3.31,85,'The wound was dry. Surgery arranged ongoing assessment of shunt flow with cardiology.'),
        ('2009-12-04','Pediatrics',3.39,84,'At one month the family described fewer unfinished bottles and asked about the scale readings.'),
        ('2009-12-09',CARD,3.48,86,'Echo showed flow through the shunt. The team reviewed the aspirin list and weight record.'),
        ('2009-12-15','Nutrition',3.56,83,'Weight gain slowed again. The dietitian and family agreed on fortified feeds and a return visit.'),
        ('2009-12-22','Nutrition',3.72,85,'Fortified feeds were tolerated. The family recorded more milk left at evening feeds.'),
        ('2009-12-30',CARD,3.90,84,'The shunt murmur remained audible. Cardiology arranged a repeat echo before the repair conference.'),
        ('2010-01-06','Pediatrics',4.03,84,'Two-month visit. Feeding breaks still took time. The pediatrician reviewed development and immunizations.'),
        ('2010-01-12','Feeding team',4.14,83,'The infant paused early in the bottle. The therapist observed a feed and reviewed positioning with the family.'),
        ('2010-01-22',CARD,4.26,83,'Breathing was easier after the respiratory admission. Echo still showed an open shunt.'),
        ('2010-01-27','Nutrition',4.35,84,'Oral intake was approaching the earlier pattern. The team kept a short interval to the next weight check.'),
        ('2010-02-03','Pediatrics',4.49,83,'The cough had settled and the feeding log showed fewer pauses. The weight trend went back to cardiology.'),
        ('2010-02-10',CARD,4.64,82,'Echo showed small but growing branch arteries and continued severe outflow narrowing. Surgery reviewed the images.'),
        ('2010-02-19','Nutrition',4.82,83,'Repeat weights confirmed gains on the current feeds. The dietitian discussed nutrition during the next admission.'),
        ('2010-02-24','Surgery',4.93,81,'The team and family discussed repair in March, including the possible need for a patch across the valve.'),
        ('2010-03-05','Pediatrics',5.09,82,'At four months the infant was reaching for toys. The family brought the feeding record to the preoperative review.'),
        ('2010-03-12',CARD,5.24,81,'The preoperative echo confirmed the obstruction and a small pulmonary valve ring. The shunt still carried flow.')]:
        v = c.visit(d, 'Clinic', text, kind, A, 'Feeding and shunt checks')
        vitals(c, v, d, weight, sat)
    v = c.visit('2010-01-15', 'Admission', 'Cough, faster breathing and a drop in oxygen levels prompted emergency assessment. The team admitted the infant for bronchiolitis with a working shunt.',
                'Pediatrics', A, 'Breathing and feeding', '2010-01-19')
    vitals(c, v, '2010-01-15', 4.16, 75)
    labs(c, v, '2010-01-15', 'cbc diff bmp vgas lactate crp', '17:28', hb=14.4, mcv=91, plt=418, neut=38,
         wbc=13.6, na=134, cr=.32, ph=7.31, pco2=51, co2=25, lactate=2.1, crp=9)
    c.note(v, '2010-01-15', 'Treatment', 'Echo showed shunt flow. The team supplied oxygen and tube feeds while watching breathing and hydration.')
    labs(c, v, '2010-01-16', 'bmp vgas', '04:32', na=136, cr=.30, ph=7.35, pco2=46, co2=25)
    c.note(v, '2010-01-16', 'Clinical note', 'Repeat venous gas showed lower carbon dioxide. Breathing still took effort, so support continued.')
    labs(c, v, '2010-01-17', 'bmp', '07:51', cr=.28)
    c.note(v, '2010-01-17', 'Clinical note', 'Oral feeds resumed in small amounts as oxygen needs fell. The team reviewed fluid balance and electrolytes.')
    vitals(c, v, '2010-01-19', 4.19, 83)
    c.note(v, '2010-01-19', 'Clinical note', 'Feeding and saturation were close to the home pattern off oxygen. Cardiology arranged a check in three days.')


def preop(c, v, d, hb, mcv, cr):
    if d == '2023-11-10':
        time, pt, inr, ptt, fib = '10:36', 12.3, 1.0, 29, 314
    else:
        time, pt, inr, ptt, fib = '13:40', 12.9, 1.1, 32, 292
    labs(c, v, d, 'cbc diff cmp pt inr ptt fibrinogen', time, hb=hb, mcv=mcv, cr=cr,
         pt=pt, inr=inr, ptt=ptt, fibrinogen=fib)
    c.note(v, d, 'Clinical note', 'Anesthesia reviewed blood counts, organ function and clotting before bypass. The surgical team confirmed the planned procedure with the family.')


def after_bypass(c, v, d):
    if d == VALVE:
        collections = [('14:51', 16.1, 1.3, 39, 189), ('05:42', 13.7, 1.1, 31, 263)]
    else:
        collections = [('15:26', 17.3, 1.5, 44, 169), ('06:12', 14.2, 1.2, 34, 221)]
    for offset, (time, pt, inr, ptt, fib) in enumerate(collections):
        day = (date.fromisoformat(d) + timedelta(days=offset)).isoformat()
        labs(c, v, day, 'pt inr ptt fibrinogen', time, pt=pt, inr=inr, ptt=ptt, fibrinogen=fib)


def repair(c):
    v = c.visit('2010-03-15', 'Planned admission', 'Staged repair after the newborn shunt. Low output and fluid around the lungs prolonged intensive care. Feeding and fluid checks continued on the ward.',
                'Cardiac surgery', A, INFANT, '2010-03-30')
    preop(c, v, '2010-03-15', 14.8, 82, .28)
    c.note(v, REPAIR, 'Treatment', 'The surgeon closed the hole between the ventricles, enlarged the narrowed outlet with a transannular patch and took down the shunt. Aspirin for the shunt ended.')
    intensive(c, v, REPAIR, [
        ('After bypass the right ventricle filled poorly. Low urine output and a lactate rise prompted a repeat echo and continued ventilation. The team followed chest drainage and clotting.',
         (141,4.2,108,20,11,.34,162,2.0), (11.8,16.2,122,83,74),
         '0752/43/1.4/14.8 0922/186/2.1/9.5 1037/216/2.8/9.3 1156/179/3.5/10.5 1314/136/4.2 1447/128/5.2 1635/119/4.9 1840/115/4.2 2109/113/3.9 2334/112/3.6'),
        ('Echo showed restrictive right ventricular filling without a large residual hole. The team managed filling pressures carefully and checked circulation, kidneys and bleeding overnight.',
         (139,4.4,106,21,19,.46,138,2.1), (11.6,18.5,109,84,76),
         '0138/127/3.5 0409/116/3.2 0625/122/3.1 0943/108/2.7 1233/116/2.4 1539/112/2.5 1852/105/2.3 2217/101/2.2'),
        ('Lactate declined and urine output picked up. Pleural fluid and swelling still limited ventilator weaning. Drain output remained under review.',
         (138,4,104,23,22,.44,122,1.9), (11.4,15.8,125,84),
         '0136/109/2.1 0525/113/1.9 0938/105/2 1310/110/1.8 1715/101/1.6 2237/104/1.7'),
        ('Blood pressure was steadier. The ICU began removing excess fluid and watched kidney function and potassium as breathing support decreased.',
         (137,3.7,102,24,19,.39,112,1.8), (11.2,14,149,84),
         '0240/103/1.8 0650/97/1.6 1055/99/1.7 1416/104/1.5 1916/98/1.4 2329/103/1.6'),
        ('A breathing trial ended early because of rapid breathing. Imaging still showed pleural fluid. The team continued drainage and reviewed low potassium.',
         (136,3.3,99,26,18,.36,108,1.7), (10.9,12.7,171,84),
         '0340/98/1.5 0852/91/1.4 1157/89/1.7 1619/104/1.3 2134/98/1.5'),
        ('Less fluid drained overnight. Potassium was higher on the morning panel. The team reduced circulatory support and reassessed breathing.',
         (137,3.9,100,26,17,.33,97,1.9), (10.7,11.6,202,84),
         '0202/104/1.3 0750/98/1.6 1348/94/1.3 1959/99/1.5'),
        ('The infant tolerated removal of the breathing tube. The ICU checked gases during the transition to nasal support.',
         (138,3.8,101,26,16,.31,96,1.8), (10.6,None,None,None),
         '0338/95/1.4 1025/93/1.6 1507/89/1.4 2105/95/1.3'),
        ('Circulatory support ended. The team reduced nasal flow, continued diuresis and watched feeding tolerance.',
         (137,3.7,100,27,16,.30,91,1.9), (10.5,10.3,253,83),
         '0533/95/1.4 1409/90/1.3 2050/93/1.5'),
        ('Breathing was comfortable off support. The team removed the arterial line, reviewed the final drain output and planned ward transfer.',
         (138,4,102,26,15,.29,88,2), (10.5,None,None,None), '0618/92/1.3')])
    after_bypass(c, v, REPAIR)
    therapy(c, v, REPAIR, 'The unit used milrinone for low output after patch repair. Echo showed restricted filling and no major residual obstruction.',
            'Milrinone', 'Support circulation in intensive care.', 'Blood pressure, urine output and arterial lactate.',
            'Lactate fell over the next two days. Circulatory support ended on March 23.', INFANT)
    therapy(c, v, '2010-03-19', 'The team started furosemide for persistent fluid around the lungs after perfusion improved.',
            'Furosemide after repair', 'Reduce fluid accumulation.', 'Chest drainage, weight, creatinine and potassium.',
            'A low potassium result prompted replacement. The outpatient team stopped the diuretic on April 16.', INFANT)
    therapy(c, v, '2010-03-20', 'Potassium was 3.3 mmol/L during diuresis. The ICU recorded potassium replacement and repeat testing.',
            'Potassium replacement', 'Replace potassium during fluid removal.', 'Repeat electrolytes and rhythm observation.',
            'Serum potassium was 3.9 mmol/L the next morning. No outpatient course was documented.', INFANT)
    for d, panels, k, text in [
        ('2010-03-25','cbc bmp mg',3.8,'The pleural drain came out. The ward switched to oral diuretic and checked blood counts after prolonged drainage.'),
        ('2010-03-27','bmp mg',3.7,'The team reviewed weight and electrolytes as oral feeds increased and tube feeds decreased.'),
        ('2010-03-29','cbc bmp',4.1,'Echo showed pulmonary valve leakage after the patch and no sizable residual hole. Counts and kidney function were reviewed before discharge.')]:
        counts = dict(hb=10.6 if d.endswith('25') else 10.8, plt=301 if d.endswith('25') else 349, mcv=83) if 'cbc' in panels else {}
        labs(c, v, d, panels, k=k, cr=.28, **counts)
        c.note(v, d, 'Clinical note', text)
    vitals(c, v, '2010-03-30', 5.33, 97, 96)
    c.note(v, '2010-03-30', 'Treatment', 'The family left with a feeding plan, a temporary diuretic and appointments for weight, electrolytes and an echo.')


def childhood(c):
    for d, role, kg, sat, text in [
        ('2010-04-02','Pediatrics',5.39,97,'The infant tired midway through feeds. The pediatrician requested a feeding assessment and checked electrolytes on the diuretic.'),
        ('2010-04-06','Feeding team',5.44,98,'The therapist observed coordinated swallowing with rest breaks and planned another feeding check.'),
        ('2010-04-09','Surgery',5.51,98,'The incision was healing. The chest film showed no further fluid collection. The team reduced the diuretic.'),
        ('2010-04-16',CARD,5.67,97,'The echo showed no recurrent fluid and ongoing pulmonary leakage. Cardiology stopped furosemide and arranged a weight check.'),
        ('2010-04-22','Nutrition',5.77,98,'After stopping the diuretic, feeds still took time. The dietitian reviewed weight gain and the feeding diary.'),
        ('2010-05-14','Feeding team',6.11,98,'The infant finished bottles with fewer rests. The family and therapist discussed introducing new textures.'),
        ('2010-06-17','Development',6.75,98,'After two intensive care stays, the infant was slow to sit unsupported. The team arranged a motor assessment.'),
        ('2010-06-30','Physical therapy',6.96,97,'The therapist observed rolling to one side and worked with the family on floor play.'),
        ('2010-07-21','Physical therapy',7.30,98,'The infant rolled both ways and reached for toys while sitting with help. Therapy planned a return visit.'),
        ('2010-08-20','Physical therapy',7.73,99,'The infant sat without support for brief stretches. A further assessment was arranged after the first birthday.'),
        ('2010-09-23','Nutrition',8.04,98,'A broader range of solids was tolerated. The dietitian and pediatrician reviewed the need for fortified feeds.'),
        ('2010-11-23','Development',8.59,98,'The infant pulled to stand at a low table. The team planned a check of walking at the next visit.'),
        ('2011-05-17','Development',9.78,98,'The toddler walked between rooms independently. Ongoing developmental checks returned to primary care.')]:
        v = c.visit(d, 'Follow-up', text, role, A, 'Recovery after repair')
        vitals(c, v, d, kg, sat)
        if d in ('2010-04-02', '2010-04-16'):
            labs(c, v, d, 'bmp mg', cr=.27, k=3.8 if d.endswith('02') else 4.2)
            c.note(v, d, 'Clinical note', 'Potassium and creatinine reviewed during the postoperative diuretic course.')
        if d == '2010-04-16':
            c.note(v, d, 'Treatment', 'The postoperative furosemide course ended today. A nutrition visit will check feeding and weight.')
    for d, kg, cm, text in [
        ('2010-05-05',5.96,62,'Six-month visit. Feeding remains slow. The family brought a list of medicines stopped after discharge.'),
        ('2010-08-05',7.52,66.5,'Nine-month visit. Floor play and new food textures remain the main concerns.'),
        ('2010-11-05',8.41,71.2,'One-year screening included hemoglobin. The family described shorter mealtimes.'),
        ('2011-02-08',9.12,74.6,'The toddler cruises along furniture. The family asked about moving from bottles to cups.'),
        ('2011-05-05',9.7,78.4,'At 18 months the toddler walks independently and sometimes rests after active play.'),
        ('2011-11-08',10.9,83,'The family and clinician reviewed weight gain and the transition to daycare.'),
        ('2012-05-08',12,88,'The family asked how to share the heart history with a new childcare team.'),
        ('2012-11-06',13,93,'At three years the family described regular meals and outdoor play with frequent stops.'),
        ('2013-11-08',14.9,100,'The preschool check included growth and a review of follow-up after repair.'),
        ('2014-11-12',17,106,'The family brought the preschool activity form. The clinician requested the cardiology update.'),
        ('2015-11-12',19.2,112,'School had started. The family described sitting out part of longer games.'),
        ('2016-11-17',21.4,118,'The pediatrician reviewed the first MRI report and asked about participation at recess.'),
        ('2017-11-16',23.5,123,'The family asked what the exercise test measured. The pediatrician requested the full report.'),
        ('2018-11-27',26.4,129,'The pediatrician reviewed school participation and the recent cardiology tests.'),
        ('2019-11-21',29.1,134,'The child preferred short games to distance running. The family planned to discuss stamina with cardiology.'),
        ('2020-11-24',32.5,140,'A change in the school routine made it hard to compare this year’s activity with last year’s.'),
        ('2021-12-02',36.8,147,'The family described more breaks at practice. The clinician checked for anemia and asked cardiology to review the change.'),
        ('2022-12-05',42.8,154,'At the first check after transfer, the family named two centers and asked for help locating the earlier rhythm report.'),
        ('2023-12-18',48.6,161,'The teen reported fatigue during the first days back at school. The pediatrician reviewed the recent readmission and school plan.'),
        ('2024-11-22',55.1,167,'The teen described easier trips between classes but still needed breaks on longer runs.'),
        ('2025-11-24',59.3,170,'The teen practiced summarizing the heart operations and explaining the difference between a resting ECG and a monitor.'),
        ('2026-11-06',62.7,172,'The teen brought questions about transferring to adult care and which records would travel with them.')]:
        v = c.visit(d, 'Well visit', text, 'Pediatrics', 'Primary care', 'Growth and daily life')
        vitals(c, v, d, weight=kg, height=cm, source='Primary care')
        if d == '2010-11-05':
            labs(c, v, d, 'hb', hb=11.7)
            c.note(v, d, 'Clinical note', 'The pediatrician recorded the screening hemoglobin and reviewed the transition to family meals.')
        if d == '2021-12-02':
            labs(c, v, d, 'cbc ferritin', hb=13.1, ferritin=38, mcv=84)
            c.note(v, d, 'Clinical note', 'The clinician found no clear explanation for the breaks in the blood count or ferritin result. Cardiology review remained open.')


def urgent(c):
    d = '2012-02-14'
    v = c.visit(d, 'Emergency', 'Vomiting, diarrhea and fewer wet diapers led to an emergency visit. Poor intake complicated the first attempt at oral fluids.',
                'Emergency medicine', A, 'Dehydration')
    labs(c, v, d, 'bmp', '10:12', na=135, cl=103, co2=(16,'L'), bun=23, cr=.46, glucose=70)
    c.note(v, d, 'Treatment', 'The team gave intravenous fluids and repeated the chemistry panel after urine output improved.')
    labs(c, v, d, 'bmp', '15:45', na=137, cl=104, co2=21, bun=17, cr=.37, glucose=88)
    c.note(v, d, 'Clinical note', 'Total carbon dioxide rose on the second specimen. The child drank during observation and left with next-day follow-up.')
    c.visit('2012-02-15','Follow-up','More wet diapers and no further vomiting overnight. The pediatrician reviewed intake with the family.', 'Pediatrics', 'Primary care', 'Dehydration')
    d = '2015-02-09'
    v = c.visit(d, 'Urgent', 'Fever, cough and fast breathing after several days of congestion prompted a same-day review.', 'Pediatrics', A, 'Fever and cough')
    vitals(c, v, d, sat=95)
    c.note(v, d, 'Treatment', 'Breathing slowed after fever relief. The pediatrician arranged reassessment because of the initial breathing effort.')
    c.visit('2015-02-10','Follow-up','The child was drinking and breathing comfortably at rest. The cough persisted.', 'Pediatrics', A, 'Fever and cough')
    d = '2019-05-23'
    v = c.visit(d, 'Emergency', 'A pounding heartbeat and lightheadedness at recess prompted emergency assessment. The episode ended before arrival.',
                'Emergency medicine', A, 'Pounding heartbeat')
    vitals(c, v, d, sat=98, qrs=132)
    labs(c, v, d, 'cbc bmp mg', '13:26', hb=12.8, cr=.50, k=4.1, mg=1.9)
    c.note(v, d, 'Clinical note', 'ECG showed sinus rhythm. The team reviewed electrolytes and counts, observed the child and arranged cardiology follow-up. The rhythm during symptoms remains unknown.')
    c.visit('2019-05-28','Follow-up','There had been no further episodes since recess. Cardiology asked the family to record timing and activity if symptoms returned.', CARD, A, 'Pounding heartbeat')


def follow_up(c):
    """Keep the measuring center even when a different center later reads a report."""
    appointments = {}
    for d, qrs, sat, text in [
        ('2010-05-20',98,98,'Echo showed leakage through the patched outlet. The infant was feeding longer without breathing hard. Cardiology planned a summer review.'),
        ('2010-08-12',100,97,'The small residual outflow gradient was similar. The team planned to follow leakage and the size of the right ventricle.'),
        ('2010-11-16',98,98,'At a year, the family described good energy during play. The ECG showed a right bundle branch block pattern after repair.'),
        ('2011-05-26',102,98,'Echo showed continued pulmonary regurgitation with preserved pumping function. The family asked about long-term imaging.'),
        ('2011-11-15',104,98,'The toddler played in short bursts. Cardiology reviewed the valve leak with the family and planned another echo.'),
        ('2012-08-16',104,97,'The right ventricle appeared mildly enlarged on echo. The family described no change in the pace of play.'),
        ('2013-05-21',108,99,'The pulmonary valve leak remained visible. Cardiology continued observation of ventricular size and rhythm.'),
        ('2014-05-13',110,98,'The family asked whether the child could keep up at preschool. The team reviewed observed activity alongside the echo.'),
        ('2015-05-12',114,98,'The right ventricle looked larger on echo, with preserved contraction. The team planned a closer look before school started.'),
        ('2015-10-22',116,98,'The school reported pauses in longer games. The team documented the report separately from the resting ECG.'),
        ('2016-05-10',120,98,'The echo could not quantify right ventricular enlargement reliably. Cardiology requested an MRI to measure volume and leakage.'),
        ('2016-11-09',122,98,'The first MRI gave the team a baseline for the valve leak and size of the right ventricle. The family asked about stamina at school.'),
        ('2017-11-09',122,98,'The first exercise test followed reports of breaks at recess. The team planned repeat testing to track exercise capacity alongside increasing ventricular size.'),
        ('2018-11-19',128,97,'The team reviewed the second MRI together with exercise performance and planned to track the increase in right ventricular size.'),
        ('2019-11-14',130,98,'Exercise testing gave the same percent predicted as last year. The team reviewed the earlier episode of pounding at recess.'),
        ('2020-11-10',138,98,'Imaging showed further enlargement. The family and team discussed differences between the exercise test and activity at home.'),
        ('2021-11-19',142,98,'Peak oxygen uptake was lower on repeat testing. Cardiology reviewed practice breaks and arranged earlier symptom follow-up.'),
        ('2022-05-17',146,98,'The child described brief pounding after activity. A resting trace could not capture those episodes. Cardiology requested ambulatory monitoring.'),
        ('2022-09-07',148,97,'The latest MRI and exercise test prompted review at a second center. The family requested copies of both reports.'),
        (TRANSFER,150,98,'The second center accepted care and reviewed prior imaging. The rhythm monitor order was visible but no matching final report came with it.'),
        ('2023-02-14',150,98,'Echo showed substantial leakage and an enlarged right ventricle. Center B arranged its own scan and exercise test for comparison.'),
        ('2023-06-13',152,98,'Center B obtained new measurements. The team reviewed exertional symptoms, the valve leak and right ventricular enlargement before requesting surgical consultation.'),
        ('2023-10-03',154,97,'The family reported more breaks during field sports. The team reviewed valve options and the limits of predicting stamina after surgery.'),
        ('2024-02-13',148,98,'The teen managed full days at school but rested during physical education. The cardiologist arranged testing six months after surgery.'),
        ('2024-05-13',148,99,'The team compared tests from this center on either side of replacement. The ventricular volume fell and peak oxygen uptake differed by one percentage point.'),
        ('2024-11-13',146,98,'A year after replacement the teen still struggled with running. The team asked about pace, breaks and recovery after activity.'),
        ('2025-05-15',148,98,'Ongoing difficulty keeping up led to plans for repeat imaging and exercise testing. The teen brought a log of school activities.'),
        ('2025-11-17',150,98,'The team reviewed the valve and exercise reports. Activity still varied between school days. The next review would also cover transfer to adult care.'),
        ('2026-05-12',150,98,'The echo windows limited volume assessment. With ongoing rest breaks, the team requested another MRI and exercise test before transition planning.'),
        ('2026-11-09',152,98,'At 17, the teen asked which findings to carry into adult congenital heart care. The team reviewed repeat imaging, remaining exercise limits and the missing monitor report.')]:
        v = c.visit(d, 'Transfer' if d == TRANSFER else 'Cardiology visit', text, CARD, center(d), GAP if d in ('2022-05-17', TRANSFER) else RUN if d >= '2016-11-09' else 'After patch repair')
        appointments[d] = v
        vitals(c, v, d, sat=sat, qrs=qrs)
    descriptions = {
        'Right ventricle size': 'Indexed right ventricular end-diastolic volume. The contour method is unavailable.',
        'Valve leakage': 'Pulmonary regurgitant fraction measured by cardiac MRI.',
        'Right ventricle ejection fraction': 'Right ventricular ejection fraction by cardiac MRI.',
        'Peak oxygen uptake': 'Percent of predicted peak oxygen uptake. Exercise protocol, effort criteria and prediction equation unavailable.'}
    for row in c.anchors:
        d, measure = row['Date'], row['Measure']
        is_mri = row['Group'] == 'Cardiac MRI'
        c.result(appointments[d], d, measure, row['Value'], row['Unit'], row['Source'],
                 panel=row['Group'], time='09:15' if is_mri else '14:30', note=descriptions[measure])
    kinds = {'History':'Clinical note', 'MRI report':'Report', 'Home note':'Family observation',
             'Order':'Order', 'Recollection':'Family observation', 'Transfer':'Report',
             'Missing':'Missing report', 'Exercise test':'Report', 'Follow-up':'Clinical note'}
    for row in c.original_notes:
        d, kind, text = row['Date'], row['Type'], row['Note']
        if kind == 'Procedure':
            continue  # Expanded operative record in replacement().
        status = ''
        if kind == 'History':
            text = 'The surgical summary confirms the transannular patch in infancy. The MRI series starts at age seven.'
        elif kind == 'Missing':
            text = 'The rhythm report was absent at transfer. Center B requested confirmation of completion and a final report if available.'
        elif kind == 'Recollection':
            status = 'Recollection'
        topic = GAP if kind in ('Order','Recollection','Missing') else RUN
        if row['Source'] == 'Family':
            c.note(None, d, kinds[kind], text, source='Family', status=status, topic=topic)
        else:
            c.note(appointments[d], d, kinds[kind], text, topic=topic, status=status)
    c.note(appointments['2023-06-13'], '2023-06-13', 'Clinical note',
           'Today’s morning MRI was performed awake. The afternoon exercise result came from this center. The earlier center’s scan tracing and exercise prediction methods could not be matched.', topic=RUN)
    c.note(appointments['2024-05-13'], '2024-05-13', 'Clinical note',
           'An awake morning MRI and afternoon exercise test addressed different questions. Neither test explains how running feels at school.', topic=RUN)
    c.note(appointments['2026-11-09'], '2026-11-09', 'Missing report',
           'The May 2022 order still lacks confirmation of completion or a report. Later resting ECGs cannot establish the rhythm during those episodes.', topic=GAP)
    c.note(None, '2026-11-09', 'Question', 'What should I record during a walk or a run so we can discuss why I still need breaks?', source='Family', topic=RUN)
    return appointments


def replacement(c):
    v = c.visit('2023-11-10', 'Preoperative visit', 'Surgery and anesthesia reviewed bleeding history and the plan for replacement after multidisciplinary discussion.',
                'Cardiac surgery', B, TEEN)
    preop(c, v, '2023-11-10', 13.8, 86, .68)
    v = c.visit(VALVE, 'Planned admission', 'Surgical pulmonary valve replacement after progressive enlargement and declining exercise measurements. The family understood that the effect on running was uncertain.',
                'Cardiac surgery', B, TEEN, '2023-11-18')
    c.note(v, VALVE, 'Treatment', 'The surgeon placed a tissue pulmonary valve. The operative record contains no same-day MRI result.', topic=TEEN)
    intensive(c, v, VALVE, [
        ('The team checked blood gases during bypass and early recovery. After surgery the ICU followed bleeding, ventilation and lactate during withdrawal of circulatory support.',
         (139,4.1,107,21,14,.72,148,2.1), (10.9,15.6,149,86,77),
         '0736/97/1.1/13.7 0918/223/1.8/9.3 1029/202/2.3/9.1 1142/171/2.7/10.2 1327/133/3.2 1552/124/2.8 1829/105/2.3 2146/98/1.9 2338/96/1.7'),
        ('The breathing tube came out overnight. The team checked gas exchange on nasal oxygen and monitored drainage and fluid balance. The morning platelet count was lower.',
         (138,3.8,104,24,16,.75,119,1.9), (10.5,13.8,128,86),
         '0227/102/1.6 0521/96/1.4 0955/94/1.5 1510/98/1.3 2030/92/1.2'),
        ('Breathing was comfortable on room air. The arterial line came out after a final check. Drain output declined and the team planned transfer to the ward.',
         (137,3.7,101,26,15,.71,102,1.8), (10.2,10.9,150,86), '0553/94/1.1')])
    after_bypass(c, v, VALVE)
    c.note(v, '2023-11-14', 'Treatment', 'Surgery recorded temporary furosemide for fluid retention during early recovery.', topic=TEEN)
    therapy(c, v, '2023-11-15', 'The ward started aspirin after valve surgery once bleeding settled. The discharge list described a limited course with review by cardiology.',
            'Aspirin after valve surgery', 'Antiplatelet therapy after tissue valve placement.', 'Bleeding history and the medication list at follow-up.',
            'The May 2024 cardiology note closed this course. The earlier infant indication had ended years before.', TEEN)
    labs(c, v, '2023-11-16', 'bmp mg', k=3.8, cr=.69)
    c.note(v, '2023-11-16', 'Clinical note', 'The team removed the remaining drain and checked potassium after the switch to oral diuretic.')
    labs(c, v, '2023-11-17', 'cbc bmp', hb=10.6, mcv=86, plt=202, cr=.68)
    c.note(v, '2023-11-17', 'Report', 'The predischarge echo showed a functioning valve and no significant collection around the heart. Platelets were higher than on the first postoperative morning.')
    c.note(v, '2023-11-18', 'Treatment', 'The family left with a short-term fluid plan and an early wound and medication review.')
    v = c.visit('2023-11-22', 'Follow-up', 'The wound was dry and swelling had subsided. The surgical team ended the diuretic and reviewed the next appointment.', 'Cardiac surgery', B, TEEN)
    labs(c, v, '2023-11-22', 'bmp', k=4.1, cr=.67)
    therapy(c, v, '2023-11-22', 'After reviewing the exam and electrolytes, surgery stopped furosemide.',
            'Furosemide after valve surgery', 'End the course started November 14 for postoperative fluid retention.',
            'The team reviewed swelling, potassium and kidney function.',
            'The stop decision was documented at the surgical follow-up.', TEEN, state='inactive')
    v = c.visit('2023-11-25', 'Admission', 'Fever and pain with deep breaths prompted urgent reassessment after valve surgery. Echo showed a new pericardial effusion without compression. The team investigated infection and postoperative inflammation.',
                CARD, B, PPS, '2023-11-28')
    for d, time, panels, values, text in [
        ('2023-11-25','18:27','cbc diff cmp crp',dict(wbc=14.7,neut=77,hb=10.9,mcv=86,plt=463,cr=.70,crp=(83,'H',0,5)),
         'The team collected blood cultures, reviewed the wound and started empiric antibiotics while assessing infection. The echo showed no visible vegetation. Serial assessment continued.'),
        ('2023-11-26','06:34','cbc diff bmp crp',dict(wbc=12.3,neut=70,hb=10.6,mcv=86,plt=451,cr=.72,crp=(76,'H',0,5)),
         'The fluid collection was similar on repeat echo. The team considered postpericardiotomy syndrome and recorded anti-inflammatory treatment during observation.'),
        ('2023-11-27','07:06','bmp crp',dict(cr=.69,crp=(51,'H',0,5)),
         'Pain improved. Cultures had no growth so far. After infectious disease review the team stopped empiric antibiotics and continued echo surveillance.'),
        ('2023-11-28','07:36','cbc bmp crp',dict(wbc=9.9,hb=11,mcv=86,plt=468,cr=.66,crp=(32,'H',0,5)),
         'Fever had settled and the collection was smaller. The team favored postoperative inflammation, arranged early reassessment and kept the final culture review open.')]:
        labs(c, v, d, panels, time, **values)
        c.note(v, d, 'Clinical note', text)
    c.note(None, '2023-11-30', 'Report', 'The final report on the blood cultures collected November 25 recorded no growth.', source=B, specialty='Microbiology', topic=PPS)
    event = v
    v = c.visit('2023-12-01', 'Follow-up', 'Chest pain was less frequent. A small collection remained. The team reviewed the culture report and continued short-term follow-up.', CARD, B, PPS)
    labs(c, v, '2023-12-01', 'crp cr', crp=(14,'H',0,5), cr=.67)
    c.note(v, '2023-12-01', 'Clinical note', 'The inflammation marker was still above this laboratory’s interval. The team planned a further echo and blood check.')
    v = c.visit('2023-12-12', 'Follow-up', 'There was no significant residual collection on echo. The team documented the end of the anti-inflammatory course.', CARD, B, PPS)
    labs(c, v, '2023-12-12', 'cbc crp cr', crp=3, cr=.68, hb=11.9, mcv=86, plt=349)
    c.note(v, '2023-12-12', 'Clinical note', 'C-reactive protein had fallen to 3 mg/L. Hemoglobin was higher than at discharge. The team asked about fatigue with the return to school.')
    return event


def transitions(c, appointments):
    # Separate nurse contacts between in-person feeding checks. Values are parent reports.
    for d, kg, sat, issue in [
        ('2009-11-25',3.20,83,'The family reported long bottles. The nurse confirmed the feeding appointment.'),
        ('2009-12-07',3.45,85,'The family asked about variation between the home and office scales. The nurse recorded the source of this weight.'),
        ('2009-12-18',3.63,84,'The nurse checked how the new feeding plan was going. The family described less milk left over.'),
        ('2009-12-28',3.86,85,'The nurse reviewed two shorter evening feeds and arranged to show the diary to cardiology.'),
        ('2010-01-08',4.06,83,'The family still described pauses while feeding. The nurse confirmed the next observed feed.'),
        ('2010-01-25',4.31,84,'The family described intake since the respiratory admission and asked about the change in weight.'),
        ('2010-02-15',4.75,83,'The nurse compared the home log with the last clinic weight and passed the trend to nutrition.'),
        ('2010-03-01',5.01,82,'The family reviewed the date of the final shunt check with the nurse and brought up the aspirin plan.')]:
        v = c.visit(d, 'Telephone', issue, 'Cardiac nursing', A, 'Home checks between surgeries')
        c.note(v, d, 'Family observation', f'The family reported a home weight of {kg:.2f} kg and a pulse oximeter reading of {sat}%.',
               source='Family', topic='Home checks between surgeries')
    for d, role, text in [
        ('2016-10-25','Child life','The child tried the mock scanner and practiced holding still before the first cardiac MRI.'),
        ('2022-10-11','Care coordination','The family reviewed the transfer packet. Copies of the MRI and exercise reports were ready. A monitor result could not be found.'),
        ('2022-12-14','Cardiac nursing','The family and nurse compared the order date and the recollection of returning a monitor. Neither document confirmed that a recording was made.'),
        ('2023-07-18','Cardiac surgery','The consultation covered a tissue pulmonary valve, the possibility of future procedures and the uncertainty about return to running.'),
        ('2023-09-12','Cardiac surgery','After reviewing the outlet anatomy and available options, the family and team chose surgical replacement. The scheduler reserved a November date.'),
        ('2024-01-09','Cardiac surgery','The incision had healed. The teen still took more breaks on school days. The surgeon returned follow-up to cardiology.'),
        ('2024-05-28','Rehabilitation','Cardiology referred the teen for supervised sessions after reviewing the exercise test. The teen wanted to manage the walk from school and join friends at practice.'),
        ('2025-09-17','Transition clinic','The teen practiced explaining the valve replacement and identified the missing rhythm report as a question for the next visit.'),
        ('2026-08-19','Transition clinic','The teen assembled the two operative summaries from infancy and the valve report for future adult care. No handoff date was recorded.')]:
        c.visit(d, 'Consultation', text, role, center(d), GAP if d.startswith('2022') else 'Care planning')
    for d, text in [
        ('2024-06-04','The teen chose a level walking route for the first supervised session. A hill on the trip home remained the main concern.'),
        ('2024-06-11','The teen completed the level walk with a break and found the cycle easier on the legs.'),
        ('2024-06-18','The therapist observed two pauses on the incline. The teen described feeling rushed when walking with friends.'),
        ('2024-06-25','The teen chose the bike after a tiring morning. The therapist recorded the difference between cycling and walking.'),
        ('2024-07-09','After a break in sessions, the teen requested a slower start on the incline and paused once.'),
        ('2024-07-16','The teen managed the level route but stopped during a short jog. The therapist sent the observation to cardiology.'),
        ('2024-07-23','The teen alternated between walking and cycling. Recovery felt longer after the walking segment.'),
        ('2024-07-30','At the final session the teen still needed breaks on the incline. The family planned to bring a log to the fall visit.')]:
        c.visit(d, 'Therapy', text, 'Cardiac rehabilitation', B, RUN)
    c.note(appointments['2024-05-13'], '2024-05-13', 'Treatment',
           'Cardiology closed the postoperative aspirin course and referred the teen for supervised rehabilitation.', topic=TEEN)
    therapy(c, appointments['2026-11-09'], '2026-11-09',
            'The carried-forward medication list still showed aspirin, although the May 2024 plan ended it. The teen was unsure whether a later prescription existed. The team requested a pharmacy check.',
            'Aspirin', 'Reconcile the old list with the dated stop plan. Current use is unknown.',
            'The transition team requested an updated list and dispensing history.',
            'No pharmacy reply is available in this example.', 'Medication review', state='unclear',
            priority='first', question='Which list reflects the latest plan for aspirin?',
            teenQuestion='Which medicines belong on the list I bring to my next visit?')


def build(c):
    newborn(c)
    between_operations(c)
    repair(c)
    childhood(c)
    urgent(c)
    visits = follow_up(c)
    setback = replacement(c)
    transitions(c, visits)
    c.focus = ['Right ventricle size', 'Valve leakage', 'Peak oxygen uptake']
    c.stories = [
        dict(visitId=visits['2024-05-13'], title='Why is running still hard?',
             detail='Center B’s MRI showed a smaller right ventricle and less valve leakage after surgery. Peak oxygen uptake changed from 70% to 71% of predicted, leaving the family’s question about running open.'),
        dict(visitId=visits[TRANSFER], title='One report is still missing',
             detail='Two reports came with the transfer. The family remembers returning a monitor, but the order and recollection cannot confirm the test was completed.'),
        dict(visitId=setback, title='A return to the hospital',
             detail='Fever and chest pain led to an echo that showed fluid around the heart. The team checked for infection, treated inflammation and repeated the echo.'),
        dict(visitId=visits['2026-11-09'], title='Preparing for adult care',
             detail='Walks felt easier, though the teen still took breaks. The team requested a medication check because an older aspirin entry conflicted with the stop plan.')]
