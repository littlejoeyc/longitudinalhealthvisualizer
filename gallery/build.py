# SPDX-License-Identifier: 0BSD
from pathlib import Path
import json, sys, importlib, csv
from generator.course import Course, KEYS, NAMES
ROOT = Path(__file__).resolve().parent
def collect(key):
    c=Course(key)
    importlib.import_module('generator.'+key).build(c)
    print(key,json.dumps(c.stats(),ensure_ascii=False),flush=True)
    c.check()
    importlib.import_module('tests.panels').check(c)
    if (ROOT/'tests'/f'{key}.py').exists():
        importlib.import_module('tests.'+key).check(c)
    return c
from compiler import FIELDS, render, dump
import hashlib, subprocess, io
TITLES = {
    'gut':('Does less pain mean my bowel has healed?',
           'Compare pain at home with blood and stool tests through flare-ups and years of treatment.',
           'Pain and inflammatory markers can tell different stories. The record includes a missing report, a corrected result and ongoing follow-up.',
           ['ECCO–ESPGHAN guideline update on pediatric Crohn’s disease, 2021.','MedlinePlus educational guides on complete blood counts and metabolic panels.']),
    'move':('How can I get to class with my friends?',
            'Most labs come from newborn intensive care. Years later, the goal is moving around school with friends.',
            'Most lab results come from intensive care after an extremely premature birth, before cerebral palsy was diagnosed. A short walking test cannot describe the whole school day.',
            ['NICE guideline NG62 on cerebral palsy in people under 25.','Patterns of phlebotomy blood loss and transfusions in extremely low birth weight infants, Journal of Perinatology, 2019.']),
    'heart':('Why is running still hard if the scan looks better?',
             'Most testing took place around infant surgery. Compare later heart scans with stamina at school.',
             'Intensive care around surgery accounts for much of the testing. Different centers and tests may measure different things. Imaging alone cannot describe how exercise feels.',
             ['American College of Cardiology follow-up algorithm for repaired tetralogy of Fallot.','Long and colleagues, pediatric cardiac surgery and blood sampling during intensive care, Australian Critical Care, 2023.'])
}
def profile(c):
    question,summary,limit,reading=TITLES[c.key]
    for story in c.stories:
        story['date']=c.visits[story['visitId']]['date']
    def compact(rows):
        return [[r[k] for k in FIELDS] for r in sorted(rows,key=lambda r:(r['date'],r['time'],r['test']))]
    return dict(key=c.key,title=c.title,question=question,summary=summary,limit=limit,reading=reading,
                stats=c.stats(),stories=c.stories,focus=c.focus,visits=list(c.visits.values()),
                rows=compact(c.rows),history=compact(c.history),notes=c.notes)
def data_files(c):
    for label,values,fields in [('results',c.rows,FIELDS),('history',c.history,FIELDS),
      ('encounters',list(c.visits.values()),['id','kind','date','end']),('notes',c.notes,
        ['id','date','kind','text','topic','status','specialty','author','source','visitId','revision','review'])]:
        out=io.StringIO(newline='')
        w=csv.DictWriter(out,fields,quoting=csv.QUOTE_ALL)
        w.writeheader()
        for n in values:
            row=dict(n)
            if row.get('review'): row['review']=dump(row['review'])
            for k,v in row.items():
                if isinstance(v,str) and v.lstrip().startswith(('=','+','-','@')):
                    try: float(v)
                    except ValueError: raise ValueError('Unexpected cell prefix in '+k)
            w.writerow(row)
        (ROOT/'data'/f'{c.key}-{label}.csv').write_bytes(out.getvalue().encode('utf-8-sig'))
def build():
    courses=[collect(key) for key in NAMES]
    profiles=[profile(c) for c in courses]
    for c in courses:data_files(c)
    subprocess.run(['node',str(ROOT/'tests'/'cases.cjs')],cwd=ROOT,input=dump([FIELDS,profiles]).encode(),check=True)
    page=render(profiles)
    (ROOT/'dist').mkdir(exist_ok=True)
    (ROOT/'dist'/'Family_Health_Demos_V4.html').write_bytes(page)
    (ROOT/'data'/'coverage.json').write_text(json.dumps({c.key:c.stats() for c in courses},indent=2)+'\n')
    print('Gallery',len(page),'bytes',hashlib.sha256(page).hexdigest())
if __name__=='__main__':
    if not __debug__: raise SystemExit('Run with assertions enabled')
    if sys.argv[1:2]==['--check']:
        for key in sys.argv[2:] or NAMES: collect(key)
    elif not sys.argv[1:]:build()
    else:raise SystemExit('Use --check with a case key or no arguments for the complete gallery.')
