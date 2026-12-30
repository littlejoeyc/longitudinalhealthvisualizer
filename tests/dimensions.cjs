// SPDX-License-Identifier: 0BSD
'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const {Catalog, Dimensions:D} = vm.runInNewContext(
  ['catalog', 'dimensions'].map(k => fs.readFileSync('src/'+k+'.js','utf8')).join('\n;') + '\n;({Catalog,Dimensions})'
);
const r = Object.freeze({patient:'Patient/Example', test:'Hgb', unit:'g/dL', source:'Fictional center',
  code:'urn:example:codes|r', specimen:'Whole blood', panel:'Panel', status:'final', value:'>+1.20', low:'.85', high:'2'});
const m = Object.freeze({issuer:'Fictional service', method:'Example method', system:'urn:example:codes', unitCode:'g/dL'});
const typed = D.describe(r,m);
assert.equal(typed.label, 'Hemoglobin');
assert.equal(typed.originalLabel,'Hgb');
assert.equal(typed.specialty,'Hematology');
assert.equal(typed.system,'Blood');
assert.deepEqual([...typed.secondary],['General medicine']);
assert.equal(typed.subgroup,'Red cells');
assert.match(typed.terms,/anemia/);
assert.equal(typed.code, r.code);
assert.equal(typed.identifier, 'r');
assert.equal(D.describe({...r, code:'http://loinc.org|example'}).vocabulary,'LOINC');
assert.equal(D.describe({...r, code:'http://loinc.org|example'},m).vocabulary,'');
assert.equal(D.describe({...r, code:''}).code,'');
assert.equal(D.describe({...r, code:'__proto__'}).vocabulary,'');
assert.equal(D.describe({...r, test:'constructor'}).group,'Other');
assert.equal(D.describe({...r, specimen:'Urine and blood'}).subgroup,'');
assert.equal(D.describe({...r, test:'Creatinine', specimen:'Urine'}).label,'Urine creatinine');
for (const test of Catalog.examples) {
  const d = D.describe({test,unit:test==='eGFR'?'mL/min/1.73m2':''});
  assert.ok(d.specialty && d.subgroup && d.system && d.label === test, test);
}
assert.equal(D.key(r), JSON.stringify([r.test,r.unit,r.source,r.specimen,r.code]));
for (const change of [{test:'Hemoglobin'}, {unit:'g/L'}, {source:'Other'}, {specimen:'Blood'}, {code:'r'}])
  assert.notEqual(D.key(r,m), D.key({...r,...change},m));
assert.equal(D.key({...r, _meta:m}), D.key(r,m));
assert.notEqual(D.key(r,m), D.key(r,{...m, unitCode:'mg/L'}));
assert.notEqual(D.key(r,m), D.key(r,{...m, method:''}));
assert.notEqual(D.key(r,m), D.key(r,{...m, issuer:'Other service'}));
assert.notEqual(D.key({...r,code:'r'},m), D.key({...r,code:'r'},{...m, system:'OTHER'}));

// Only exact aliases for a broad, unspecific blood specimen may share a
// verified coded series. Distinct specimen types, names, units, source IDs,
// code systems, methods, body sites and original report rows remain separate.
const issuer='cda-org-'+'a'.repeat(64),otherIssuer='cda-org-'+'b'.repeat(64);
const blood={patient:'Patient/Fictional',test:'Creatinine',unit:'mg/dL',source:issuer,
  specimen:'Blood',code:'2160-0',date:'2024-05-01',value:'0.71',status:'final',
  _meta:{issuer,system:'2.16.840.1.113883.6.1',unitCode:'mg/dL'}};
const variant={...blood,specimen:'Blood specimen (specimen)',date:'2024-06-01',value:'0.82'};
const rawSnapshot=JSON.stringify([blood,variant]);
assert.equal(D.key(blood),D.key(variant));
assert.ok(D.compatible([blood,variant]));
assert.equal(D.specimenLabel(variant.specimen),'Blood');
for(const change of [{specimen:'Serum'},{specimen:'Plasma'},{specimen:'Whole blood'},{specimen:'Venous blood'},
  {specimen:'Arterial blood'},{specimen:'Urine'},{specimen:''},{unit:'umol/L'}, {test:'Other assay'},
  {code:'14682-9'},{source:otherIssuer},{_meta:{...blood._meta,issuer:otherIssuer}},{_meta:{...blood._meta,method:'Different method'}},
  {_meta:{...blood._meta,bodySite:'Different site'}},{_meta:{...blood._meta,system:'urn:example:local'}}])
  assert.notEqual(D.key(blood),D.key({...variant,...change}));
