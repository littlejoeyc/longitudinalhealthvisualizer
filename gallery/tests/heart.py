# SPDX-License-Identifier: 0BSD
"""Verify the authored heart story, its dated links and display identities."""
from collections import Counter, defaultdict


def _imaging(c):
    scans = defaultdict(dict)
    for row in c.rows:
        if row['panel'] != 'Cardiac MRI':
            continue
        assert not row['_lab'] and not row['code'] and not row['specimen']
        key = row['source'], row['date']
        scans[key][row['test']] = row
    assert Counter(center for center, day in scans) == {'Center A': 4, 'Center B': 4}
    pairs = {}
    for key, scan in scans.items():
        assert len({r['_visit'] for r in scan.values()}) == 1
        assert all(r['time'] for r in scan.values()) and len({r['time'] for r in scan.values()}) == 1
        assert set(scan) == {'Right ventricle size', 'Valve leakage', 'Right ventricle ejection fraction'}
        size, leak = scan['Right ventricle size'], scan['Valve leakage']
        assert size['unit'] == 'mL/m²' and leak['unit'] == '%'
        # The display catalog narrows its search aliases using these definitions.
        assert size['note'].startswith('Indexed right ventricular end-diastolic volume.')
        assert leak['note'].startswith('Pulmonary regurgitant fraction measured by cardiac MRI.')
        if key[0] == 'Center B':
            pairs[key[1]] = int(size['value']), int(leak['value'])
    assert pairs == {'2022-07-18': (142, 34), '2023-11-03': (164, 43),
                     '2025-01-27': (122, 7), '2026-09-09': (119, 8)}
    exercise = [r for r in c.rows if r['test'] == 'Peak oxygen uptake']
    assert all((r['source'], r['unit'], r['specimen']) == ('Center B', '% predicted', '') for r in exercise)
    assert sorted((r['date'], r['value']) for r in exercise) == [
        ('2022-09-23', '79'), ('2023-10-12', '68'), ('2024-10-01', '72'), ('2026-10-20', '71')]
    assert len([r for r in c.rows if r['test'] == 'Six minute walk distance' and r['source'] == 'School team']) == 9
    assert c.focus == ['Right ventricle size', 'Valve leakage', 'Peak oxygen uptake']
    comparisons = {'2023-11-17': ('QRS duration', 'Center B', 'ms'),
                   '2025-04-21': ('C-reactive protein', 'Center B laboratory', 'mg/L'),
                   '2026-09-09': ('Right ventricle size', 'Center B', 'mL/m²'),
                   '2026-10-20': ('Peak oxygen uptake', 'Center B', '% predicted')}
    assert len(c.stories) == len(comparisons)
    for story in c.stories:
        v = story['visitId']
        series = comparisons.pop(c.visits[v]['date'])
        assert any(r['_visit'] == v and (r['test'], r['source'], r['unit']) == series for r in c.rows)
    assert not comparisons


def _pneumonia(c):
    admission, = [v for v in c.visits.values() if v['date'] == '2025-04-21']
    assert (admission['kind'], admission['end']) == ('Admission', '2025-04-24')
    vid = admission['id']
    linked = [n for n in c.notes if n.get('visitId') == vid]
    assert [n['kind'] for n in linked] == ['Treatment'] * 3 + ['Clinical note', 'Report']
    assert all(n['date'] == admission['date'] for n in linked[:3])
    assert linked[-1]['date'] == '2025-04-27' and 'April 21' in linked[-1]['text']

    draws = defaultdict(dict)
    for r in c.rows:
        if r['source'] == 'Center B laboratory':
            assert r['_lab'] and r['time'] and r['specimen']
            assert not r['code']  # Only the intake transformation adds codes.
            draws[r['date']][r['test']] = r
    assert len(draws) == 8 and min(draws) == '2024-02-27' and max(draws) == '2025-05-02'
    for draw in draws.values():
        assert {'Sodium', 'Potassium', 'Hemoglobin', 'Platelets', 'Glucose'} <= draw.keys()
    crp = [draw['C-reactive protein'] for day, draw in sorted(draws.items()) if 'C-reactive protein' in draw]
    assert all((r['unit'], r['specimen']) == ('mg/L', 'Serum') for r in crp)
    assert [(r['date'], r['value'], r['flag']) for r in crp if r['_visit'] == vid] == [
        ('2025-04-21', '79', 'H'), ('2025-04-22', '103', 'H'),
        ('2025-04-23', '58', 'H'), ('2025-04-24', '27', 'H')]
    assert len(crp) == 5 and crp[-1]['_visit'] != vid and crp[-1]['value'] == '4'
    assert [day for day in sorted(draws) if draws[day]['Sodium']['flag'] == 'L'] == ['2025-04-21', '2025-04-22']
    # These exact readings were authored without flags. Intake adds display limits.
    for day, test, value in [('2025-04-21', 'Glucose', '163'), ('2025-04-24', 'Platelets', '487'),
                             ('2025-05-02', 'Platelets', '508')]:
        row = draws[day][test]
        assert row['value'] == value and not row['flag']


def _reviews(c):
    reviews = [n for n in c.notes if 'review' in n]
    assert Counter(n['review']['state'] for n in reviews) == dict(active=1, unclear=1, inactive=2, historical=6)
    assert len({n['review']['evidenceId'] for n in reviews}) == 10
    assert {n['review']['priority'] for n in reviews} == {'first', 'next', 'later'}
    for note in reviews:
        review = note['review']
        source = c.index[review['evidenceId']]
        assert source['kind'] == 'Evidence' and source['visitId'] in c.visits
        assert source['revision'] == review['evidenceRevision'] and note['revision'] == review['reviewedRevision']
        assert source['date'] < note['date']
        assert review['name'].lower() in source['text'].lower()
        assert review['decision'] and review['monitoring']
        if review['state'] in {'active', 'unclear'}:
            assert review['question'] and review['teenQuestion'] and review['question'] != review['teenQuestion']
            assert note['date'] == '2026-12-08'
    assert any(n['review']['state'] == 'unclear' and n['text'] == 'Albuterol inhaler' for n in reviews)


def check(c):
    stats = c.stats()
    assert (stats['first'], stats['last']) == ('2011-08-14', '2026-12-08')
    assert stats['labs'] == 2171 and stats['dates'] == 63 and stats['timedCollections'] == 184
    assert stats['visits'] == 120 and stats['current'] == 2341
    assert not c.history
    for row in c.rows:
        visit = c.visits[row['_visit']]
        assert visit['date'] <= row['date'] <= visit['end'] and row['status'] == 'final'
    infant = [r for r in c.rows if r['_lab'] and r['date'] < '2012-08-14']
    assert len(infant) == 1838 and len(infant) > .8 * stats['labs']
    assert all(r['source'].startswith('Center A') and not r['low'] and not r['high'] for r in infant)
    assert {n['date'] for n in c.notes if n['kind'] == 'Treatment'} >= {'2011-08-18', '2012-01-24', '2024-02-28'}
    _imaging(c)
    _pneumonia(c)
    _reviews(c)
