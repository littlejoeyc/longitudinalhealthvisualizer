# SPDX-License-Identifier: 0BSD
"""Rehearse one invented portal export and the complete public practice adapter.

No patient input, network, external archive extraction or arbitrary source folder.
The two paths are deliberately distinguished: FHIR tests an ordinary export;
the authored four-table adapter retains fields that FHIR R4 cannot carry faithfully.
"""
import argparse
import csv
from collections import Counter
from decimal import Decimal
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
import sys
import time

import agent
import fhir
import prepare

ACT = 'http://terminology.hl7.org/CodeSystem/v3-ActCode'
CATEGORY = 'http://terminology.hl7.org/CodeSystem/observation-category'


def encode_fhir(value):
    # Keep the lexical decimal precision of the authored reading.
    if isinstance(value, Decimal):
        if not value.is_finite():
            raise ValueError('Nonfinite fictional quantity')
        return str(value)
    if isinstance(value, dict):
        return '{' + ','.join(json.dumps(k)+':'+encode_fhir(v) for k,v in value.items()) + '}'
    if isinstance(value, list):
        return '[' + ','.join(encode_fhir(v) for v in value) + ']'
    return json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(',', ':'))


def quantity(value, unit, unit_code=''):
    match = re.fullmatch(r'(<=|>=|<|>)?([+-]?(?:\d+(?:\.\d*)?|\.\d+))', value)
    if not match:
        raise ValueError('Review the fictional numeric value')
    comparison, number = match.groups()
    result = dict(value=Decimal(number), unit=unit)
    if comparison:
        result['comparator'] = comparison
    if unit_code:
        result.update(system='http://unitsofmeasure.org', code=unit_code)
    return result


def concept(label, code='', system=''):
    item = {'text': label}
    if code:
        item['coding'] = [{'code': code, **({'system': system} if system else {})}]
    return item


def stamp(row):
    # Date-only is safer than inventing an offset; the exact supplied local
    # clock is retained in the source narrative if FHIR needs missing context.
    clock = row['time']
    exact = re.fullmatch(r'\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)', clock)
    return row['date'] + ('T'+clock if exact else ''), bool(clock and not exact)


def bundle(case, package):
    base = 'https://fiction-' + case + '.example.invalid/fhir'
    identity = 'MockPortal-' + case
    subject = dict(reference='Patient/' + identity)
    resources = [dict(resourceType='Patient', id=identity)]
    codes = {'Clinic':'AMB','Emergency':'EMER','Admission':'IMP','Telehealth':'VR'}
    for visit in package['encounters']:
        cls = dict(system=ACT, code=codes.get(visit['kind'],'OTH'), display=visit['kind'])
        period = {'start':visit['start']}
        if visit.get('end'):
            period['end'] = visit['end']
        resources.append(dict(resourceType='Encounter', id=visit['id'], subject=subject,
                              status='finished', **{'class':cls}, type=[concept(visit['kind'])], period=period))
    for item in package['results']:
        row, meta = item['row'], item['meta']
        timestamp, partial = stamp(row)
        code = concept(row['test'], row['code'], meta.get('system',''))
        obs = dict(resourceType='Observation', id=meta['id'], subject=subject,
                   status='corrected' if row['status']=='corrected' else 'final',
                   effectiveDateTime=timestamp, performer=[dict(display=row['source'])],
                   category=[{'coding':[{'system':CATEGORY,'code':'laboratory'}]}] if meta['lab']
                           else [{'coding':[{'system':CATEGORY,'code':'survey'}]}],
                   meta=dict(versionId=meta['revision']))
        if meta.get('updated'):
            obs['meta']['lastUpdated']=meta['updated']
        if meta.get('visitId'):
            obs['encounter']=dict(reference='Encounter/'+meta['visitId'])
        if row['specimen']:
            obs['specimen']=dict(display=row['specimen'])
        if meta.get('method'):
            obs['method']=concept(meta['method'])
        details = {'code':code}
        note = row['note']
        if partial:
            note += ('\n' if note else '')+'Source clock '+row['time']+'; offset not supplied.'
        if row['value']:
            details['valueQuantity']=quantity(row['value'],row['unit'],meta.get('unitCode',''))
            bounds={key:quantity(row[key],row['unit'],meta.get('unitCode','')) for key in ('low','high') if row[key]}
            if bounds:
                details['referenceRange']=[bounds]
        elif meta.get('qualitative'):
            details['valueString']=meta['qualitative']
        else:
            details['dataAbsentReason']=concept('Not reported')
            if row['unit']:
                note += ('\n' if note else '')+'Source unit '+row['unit']+'; no numeric result.'
            if row['low'] or row['high']:
                note += ('\n' if note else '')+'Source limits: '+(row['low'] or 'unspecified')+' to '+(row['high'] or 'unspecified')+'.'
        if row['flag']:
            details['interpretation']=[concept(row['flag'])]
        if note:
            obs['note']=[dict(text=note)]
        # Preserve supplied panel grouping with distinct component identities.
        if row['panel']:
            obs.update(code=concept(row['panel']),component=[dict(id='reading',**details)])
        else:
            obs.update(details)
        resources.append(obs)
    # Descriptions of separately authored clinical entries; these are not
    # fabricated document bodies or downloaded attachments. The full practice
    # adapter retains their original type, status, authored reviews and links.
    for n in package['notes']:
        if n['kind'] in ('Visit','Episode','Family observation','Question','Symptom'):
            continue
        resources.append(dict(resourceType='DocumentReference',id='note-'+n['id'],
            subject=subject,status='current',date=n['date'],description=n['kind']+' · '+n['text'],
            content=[{'attachment':{'title':'Fictional description only'}}]))
    return dict(resourceType='Bundle',type='collection',entry=[
        {'fullUrl':base+'/'+r['resourceType']+'/'+r['id'],'resource':r} for r in resources])


