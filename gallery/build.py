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
FIELDS = list(KEYS) + ['_visit', '_lab']
def dump(value):
    return json.dumps(value,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c').replace(chr(8232),'\\u2028').replace(chr(8233),'\\u2029')
import subprocess, io
TITLES = {
    'gut': ('How do my lab results compare with my symptom log?',
            'Follow changes in pain, stool tests and blood counts. Check what happened when the lab corrected a result.'),
    'move': ('Can I get to radio club with my friends?',
             'Compare walking tests with rest breaks at school. See when a change in support affects the comparison.'),
    'heart': ('What changed in my scans and exercise tests?',
              'Follow heart measurements and stamina across two centers. Compare tests from the same center over time.'),
}
def profile(c):
    question,summary=TITLES[c.key]
    for story in c.stories:
        story['date']=c.visits[story['visitId']]['date']
    def compact(rows):
        return [[r[k] for k in FIELDS] for r in sorted(rows,key=lambda r:(r['date'],r['time'],r['test']))]
    return dict(key=c.key,title=c.title,question=question,summary=summary,
                stats=c.stats(),stories=c.stories,focus=c.focus,visits=list(c.visits.values()),
                rows=compact(c.rows),history=compact(c.history),notes=c.notes)
def data_files(c):
    tables = {}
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
        tables[f'{c.key}-{label}.csv'] = out.getvalue().encode('utf-8-sig')
    return tables


def build(compare=False):
    # Generate and validate everything before touching the output directory.
    courses = [collect(key) for key in NAMES]
    profiles = [profile(c) for c in courses]
    subprocess.run(['node', str(ROOT/'tests'/'cases.cjs')], cwd=ROOT,
                   input=dump([FIELDS, profiles]).encode(), check=True)
    tables = {name: raw for c in courses for name, raw in data_files(c).items()}
    tables['coverage.json'] = (json.dumps({c.key:c.stats() for c in courses}, indent=2)+'\n').encode()
    base = ROOT/'data'
    if base.is_symlink() or (ROOT/'anchors').exists() or (ROOT/'anchors').is_symlink():
        raise ValueError('Expected a separate gallery data folder and no historical input folder.')
    if not compare:
        base.mkdir(exist_ok=True)
    existing = {p.name for p in base.iterdir()}
    if existing - tables.keys() or (compare and existing != tables.keys()):
        raise ValueError('Unexpected generated file inventory.')
    for name in existing:
        p = base/name
        if p.is_symlink() or not p.is_file() or p.stat().st_nlink != 1:
            raise ValueError('Expected ordinary, unlinked gallery tables.')
    for name, raw in tables.items():
        p = base/name
        if compare:
            if p.read_bytes() != raw:
                raise ValueError(f'Regenerate gallery/data/{name} from the fictional course code.')
        else:
            p.write_bytes(raw)
    print('Matched' if compare else 'Generated', len(tables), 'fictional outputs.')


if __name__ == '__main__':
    if not __debug__:
        raise SystemExit('Run with assertions enabled')
    if sys.argv[1:2] == ['--check'] and all(k in NAMES for k in sys.argv[2:]):
        for key in sys.argv[2:] or NAMES:
            collect(key)
    elif sys.argv[1:] == ['--reproduce']:
        build(compare=True)
    elif not sys.argv[1:]:
        build()
    else:
        raise SystemExit('Use --check [gut|move|heart], --reproduce or no arguments.')
