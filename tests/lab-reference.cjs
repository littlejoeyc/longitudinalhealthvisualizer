// SPDX-License-Identifier: 0BSD
// Synthetic rows only. LOINC attribution and sources are in THIRD_PARTY_NOTICES.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=['catalog','dimensions'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n;\n');
const create=stream=>vm.runInNewContext(src.replace('@@LABDATA@@',fs.readFileSync('resources/labs.b64','ascii'))+';Dimensions',
  {Blob,DecompressionStream:stream,TextDecoder,atob});
(async()=>{
  const D=create(DecompressionStream);
  const row={test:'Potassium',code:'http://loinc.org|2823-3',specimen:'Serum',unit:'mmol/L',source:'Invented lab'};
  const original=JSON.stringify(row);
  assert.equal(await D.loadLabs([row]),true);
  const l=D.laboratory(row);
  assert(!l.issue);
  assert.equal(l.ref.ucum,'mmol/L');
  assert.equal(l.ref.system,'Ser/Plas');
  assert(l.ref.direct.includes('24326-1 '));
  assert(l.ref.outer.includes('24323-8 '));
  const other={...row,code:'LN|2828-2',specimen:'Urine'};
  assert.equal(D.laboratory(other).ref.system,'Urine');
  assert(!D.compatible([row,other]));
  assert(D.laboratory({...other,specimen:'Serum'}).issue);
  assert(D.laboratory({...row,code:'LOINC|17831-9'}).issue);
  assert(D.laboratory({...row,code:'LOINC|999999999-0'}).issue);
  for(const code of ['2823-3','urn:other|2823-3','|2823-3','LOINC|2823-3|extra',''])assert(!D.laboratory({...row,code}));
  assert(!D.laboratory(row,{system:'urn:other'}));
  assert.equal(D.laboratory({...row,code:'2823-3'},{system:'LOINC'}).ref.id,'2823-3');
  assert.equal(D.laboratory({...row,test:'Platelet count',code:'LN|777-3'}).ref.method,'Automated count');
  assert.equal(JSON.stringify(row),original);
  // Independent synthetic acceptance cases. Browsing must not supply calculator inputs.
  const cases=[
    ['1742-6','ALT','U/L','Liver & proteins','Liver enzymes'],
    ['1751-7','Albumin','g/dL','Liver & proteins','Proteins'],
    ['17861-6','Calcium','mg/dL','Bone & minerals','Mineral balance'],
    ['3094-0','BUN','mg/dL','Kidney function','Kidney chemistry'],
    ['3016-3','TSH','m[IU]/L','Glucose & hormones','Thyroid'],
    ['2276-4','Ferritin','ng/mL','Blood counts & iron','Iron studies'],
    ['2571-8','Triglycerides','mg/dL','Cholesterol & fats','Lipids'],
    ['2028-9','CO2','mmol/L','Electrolytes','Acid and base balance'],
    ['4537-7','ESR','mm/h','Inflammation & immunity','Inflammation markers','Blood'],
    ['6690-2','WBC','10*3/uL','Blood counts & iron','White cells','Whole blood'],
    ['2888-6','Urine protein','mg/dL','Urine','Urine chemistry','Urine'],
    ['3040-3','Lipase','U/L','Gut & digestion','Digestion']
  ];
  for(const [id,test,unit,group,subgroup,specimen='Serum'] of cases){
    const r=Object.freeze({...row,test,unit,code:'LN|'+id,specimen});
    const d=D.describe(r);
    assert.equal(d.group,group,id);
    assert.equal(d.subgroup,subgroup,id);
    assert.equal(d.originalLabel,test);
    assert.equal(d.expected,undefined);
    assert.equal(D.describe({...r,test:id}).group,group);
    assert.equal(D.describe({...r,test:d.ref.name}).group,group);
    assert.equal(D.describe({...r,code:id},{system:'http://loinc.org',codeVersion:'2.83'}).group,group);
    assert.equal(D.describe({...r,specimen:'',unit:''}).group,group);
    assert(!D.compatible([r,{...r,code:''}]));
    for(const diff of [{test:'Sodium'},{unit:'kg'},{specimen:'Stool'},{_meta:{unitCode:'kg'}},
      {_meta:{codeVersion:'2.82'}},{_meta:{method:'Other technique'}},{_meta:{categoryCode:'social-history'}}]){
      assert.equal(D.describe({...r,...diff}).group,'Other',id+' '+JSON.stringify(diff));
    }
  }
  // Code-only displays for the full navigation set. Use the bundled reference
  // to check status and context independently of the chosen project group.
  const groups=[
    ['Liver & proteins','1742-6 1920-8 1751-7 2885-2 6768-6 2324-2 1975-2 1968-7 1971-1'],
    ['Bone & minerals','17861-6 2777-1 19123-9 2601-3 2731-8'],
    ['Kidney function','3094-0 3084-1'],
    ['Electrolytes','2028-9 33037-3 10466-1'],
    ['Blood counts & iron','4544-3 789-8 6690-2 787-2 785-6 786-4 788-0 32623-1 751-8 731-0 742-7 711-2 704-7 770-8 736-9 5905-5 713-8 706-2 2276-4 2498-4 2500-7 2502-3 3034-6 2132-9 2284-8'],
    ['Glucose & hormones','4548-4 17856-6 3016-3 3024-7 3026-2 3051-0 3053-6'],
    ['Cholesterol & fats','2093-3 2085-9 13457-7 18262-6 2571-8 43396-1'],
    ['Urine','14959-1 2161-8 2888-6 2828-2 2955-3 5811-5 5803-2'],
    ['Gut & digestion','3040-3 1798-8'],
    ['Inflammation & immunity','4537-7 30522-7 2458-8 2465-3 2472-9']
  ];
  for(const [group,ids] of groups)for(const test of ids.split(' ')){
    const code='LOINC|'+test,ref=D.laboratory({code,test}).ref;
    assert.equal(ref.status,'ACTIVE');
    const specimen={'Ser/Plas':'Plasma',Bld:'Blood',RBC:'Blood',Urine:'Urine'}[ref.system];
    assert(specimen);
    const r={code,test,unit:ref.ucum,specimen};
    assert.equal(D.describe(r,{method:ref.method}).group,group,test);
    assert.equal(D.describe({...r,test:ref.navigation}).group,group,test);
    assert.equal(D.describe({...r,code:'urn:other|'+test}).group,'Other');
    assert.equal(D.describe(r,{qualitative:'Negative'}).group,'Other');
  }
  const count={test:'WBC',code:'LN|6690-2',specimen:'Whole blood',unit:'10*9/L'};
  assert.equal(D.describe(count,{method:'Automated count'}).group,'Blood counts & iron');
  assert(D.laboratory(count,{method:'Manual count'}).issue);
  assert.equal(D.describe({...count,specimen:'Serum'}).group,'Other');
  const renal={test:'EGFR',code:'LN|98979-8',unit:'mL/min/1.73m2',specimen:'Serum'};
  assert.equal(D.describe(renal).group,'Kidney function');
  assert.equal(D.describe({...renal,unit:'mg/dL'}).group,'Other');
  assert.equal(D.describe({test:'EGFR'}).group,'Other');
  for(const qualitative of ['Present','Absent','No call','Indeterminate','']){
    const g=D.describe({test:'EGFR',code:'LN|55764-5',unit:'',specimen:'Blood'},{qualitative});
    assert.equal(g.group,'Other');
    assert.equal(g.domain,'Molecular genetics');
    assert(!g.terms.includes('Filtration estimates'));
  }
  const noStream=create(undefined);
  assert.equal(await noStream.loadLabs([row]),false);
  assert(!noStream.laboratory(row).ref);
  assert.equal(noStream.describe({...row,test:'ALT',unit:'U/L',code:'LN|1742-6'}).group,'Other');
  console.log('LOINC names, systems, methods, nested panels, unknowns and offline fallback passed.');
})().catch(e=>{console.error(e.message);process.exitCode=1;});