def flat(wrapper, dest):
    rows = wrapper['package']['results']
    labels = {x['id']:x for x in wrapper['labels']}
    row_cols = sorted({k for item in rows for k in item['row']})
    meta_cols = sorted({k for item in rows for k in item['meta']})
    visits={v['id']:v for v in wrapper['package']['encounters']}
    cols = row_cols + ['source_'+k for k in meta_cols]+['agent_label','agent_group','agent_evidence',
           'linked_visit_kind','linked_visit_start','linked_visit_end','linked_episode_id']
    with dest.open('x',encoding='utf-8',newline='') as stream:
        writer=csv.DictWriter(stream,fieldnames=cols)
        writer.writeheader()
        for item in rows:
            label=labels.get(item['meta']['id'],{})
            visit=visits.get(item['meta'].get('visitId'),{})
            writer.writerow({**item['row'],**{'source_'+k:v for k,v in item['meta'].items()},
                **{'agent_'+k:label.get(k,'') for k in ('label','group','evidence')},
                **{'linked_visit_'+k:visit.get(k,'') for k in ('kind','start','end')},
                'linked_episode_id':visit.get('episodeId','')})


def clinical_tables(wrapper,out):
    pkg=wrapper['package']
    visits={v['id']:v for v in pkg['encounters']}
    notes=[]
    for item in pkg['notes']:
        visit=visits.get(item.get('visitId') or item['id'],{})
        notes.append({**item,**{'linked_visit_'+k:visit.get(k,'') for k in ('id','kind','start','end')},
                      'linked_episode_id':visit.get('episodeId','')})
    for name,items in [('denormalized-clinical-entries.csv',notes),('encounters.csv',pkg['encounters'])]:
        cols=sorted({k for item in items for k in item})
        with (out/name).open('x',encoding='utf-8',newline='') as stream:
            writer=csv.DictWriter(stream,fieldnames=cols);writer.writeheader()
            for item in items:
                writer.writerow({k:json.dumps(v,ensure_ascii=False,sort_keys=True) if isinstance(v,(dict,list)) else v
                                 for k,v in item.items()})


def stats(wrapper):
    pkg=wrapper['package']; rows=pkg['results']
    labeled={x['id'] for x in wrapper['labels']}
    unknown=Counter((x['row']['test'],x['row']['specimen'],x['row']['unit']) for x in rows if x['meta']['id'] not in labeled)
    return dict(results=len(rows),labs=sum(x['meta']['lab'] for x in rows),
                numeric=sum(bool(x['row']['value']) for x in rows),
                linked=sum(bool(x['meta'].get('visitId')) for x in rows),
                notes=len(pkg['notes']),encounters=len(pkg['encounters']),labels=len(wrapper['labels']),
                groups=dict(sorted(Counter(x['group'] for x in wrapper['labels']).items())),
                unlabeled=sum(unknown.values()),
                unlabeled_contexts=[dict(test=k[0],specimen=k[1],unit=k[2],count=v) for k,v in sorted(unknown.items())],
                warnings=pkg['warnings'])


def audit_raw(source, imported):
    # A resource ID maps one-to-one to the authored result, even in a panel.
    actual={}
    for x in imported['package']['results']:
        key=x['meta']['locator'].split('/')[1]
        if key in actual:
            raise ValueError('Unexpected duplicate raw resource')
        actual[key]=x
    original={x['meta']['id']:x for x in source['results']}
    if original.keys()!=actual.keys():
        raise ValueError('Raw export did not preserve the full result inventory')
    changes=Counter()
    for key,item in original.items():
        a,b=item['row'],actual[key]['row']
        for f in ('date','test','value','source','flag','status','specimen','panel','low','high'):
            if a[f]!=b[f]:
                # FHIR deliberately preserves decimals, no guessed substitution.
                changes[f]+=1
        if a['unit']!=b['unit']:
            changes['unit']+=1
        if a['time']!=b['time']:
            changes['time']+=1
        if bool(item['meta'].get('visitId'))!=bool(actual[key]['meta'].get('visitId')):
            changes['visit_link']+=1
        if item['meta']['lab']!=actual[key]['meta']['lab']:
            changes['lab']+=1
    return dict(sorted(changes.items()))


