# SPDX-License-Identifier: 0BSD
"""Checks for the invented heart story, including the unresolved order."""
from collections import Counter, defaultdict


def check(c):
    def readings(test, day):
        return sorted((r['time'], float(r['value'])) for r in c.rows
                      if r['test'] == test and r['date'] == day)

    def has(day, kind, words):
        return any(n['date'] == day and n['kind'] == kind and words in n['text']
                   for n in c.notes)

    # The count is of reported components. The cohort and period are synthetic.
    s = c.stats()
    assert (s['first'], s['last']) == ('2009-11-04', '2026-11-09')
    assert (s['labs'], s['dates'], s['timedCollections']) == (2130, 48, 160)
    assert s['visits'] == 123 and s['acute'] == 6
    reviewed = set()
    for n in c.notes:
        if n.get('visitId'):
            v = c.visits[n['visitId']]
            assert v['date'] <= n['date'] <= v['end']
            if n['kind'] in ('Clinical note', 'Report', 'Treatment'):
                reviewed.add((v['id'], n['date']))
        if 'review' in n:
            source = c.index[n['review']['evidenceId']]
            assert source['date'] == n['date'] and source['kind'] == 'Treatment'
    for v in c.visits.values():
        if v['kind'] in ('Emergency', 'Admission', 'Urgent', 'Planned admission'):
            assert (v['id'], v['date']) in reviewed
    assert not any(r['test'].lower().startswith('rhythm') or
                   'monitor' in r['panel'].lower() for r in c.rows)
    assert has('2022-05-17', 'Order', 'unconfirmed')
    assert has('2022-06-08', 'Family observation', 'remembers returning')
    assert has('2022-11-15', 'Missing report', 'absent at transfer')
    assert has('2026-11-09', 'Missing report', 'lacks confirmation')
    assert any(n.get('review', {}).get('state') == 'unclear' and n['date'] == '2026-11-09'
               and n['review']['name'] == 'Aspirin' for n in c.notes)

    # All original measurement dates, units and measuring centers survive transfer.
    reports = [r for r in c.rows if r['panel'] in ('Cardiac MRI', 'Exercise test')]
    assert len(reports) == 35
    assert Counter(tuple(r[k] for k in ('date', 'test', 'value', 'unit', 'source', 'panel'))
                   for r in reports) == Counter(
        tuple(r[k] for k in ('Date', 'Measure', 'Value', 'Unit', 'Source', 'Group'))
        for r in c.anchors)
    assert all(r['source'] == ('Center A' if r['date'] < '2022-11-15' else 'Center B')
               and not r['_lab'] and r['date'] != '2023-11-13' for r in reports)
    before, after = '2023-06-13', '2024-05-13'
    for day, values in [(before, (172, 40, 53, 70)), (after, (114, 6, 53, 71))]:
        for test, val in zip(('Right ventricle size', 'Valve leakage',
                              'Right ventricle ejection fraction', 'Peak oxygen uptake'), values):
            assert readings(test, day) == [('14:30' if test == 'Peak oxygen uptake' else '09:15', val)]
    main = c.stories[0]['visitId']
    assert c.visits[main]['date'] == after
    assert all(r['_visit'] == main for r in reports if r['date'] == after)
    assert has(after, 'Report', 'cannot establish a change in stamina')
    assert has(after, 'Treatment', 'supervised rehabilitation')
    assert has('2024-11-13', 'Family observation', 'Running still takes effort')

    assert any(n.get('review', {}).get('state') == 'inactive' and n['date'] == '2023-11-22'
               and 'Furosemide' in n['review']['name'] for n in c.notes)
    assert readings('Fibrinogen','2010-03-16') != readings('Fibrinogen','2023-11-13')
    panels = defaultdict(set)
    for r in c.rows:
        v = c.visits[r['_visit']]
        assert v['date'] <= r['date'] <= v['end']
        if r['_lab']:
            assert r['time'] and r['specimen'] and (v['id'], r['date']) in reviewed
        if r['panel'] == 'Arterial blood gas':
            assert r['_lab'] and r['specimen'] == 'Arterial whole blood'
            assert r['source'] == c.index[v['id']]['source'] + ' bedside'
            panels[v['date'],r['date'],r['time']].add(r['test'])
    assert Counter(start for start, day, time in panels) == {
        '2009-11-04':48, '2010-03-15':47, '2023-11-13':15}
    assert all(len(names) == 11 and {'pO2', 'Lactate', 'Potassium (arterial)'} <= names
               for names in panels.values())
    for first, final in [('2009-11-09','2009-11-14'), ('2010-03-16','2010-03-24'),
                         ('2023-11-13','2023-11-15')]:
        assert len(readings('pO2', first)) >= 8
        assert len(readings('pO2', final)) == 1
        assert has(final, 'Clinical note', 'arterial line')
    assert max(value for time, value in readings('Lactate','2010-03-16')) == 5.2
    assert has('2010-03-20', 'Treatment', 'potassium replacement')
    assert readings('Potassium','2010-03-20') == [('06:12',3.3)]
    assert readings('Potassium','2010-03-21') == [('06:12',3.9)]
    assert readings('Total CO2','2012-02-14') == [('10:12',16), ('15:45',21)]
    assert has('2023-11-26', 'Clinical note', 'anti-inflammatory treatment')
    assert has('2023-11-30', 'Report', 'no growth')
    assert [readings('C-reactive protein',d)[0][1] for d in (
        '2023-11-25','2023-11-26','2023-11-27','2023-11-28','2023-12-01','2023-12-12')
    ] == [83,76,51,32,14,3]
