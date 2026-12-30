# SPDX-License-Identifier: 0BSD AND CC0-1.0
# 0BSD for code. CC0-1.0 for original fictional examples.
"""An invented history about eating at school, abdominal pain and laboratory follow-up."""
from datetime import date, timedelta


# One school-year opening visit, then a roughly eight-week clinic calendar.
# The check-in number indexes this script only. Course assigns actual visit IDs.
def _day(i):
    if i == 0:
        return date(2015, 9, 9)
    return date(2015, 10, 28) + timedelta(weeks=8 * (i - 1))


# Independent story beats. Each tuple gives pain days, daily bowel movements,
# stool calprotectin and selected overrides on the clinic draw.
_BEATS = {
    0: (5, 5, 827, dict(hb=(10.6, 'L'), mcv=73, rdw=17.3, ferritin=(8, 'L'),
                        iron=29, tibc=426, plt=(536, 'H'), albumin=3.3, crp=23.6, esr=43)),
    1: (3, 3, 516, dict(hb=11.1, mcv=75, rdw=17.6, ferritin=16,
                        iron=43, tibc=391, plt=421, albumin=3.7, crp=9.5, esr=26)),
    2: (2, 2, 249, dict(hb=11.9, mcv=79, rdw=16.1, ferritin=24, crp=5.4, esr=14)),
    3: (1, 2, 121, dict(hb=12.3, mcv=81, rdw=14.8, crp=2.8)),
    11: (2, 2, None, {}),
    22: (1, 2, 187, dict(crp=3.1)),
    23: (1, 2, 462, dict(crp=3.8, esr=19)),
    24: (4, 4, 753, dict(hb=11.8, mcv=79, rdw=15.8, plt=(484, 'H'),
                         crp=16.4, esr=38, albumin=3.5)),
    25: (3, 3, 334, dict(hb=12.1, mcv=81, rdw=15.5, crp=7.8, esr=25)),
    26: (1, 2, 143, dict(hb=12.4, mcv=82, rdw=14.2, crp=2.6)),
    44: (2, 2, 133, dict(hb=12.4, mcv=80, rdw=14.7, ferritin=15,
                         iron=55, tibc=389, crp=3.6)),
    45: (2, 2, 172, dict(hb=11.9, mcv=78, rdw=15.4, ferritin=10,
                         iron=42, tibc=408, crp=3.9)),
    46: (1, 2, 112, dict(hb=(11.7, 'L', 12, 16), mcv=76, rdw=16.6, ferritin=(7, 'L'),
                         iron=32, tibc=434, crp=4.7)),
    47: (1, 1, 96, dict(hb=12.7, mcv=79, rdw=17.4, ferritin=20,
                        iron=64, tibc=381, crp=2.3)),
    48: (0, 2, 78, dict(hb=13.2, mcv=83, rdw=15.2, ferritin=32, crp=1.8)),
    49: (1, 1, 63, dict(hb=13.4, mcv=86, rdw=13.8)),
    55: (3, 2, 86, dict(crp=1.9)),
    56: (5, 2, 74, dict(crp=1.2)),
    57: (4, 1, 64, dict(crp=1.6)),
    58: (2, 1, 85, dict(crp=1.5)),
    62: (1, 1, 72, dict(crp=1.4)),
    63: (2, 2, 118, dict(crp=3.7)),
    71: (1, 1, 93, dict(crp=2.9)),
    72: (1, 2, 156, dict(crp=3.3)),
    73: (2, 2, 278, dict(crp=3.5)),
}

_TOPICS = {
    0: 'Loose stools and pain have made breakfast hard to finish. Lunch often comes home untouched.',
    1: 'The family brings the school lunch log to the first Crohn’s follow-up.',
    3: 'The child has started eating with classmates again.',
    11: 'A stool sample was requested during the spring visit. The report has no result.',
    22: 'The child still feels well enough to stay for the full school day.',
    23: 'Pain occurred on just one day of the week. The stool marker has risen again.',
    24: 'More bathroom trips and nighttime pain prompt a review of the Crohn’s flare.',
    25: 'The family and infusion nurse compare appetite before and after the spring flare.',
    44: 'The teen reports tiring early while carrying books between classes.',
    45: 'A school nurse describes two afternoons spent resting after lunch.',
    46: 'The team reviews low iron stores and fatigue with the teen.',
    47: 'The clinic collects a new blood sample at the fall follow-up.',
    48: 'The teen has enough energy to stay for the afternoon club meeting.',
    56: 'Pain on five days made lunch difficult even though the teen rarely needed a bathroom break.',
    57: 'The teen describes rushing through lunch and worrying about the next class.',
    63: 'First visit back after the stay for dehydration. The teen is eating regular meals again.',
    73: 'The teen wants to know why the stool result rose while school attendance stayed steady.',
}