def reconcile(case, fixture, imported):
    """Use the parsed raw measurement fields, retaining authored sidecar evidence.

    Only a fixed public fixture goes here. Never resolve discrepancies in real
    data with a fixture, invent an offset, or apply this adapter to a patient.
    """
    diff=audit_raw(fixture,imported)
    if set(diff)-{'time','unit','low','high'}:
        raise ValueError('Unexpected raw-export measurement difference: '+str(diff))
    by_id={x['meta']['locator'].split('/')[1]:x for x in imported['package']['results']}
    for item in fixture['results']:
        row,meta=item['row'],item['meta']
        raw=by_id[meta['id']]['row']
        # FHIR identifies codes with their system, while the gallery has an
        # explicit separate source-system column; require the exact same code.
        expected=(meta.get('system','')+'|' if meta.get('system') else '')+row['code']
        if raw['code']!=expected:
            raise ValueError('Raw code identity differs from authored evidence')
        for field in ('date','test','value','source','flag','status','specimen','panel'):
            row[field]=raw[field]
        for field in ('low','high'):
            if raw[field]!=row[field] and (row['value'] or raw[field]):
                raise ValueError('Unexpected reference interval discrepancy')
            if raw[field]:
                row[field]=raw[field]
        if raw['unit']!=row['unit'] and (row['value'] or raw['unit']):
            raise ValueError('Unexpected unit discrepancy')
        if raw['time']!=row['time'] and (raw['time'] or not stamp(row)[1]):
            raise ValueError('Unexpected clock discrepancy')
    return fixture


def canonical(case, *, before=False, expected=None):
    """Make the same verified, enriched public handoff for the gallery."""
    fixture=prepare.fixture(case,before=before,expected=expected)
    raw=encode_fhir(bundle(case,fixture)).encode()
    parsed=fhir.parse(raw,document='Mock portal FHIR export')
    # FHIR supplies actual numeric fields; the independently authored source
    # sidecar supplies local clock precision, notes, source identities and
    # qualitative context not represented by the reader.
    return agent.enrich(reconcile(case,fixture,{'package':parsed}))


def run(case,out):
    out=prepare.private_path(out)
    out.mkdir(mode=0o700)
    t=time.monotonic()
    fixture=prepare.fixture(case)
    raw=out/'mock-portal-fhir.json'
    prepare.write_new(encode_fhir(bundle(case,fixture)).encode(),raw)
    # Use the exact CLI route documented for a family's local assistant.
    check_cmd=[sys.executable,'-B','scripts/agent.py','--batch',str(raw)]
    check=json.loads(subprocess.check_output(check_cmd,cwd=prepare.ROOT))
    ready=out/'ready'
    done=json.loads(subprocess.check_output(check_cmd+['--out',str(ready)],cwd=prepare.ROOT))
    assert check['ok'] and done['ok']
    imported=json.loads((ready/'handoff-001.json').read_bytes())
    diff=audit_raw(fixture,imported)
    # The verified adapter consumes the raw parser result, preserving the
    # original authored context and the source's precise local clock.
    reconciled=out/'reconciled-intake.json'
    prepare.save(reconcile(case,fixture,imported),reconciled)
    handoff=out/'full-practice-agent.json'
    subprocess.run([sys.executable,'-B','scripts/agent.py','--package',str(reconciled),'--out',str(handoff)],
                   cwd=prepare.ROOT,check=True)
    wrapper=json.loads(handoff.read_bytes())
    if wrapper!=canonical(case):
        raise ValueError('CLI and gallery preparation disagree')
    if case=='gut':
        prepare.save(canonical(case,before=True),out/'earlier-practice-agent.json')
    flat(wrapper,out/'denormalized-results.csv')
    clinical_tables(wrapper,out)
    report={'case':case,'raw_fhir':stats(imported),'full_practice':stats(wrapper),
        'raw_field_differences':diff,'seconds_python':round(time.monotonic()-t,2),
        'source_files':{p.relative_to(out).as_posix():{'bytes':p.stat().st_size,
                        'sha256':sha256(p.read_bytes()).hexdigest()}
                        for p in (raw,ready/'handoff-001.json',reconciled,handoff,out/'denormalized-results.csv',out/'denormalized-clinical-entries.csv',out/'encounters.csv')}}
    prepare.write_new(json.dumps(report,indent=2,ensure_ascii=False).encode(),out/'rehearsal-report.json')
    print(json.dumps(report,indent=2,ensure_ascii=False))
    return report


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('case',choices=prepare.CASES)
    parser.add_argument('--out',type=Path,required=True)
    args=parser.parse_args()
    run(args.case,args.out)
