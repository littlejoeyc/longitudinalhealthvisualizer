# SPDX-License-Identifier: 0BSD
"""Check the invented course and its navigation targets, never clinical limits."""
from collections import Counter, defaultdict
from datetime import date


def _walking(c):
    tests = defaultdict(list)
    for row in c.rows:
        if not row['_lab']:
            tests[row['test']].append(row)
    assisted = 'Walking speed with hands-on help'
    assert c.focus == ['School route breaks', 'Walking speed', 'Leg pain days']
    assert set(tests) == {*c.focus, assisted}

    trips = tests['School route breaks']
    assert len(trips) == 21
    assert all(r['source'] == 'School team' and r['unit'] == 'breaks' and
               date.fromisoformat(r['date']).weekday() < 5 for r in trips)
    missed = {r['date']: r for r in trips if r['status'] == 'missing'}
    assert set(missed) == {'2024-10-03', '2025-05-06'}
    assert all(r['value'] == '' and 'Wheelchair' in r['note'] for r in missed.values())
    assert [(r['date'], r['status']) for r in trips if r['value'] == '0'] == [('2026-10-15', 'final')]
    assert [(r['date'], r['value']) for r in trips if r['_visit'] == 'move-107'] == [('2026-11-19', '1')]

    walks = tests['Walking speed']
    helped, = tests[assisted]
    assert len(walks) == 16
    assert (helped['date'], helped['value']) == ('2025-04-16', '37')
    assert 'hands-on help' in helped['note']
    assert all(r['date'] != helped['date'] and 'hands-on' not in r['note'] for r in walks)
    assert all(r['source'] == 'Therapy team' and r['unit'] == 'cm/s' and
               'walker' in r['note'] and r['_visit'] for r in walks + [helped])
    assert [(r['date'], r['value']) for r in walks if r['_visit'] == 'move-126'] == [('2026-09-14', '68')]

    # A coincident date on a family log must not create a visit link.
    pain = tests['Leg pain days']
    assert len(pain) == 20 and any(r['date'] == helped['date'] for r in pain)
    assert all(not r['_visit'] and r['source'] == 'Family log' and r['unit'] == 'days / 7'
               and 0 <= int(r['value']) <= 7 for r in pain)


def _reports(c):
    labs = [r for r in c.rows if r['_lab']]
    early = [r for r in labs if r['_visit'] == 'move-1']
    assert len(early) == 1757 and len(early) > .8 * len(labs)
    assert all(r['source'] in ('Nursery lab', 'Nursery bedside') and not r['code'] for r in early)
    assert len({r['date'] for r in early}) == 68
    assert len({r['time'] for r in early if r['date'] == '2014-04-21'}) > 5
    assert sum(r['flag'] == 'L' and r['test'] == 'Platelets' for r in early) == 5

    later = [r for r in labs if r['_visit'] != 'move-1']
    assert min(r['date'] for r in later) == '2023-01-23'
    assert max(r['date'] for r in later) == '2026-10-26'
    assert {r['source'] for r in later} == {'Clinic lab', 'Hospital lab'}
    draws = defaultdict(dict)
    for r in later:
        if r['source'] == 'Hospital lab':
            draws[(r['date'], r['time'], r['_visit'])][r['test']] = r
    assert len(draws) == len({d for d, _, _ in draws}) == 8
    crp = []
    for (day, clock, visit), rows in sorted(draws.items()):
        assert clock and rows['Hemoglobin']['unit'] == 'g/dL' and rows['Platelets']['unit'] == '10³/µL'
        assert all(rows[key]['specimen'] == 'Blood' for key in ('Hemoglobin', 'Platelets'))
        if visit == 'move-79':
            assert 'C-reactive protein' not in rows
            continue
        reading = rows['C-reactive protein']
        assert reading['specimen'] == 'Serum' and reading['unit'] == 'mg/L'
        if visit == 'move-65':
            assert {'Sodium', 'Potassium', 'Glucose', 'White blood cells'} <= rows.keys()
            assert reading['flag'] == 'H'
            crp.append((day, reading['value']))
        else:
            assert (visit, day, reading['value']) == ('move-68', '2023-02-09', '2.3')
    assert crp == [('2023-01-23', '39.6'), ('2023-01-24', '78.2'),
                   ('2023-01-25', '43.7'), ('2023-01-26', '19.4')]
    assert sum(r['test'] == 'Hemoglobin' and r['flag'] == 'L' and r['_visit'] == 'move-79'
               for r in later) == 2


def _reviews(c):
    reviews = [n for n in c.notes if 'review' in n]
    assert Counter(n['review']['state'] for n in reviews) == {
        'historical': 3, 'active': 3, 'inactive': 2, 'unclear': 2}
    assert {n['review']['priority'] for n in reviews} == {'first', 'next', 'later'}
    earlier = 0
    for n in reviews:
        review = n['review']
        evidence = c.index[review['evidenceId']]
        assert review['decision'] and review['monitoring']
        assert evidence.get('visitId') in c.visits and review['name'].lower() in evidence['text'].lower()
        assert evidence['revision'] == review['evidenceRevision'] and evidence['date'] <= n['date']
        assert n['revision'] == review['reviewedRevision']
        earlier += evidence['date'] < n['date']
        if review['state'] in ('active', 'unclear'):
            assert review['question'] and review['teenQuestion'] and review['question'] != review['teenQuestion']
    assert earlier == 5


def check(c):
    s = c.stats()
    assert s['first'] == '2014-04-21' and s['last'] == '2026-12-07'
    assert (s['labs'], s['other'], s['missing'], s['visits']) == (2071, 56, 2, 109)
    assert not c.history and all(r['status'] in ('final', 'missing') for r in c.rows)
    # These are the four visit links used by the movement shortcuts.
    assert [story['visitId'] for story in c.stories] == ['move-107', 'move-126', 'move-79', 'move-65']
    for record in c.rows + c.notes:
        link = record.get('_visit') or record.get('visitId')
        if link:
            visit = c.visits[link]
            assert visit['date'] <= record['date'] <= visit['end']
    _walking(c)
    _reports(c)
    _reviews(c)
