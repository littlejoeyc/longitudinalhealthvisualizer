# SPDX-License-Identifier: 0BSD AND CC0-1.0
# 0BSD for software. CC0-1.0 for original fictional examples.
"""A fictional teenager wants to run the last leg of a school relay.

The schedule, observations and dialogue were written for this example.
The series describe this story only. No patient or source chart is an input.
"""
from datetime import date, timedelta


def _day(start, offset):
    return (date.fromisoformat(start) + timedelta(days=offset)).isoformat()


def _observation(c, visit, label, value, unit, source, panel='', note='', *, time=''):
    c.result(visit, c.visits[visit]['date'], label, value, unit, source, panel=panel, note=note, time=time)


def _intensive_care(c, visit, start, profile, days):
    """One line per inpatient day, including the varying frequency of gas reports.

    Each tuple specifies morning panels, hemoglobin, platelets, the number
    of bedside gas reports, and the first arterial oxygen value if applicable.
    Negative counts stand for venous reports. Source times distinguish draws.
    """
    times = {
        1: ('09:12',),
        2: ('07:26', '18:38'),
        3: ('03:48', '10:34', '19:55'),
        4: ('00:52', '07:39', '12:12', '18:11'),
        5: ('01:12', '07:40', '11:40', '14:32', '20:07'),
        6: ('00:43', '03:29', '08:00', '12:30', '16:01', '21:45'),
        7: ('01:18', '04:25', '09:45', '12:02', '15:49', '18:38', '22:33'),
    }
    for i, (panels, hb, plt, gases, oxygen) in enumerate(days):
        day = _day(start, i)
        if panels:
            values = dict(hb=hb, plt=plt) if hb else {}
            c.lab(visit, day, panels, '05:41', 'Center A laboratory', profile, **values)
        for j, time in enumerate(times[abs(gases)] if gases else ()):
            if gases > 0:
                c.lab(visit, day, 'agas lactate', time, 'Center A bedside', profile,
                      po2=oxygen + (0, -2, 4, -3, 5, 1, -1)[j])
            else:
                c.lab(visit, day, 'vgas lactate', time, 'Center A bedside', profile)


def _newborn(c):
    start = '2011-08-14'
    stay = c.visit(start, 'Admission', 'Blue lips with the first feeds. The newborn team transferred care to the cardiac unit.',
                   'Cardiac intensive care', 'Center A', 'First operation', '2011-09-03')
    c.note(stay, start, 'Report', 'Echo showed tetralogy of Fallot with very little forward flow through the pulmonary valve.')
    c.note(stay, '2011-08-18', 'Treatment', 'The surgeon placed a shunt to carry blood to the lungs until the full repair.')
    c.note(stay, '2011-08-23', 'Family observation', 'We took turns holding the bottle. Sometimes there was only enough energy for a few swallows.')
    c.note(stay, '2011-08-26', 'Clinical note', 'Breathing tube out. Still using the feeding tube for part of each feed.')
    c.note(stay, '2011-09-03', 'Clinical note', 'Family recorded a full day of bottle feeds before leaving the ward.')
    aspirin = c.note(stay, '2011-09-03', 'Evidence', 'The shunt discharge letter listed aspirin. The cardiology nurse logged questions about bruising.')
    _observation(c, stay, 'Weight', 3.24, 'kg', 'Center A')
    _observation(c, stay, 'Oxygen saturation', 79, '%', 'Center A')

    full = 'cbc diff cmp mg phos direct_bili'
    count = 'cbc bmp mg phos'
    _intensive_care(c, stay, start, 'newborn', [
        (full, 17.6, 261, -2, None),
        (count, 17.2, 248, 3, 47),
        ('bmp mg bili direct_bili', None, None, 2, 46),
        (full + ' pt inr ptt fibrinogen', 16.9, 251, 3, 45),
        (count, 16.5, 244, 7, 49),  # Shunt
        (full, 14.8, 172, 6, 51),
        (full, 14.2, 154, 5, 48),
        (count, 14.0, 161, 5, 52),
        (full, 13.7, 175, 4, 50),
        (count, 13.6, 187, 4, 53),
        (count, 13.1, 229, 3, 52),
        (full, 13.1, 260, 2, 51),
        ('bmp mg phos', None, None, -3, None),
        (count, 13.3, 285, -2, None),
        ('bmp mg', None, None, -1, None),
        ('', None, None, 0, None),
        (full, 13.5, 345, -1, None),
        ('bmp', None, None, 0, None),
        ('', None, None, 0, None),
        (count, 13.4, 364, 0, None),
        ('', None, None, 0, None),
    ])
    for day, panels, potassium in [
        ('2011-08-18', 'cbc bmp pt inr ptt fibrinogen', 3.8),
        ('2011-08-19', 'bmp mg', 3.5),
        ('2011-08-20', 'bmp mg', 3.7),
        ('2011-08-22', 'bmp', 4.0),
        ('2011-08-25', 'bmp mg', 4.3),
    ]:
        values = dict(hb=15.1, plt=186) if 'cbc' in panels else {}
        c.lab(stay, day, panels, '16:47', 'Center A laboratory', 'newborn', k=potassium, **values)
    return aspirin