assert.notEqual(D.key({...blood,code:'',_meta:{issuer}}),D.key({...variant,code:'',_meta:{issuer}}));
assert.equal(JSON.stringify([blood,variant]),rawSnapshot);
const label=D.sourceLabels([blood,{...blood,source:otherIssuer,_meta:{issuer:otherIssuer}}]);
assert.equal(label(issuer),'Clinical document source 1');
assert.equal(label(otherIssuer),'Clinical document source 2');
assert.deepEqual([...D.sourceContext(blood,label)],['Clinical document source 1']);
const unitless={...blood,unit:'',status:'missing',value:'',note:'Reported quantity · 0.71 (unit not reported)',
  _meta:{issuer,system:blood._meta.system,representation:'String',qualitative:'0.71 (unit not reported)'}};
assert.ok(D.unitlessQuantity(unitless));
assert.notEqual(D.key(unitless),D.key(blood));
assert.equal(D.gaps([unitless,blood]).links.size,0);
assert.ok(!D.unitlessQuantity({...unitless,note:'Unrelated text'}));

// Missing observations remain unitless and block a line in at most one measured series.
const missing = Object.freeze({...r, status:'missing', value:'', low:'', high:'', unit:''});
assert.equal(D.gaps([missing,r,r]).links.get(missing), D.key(r));
assert.ok(D.gaps([missing,r,{...r,unit:'g/L'}]).ambiguous.has(missing));
for (const row of [{...r,patient:'Patient/Other'}, {...r,code:''}, {...r,test:'Hemoglobin'},
  {...r,_meta:m}, {...r,status:'missing'}, {...r,_meta:{unitCode:'X'}}])
  assert.ok(D.gaps([missing,row]).unmatched.has(missing));
assert.equal(D.gaps([missing,r], o => o === missing ? {qualitative:'Negative'} : {}).links.size,0);
assert.equal(missing.unit,'');
assert.equal(missing.value,'');

// Rules live in a separate local index. Unsupported context cannot silently trigger a conversion.
const raw = Object.freeze({...r, test:'Invented cell assay'});
const rule = {issuer:m.issuer, source:r.source, test:raw.test, code:r.code, system:m.system, unit:r.unit,
  specimen:r.specimen, method:m.method, panel:r.panel, label:'Hemoglobin', reviewed:true,
  version:'Example 1', evidence:'Fictional dictionary entry', toUnit:'mg/L'};
const rules = D.reviewed([rule]);
const d = D.describe(raw,m,rules);
assert.equal(d.specialty,'Hematology');
assert.equal(d.version,'Example 1');
assert.equal(d.originalLabel,raw.test);
assert.equal(D.describe(raw,{...m,reviewed:true,label:'Hemoglobin'}).group,'Other');
assert.equal(D.describe({...raw,panel:'Other'},m,rules).group,'Other');
assert.equal(D.describe(raw,{...m,method:'Other'},rules).group,'Other');
assert.equal(D.describe(raw,m,{size:1}).group,'Other');
assert.equal(D.rescale(raw,rule,m),null);
assert.equal(D.rescale(raw,rules,{...m,unitCode:'g/L'}),null);
assert.equal(D.rescale({...raw,status:'missing'},rules,m),null);
assert.equal(D.rescale(raw,rules,{...m,qualitative:'Unclear'}),null);
const copy = D.rescale(raw,rules,m);
assert.deepEqual({...copy},{unit:'mg/L', value:'>+12000', low:'8500', high:'20000', originalUnit:'g/dL',
  power:4, version:rule.version, evidence:rule.evidence});
assert.equal(raw.value,'>+1.20');
const other = {...rule, unit:'mg/L', toUnit:'g/dL'};
const small = D.rescale({...raw, status:'corrected', unit:other.unit, value:'<=-.25'},D.reviewed([other]),{...m, unitCode:'mg/L'});
assert.equal(small.value,'<=-0.000025');
for (const bad of [{reviewed:false},{evidence:''},{method:''},{toUnit:'mmol/L'},{toUnit:'mg/l'},{code:''},
  {toUnit:'mg'}, {specimen:'Stool'}, {system:'different'}, {label:'__proto__'}, {formula:'1+2'}])
  assert.throws(()=>D.reviewed([{...rule,...bad}]));
assert.throws(()=>D.reviewed([rule,rule]));
console.log('Clinical navigation, source codes, methods, unitless gaps and reviewed decimal rescaling passed.');

