# SPDX-License-Identifier: 0BSD AND CC0-1.0
"""Original fiction for the movement example. Software 0BSD, case content CC0.

The school radio project, encounters, lab schedule, values and family voices
were invented for this case. The shared panel renderer fills in components.
"""


def _nursery(c):
    from datetime import date, timedelta

    def day(i):
        return (date(2014, 4, 21) + timedelta(days=i)).isoformat()

    stay = c.visit(day(0), 'Admission',
                   'Born at 25 weeks. The neonatal team documented breathing support, '
                   'nutrition through a line and a long transition to feeds by mouth.',
                   'Neonatology', topic='Newborn intensive care', end=day(122))
    for i, kind, text in (
        (2, 'Family observation', 'We learned how to rest a hand on our baby through the incubator door.'),
        (8, 'Report', 'The first head ultrasound report describes a small area of bleeding on the left.'),
        (16, 'Clinical note', 'The team switched from a breathing tube to support through the nose.'),
        (31, 'Clinical note', 'New breathing pauses and a swollen belly prompted closer observation.'),
        (35, 'Report', 'Blood cultures showed no growth. The team recorded fewer pauses overnight.'),
        (41, 'Treatment', 'Milk feeds are back at the volume recorded before the breathing pauses.'),
        (64, 'Family observation', 'Our first bath together was short. The baby slept through the towel part.'),
        (82, 'Clinical note', 'The bedside team tried a bottle during an alert stretch in the afternoon.'),
        (97, 'Report', 'The follow-up scan describes changes in the white matter near both ventricles.'),
        (115, 'Clinical note', 'The baby took all feeds by mouth over the weekend.'),
        (122, 'Report', 'Home today. The discharge summary lists feeding, vision and development visits.'),
    ):
        c.note(stay, day(i), kind, text, source='Family' if kind == 'Family observation' else 'Neonatal team')

    caffeine = c.note(stay, day(89), 'Treatment',
                      'Caffeine citrate appears in the neonatal chart for breathing pauses. '
                      'The unit recorded the last dose today.')
    c.review(caffeine, 'Caffeine citrate', 'historical', 'The course ended in the nursery.',
             'The unit kept a record of breathing pauses.', reviewed=day(122), group='Newborn care')

    # One stay, many collection times. The frequency tapers as support changes,
    # with another cluster around the breathing pauses in the fifth week.
    chem = set(range(22)) | set(range(23, 54, 2)) | set(range(31, 38)) | set(range(57, 121, 7))
    counts = {0, 1, 2, 3, 5, 7, 10, 13, 16, 20, 24, 28, 31, 32, 33, 34, 35, 37, 40,
              45, 51, 57, 64, 71, 78, 85, 92, 99, 106, 113, 120}
    full = {0, 3, 7, 13, 20, 28, 31, 35, 45, 57, 71, 85, 99, 113, 120}
    gas_days = set(range(46)) | set(range(47, 72, 3)) | {77, 84}
    bilirubin = (2.1, 4.2, 5.7, 6.8, 5.1, 4.4, 4.9, 5.2, 4.1, 3.8, 3.4, 3.1)
    for i in range(121):
        parts, values = [], {}
        if i in counts:
            parts.append('cbc')
            if i <= 37 or i in (45, 64, 99):
                parts.append('diff')
            if i >= 40:
                parts.append('retic')
            # The later count reports use a different red-cell profile.
            values['mcv'] = 111 - round(i / 6)
            values['hb'] = round(15.7 - .10 * i if i <= 57 else 10 + .028 * (i - 57), 1)
            if 31 <= i <= 35:
                values['plt'] = ((137, 105, 91, 116, 143)[i - 31], 'L')
        if i in chem:
            parts.extend(('cmp' if i in full else 'bmp', 'mg phos'))
            values['cr'] = round(.78 - .009 * min(i, 50), 2)
            if i < 12 or i in full:
                parts.append('direct_bili')
                if i not in full:
                    parts.append('bili')
                values['bili'] = bilirubin[i] if i < 12 else round(2.9 - .02 * i, 1)
        if i in gas_days:
            parts.append('agas' if i < 8 else 'gas')
            if i < 8 or 31 <= i < 38:
                parts.append('lactate')
        if parts:
            c.lab(stay, day(i), ' '.join(parts), ('04:35', '05:12', '04:52')[i % 3],
                  'Nursery lab', 'preterm', **values)
        if i < 8:
            extra = ('10:25', '16:38', '22:16')
        elif i < 16 or 31 <= i < 36:
            extra = ('12:08', '20:41')
        elif i < 25 or 36 <= i < 40:
            extra = ('17:33',)
        else:
            extra = ()
        for clock in extra:
            c.lab(stay, day(i), 'agas lactate' if i < 8 else 'gas', clock,
                  'Nursery bedside', 'preterm')
        if i < 14 or 31 <= i < 38:
            for clock in ('07:44', '13:56', '19:50'):
                c.lab(stay, day(i), 'glucose', clock, 'Nursery bedside', 'preterm')
        if i < 9 or 31 <= i < 35:
            c.lab(stay, day(i), 'bmp', '15:01', 'Nursery lab', 'preterm')