def _repair(c):
    start = '2012-01-23'
    stay = c.visit(start, 'Planned admission', 'The surgical team admitted the baby for complete repair.',
                   'Cardiac surgery', 'Center A', 'Complete repair', '2012-02-13')
    c.note(stay, '2012-01-24', 'Treatment', 'The operative report describes closure of the ventricular septal defect and removal of the temporary shunt. A transannular patch enlarged the outlet of the right ventricle.')
    c.note(stay, '2012-01-26', 'Clinical note', 'The team followed chest drain output and fluid balance during ventilation.')
    sedation = c.note(stay, '2012-01-30', 'Evidence', 'The ICU record tracks morphine and comfort scores during ventilation. The ward handoff marks the infusion complete.')
    c.note(stay, '2012-01-31', 'Report', 'Echo after repair showed flow back across the patched pulmonary valve and no visible residual shunt.')
    c.note(stay, '2012-02-04', 'Family observation', 'The last drain is out. We can pick up the baby for feeds again.')
    c.note(stay, '2012-02-13', 'Clinical note', 'Bottle volumes increased over the weekend. The discharge summary includes the weight chart.')
    _observation(c, stay, 'Weight', 5.94, 'kg', 'Center A')
    _observation(c, stay, 'Oxygen saturation', 83, '%', 'Center A')

    major = 'cbc diff cmp mg phos'
    count = 'cbc bmp mg phos'
    clotting = ' pt inr ptt fibrinogen'
    _intensive_care(c, stay, start, 'infant', [
        (major + clotting, 15.2, 332, 0, None),
        (count, 15.1, 337, 7, 85),  # Repair
        (major + clotting, 12.8, 129, 7, 91),
        (major + clotting, 12.4, 117, 6, 98),
        (count, 12.1, 148, 6, 94),
        (major, 11.9, 169, 5, 93),
        (count, 11.7, 210, 4, 97),
        (major, 11.6, 225, 4, 99),
        (count, 11.2, 256, -3, None),
        (major, 11.2, 301, -3, None),
        (count, 11.0, 344, -2, None),
        ('bmp mg phos', None, None, -2, None),
        (major, 10.8, 366, -2, None),
        ('bmp mg', None, None, -1, None),
        (count, 10.9, 392, -1, None),
        ('bmp mg', None, None, 0, None),
        ('', None, None, 0, None),
        (major, 11.0, 404, 0, None),
        ('bmp mg', None, None, 0, None),
        ('', None, None, 0, None),
        (count, 11.2, 398, 0, None),
        ('', None, None, 0, None),
    ])
    for day, time, panels, values in [
        ('2012-01-24', '12:53', 'cbc bmp mg' + clotting, dict(hb=13.5, plt=151)),
        ('2012-01-24', '20:30', 'cbc bmp mg' + clotting, dict(hb=13.0, plt=133)),
        ('2012-01-25', '15:20', 'cbc bmp mg', dict(hb=12.5, plt=124)),
        ('2012-01-26', '17:02', 'bmp mg', dict(k=(3.1, 'L'))),
        ('2012-01-27', '14:30', 'bmp mg', dict(k=(3.2, 'L'))),
        ('2012-01-28', '16:11', 'bmp mg', dict(k=3.7)),
        ('2012-02-01', '18:15', 'bmp mg', dict(k=4.2)),
    ]:
        c.lab(stay, day, panels, time, 'Center A laboratory', 'infant', **values)

    again = c.visit('2012-02-19', 'Admission', 'Fast breathing and shorter feeds at home. The chest film showed fluid around the right lung.',
                    'Cardiology', 'Center A', 'Pleural fluid', '2012-02-27')
    drain = c.note(again, '2012-02-19', 'Evidence', 'The procedure sheet records lidocaine at drain placement. The nursing sheet describes the insertion site.')
    c.note(again, '2012-02-20', 'Treatment', 'Chest tube remained on drainage overnight.')
    c.note(again, '2012-02-25', 'Report', 'The film after drain removal showed only a small rim of fluid.')
    water = c.note(again, '2012-02-27', 'Evidence', 'Furosemide appears on the discharge list with weights and electrolyte checks in the clinic log.')
    for i, crp in enumerate([(23, 'H'), (29, 'H'), (14, 'H'), 9, None, 4, None, 3]):
        day = _day('2012-02-19', i)
        if crp is None:
            c.lab(again, day, 'bmp mg', '07:35', 'Center A laboratory', 'infant')
        else:
            c.lab(again, day, 'cbc diff bmp mg crp', '07:35', 'Center A laboratory', 'infant',
                  crp=crp)
        if i < 3:
            c.lab(again, day, 'vgas lactate', '11:18', 'Center A bedside', 'infant')
    return sedation, drain, water