def _clinic(c, i, day):
    stamp = day.isoformat()
    pain, stools, marker, extra = _BEATS.get(
        i, ((1, 0, 1, 2, 0, 2, 1)[i % 7], 1 + i % 2, 51 + (31 * i) % 68, {}))
    visit = c.visit(stamp, 'Clinic', _TOPICS.get(i, (
        'Review of appetite and the last week of abdominal symptoms.',
        'Blood counts and chemistry collected at the digestive health visit.',
        'Follow-up on meal breaks and bathroom access during the day.',
        'The family brings a week of bowel and pain records to clinic.',
        'The nurse reviews changes in appetite since the last blood draw.',
    )[i % 5]), 'Gastroenterology', 'Digestive health clinic', 'Abdominal symptoms')
    c.result(visit, stamp, 'Pain days', pain, 'days / 7', 'Family log',
             note='Days with abdominal pain in the week ending today.')
    c.result(visit, stamp, 'Bowel movements per day', stools, 'per day', 'Family log',
             note='Count on the last full day in the log.')
    hour = {46: '15:24', 47: '09:17'}.get(i, ('10:21', '11:37', '08:19', '13:28', '09:46')[i % 5])
    panels = 'cbc diff cmp crp esr'
    if i % 3 == 0 or 'ferritin' in extra:
        panels += ' ferritin'
    if 'iron' in extra:
        panels += ' iron tibc'
    if i % 6 == 0:
        panels += ' vitd'
    c.lab(visit, stamp, panels, hour, 'Clinic lab', 'child' if i < 39 else 'teen', **extra)
    if i == 46:
        c.correct(stamp, 'Hemoglobin', 12.7)
    if i in _BEATS or i % 2 == 0:
        c.result(visit, stamp, 'Stool calprotectin', marker, 'µg/g', 'Clinic lab',
                 specimen='Stool', lab=True, time='07:32' if marker else '',
                 high=150 if marker else '', flag='H' if marker and float(marker) > 150 else '',
                 status='final' if marker else 'missing',
                 note='' if marker else 'The sample label was incomplete. The lab issued no measurement.')
    return visit


def _admission(c):
    start = '2025-04-14'
    v = c.visit(start, 'Admission', 'Dehydration after a sudden increase in watery stools. '
                'The emergency team transferred care to the pediatric ward at 11:46.',
                'Pediatrics', 'Hospital', 'Dehydration', end='2025-04-16')

    def draw(day, clock, panels, **values):
        c.lab(v, day, panels, clock, 'Hospital lab', 'teen', **values)

    # The intake script separates the emergency contact from the ward stay.
    draw(start, '10:36', 'cbc diff bmp', na=(131, 'L'), k=(3.2, 'L', 3.5, 5.1),
         bun=29, cr=1.03, co2=17, hb=14.6, wbc=12.1, neut=76, mcv=87)
    draw(start, '', 'crp', crp=17.6)
    draw(start, '13:42', 'cmp', na=(133, 'L'), k=(3.4, 'L'), bun=25, cr=.94, co2=19)
    draw(start, '21:08', 'bmp', na=135, k=3.7, bun=20, cr=.83, co2=21)
    draw('2025-04-15', '07:13', 'cbc bmp crp', na=136, k=3.9, bun=16, cr=.79, co2=22,
         hb=13.5, wbc=9.3, mcv=87, crp=11.8)
    draw('2025-04-16', '07:54', 'cbc bmp crp', na=138, k=4.1, bun=12, cr=.72, co2=24,
         hb=13.4, wbc=7.9, mcv=88, crp=5.9)
    c.note(v, start, 'Clinical note', 'The ward received the emergency results and drew two more '
           'chemistry panels. The stool history alone did not explain the sudden change.')
    c.note(v, '2025-04-15', 'Family observation',
           'The teen finished soup at lunch and took a short walk down the hall.', source='Family log')
    c.note(v, '2025-04-16', 'Report',
           'Discharge home after breakfast. The family will bring the hospital summary to GI clinic.')
    return v