def _childhood(c):
    """One row per invented contact, including visits with no measurements."""
    visits = (
        ('2014-08-25', 'Follow-up', 'Pediatrics', 'The family brought the feeding log and asked about sleepy feeds.'),
        ('2014-09-03', 'Clinic', 'Ophthalmology', 'The nursery eye exam summary arrived in time for the first outpatient exam.'),
        ('2014-10-16', 'Therapy', 'Feeding team', 'A parent demonstrated how they pause halfway through a bottle.'),
        ('2014-11-21', 'Clinic', 'Development', 'The family described more head turning toward voices.'),
        ('2015-01-15', 'Urgent', 'Pediatrics', 'A cough interrupted feeding. The parent tracked wet diapers that day.'),
        ('2015-02-12', 'Follow-up', 'Audiology', 'The hearing team completed both sides during a nap.'),
        ('2015-04-14', 'Therapy', 'Physical therapy', 'Rolling to the right comes more easily than rolling to the left.'),
        ('2015-06-25', 'Clinic', 'Neurology', 'The examiner recorded stiffness in both legs during supported sitting.'),
        ('2015-08-06', 'Therapy', 'Occupational therapy', 'A tray at elbow height made room to reach for blocks.'),
        ('2015-09-14', 'Follow-up', 'Pediatrics', 'The family brought the nursery medication list for comparison.'),
        ('2015-11-20', 'Clinic', 'Rehabilitation', 'The family tried a supportive seat during floor play.'),
        ('2016-01-27', 'Clinic', 'Neurology', 'The team documented bilateral spastic cerebral palsy affecting the legs more than the arms.'),
        ('2016-03-03', 'Therapy', 'Physical therapy', 'The child pushed up to stand at a low padded rail with support.'),
        ('2016-05-19', 'Clinic', 'Orthotics', 'The family chose soft liners for the first set of ankle braces.'),
        ('2016-07-12', 'Follow-up', 'Rehabilitation', 'The seat now fits at the kitchen table for family meals.'),
        ('2016-09-16', 'Therapy', 'Speech therapy', 'The child used picture cards to ask for another song.'),
        ('2016-11-29', 'Clinic', 'Orthopedics', 'The first hip films are on file for future comparisons.'),
        ('2017-02-09', 'Therapy', 'Physical therapy', 'The child tried two walkers and preferred the one that rolls behind.'),
        ('2017-04-21', 'Clinic', 'Pediatrics', 'At the three-year visit, the parent described waking with leg cramps.'),
        ('2017-06-13', 'Therapy', 'Occupational therapy', 'The child helped fasten the lower brace straps with cloth loops.'),
        ('2017-09-07', 'School meeting', 'Preschool', 'The class moved a shelf so a walker could reach the music area.'),
        ('2017-12-08', 'Clinic', 'Orthotics', 'The heels had started lifting out of the braces during play.'),
        ('2018-01-22', 'Follow-up', 'Orthopedics', 'The clinician compared this winter’s hip films with the first set.'),
        ('2018-03-15', 'Therapy', 'Physical therapy', 'The child practiced wide turns around gym mats.'),
        ('2018-05-18', 'Clinic', 'Rehabilitation', 'A wheelchair trial included a ramp and a trip to the playground.'),
        ('2018-08-02', 'Therapy', 'Seating clinic', 'The chair arrived with removable footrests for transfers.'),
        ('2018-10-11', 'School meeting', 'Preschool', 'For the preschool field trip, the student asked for a wheelchair to explore the orchard.'),
        ('2018-12-03', 'Clinic', 'Pediatrics', 'The family asked about constipation on days away from home.'),
        ('2019-02-27', 'Therapy', 'Occupational therapy', 'The child practiced getting a lunch bag off the back of the chair.'),
        ('2019-05-07', 'Clinic', 'Orthotics', 'A growth spurt left a red spot under one ankle strap.'),
        ('2019-05-16', 'Follow-up', 'Orthotics', 'The family reported the mark had faded at the brace check.'),
        ('2019-09-17', 'School meeting', 'School team', 'The kindergarten class tested a new lineup with space for wheels.'),
        ('2019-11-21', 'Clinic', 'Rehabilitation', 'The child wants to reach the art sink without waiting for an adult.'),
        ('2020-01-16', 'Therapy', 'Physical therapy', 'The gym session included stepping over a low threshold.'),
        ('2020-04-23', 'Telehealth', 'Pediatrics', 'The family showed the home desk and reported late bedtimes.'),
        ('2020-07-14', 'Telehealth', 'Rehabilitation', 'The child demonstrated a transfer from the sofa to the chair.'),
        ('2020-10-09', 'Clinic', 'Orthopedics', 'The family described more effort getting the right shoe on.'),
        ('2021-01-28', 'Clinic', 'Orthotics', 'The orthotist measured both lower legs for replacement braces.'),
        ('2021-03-11', 'Therapy', 'Occupational therapy', 'The child recorded a short story with a table microphone.'),
        ('2021-06-04', 'Follow-up', 'Rehabilitation', 'The family asked about a lighter chair for longer outings.'),
        ('2021-09-14', 'School meeting', 'School team', 'The child now goes to library with the class and narrates picture books.'),
        ('2021-11-03', 'Clinic', 'Pediatrics', 'Sleep improved over the break. The family still reports leg aches.'),
        ('2022-01-19', 'Therapy', 'Physical therapy', 'The child practiced opening a heavy door from the walker.'),
        ('2022-03-10', 'Clinic', 'Orthopedics', 'Both knees stayed bent during the walk down the exam hall.'),
        ('2022-05-24', 'Therapy', 'Seating clinic', 'The child tested a new wheel rim with textured grips.'),
        ('2022-08-16', 'Clinic', 'Pediatrics', 'The school form lists the walker and wheelchair as everyday equipment.'),
        ('2022-10-07', 'Therapy', 'Occupational therapy', 'The class audio recorder now clips to a table stand.'),
        ('2022-12-13', 'Follow-up', 'Rehabilitation', 'The child wants to try the school radio club in the spring.'),
    )
    for date, kind, specialty, text in visits:
        visit = c.visit(date, kind, text, specialty)
        if date == '2015-09-14':
            iron = c.note(visit, date, 'Clinical note',
                          'The pediatrician marked ferrous sulfate as stopped on the family list.')
            c.review(iron, 'Ferrous sulfate', 'inactive', 'The pediatrician closed this entry.',
                     'The feeding history is in the pediatric chart.', group='Infancy')