def _early_clinic(c):
    for day, weight, sat, text in [
        ('2011-09-06', 3.39, 85, 'Family brought the feeding diary from the first weekend home.'),
        ('2011-09-12', 3.51, 84, 'Closed incision at surgical follow-up.'),
        ('2011-09-21', 3.68, 83, 'Longer pauses toward the end of evening bottles.'),
        ('2011-10-03', 3.92, 85, 'The echo report describes flow through the shunt.'),
        ('2011-10-21', 4.38, 84, 'Morning feeds are easier with a different bottle.'),
        ('2011-11-09', 4.71, 84, 'A cold interrupted feeds for two days. Back to the previous pattern.'),
        ('2011-12-02', 5.15, 82, 'Family asked how long the next hospital stay might be.'),
        ('2011-12-29', 5.66, 83, 'Surgery conference reviewed the newer echo.'),
        ('2012-01-18', 5.87, 82, 'Family met the team for the upcoming repair.'),
        ('2012-02-16', 6.13, 97, 'First wound check after repair. Family notes restless sleep.'),
        ('2012-03-02', 6.24, 98, 'Breathing quieter since the second discharge.'),
        ('2012-03-15', 6.51, 97, 'No new fluid visible on the repeat film.'),
        ('2012-04-09', 6.89, 98, 'Family no longer needs the bottle log to track intake.'),
        ('2012-05-18', 7.41, 98, 'Sitting through meals and reaching for the spoon.'),
        ('2012-07-11', 8.06, 99, 'Crawling between rooms without stopping.'),
    ]:
        v = c.visit(day, 'Follow-up', text, 'Cardiology', 'Center A')
        _observation(c, v, 'Weight', weight, 'kg', 'Center A')
        _observation(c, v, 'Oxygen saturation', sat, '%', 'Center A')
        if day in {'2011-10-03', '2011-12-29', '2012-02-16', '2012-03-02', '2012-03-15'}:
            c.lab(v, day, 'bmp mg', '10:16', 'Center A laboratory', 'infant')