def _meds(c, visits, admission):
    def review(i, day, name, state, priority, group, evidence, monitoring, follow, family='', teen=''):
        v = admission if i is None else visits[i]
        note = c.note(v, day, 'Medication', evidence, topic=group, status='Medication history')
        c.review(note, name, state, evidence, monitoring, follow, family, teen,
                 priority, group, reviewed='2026-11-13')

    review(3, '2016-02-17', 'Budesonide', 'historical', 'later', 'Crohn’s disease',
           'The winter summary records a completed course of budesonide after diagnosis.',
           'The family recorded appetite and pain during that course.', 'Keep the winter summary with the initial treatment history.')
    review(24, '2019-05-08', 'Methotrexate', 'historical', 'later', 'Crohn’s disease',
           'The GI team documented the end of methotrexate use during the spring flare.',
           'Blood counts and liver tests appear in the spring record.', 'Compare the end date with the first infusion record.')
    review(25, '2019-07-03', 'Folic acid', 'historical', 'later', 'Supplements',
           'The summer note lists folic acid only under the former methotrexate plan.',
           'The old supplement list accompanies the blood counts.', 'The last dose date remains unknown.')
    review(49, '2023-03-08', 'Ferrous sulfate', 'inactive', 'next', 'Iron stores',
           'The clinic closed the ferrous sulfate course after the winter blood tests.',
           'The team reviewed ferritin, hemoglobin and the fatigue diary.', 'Show the new blood draw separately from the corrected report.',
           'Which tests were available when the course ended?', 'What did my iron tests show when I felt less tired?')
    review(None, '2025-04-16', 'Sodium chloride infusion', 'historical', 'later', 'Hospital stay',
           'The discharge record places the sodium chloride infusion entirely within the hospital stay.',
           'The ward chart includes fluid intake and serial chemistry results.', 'Keep the emergency and ward times visible together.')
    review(None, '2025-04-16', 'Ondansetron', 'inactive', 'later', 'Hospital stay',
           'The discharge list marks ondansetron for nausea as stopped before discharge.',
           'Nursing notes tracked nausea and tolerance of meals.', 'Compare the hospital list with the first clinic visit back.',
           'Does the outpatient list show the stop?', 'Was this only for the days I was in hospital?')
    review(71, '2026-07-22', 'Loratadine', 'unclear', 'next', 'Seasonal symptoms',
           'The July medication list at school includes loratadine. At the clinic, nobody recalled the most recent dose.',
           'The school form mentions itchy eyes but gives no last use date.', 'Ask about the over-the-counter list at reconciliation.',
           'Which version of the school form is current?', 'Do I need to list things I only use in spring?')
    review(72, '2026-09-16', 'Cholecalciferol', 'unclear', 'first', 'Supplements',
           'The family reported a vitamin D bottle at home but could not confirm ongoing cholecalciferol use.',
           'The fall visit includes a vitamin D result and an incomplete supplement list.', 'Verify the label and last use with the family.',
           'Which vitamin D product is still on the list?', 'Should I bring a photo of the bottle?')
    review(73, '2026-11-11', 'Infliximab', 'active', 'first', 'Crohn’s disease',
           'The infusion nurse confirmed infliximab on the current GI plan and recorded the latest visit.',
           'The team reviewed recent stool results alongside the symptom log and blood tests.', 'Review the rise in the stool marker with GI.',
           'How does the recent stool result fit with the symptom diary?', 'Can I feel fine and still have a higher stool result?')
    review(73, '2026-11-11', 'Mometasone nasal spray', 'active', 'next', 'Seasonal symptoms',
           'The family confirmed current mometasone nasal spray use during the clinic medication check.',
           'The family log includes nighttime congestion.', 'Compare the home and school allergy lists.',
           'Which allergy entries should appear at school?', 'How do I keep the school list up to date?')