def _pneumonia(c):
    stay = c.visit('2023-01-23', 'Admission',
                   'Fever and a cough kept the child out of school. The team treated pneumonia '
                   'and documented oxygen use on the first two nights.',
                   'Pediatrics', topic='Pneumonia', end='2023-01-26')
    for date, clock, crp, cells, hb, platelets in (
        ('2023-01-23', '17:32', 39.6, 17.9, 12.7, 266),
        ('2023-01-24', '06:48', 78.2, 16.4, 12.3, 247),
        ('2023-01-25', '07:19', 43.7, 13.1, 12.2, 289),
        ('2023-01-26', '08:25', 19.4, 10.7, 12.4, 352),
    ):
        c.lab(stay, date, 'cbc diff cmp crp', clock, 'Hospital lab',
              crp=(crp, 'H'), wbc=cells, hb=hb, plt=platelets)
    abx = c.note(stay, '2023-01-26', 'Treatment',
                 'The discharge summary lists ampicillin during the hospital stay. The IV course ended before leaving.')
    c.review(abx, 'Ampicillin', 'historical', 'The inpatient course is complete.',
             'The discharge summary includes the last oxygen check.', group='Pneumonia')
    check = c.visit('2023-02-09', 'Follow-up',
                    'Back in class. The family reported an occasional cough during play.',
                    'Pediatrics', topic='Pneumonia')
    c.lab(check, '2023-02-09', 'cbc diff crp', '11:26', 'Hospital lab', crp=2.3, hb=13.1, plt=384)
    return stay