def _primary_care(c):
    for day, kg, cm, text in [
        ('2011-10-13', 4.16, 55, 'The family log has separate columns for feeds and naps.'),
        ('2011-12-15', 5.38, 60, 'Reaching for toys during tummy time.'),
        ('2012-03-08', 6.4, 65, 'The baby is trying purées between bottles.'),
        ('2012-05-24', 7.5, 69, 'Checks in with a smile before reaching for toys.'),
        ('2012-08-22', 8.7, 73, 'Pulling up at the coffee table.'),
        ('2012-11-16', 9.3, 77, 'Taking a few steps without a hand.'),
        ('2013-02-22', 9.9, 80, 'Climbs the play steps to the slide.'),
        ('2013-08-28', 11.2, 85, 'Asks to walk on the way back from the park.'),
        ('2014-02-12', 12.1, 90, 'Family asked about a preschool health form.'),
        ('2014-09-03', 13.8, 95, 'Learning to pedal a tricycle.'),
        ('2015-08-25', 15.6, 101, 'Preschool reports long stretches of outdoor play.'),
        ('2016-08-17', 17.7, 109, 'Practicing the walk to school.'),
        ('2017-08-23', 19.8, 114, 'The family brought in a new school activity form.'),
        ('2018-09-05', 22.6, 120, 'Often picks a turn at keeping score after running.'),
        ('2019-08-30', 25.5, 126, 'Enjoys short races in the playground.'),
        ('2020-09-15', 28.8, 131, 'More time on the bicycle since the pool closed.'),
        ('2021-08-20', 31.9, 137, 'Finishes the walk to school. Long games feel harder.'),
        ('2022-08-31', 35.7, 143, 'Brings a notebook to track laps with classmates.'),
        ('2023-08-28', 40.6, 150, 'Stops after short runs but enjoys the whole walk home.'),
        ('2024-09-04', 46.3, 157, 'Prefers the relay to the mile run.'),
        ('2025-09-16', 51.2, 163, 'Joined the relay group as the timekeeper.'),
        ('2026-08-24', 55.5, 167, 'Wants to try running the last leg this fall.'),
    ]:
        v = c.visit(day, 'Well visit', text, 'Primary care', 'Community clinic')
        _observation(c, v, 'Weight', kg, 'kg', 'Community clinic')
        _observation(c, v, 'Height' if day >= '2013-08-28' else 'Length', cm, 'cm', 'Community clinic')
        if day in {'2012-08-22', '2013-08-28'}:
            c.lab(v, day, 'hb', '09:40', 'Community laboratory')

    for day, kind, complaint, text in [
        ('2012-10-02', 'Clinic', 'Ear pain', 'Waking at night and rubbing one ear.'),
        ('2013-01-08', 'Urgent', 'Cough', 'A barking cough woke the household overnight.'),
        ('2013-05-03', 'Clinic', 'Skin', 'Rough patches on both cheeks after outdoor play.'),
        ('2014-04-29', 'Clinic', 'Hearing', 'Preschool requested another hearing screen after an ear infection.'),
        ('2014-05-23', 'Follow-up', 'Hearing', 'The repeat screen was complete in both ears.'),
        ('2015-02-11', 'Urgent', 'Wheezing', 'Wheeze with a cold. The family saw how the spacer worked.'),
        ('2015-02-17', 'Follow-up', 'Wheezing', 'Back at preschool with a lingering cough.'),
        ('2015-06-23', 'Clinic', 'Skin', 'Itching in the elbow creases after a week at the pool.'),
        ('2016-04-05', 'Clinic', 'Allergies', 'Itchy eyes appeared with the spring pollen.'),
        ('2017-03-28', 'Clinic', 'Allergies', 'The school nurse noticed frequent sneezing on the playground.'),
        ('2018-01-18', 'Emergency', 'Wrist injury', 'Fall onto an outstretched hand. Films showed no fracture.'),
        ('2018-01-25', 'Follow-up', 'Wrist injury', 'Using the hand for writing again.'),
        ('2019-05-09', 'Clinic', 'Allergies', 'Red eyes and nasal congestion returned during outdoor games.'),
        ('2019-10-17', 'Urgent', 'Wheezing', 'A cold brought a wheeze and a visit after school.'),
        ('2020-03-25', 'Telehealth', 'Sleep', 'A later bedtime has made mornings harder.'),
        ('2021-05-21', 'Clinic', 'Allergies', 'Nasal symptoms interrupt sleep on windy days.'),
        ('2021-11-16', 'Clinic', 'Fatigue', 'Family asked about tiredness after long games.'),
        ('2022-05-03', 'Clinic', 'Cough', 'Cough during the last part of a lap in gym.'),
        ('2022-05-26', 'Follow-up', 'Cough', 'Fewer coughing fits. Still walking the second lap.'),
        ('2023-03-02', 'Clinic', 'Fatigue', 'Fell asleep on the ride back from a class trip.'),
        ('2023-12-04', 'Telehealth', 'School', 'Family and teacher compared notes on pauses during running.'),
        ('2024-05-22', 'Clinic', 'Allergies', 'Eyes itch on the playing field. No symptoms at indoor practice.'),
        ('2024-11-08', 'Urgent', 'Ankle injury', 'Twisted an ankle stepping down from the bleachers.'),
        ('2024-11-21', 'Follow-up', 'Ankle injury', 'Walking to school without a limp.'),
        ('2025-07-08', 'Clinic', 'Sleep', 'Back to sleeping through the night after spring illness.'),
        ('2025-10-09', 'Clinic', 'Fatigue', 'Tired in the afternoon even on days without practice.'),
        ('2026-03-13', 'Clinic', 'Allergies', 'School sent an updated list of medicines kept in the office.'),
        ('2026-11-18', 'Clinic', 'Allergies', 'Family brought the home medication list for comparison with the school copy.'),
    ]:
        v = c.visit(day, kind, text, 'Primary care', 'Community clinic', complaint)
        if complaint == 'Fatigue':
            c.lab(v, day, 'cbc diff cmp ferritin', '11:17', 'Community laboratory',
                  'teen' if day >= '2025' else 'child')
        if day == '2015-06-23':
            skin = c.note(v, day, 'Evidence', 'The skin visit listed hydrocortisone cream for the elbow folds. The family logged days with itching.')
        elif day == '2026-03-13':
            inhaler = c.note(v, day, 'Evidence', 'The school nurse shared a form that still lists an albuterol inhaler. The family could not find it on the home list or recall the last use.')
        elif day == '2026-11-18':
            allergy = c.note(v, day, 'Evidence', 'The teenager reported still using cetirizine during allergy flares and logging days with sneezing or sleepiness.')
    return skin, inhaler, allergy


