# SPDX-License-Identifier: 0BSD
"""Deterministic, fictional observations. Encounters are explicit edges, never inferred from a date."""
from pathlib import Path
from datetime import date as Date
import csv
from collections import Counter, defaultdict

ROOT = Path(__file__).resolve().parents[1]
NAMES = {'gut':'Crohn’s disease', 'move':'Spastic cerebral palsy', 'heart':'Repaired tetralogy of Fallot'}
KEYS = ('patient','date','time','test','value','unit','low','high','source','flag','status','note','code','specimen','panel')
KINDS = {'Question','Missing report','Family observation','Medication','Clinical note','Evidence','Order','Report','Treatment','Symptom','Other'}
def datecheck(day):
    assert Date.fromisoformat(day).isoformat() == day and day <= '2026-12-18', day

def origins(key, suffix):
    with (ROOT/'anchors'/f'{key}-{suffix}.csv').open('r', encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))

def plain(value):
    if value is None:
        return ''
    if isinstance(value, float):
        return f'{value:.8f}'.rstrip('0').rstrip('.')
    return str(value)

class Course:
    def __init__(self, key):
        assert key in NAMES
        self.key, self.title = key, NAMES[key]
        self.rows, self.history, self.notes, self.visits = [], [], [], {}
        self.index = {}
        self.anchors = origins(key, 'results')
        self.original_notes = origins(key, 'notes')
    def _note(self, date, kind, text, **meta):
        assert text.strip() and len(text) <= 4000
        ident = self.key + '-' + str(len(self.notes)+1)
        n = dict(id=ident, revision=ident+'-v1', date=date, kind=kind, text=text)
        n.update({k:v for k,v in meta.items() if v})
        self.index[ident] = n
        self.notes.append(n)
        return ident
    def visit(self, date, kind, text, specialty='', source='', topic='', end=''):
        datecheck(date)
        if end:
            datecheck(end)
            assert date <= end
        typ = 'Episode' if kind in {'Urgent','Emergency','Admission','Planned admission'} or (end and end != date) else 'Visit'
        prefix = kind + (' through ' + end if end and end != date else '') + ' · '
        ident = self._note(date, typ, prefix + text, specialty=specialty, source=source or specialty or 'Care team',
                           topic=topic or kind, status='Encounter')
        self.visits[ident] = dict(id=ident,date=date,end=end or date,kind=kind)
        return ident
    def note(self, visit_id_or_None, date, kind, text, specialty='', source='', topic='', status='', author=''):
        v = visit_id_or_None
        assert not v or v in self.visits
        assert kind in KINDS, kind
        if len(date)==10: datecheck(date)
        base = self.index.get(v,{})
        return self._note(date,kind,text,visitId=v,source=source or base.get('source','Care team'),
                          specialty=specialty or base.get('specialty',''),topic=topic,status=status,author=author)
    def review(self, note_id, name, state, decision, monitoring='', followUp='', question='', teenQuestion='', priority='later', group=''):
        source=self.index[note_id]
        assert 'review' not in source
        datecheck(source['date'])
        assert state in ('active','unclear','inactive','historical') and priority in ('first','next','later')
        ident=self._note(source['date'],'Medication',name)
        n=self.index[ident]
        n['review']=dict(name=name, state=state, priority=priority, group=group, decision=decision,
            monitoring=monitoring, followUp=followUp, question=question, teenQuestion=teenQuestion,
            evidenceId=note_id,evidenceRevision=source['revision'],reviewedRevision=n['revision'])
        return ident
    def result(self, visit_id_or_None, date, test, value, unit, source, specimen='', panel='', time='', flag='', low='', high='', status='final', note='', lab=False, prior=None):
        v=visit_id_or_None
        assert not v or v in self.visits,v
        datecheck(date)
        row=dict(patient='Patient/Demo',date=date,time=time,test=test,value=plain(value),unit=unit,source=source,
                 specimen=specimen,panel=panel,flag=flag,low=plain(low),high=plain(high),status=status,note=note,code='')
        row.update(_visit=v or '',_lab=bool(lab))
        self.rows.append(row)
        if prior is not None: self._correct(row, prior)
    def _correct(self,row,prior):
        assert plain(prior) != row['value']
        row['status']='corrected'
        self.history.append(dict(row, value=plain(prior), status='final', note='Superseded by the corrected report.',flag=''))
    def correct(self, date, test, prior):
        matches=[r for r in self.rows if r['date']==date and r['test']==test]
        assert len(matches)==1,(date,test,len(matches))
        self._correct(matches[0],prior)
    def lab(self,visit,date,panels,time='08:00',source='',profile='child',**values):
        from .panels import lab
        return lab(self,visit,date,panels,time,source,profile,**values)
    def stats(self):
        labs=[r for r in self.rows if r['_lab'] and r['status']!='missing']
        days = Counter(r['date'] for r in labs)
        per = Counter(r['_visit'] for r in labs)
        visits=list(self.visits.values())
        acute=[v for v in visits if v['kind'] in ('Urgent','Emergency','Admission')]
        byday=sorted([r['date'] for r in self.rows]+[n['date'] for n in self.notes if len(n['date'])==10])
        return dict(labs=len(labs), dates=len(days), timedCollections=len({(r['date'],r['time']) for r in labs if r['time']}),
          other=sum(not r['_lab'] and r['status']!='missing' for r in self.rows),
          missing=sum(r['status']=='missing' for r in self.rows), prior=len(self.history), current=len(self.rows),
          visits=len(visits), acute=len(acute), otherNotes=sum(n['kind'] not in ['Visit','Episode'] and 'review' not in n for n in self.notes),
          reviews=sum('review' in n for n in self.notes), notes=len(self.notes), first=byday[0], last=byday[-1],
          peakDay=days.most_common(1), peakVisit=per.most_common(1))
    def check(self):
        seen=set()
        for r in self.rows:
            ident=tuple(r[k] for k in ('date','time','source','test','code','specimen','panel'))
            assert ident not in seen, ('duplicate',ident)
            seen.add(ident)
            assert not r['low'] or not r['high'] or float(r['low'])<=float(r['high'])
            if r['value'] and r['flag'] and r['value'][0] not in '<>':
                num=float(r['value'])
                if r['flag']=='L' and r['low']: assert num < float(r['low']),r
                if r['flag']=='H' and r['high']: assert num > float(r['high']),r
        s=self.stats()
        assert 2000<=s['labs'] and len(self.rows)<=4500 and len(self.notes)<=920,s
        assert all(n['visitId'] in self.visits for n in self.notes if n.get('visitId'))
        return s