def _orthopedics(c):
    visits = (
        ('2023-03-09', 'School meeting', 'School team', 'The radio club meets after lunch. The student wants to walk from the cafeteria to the studio with friends.'),
        ('2023-06-12', 'Clinic', 'Rehabilitation', 'The student drew a map and marked the two benches along the route.'),
        ('2023-09-14', 'Therapy', 'Occupational therapy', 'A classmate carries the microphone case on recording days.'),
        ('2023-11-13', 'Follow-up', 'Orthopedics', 'The family described knee pain toward the end of the day.'),
        ('2024-02-27', 'Clinic', 'Rehabilitation', 'The therapist saw more knee bend near the end of a long walk.'),
        ('2024-05-03', 'Clinic', 'Pediatrics', 'The family brought a log of tired mornings and food preferences.'),
        ('2024-08-09', 'Clinic', 'Orthotics', 'The new braces fit in the wider pair of shoes.'),
        ('2024-09-24', 'Follow-up', 'Orthopedics', 'The family watched the gait lab recording with the surgeon.'),
        ('2024-11-15', 'Clinic', 'Orthopedics', 'The team discussed leg surgery. The student asked how long the chair would be needed at school.'),
        ('2025-01-28', 'Clinic', 'Anesthesia', 'The preoperative visit covered transfers and previous breathing support.'),
    )
    for date, kind, specialty, text in visits:
        visit = c.visit(date, kind, text, specialty)
        if date == '2024-05-03':
            c.lab(visit, date, 'cbc diff cmp ferritin vitd', '10:46', 'Clinic lab')
        elif date == '2025-01-28':
            c.lab(visit, date, 'cbc cmp pt inr ptt', '13:54', 'Clinic lab')

    stay = c.visit('2025-02-10', 'Planned admission',
                   'The orthopedic team performed surgery on both legs to address persistent knee bend. '
                   'The family practiced transfers with the wheelchair before discharge.',
                   'Orthopedics', topic='Leg surgery', end='2025-02-14')
    c.note(stay, '2025-02-10', 'Report',
           'The operation report describes cuts above both knees to change alignment and plates to hold the bones in place.')
    for date, clock, hb, platelets in (
        ('2025-02-10', '16:21', 11.3, 235),
        ('2025-02-11', '05:47', (9.8, 'L'), 201),
        ('2025-02-12', '06:15', (10.1, 'L'), 229),
    ):
        c.lab(stay, date, 'cbc bmp', clock, 'Hospital lab', hb=hb, plt=platelets)
    periop = c.note(stay, '2025-02-11', 'Treatment', 'The surgery chart records the end of the cefazolin course.')
    c.review(periop, 'Cefazolin', 'historical', 'This entry belongs to the operation.',
             'The wound checks are in the surgery chart.', group='Leg surgery', reviewed='2025-02-14')
    c.note(stay, '2025-02-13', 'Family observation',
           'We figured out how to park the chair next to the bed without blocking the doorway.', source='Family')
    postop = c.visit('2025-03-06', 'Follow-up',
                     'The surgeon reviewed healing on the new films. Schoolwork is coming home in a folder.',
                     'Orthopedics', topic='Leg surgery')
    pain = c.note(postop, '2025-03-06', 'Family observation',
                  'We stopped the acetaminophen we brought home after surgery.', source='Family')
    c.review(pain, 'Acetaminophen', 'inactive', 'The family reports the postoperative course has ended.',
             'The family recorded comfort during transfers.', group='Leg surgery')
    return stay


