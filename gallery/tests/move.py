# SPDX-License-Identifier: 0BSD
"""Check the fictional chronology and provenance, without clinical cutoffs."""
from collections import Counter


def check(c):
    rows, notes = c.rows, c.notes

    def one(d, test, **criteria):
        found = [r for r in rows if r['date']==d and r['test']==test
                 and all(r[k]==v for k,v in criteria.items())]
        assert len(found)==1, (d, test, criteria, len(found))
        return found[0]

    def values(dates, test, **criteria):
        return [float(one(d,test,**criteria)['value']) for d in dates]

    # Every supplied functional anchor keeps its date, reporter, unit and
    # exact value. A separate series protects the single assisted test.
    assist = 'Walking speed with hands-on help'
    route = 'School route breaks'
    pain = 'Leg pain days'
    for old in c.anchors:
        test = assist if old['Status']=='Hands-on help' else old['Measure']
        r = one(old['Date'],test)
        assert (r['source'],r['value'],r['unit'])==(old['Source'],old['Value'],old['Unit'])
        assert not r['_lab']
        assert (r['status']=='missing')==(old['Status']=='Wheelchair trip')
        if test==pain:
            assert not r['_visit'] and 0 <= int(r['value']) <= 7
        elif test==route:
            assert 'help' in r['note']
            if r['value']:
                assert '50 m' in r['note'] and 'walker' in r['note']
            else:
                assert 'Wheelchair trip' in r['note']
    assert len([r for r in rows if r['test'] in (assist,route,pain,'Walking speed')])==len(c.anchors)
    assert [r['date'] for r in rows if r['status']=='missing']==['2022-06-08','2022-09-08']
    assert one('2016-03-08',pain)['value']=='0'
    assert values(['2022-06-08'],assist)==[29]
    assert not any(r['test']=='Walking speed' and r['date']=='2022-06-08' for r in rows)
    dates = ['2022-02-08','2022-12-08','2023-03-08','2024-03-08']
    assert values(dates,route)==[3,5,3,1]
    assert values(dates,'Walking speed')==[56,49,57,73]
    assert values(dates,pain)==[5,3,2,1]
    assert c.focus[0]==route and c.stories[0]['visitId']==one(dates[-1],route)['_visit']
    for day in dates:
        assert one(day,route)['_visit']!=one(day,'Walking speed')['_visit']
        assert not one(day,pain)['_visit']
    for n in c.original_notes:
        assert any(x['date']==n['Date'] and x.get('source')==n['Source'] and n['Note'] in x['text']
                   for x in notes),n
    approximate = [n for n in notes if len(n['date'])!=10]
    assert len(approximate)==1 and approximate[0]['date']=='2021-09'
    assert approximate[0]['kind']=='Family observation' and not approximate[0].get('visitId')
    block = [v['date'] for v in c.visits.values()
             if v['kind']=='Therapy' and '2023-02-01'<=v['date']<='2023-03-22']
    assert sorted(block)==['2023-02-01','2023-02-08','2023-02-22','2023-03-01',
                           '2023-03-08','2023-03-15','2023-03-22']
    assert not any(r['date']=='2023-02-15' for r in rows)
    assert not any(v['date']=='2023-02-15' for v in c.visits.values())
    assert any(n['date']=='2023-02-15' and not n.get('visitId') and 'missed' in n['text'] for n in notes)

    labs = [r for r in rows if r['_lab']]
    assert all(r['time'] and r['specimen'] and r['status']=='final' and r['value'] for r in labs)
    for r in labs:
        stay = c.visits[r['_visit']]
        assert stay['date']<=r['date']<=stay['end']
        assert stay['kind'] not in {'Therapy','School meeting'}
    for n in notes:
        if n.get('visitId'):
            v = c.visits[n['visitId']]
            assert v['date']<=n['date']<=v['end']
    # Verify the count disclosures in docs/move.md, including the years without tests.
    assert Counter(r['date'][:4] for r in labs)=={'2011':1931,'2012':156,'2022':108}
    before = [r for r in labs if r['date']<='2012-01-05']
    assert len(before)==1958 and len({r['_visit'] for r in before})==1
    assert len({(r['date'],r['time']) for r in before})==224
    assert len({(r['date'],r['time']) for r in labs})==244
    assert len([r for r in labs if '2012-05-17'<=r['date']<='2012-05-23'])==107
    assert all(r['date']<='2012-09-14' or '2022-02-25'<=r['date']<='2022-05-23' for r in labs)
    assert any(n['date']=='2012-12-13' and 'diagnosis of bilateral spastic cerebral palsy' in n['text'] for n in notes)
    # The gas-only series and bedside chemistry are two parts of timed
    # panels. Every adjunct has a matching gas and the same blood source.
    times = {(r['date'],r['time'],r['specimen']) for r in before if r['test']=='pH'}
    paired = Counter((r['date'],r['time'],r['specimen']) for r in before if r['source']=='Nursery analyzer')
    assert set(paired).issubset(times) and set(paired.values())=={6}
    assert len(times)==150 and len(paired)==103
    assert sum(day<'2011-09-15' for day,*_ in times)>sum(day>'2011-11-01' for day,*_ in times)
    assert len([r for r in before if r['test']=='pH' and r['date']=='2011-10-02'])==7
    assert values(['2011-10-02','2011-10-03','2011-10-06'],'Platelets',time='05:20')==[143,89,157]
    assert values(['2011-10-02','2011-10-03','2011-10-11'],'C-reactive protein')==[18,68,4]
    assert values(['2012-05-17','2012-05-18','2012-05-20'],'C-reactive protein')==[62,76,24]
    assert values(['2022-02-25','2022-03-09','2022-04-01','2022-05-23'],
                  'Hemoglobin',panel='Complete blood count')==[12.9,8.5,10.9,12.5]
    assert one('2022-03-09','Hemoglobin',time='15:46')['value']=='8.4'
    assert c.visits[one('2022-03-09','Hemoglobin',time='15:46')['_visit']]['kind']=='Planned admission'
    reviews = [(n['date'],n['review']) for n in notes if 'review' in n]
    for d, r in reviews:
        src = c.index[r['evidenceId']]
        assert src['date']==d and src['kind'] in ('Treatment','Clinical note')
        assert src['visitId'] in c.visits
    assert sorted((d,r['state']) for d,r in reviews if r['name']=='Oral baclofen')==[
        ('2020-10-08','historical'),('2020-11-12','historical'),('2020-12-10','inactive')]
    assert {r['name']:r['state'] for d,r in reviews if d=='2025-08-21'}=={
        'Acetaminophen':'active','Ibuprofen':'unclear'}