def _rhythm(c):
    for day, qrs, pulse, text in [
        ('2012-08-09', 92, 119, 'Clinic ECG with the first annual review of the repair.'),
        ('2013-01-22', 94, 113, 'Echo shows leakage at the pulmonary valve.'),
        ('2013-06-11', 93, 109, 'Family sees no pauses when playing on the floor.'),
        ('2013-12-17', 96, 107, 'Running to keep up with the stroller.'),
        ('2014-07-16', 99, 103, 'The echo team reviewed the patch with the family.'),
        ('2015-03-04', 101, 98, 'The wheeze from February has settled.'),
        ('2015-12-08', 100, 94, 'Preschool teacher has no concerns during playtime.'),
        ('2016-07-28', 104, 96, 'Family asked what the ECG measures.'),
        ('2017-02-15', 109, 92, 'The echo report describes a larger right ventricle.'),
        ('2017-11-03', 111, 91, 'The family brought pictures from the first MRI.'),
        ('2018-06-12', 114, 86, 'A short break midway through the playground circuit helps.'),
        ('2019-03-25', 116, 90, 'Running feels harder than riding a bike.'),
        ('2019-11-07', 115, 87, 'The cough has faded since the urgent visit.'),
        ('2020-07-13', 120, 83, 'Family described shorter bicycle rides.'),
        ('2021-03-18', 124, 84, 'Starts recess chasing friends, finishes on the swings.'),
        ('2021-12-01', 128, 86, 'The family asked for copies of the scans for a transfer.'),
        ('2022-04-14', 129, 81, 'First visit at the new center. The team reviewed the infant operations.'),
        ('2022-10-19', 132, 83, 'The family brought a lap notebook and the first cycle test report.'),
        ('2023-04-27', 137, 79, 'The family asked whether the school could share its running log.'),
        ('2023-11-17', 143, 84, 'Joint review of the ECG, recent MRI and fall exercise test.'),
        ('2024-03-11', 139, 77, 'Catheter site healed. The family asked about the spring sports calendar.'),
        ('2024-07-22', 136, 80, 'The echo report describes little leakage around the new valve.'),
        ('2025-02-11', 137, 74, 'Review of the first MRI since valve placement.'),
        ('2025-06-03', 135, 78, 'No further fever reported since the April admission.'),
        ('2025-12-03', 137, 73, 'The teenager hopes to exchange the stopwatch for a relay baton.'),
        ('2026-06-18', 138, 75, 'The team compared school concerns with the last exercise test.'),
        ('2026-10-06', 136, 72, 'The teenager brought the latest scan and the school lap sheet.'),
    ]:
        center = 'Center A' if day < '2022' else 'Center B'
        v = c.visit(day, 'Clinic', text, 'Cardiology', center, 'Rhythm check')
        _observation(c, v, 'QRS duration', qrs, 'ms', center, 'ECG')
        _observation(c, v, 'Resting heart rate', pulse, 'beats/min', center, 'ECG')
        if day == '2023-11-17':
            conference = v
            c.note(v, day, 'Clinical note', 'The team discussed the rise in right ventricle size and valve leakage on the two Center B scans. The family asked about a catheter procedure.')
            c.note(v, day, 'Question', 'Does the change on the ECG tell us anything about stopping during a run?')
    return conference