def _school(c):
    # Each observation is a single cafeteria-to-studio trip. A wheelchair
    # trip has no walker count. Zero is reserved for a completed walk.
    trips = (
        ('2023-03-21', 2, 'The student waited at both benches and arrived during the sound check.'),
        ('2023-05-11', 3, 'The group stopped once more near the trophy case.'),
        ('2023-09-28', 2, 'The student and a friend talked through the script at the second bench.'),
        ('2023-12-05', 3, 'The group paused just outside the studio door.'),
        ('2024-02-08', 4, 'The student missed the first part of rehearsal.'),
        ('2024-04-18', 3, 'A friend read the opening lines aloud on the way.'),
        ('2024-05-23', 4, 'The student asked for a folding seat near the last turn.'),
        ('2024-09-12', 5, 'The radio group arrived ahead of the student.'),
        ('2024-10-03', None, 'The student chose the wheelchair to get there in time to introduce the show.'),
        ('2024-11-14', 4, 'The group carried a folding seat for the student to use between benches.'),
        ('2025-01-16', 5, 'The student reached the studio after the opening music.'),
        ('2025-05-06', None, 'The student took the wheelchair on the first radio club trip since surgery.'),
        ('2025-09-18', 4, 'The student used the walker again for the whole route.'),
        ('2025-10-16', 3, 'Two friends stayed with the student until they reached the studio.'),
        ('2025-12-04', 4, 'The student paused twice in the last stretch.'),
        ('2026-01-22', 3, 'The club moved sound check five minutes later.'),
        ('2026-03-12', 2, 'The group stopped at each bench and arrived together.'),
        ('2026-05-07', 2, 'The student had time to help choose the opening song.'),
        ('2026-09-17', 1, 'The student stopped at the second bench.'),
        ('2026-10-15', 0, 'The student walked the entire route without a break.'),
        ('2026-11-19', 1, 'The student used the second bench and reached the studio with friends before sound check.'),
    )
    for date, count, text in trips:
        meeting = date == '2026-11-19'
        visit = c.visit(date, 'School meeting' if meeting else 'School visit', text,
                        'School therapy', 'School team', 'Radio club route')
        c.result(visit, date, 'School route breaks', count, 'breaks', 'School team',
                 status='missing' if count is None else 'final',
                 note='Wheelchair trip. No walker count.' if count is None else 'Walker from cafeteria to radio studio.')
        if meeting:
            c.note(visit, date, 'Question', 'Can we keep the later sound check next term?', source='Student')
            c.note(visit, date, 'Family observation',
                   'The walker still comes to school every day. For longer trips the student prefers the wheelchair.',
                   source='Family')
            school = visit
    return school