def build(c):
    visits = []
    for i in range(74):
        if i == 63:
            admission = _admission(c)
        day = _day(i)
        stamp = day.isoformat()
        v = _clinic(c, i, day)
        visits.append(v)
        if i == 0:
            c.note(v, stamp, 'Family observation', 'The lunch box comes home full even on days without pain.',
                   source='Family log')
        if i == 11:
            c.note(v, stamp, 'Missing report', 'The lab rejected the stool sample because the label was incomplete.')
        if i == 23:
            c.note(v, stamp, 'Question', 'Can we compare this stool report with the January sample and the pain log?',
                   source='Family log')
        if i == 24:
            c.note(v, stamp, 'Treatment', 'GI documented a change from methotrexate to an infliximab plan.')
        if i == 46:
            c.note(v, stamp, 'Order', 'The clinic requested a check of the hemoglobin entry against the instrument record.')
        if i == 56:
            c.note(v, stamp, 'Symptom', 'I missed the end of lunch three times because my stomach hurt. '
                   'I want enough time to eat with my friends.', source='Family log')
        if i == 73:
            c.note(v, stamp, 'Question', 'Which changes in the stool reports would we want to discuss together?',
                   source='Family log')
        follow = (day + timedelta(days=2)).isoformat()
        call = c.visit(follow, 'Telehealth', (
            'A nurse checks which reports reached the family and records questions for GI.',
            'The family and nurse compare the home log with this week’s blood tests.',
            'The clinic checks whether symptoms interrupted school or activities.',
        )[i % 3], 'Gastroenterology', 'Digestive health clinic', 'Results review')
        if i == 46:
            c.note(call, follow, 'Treatment', 'The team documented a new course of ferrous sulfate for low iron stores.')
        if i == 73:
            c.note(call, follow, 'Clinical note', 'The teen helped compare the home and school medication lists. '
                   'Two products still need confirmation.')
        if i == 0:
            scope = c.visit('2015-09-22', 'Clinic', 'GI meets with the family to discuss endoscopy and biopsy findings.',
                            'Gastroenterology', 'Digestive health clinic', 'Diagnosis')
            c.note(scope, '2015-09-22', 'Report', 'The GI summary records Crohn’s disease involving the ileum and colon. '
                   'The family and team discuss early treatment and school meals.')
        if i % 2 == 0:
            meal = (day + timedelta(days=27)).isoformat()
            diet = c.visit(meal, 'Follow-up', (
                'Review of packed lunches and time available to finish meals.',
                'The family brings a breakfast record and asks about snacks between classes.',
                'Review of appetite at home and away from home.',
            )[(i // 2) % 3], 'Nutrition', 'Nutrition clinic', 'Meals and growth')
            # Authored increments taper in the later school years.
            cm = 113.6 + min(i, 54) * .96 + max(i - 54, 0) * .18
            kg = 19.4 + min(i, 54) * .53 + max(i - 54, 0) * .39
            c.result(diet, meal, 'Height', round(cm, 1), 'cm', 'Nutrition clinic')
            c.result(diet, meal, 'Weight', round(kg - (1.3 if i == 24 else 0), 1), 'kg', 'Nutrition clinic')
        if i % 6 == 0:
            school = (day + timedelta(days=35)).isoformat()
            c.visit(school, 'School meeting', 'School liaison and family review the bathroom pass and time for lunch.',
                    'School health', 'School liaison', 'School access')
    _meds(c, visits, admission)
    c.focus = ['Pain days', 'Stool calprotectin', 'C-reactive protein']
    c.stories = [
        dict(visitId=visits[23], title='One day of pain, a rising stool result',
             detail='Compare the January and March stool samples with the family’s one-week pain logs.'),
        dict(visitId=visits[46], title='Which blood test changed?',
             detail='Inspect the September hemoglobin report and its history. November has a separate sample.'),
        dict(visitId=visits[56], title='Lunch interrupted by pain',
             detail='The teen counted five days of pain. Check the stool report and blood test from that visit.'),
        dict(visitId=admission, title='From emergency care to the ward',
             detail='Follow potassium across the handoff and the next two mornings during a stay for dehydration.'),
    ]