def _imaging(c):
    for day, time, center, size, leak, ef, text in [
        ('2017-05-22', '08:20', 'Center A', 105, 22, 56, 'First MRI in the record. The family saved a picture of the heart.'),
        ('2019-05-31', '10:45', 'Center A', 113, 26, 55, 'The report compares the right ventricle with the first scan.'),
        ('2020-10-16', '09:34', 'Center A', 121, 28, 55, 'The imaging team measured flow through the pulmonary valve again.'),
        ('2021-09-20', '12:28', 'Center A', 133, 33, 52, 'Last scan before the transfer to a new cardiac center.'),
        ('2022-07-18', '08:41', 'Center B', 142, 34, 51, 'The new center recorded its first set of measurements.'),
        ('2023-11-03', '15:26', 'Center B', 164, 43, 48, 'The second scan here shows more leakage and a larger right ventricle.'),
        ('2025-01-27', '11:22', 'Center B', 122, 7, 53, 'First scan after the valve procedure. Both measurements fell.'),
        ('2026-09-09', '09:53', 'Center B', 119, 8, 54, 'The teenager wanted to see the pictures alongside the earlier scans.'),
    ]:
        v = c.visit(day, 'Imaging', text, 'Cardiology', center, 'Cardiac MRI')
        _observation(c, v, 'Right ventricle size', size, 'mL/m²', center, 'Cardiac MRI',
                     f'Indexed right ventricular end-diastolic volume. {center} measured {size} mL/m² on this scan.', time=time)
        _observation(c, v, 'Valve leakage', leak, '%', center, 'Cardiac MRI',
                     f'Pulmonary regurgitant fraction measured by cardiac MRI. {center} reported {leak}% on this scan.', time=time)
        _observation(c, v, 'Right ventricle ejection fraction', ef, '%', center, 'Cardiac MRI', time=time)
        c.note(v, day, 'Report', f'Right ventricle size measured {size} mL/m². Pulmonary valve leakage measured {leak}%.')
        if day == '2026-09-09':
            latest = v
            c.note(v, day, 'Question', 'My scan looks better than it did before the new valve. Why do I still need to walk part of a lap?')
    return latest


def _exercise(c):
    for day, peak, text, observation in [
        ('2022-09-23', 79, 'First cycle test at the new center.', 'I ran to the second bend before slowing to a walk.'),
        ('2023-10-12', 68, 'Stopped pedaling because of tired legs.', 'I keep handing the baton off early.'),
        ('2024-10-01', 72, 'First cycle test since valve placement.', 'I am back at practice but I still walk the straight section.'),
        ('2026-10-20', 71, 'Repeat cycle test after the fall scan.', 'I can sprint from the start. I want to finish the last bend with my team.'),
    ]:
        v = c.visit(day, 'Exercise test', text, 'Exercise physiology', 'Center B')
        _observation(c, v, 'Peak oxygen uptake', peak, '% predicted', 'Center B',
                     'Cycle exercise test', 'Percentage of predicted peak oxygen uptake printed on the exercise report.')
        c.note(v, day, 'Family observation', observation, source='Relay notebook', author='Student')
        if day == '2026-10-20':
            latest = v
            c.note(v, day, 'Question', 'Could we compare the last two bike tests with the lap sheets from school?')
    for day, distance, text in [
        ('2022-11-02', 508, 'Walked the school corridor with a partner.'),
        ('2023-05-10', 493, 'Chose to walk during the second half of gym.'),
        ('2023-12-12', 474, 'Left the running group before the last lap.'),
        ('2024-06-12', 490, 'Back in gym after the valve procedure.'),
        ('2024-10-24', 517, 'Asked to practice passing the baton at a walk.'),
        ('2025-05-27', 456, 'Returned as timekeeper after missing practice in April.'),
        ('2025-09-24', 512, 'Kept pace on the walk. Sat out the final sprint.'),
        ('2026-04-23', 522, 'Walked with the relay group during warmup.'),
        ('2026-09-28', 514, 'Two tries at the last leg. Walked the final bend both times.'),
    ]:
        v = c.visit(day, 'Therapy', 'Six minute walk on the indoor corridor course.', 'School therapy', 'School team')
        _observation(c, v, 'Six minute walk distance', distance, 'm', 'School team')
        c.note(v, day, 'Family observation', text, source='Relay notebook', author='Family')
    return latest