def _therapy(c):
    walks = (
        ('2023-03-15', 64, 'The student helped mark the finish line with tape.'),
        ('2023-06-07', 66, 'The family brought a drawing of the route to the studio.'),
        ('2023-10-18', 62, 'The student asked about making tighter turns with the walker.'),
        ('2024-01-24', 59, 'The student described sore knees after standing in the lunch line.'),
        ('2024-04-10', 60, 'The session included standing up from a low bench.'),
        ('2024-08-21', 54, 'The therapist documented the new braces and shoes.'),
        ('2024-11-06', 52, 'The student asked to sit down after the timed walk.'),
        ('2025-01-08', 49, 'The family discussed how to get to school after surgery.'),
        ('2025-04-16', 37, 'The therapist gave hands-on help at the trunk throughout the test.'),
        ('2025-06-11', 45, 'The student came in the wheelchair and used the walker for the test.'),
        ('2025-08-20', 51, 'The student practiced parking the walker beside a classroom chair.'),
        ('2025-10-22', 53, 'The therapist recorded a pause after the finish line.'),
        ('2025-12-10', 59, 'The family asked about the long stretch between school benches.'),
        ('2026-02-18', 61, 'The student described having more time to get to the studio.'),
        ('2026-04-29', 64, 'The session also included opening the studio door from the walker.'),
        ('2026-06-10', 63, 'The student described choosing the chair for the school fair.'),
        ('2026-09-14', 68, 'The student brought a list of goals for the new school year.'),
    )
    for date, speed, text in walks:
        assisted = date == '2025-04-16'
        visit = c.visit(date, 'Therapy', text, 'Physical therapy', 'Therapy team', 'Walking test')
        test = 'Ten metres indoors with the walker.'
        if assisted:
            test += ' ' + text
        c.result(visit, date, 'Walking speed with hands-on help' if assisted else 'Walking speed',
                 speed, 'cm/s', 'Therapy team', note=test)
        if date == '2026-09-14':
            c.note(visit, date, 'Question', 'How does this short walk compare with walking all the way to radio club?',
                   source='Student')
            latest = visit

    # These weekly summaries were sent separately. No visit is claimed,
    # including when a family entry and a therapy session share a date.
    for date, days in (
        ('2023-03-15', 2), ('2023-05-18', 1), ('2023-10-25', 3), ('2024-01-17', 2),
        ('2024-04-01', 4), ('2024-05-20', 3), ('2024-10-03', 4), ('2024-12-12', 5),
        ('2025-01-08', 4), ('2025-02-20', 6), ('2025-03-24', 4), ('2025-04-16', 3),
        ('2025-06-02', 2), ('2025-09-12', 4), ('2025-11-17', 2), ('2026-01-20', 3),
        ('2026-03-04', 1), ('2026-05-22', 2), ('2026-09-14', 2), ('2026-11-19', 1),
    ):
        c.result(None, date, 'Leg pain days', days, 'days / 7', 'Family log',
                 note='Days with leg pain in the week ending on this date.')
    return latest