// Exercise the prepared package, including the real clinical group/search paths.
// A source checkout can omit the independent gallery.
if (fs.existsSync('gallery/MANIFEST.sha256')) {
  const {execFileSync} = require('node:child_process');
  const fixtures = JSON.parse(execFileSync('python3',['-B','-c', `
import json, sys
sys.path.insert(0,'scripts')
from prepare import fixture, CASES
from enrich_demo import transform
from copy import deepcopy
packages = {case: fixture(case) for case in CASES}
original = packages['gut']
for changes in ({'practice': False}, {'issuer': 'different'}, {'patient': 'Patient/Other'}):
    try:
        transform('gut', dict(original, **changes))
    except ValueError:
        continue
    raise AssertionError('Expected a guard on synthetic-only report fields.')
for case, data in packages.items():
    previous = deepcopy(data)
    transform(case, data)
    assert data == previous
prior = fixture('gut', before=True)
diff, = [(a,b) for a,b in zip(prior['results'], original['results']) if a != b]
assert diff[0]['row']['status'] == 'missing' and not diff[0]['row']['flag']
assert diff[0]['row']['code'] == diff[1]['row']['code'] and diff[0]['row']['code']
assert diff[0]['meta']['method'] == diff[1]['meta']['method']
print(json.dumps({k: v['results'] for k,v in packages.items()}))
`],{encoding:'utf8', maxBuffer:12*1024*1024}));
  for (const [key, coded, limits, flags, source, test, count] of [
    ['gut',468,311,20,'Hospital lab','Sodium',5],
    ['move',57,41,11,'Hospital lab','C-reactive protein',5],
    ['heart',45,32,13,'Center B laboratory','C-reactive protein',5]
  ]) {
    const rows = fixtures[key].map(({row,meta}) => ({...row,_meta:meta}));
    const withCode = rows.filter(r => r.code);
    assert.equal(withCode.length, coded);
    assert.equal(rows.filter(r => r._meta.lab && r.low && r.high).length,limits);
    assert.equal(rows.filter(r => r.flag).length,flags);
    assert.ok(new Set(withCode.map(r => r.panel).filter(Boolean)).size >= 2);
    assert.equal(new Set(withCode.map(r => r.code)).size,6);
    const members = new Map();
    for (const r of rows) {
      const family = JSON.stringify([r.test,r.unit,r.source,r.specimen]);
      if (!members.has(family)) members.set(family,D.key(r));
      assert.equal(D.key(r), members.get(family), 'Partial coding split a series');
      if (!r.code) continue;
      assert.ok(r._meta.lab && r.value && r.unit && r.specimen && r._meta.method);
      assert.equal(D.describe(r).vocabulary, 'LOINC');
      assert.equal(D.describe(r).identifier,r.code);
      assert.equal(D.describe(r).basis,'LOINC identifier');
      assert.equal(D.conflict(r),false);
      assert.ok(!/Newborn|Nursery|bedside|Center A/.test(r.source));
      assert.ok(['Blood','Serum'].includes(r.specimen));
    }
    const critical = rows.filter(r => r.test===test && r.source===source);
    assert.equal(critical.length,count);
    assert.ok(critical.every(r => r.code) && D.compatible(critical));
    if (key==='gut') {
      const hospital = rows.filter(r=>r.source===source);
      assert.equal(hospital.filter(r=>r.time.endsWith('-06:00')).length,88);
      assert.ok(hospital.some(r=>r.test==='C-reactive protein' && r.code && !r.time));
    }
    if (key==='move') {
      const earlyLabs = rows.filter(r=>r.date<'2023-01-23' && r._meta.lab);
      assert.ok(earlyLabs.length && earlyLabs.every(r=>!r.low && !r.high));
    }
    const mri = rows.filter(r=>/rvedvi/i.test(Catalog.search(r)));
    assert.equal(mri.length, key==='heart' ? 8 : 0);
    assert.equal(rows.filter(r=>/rvedvi/i.test(D.describe(r).terms)).length,mri.length);
    assert.ok(mri.every(r=>r.test==='Right ventricle size' && r.panel==='Cardiac MRI' && r.unit==='mL/m²'
      && !r.code && D.describe(r).subgroup==='Cardiac imaging'));
    if (mri.length) assert.equal(new Set(mri.map(r=>D.key(r))).size,2);
  }
  console.log('All three fictional packages preserve assay identity, intervals, original flags and MRI search.');
}

// The six exact long names in the public notice must agree with their identifiers.
{
  const terms = [...fs.readFileSync('THIRD_PARTY_NOTICES.md','utf8')
    .matchAll(/^\| \[([\d-]+)\]\([^)]+\) \| ([^|]+) \| Fictional result/gm)];
  assert.equal(terms.length,6);
  for (const [,id,test] of terms) {
    const row = {test,code:'http://loinc.org|'+id};
    assert.equal(D.conflict(row),false,test);
    assert.equal(D.conflict({...row,test:'Unrelated test'}),true);
    assert.equal(D.conflict({...row,specimen:'Urine'}),true);
  }
}