def _valve(c):
    v = c.visit('2024-02-27', 'Planned admission', 'Catheter procedure to place a pulmonary valve.',
                'Interventional cardiology', 'Center B', 'Pulmonary valve', '2024-02-29')
    c.note(v, '2024-02-28', 'Treatment', 'The team placed a new pulmonary valve through a catheter.')
    prevention = c.note(v, '2024-02-28', 'Evidence', 'The procedure log lists cefazolin around valve placement. The handoff includes a check for rash.')
    anticoagulant = c.note(v, '2024-02-29', 'Evidence', 'The catheter log marks heparin complete. Clotting checks appear on the same procedure sheet.')
    c.note(v, '2024-02-29', 'Report', 'The discharge echo describes a seated valve with a small amount of backward flow.')
    for day, time, hb, plt in [
        ('2024-02-27', '14:35', 13.2, 281),
        ('2024-02-28', '17:12', 12.3, 221),
        ('2024-02-29', '06:47', 12.5, 233),
    ]:
        c.lab(v, day, 'cbc bmp mg', time, 'Center B laboratory', hb=hb, plt=plt)
    return prevention, anticoagulant


def _pneumonia(c):
    start = '2025-04-21'
    v = c.visit(start, 'Admission', 'Fever, cough and a low oxygen reading brought the teenager to the hospital. A chest film showed pneumonia.',
                'Pediatrics', 'Center B', 'Pneumonia', '2025-04-24')
    c.note(v, start, 'Treatment', 'Nasal oxygen started in the emergency department.')
    c.note(v, start, 'Treatment', 'IV antibiotics given after blood cultures were drawn.')
    c.note(v, start, 'Treatment', 'IV fluids given while drinking was difficult.')
    c.note(v, '2025-04-24', 'Clinical note', 'Breathing room air and eating again. The discharge letter lists oral amoxicillin and a visit after the course.')
    c.note(v, '2025-04-27', 'Report', 'Final report for blood cultures drawn April 21. No growth recorded.')
    _observation(c, v, 'Oxygen saturation', 89, '%', 'Center B')
    # Flags are printed by this fictional source. Three numeric exceptions
    # to the intake package's printed intervals deliberately have no flag.
    for day, time, crp, wbc, neut, plt, glucose, na in [
        (start,        '15:51', 79, (17.8, 'H'), 79, 373, 163, (132, 'L')),
        ('2025-04-22', '07:27', 103, (16.2, 'H'), 77, 391, 119, (134, 'L')),
        ('2025-04-23', '07:49', 58, 12.6, 70, 432, 98, 136),
        ('2025-04-24', '08:14', 27, 9.1, 62, 487, 95, 139),
    ]:
        c.lab(v, day, 'cbc diff cmp crp', time, 'Center B laboratory', 'teen',
              crp=(crp, 'H'), wbc=wbc, neut=neut, plt=plt, glucose=glucose, na=na)
    later = c.visit('2025-05-02', 'Follow-up', 'No further fever. Cough fading, still tired on stairs.',
                    'Pediatrics', 'Center B', 'Recovery after pneumonia')
    c.lab(later, '2025-05-02', 'cbc diff bmp crp', '10:29', 'Center B laboratory', 'teen', crp=4, plt=508)
    antibiotic = c.note(later, '2025-05-02', 'Evidence', 'Family confirmed the amoxicillin course was finished. The visit log records the last fever and remaining cough.')
    return v, antibiotic