def _recent(c):
    c.visit('2025-05-15', 'Follow-up', 'The family reported a sore spot where a brace rubbed during transfers.',
            'Orthotics')
    c.visit('2025-07-08', 'Clinic', 'The surgeon reviewed the latest films with the family. The student brought the walker.',
            'Orthopedics')
    c.visit('2025-11-03', 'Therapy', 'The seating team adjusted the footrests after a growth spurt.', 'Seating clinic')
    c.visit('2026-03-23', 'Follow-up', 'The family asked about leg cramps on nights after long school days.',
            'Rehabilitation')
    c.visit('2026-06-08', 'Clinic', 'The student showed the team how to transfer between the chair and a low stage.',
            'Orthopedics')

    nutrition = c.visit('2026-10-26', 'Clinic',
                        'At the annual visit the family brought a food diary and a list from home.',
                        'Pediatrics', topic='Nutrition and digestion')
    c.lab(nutrition, '2026-10-26', 'cbc diff cmp ferritin vitd', '09:34', 'Clinic lab')
    supplement = c.note(nutrition, '2026-10-26', 'Family observation',
                        'Vitamin D is still on the list we use at breakfast.', source='Family')
    c.review(supplement, 'Vitamin D', 'active', 'The family confirms current use.',
             'The October lab report includes a vitamin D result.', priority='later', group='Nutrition',
             question='Which report goes with the supplement on our home list?',
             teenQuestion='Where can I find my vitamin D result from October?')
    bowel = c.note(nutrition, '2026-10-26', 'Clinical note',
                   'The family confirms that polyethylene glycol remains part of the home routine for constipation.')
    c.review(bowel, 'Polyethylene glycol', 'active', 'The pediatrician recorded ongoing use.',
             'The family described different bathroom routines on school days and weekends.',
             question='What details would help explain the difference on school days?',
             teenQuestion='Can we talk about getting enough bathroom time at school?',
             priority='next', group='Digestion')

    nurse = c.visit('2026-11-12', 'School meeting',
                    'The school nurse compared the field trip form with the fall medication list.',
                    'School nursing', 'School team', 'School forms')
    allergy = c.note(nurse, '2026-11-12', 'Evidence',
                     'Cetirizine appears on the spring field trip form. The fall form leaves allergy medicine blank.')
    c.review(allergy, 'Cetirizine', 'unclear', 'The forms do not establish current use.',
             'The spring form mentions itchy eyes outdoors.', followUp='The school nurse requested the current list.',
             question='Does the spring allergy entry still belong on the field trip form?',
             teenQuestion='What does the school have on file for my allergies this year?',
             priority='next', group='School forms', reviewed='2026-11-16')

    rehab = c.visit('2026-12-03', 'Follow-up', 'The student brought the weekly pain log and an audio clip from radio club.',
                    'Rehabilitation', topic='Leg comfort')
    tone = c.note(rehab, '2026-12-03', 'Clinical note',
                  'The family confirmed current use of baclofen for stiffness and asked about tired mornings.')
    c.review(tone, 'Baclofen', 'active', 'The rehabilitation team recorded this as current.',
             'The student described stiff legs on waking and feeling sleepy during first period.',
             followUp='The family collected questions for the next rehabilitation visit.',
             question='How can we describe the timing of stiffness and sleepiness more clearly?',
             teenQuestion='What should I mention about my legs and feeling sleepy in first period?',
             priority='first', group='Leg comfort', reviewed='2026-12-07')
    analgesic = c.note(rehab, '2026-12-03', 'Family observation',
                       'An old school form lists ibuprofen for leg pain. We could not remember the last time it was used.',
                       source='Family')
    c.review(analgesic, 'Ibuprofen', 'unclear', 'Current use remains uncertain.',
             'The family counted days with leg pain but did not record medicine use.',
             followUp='The family asked for a comparison of the school form and home list.',
             question='Which pain medicine entry belongs on the current school form?',
             teenQuestion='Who can help me check what the school has on file for leg pain?',
             priority='first', group='Leg comfort', reviewed='2026-12-07')


def build(c):
    _nursery(c)
    _childhood(c)
    pneumonia = _pneumonia(c)
    surgery = _orthopedics(c)
    school = _school(c)
    therapy = _therapy(c)
    _recent(c)
    c.focus = ['School route breaks', 'Walking speed', 'Leg pain days']
    c.stories = [
        dict(visitId=school, title='In time for sound check',
             detail='The student reached the radio studio with friends after one break. '
                    'Two earlier wheelchair trips have no walker count.'),
        dict(visitId=therapy, title='A short walk in therapy',
             detail='The latest ten-metre walk used a walker. Only one earlier test mentions '
                    'hands-on help, so it has a separate series.'),
        dict(visitId=surgery, title='Blood counts after leg surgery',
             detail='Three blood counts belong to the leg surgery stay. The later walking records '
                    'also span changes in equipment and the club schedule.'),
        dict(visitId=pneumonia, title='Four days with pneumonia',
             detail='Compare the four daily C-reactive protein readings with the follow-up in February. '
                    'This admission came two years before leg surgery.'),
    ]
