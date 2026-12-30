# SPDX-License-Identifier: 0BSD
"""Invariants of the independently authored digestive health example."""
from collections import Counter


def check(c):
    stats = c.stats()
    assert (stats['first'], stats['last']) == ('2015-09-09', '2026-11-13')
    assert stats['visits'] >= 200 and stats['labs'] >= 2000
    assert stats['prior'] == stats['missing'] == stats['acute'] == 1
    assert all(c.visits[row['_visit']]['date'] <= row['date'] <= c.visits[row['_visit']]['end']
               for row in c.rows)
    assert {r['source'] for r in c.rows if r['_lab']} == {'Clinic lab', 'Hospital lab'}
    assert c.focus == ['Pain days', 'Stool calprotectin', 'C-reactive protein']
    assert len(c.stories) == len({s['visitId'] for s in c.stories}) == 4
    assert [s['visitId'] for s in c.stories] == ['gut-67', 'gut-130', 'gut-159', 'gut-179']
    assert all(s['title'] and s['detail'] and s['visitId'] in c.visits for s in c.stories)

    def series(source, test):
        return [r for r in c.rows if r['source'] == source and r['test'] == test]

    def story(n, test):
        rows = [r for r in c.rows if r['_visit'] == c.stories[n]['visitId'] and r['test'] == test]
        assert rows, (n, test)
        return rows

    pain = series('Family log', 'Pain days')
    assert len(pain) == 74 and all(r['unit'] == 'days / 7' and 0 <= int(r['value']) <= 7 for r in pain)
    stool = series('Clinic lab', 'Stool calprotectin')
    assert all(r['specimen'] == 'Stool' and r['unit'] == 'µg/g' for r in stool)
    assert [(r['date'], r['value']) for r in stool if r['status'] == 'missing'] == [('2017-05-10', '')]
    assert [r['value'] for r in stool if r['date'] in ('2019-01-16', '2019-03-13')] == ['187', '462']
    assert story(0, 'Stool calprotectin')[0]['value'] == '462'
    assert story(0, 'Pain days')[0]['value'] == '1'
    assert story(2, 'Pain days')[0]['value'] == '5'
    assert story(2, 'Stool calprotectin')[0]['value'] == '74'

    clinic = series('Clinic lab', 'Hemoglobin')
    pairs = [(r['date'], r['time']) for r in clinic]
    assert len(pairs) == len({day for day, clock in pairs if clock}) == 74
    for test in ('C-reactive protein', 'Platelets', 'Potassium', 'Sodium', 'Glucose'):
        assert [(r['date'], r['time']) for r in series('Clinic lab', test)] == pairs
    assert len({r['value'] for r in series('Clinic lab', 'Red cell distribution width')}) > 10
    corrected, = [r for r in c.rows if r['status'] == 'corrected']
    prior, = c.history
    assert story(1, 'Hemoglobin') == [corrected]
    assert all(prior[k] == corrected[k] for k in corrected if k not in ('status', 'note', 'value', 'flag'))
    assert (prior['status'], prior['value']) == ('final', '12.7')
    assert (corrected['date'], corrected['time'], corrected['value']) == ('2022-09-21', '15:24', '11.7')
    assert (corrected['source'], corrected['flag'], corrected['low'], corrected['high']) == ('Clinic lab', 'L', '12', '16')
    assert [(r['time'], r['value'], r['status']) for r in clinic if r['date'] == '2022-11-16'] == [
        ('09:17', '12.7', 'final')]

    admission, = [v for v in c.visits.values() if v['kind'] == 'Admission']
    assert (admission['date'], admission['end']) == ('2025-04-14', '2025-04-16')
    assert all(r['_visit'] == admission['id'] for r in c.rows if r['source'] == 'Hospital lab')
    sodium = series('Hospital lab', 'Sodium')
    assert [(r['date'], r['time'], r['value']) for r in sodium] == [
        ('2025-04-14', '10:36', '131'), ('2025-04-14', '13:42', '133'),
        ('2025-04-14', '21:08', '135'), ('2025-04-15', '07:13', '136'),
        ('2025-04-16', '07:54', '138')]
    assert {r['panel'] for r in sodium} == {'Comprehensive metabolic panel', 'Basic metabolic panel'}
    assert [r['value'] for r in story(3, 'Potassium')] == ['3.2', '3.4', '3.7', '3.9', '4.1']
    assert [r['time'] for r in story(3, 'C-reactive protein')] == ['', '07:13', '07:54']

    reviews = [n for n in c.notes if 'review' in n]
    assert Counter(n['review']['state'] for n in reviews) == dict(historical=4, inactive=2, unclear=2, active=2)
    assert {n['review']['priority'] for n in reviews} == {'first', 'next', 'later'}
    for n in reviews:
        review = n['review']
        evidence = c.index[review['evidenceId']]
        visit = c.visits[evidence['visitId']]
        assert visit['date'] <= evidence['date'] <= visit['end'] <= n['date']
        assert evidence['revision'] == review['evidenceRevision']
        assert n['revision'] == review['reviewedRevision']
        assert review['name'].lower() in evidence['text'].lower()
        assert all(review[k] for k in ('monitoring', 'decision', 'followUp'))
        for field in ('question', 'teenQuestion'):
            assert bool(review[field]) == (review['state'] != 'historical')