def _reviews(c, aspirin, sedation, drain, water, skin, inhaler, allergy, prevention, anticoagulant, antibiotic):
    c.review(aspirin, 'Aspirin', 'historical', 'The shunt discharge letter lists aspirin.',
             'The nurse recorded the family’s questions about bruising.', group='Infant surgery', reviewed='2011-09-06')
    c.review(sedation, 'Morphine', 'historical', 'The ward handoff closed the ICU infusion.',
             'The ICU team recorded comfort scores.', group='Infant surgery', reviewed='2012-02-16')
    c.review(drain, 'Lidocaine', 'historical', 'The procedure record links this entry to the chest drain.',
             'The nursing sheet describes the drain site.', group='Infant surgery', reviewed='2012-03-02')
    c.review(water, 'Furosemide', 'historical', 'The discharge list included this medicine after the second stay.',
             'The clinic log contains weights and electrolyte results.', group='Infant surgery', reviewed='2012-03-15')
    c.review(skin, 'Hydrocortisone cream', 'historical', 'The earlier skin visit lists cream for the elbow folds.',
             'The family counted days with itching.', group='Childhood visits', reviewed='2015-08-25')
    c.review(prevention, 'Cefazolin', 'historical', 'The team recorded this antibiotic with the valve procedure.',
             'The handoff mentions a rash check.', group='Valve procedure', reviewed='2024-03-11')
    c.review(anticoagulant, 'Heparin', 'inactive', 'The catheter team marked the procedure entry complete.',
             'The procedure sheet includes clotting checks.', reviewed='2024-03-11')
    c.review(antibiotic, 'Amoxicillin', 'inactive', 'The family reported finishing the course after pneumonia.',
             'The team recorded fever and cough at follow-up.', reviewed='2025-06-03')
    c.review(inhaler, 'Albuterol inhaler', 'unclear', 'The school form and the home list disagree.',
             'The family could not recall the last use.', 'The school nurse has a copy of the form.',
             'Can we check whether the inhaler still belongs on the school list?',
             'Why is the inhaler on my school form if it is missing from my list?', priority='first', reviewed='2026-12-08')
    c.review(allergy, 'Cetirizine', 'active', 'The teenager reported using it during allergy flares.',
             'The home log includes sneezing and sleepiness.', 'The family brought the log to the review.',
             'Could we compare the allergy log with the days practice felt hardest?',
             'Do the days I feel sleepy match the days I wrote down allergy symptoms?', priority='next', reviewed='2026-12-08')


def build(c):
    aspirin = _newborn(c)
    sedation, drain, water = _repair(c)
    _early_clinic(c)
    skin, inhaler, allergy = _primary_care(c)
    conference = _rhythm(c)
    scan = _imaging(c)
    run = _exercise(c)
    prevention, anticoagulant = _valve(c)
    illness, antibiotic = _pneumonia(c)
    v = c.visit('2026-12-08', 'Follow-up', 'Family brought the allergy log and both medicine lists to the year-end visit.',
                'Primary care', 'Community clinic', 'School health form')
    c.note(v, '2026-12-08', 'Question', 'Can we put the last scan, bike test and lap sheet on one page before the next team meeting?')
    _reviews(c, aspirin, sedation, drain, water, skin, inhaler, allergy, prevention, anticoagulant, antibiotic)
    c.focus = ['Right ventricle size', 'Valve leakage', 'Peak oxygen uptake']
    c.stories = [
        dict(visitId=conference, title='Before the new valve',
             detail='Read the family’s question about running alongside the ECG and the first two Center B scans.'),
        dict(visitId=illness, title='Four days with pneumonia',
             detail='Follow the daily C-reactive protein results. The blood culture report came back after discharge.'),
        dict(visitId=scan, title='A smaller right ventricle',
             detail='Compare the latest Center B scan with the last one before valve placement. What changed in both measurements?'),
        dict(visitId=run, title='The last bend of the relay',
             detail='Compare the two bike tests since valve placement with the school notes. The teenager still walks part of the last lap.'),
    ]
