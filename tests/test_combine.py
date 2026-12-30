# SPDX-License-Identifier: 0BSD
"""Two invented providers intentionally share local identifiers."""
from copy import deepcopy
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import combine


def package(issuer):
    subject = 'Patient/Example'
    note = dict(id='v1', revision='v1', date='2023-10-20', kind='Visit', text='An encounter')
    observation = dict(row=dict(patient=subject, test='Example test', source='Report',
                                date=note['date'], value='3', unit='u', status='final'),
                       meta=dict(id='shared-local-id', lab=True, visitId='v1'))
    evidence = dict(id='e1', revision='r1', date=note['date'], kind='Medication',
                    visitId='v1', text='A fictional medication order.')
    review = dict(id='review', revision='first', date=note['date'], kind='Medication',
                  text='Review', review=dict(name='Training only', state='inactive', priority='next',
                  decision='', monitoring='', followUp='', question='', teenQuestion='', group='',
                  evidenceId='e1', evidenceRevision='r1', reviewedRevision=''))
    return dict(format='lhv-intake-1', patient=subject, issuer=issuer, results=[observation],
                notes=[note, evidence, review], encounters=[dict(id='v1', start=note['date'], episodeId='ep1')],
                warnings=['Training warning ' + issuer])


class Combine(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.folder = Path(directory.name)
        self.manifest = self.folder / 'private.json'
        self.output = self.folder / 'out.json'
        self.spec = dict(format='lhv-combine-1', samePersonVerified=True, localId='private-demo',
                         sources=[dict(file=s + '.json', issuer=s, patient='Patient/Example', verified=True)
                                  for s in ('Alpha','Beta')])
        self.spec['sources'][1]['patient'] = 'Patient/Other'
        self.a = package('Alpha')
        self.b = package('Beta')
        self.b['patient'] = self.b['results'][0]['row']['patient'] = 'Patient/Other'
        self.write()

    def write(self):
        for name, obj in [('private', self.spec), ('Alpha', self.a), ('Beta', self.b)]:
            (self.folder / (name + '.json')).write_text(json.dumps(obj), encoding='utf8')

    def invoke(self):
        combine.combine(self.manifest, self.output, confirm=True)
        return json.loads(self.output.read_text(encoding='utf8'))

    def test_require_explicit_permission(self):
        with self.assertRaises(ValueError):
            combine.combine(self.manifest, self.output)
        self.assertFalse(self.output.exists())
        args = [sys.executable,'-B','scripts/combine.py','--manifest',str(self.manifest),'--out',str(self.output)]
        run = subprocess.run(args,cwd=ROOT, capture_output=True)
        self.assertNotEqual(run.returncode,0)
        for value in (self.spec['localId'], 'Patient/Example', str(self.folder)):
            self.assertNotIn(value.encode(),run.stdout + run.stderr)
        self.assertEqual(subprocess.run(args + ['--confirm-same-person'],cwd=ROOT,capture_output=True).returncode,0)
        if os.name != 'nt':
            self.assertEqual(self.output.stat().st_mode & 0o077,0)
        with self.assertRaises(FileExistsError):
            self.invoke()

    def test_reject_mismatches(self):
        for field, bad in [('verified',False),('patient','Patient/Other'), ('issuer','Beta'),
                           ('file','../Alpha.json'), ('file','Beta.json'),('file','data/Alpha.json'),
                           ('file','https://example.invalid/package.json')]:
            spec = deepcopy(self.spec)
            spec['sources'][0][field] = bad
            self.manifest.write_text(json.dumps(spec),encoding='utf8')
            with self.assertRaises(ValueError):
                self.invoke()
        for field, bad in [('localId','Patient/Example'), ('samePersonVerified','true'),('sources',[])]:
            self.manifest.write_text(json.dumps({**self.spec,field:bad}),encoding='utf8')
            with self.assertRaises(ValueError):
                self.invoke()
        self.write()
        for mutate in [
            lambda p:p.update(patient='Patient/Different'),
            lambda p:p['results'][0]['row'].update(patient='Patient/Different'),
            lambda p:p.update(issuer='beta'),lambda p:p.update(origins={}),
            lambda p:p['results'][0]['meta'].update(visitId='orphan'),
            lambda p:p['notes'][2]['review'].update(evidenceId='orphan'),
            lambda p:p['notes'].append(p['notes'][0]),
            lambda p:p['results'].append(p['results'][0])
        ]:
            candidate = deepcopy(self.a)
            mutate(candidate)
            (self.folder / 'Alpha.json').write_text(json.dumps(candidate),encoding='utf8')
            with self.assertRaises(ValueError):
                self.invoke()
        self.assertFalse(self.output.exists())

    def test_reject_practice_issuers_even_with_ordinary_alias(self):
        for issuer in ('fiction-gut', 'fiction-move-v2', 'FICTION-HEART-V2/'):
            self.spec['sources'][0]['issuer'] = self.a['issuer'] = issuer
            self.write()
            with self.assertRaises(ValueError):
                self.invoke()
            self.assertFalse(self.output.exists())

    def test_paths_and_duplicate_keys(self):
        original = self.folder / 'Alpha.json'
        original.write_text('{"a":"1","a":"2"}',encoding='utf8')
        with self.assertRaises(ValueError):
            self.invoke()
        self.write()
        with self.assertRaises(ValueError):
            combine.combine(self.manifest,self.folder.parent / 'out.json',confirm=True)
        with self.assertRaises(ValueError):
            combine.combine(ROOT / 'private.json',self.output,confirm=True)
        if os.name != 'nt':
            backup = self.folder / 'copy.json'
            original.rename(backup)
            original.symlink_to(backup)
            with self.assertRaises(ValueError):
                self.invoke()
            original.unlink()
            os.link(backup, original)
            with self.assertRaises(ValueError):
                self.invoke()

    def test_shared_subject_reference_requires_distinct_verified_issuers(self):
        self.spec['sources'][1]['patient'] = self.b['patient'] = self.a['patient']
        self.b['results'][0]['row']['patient'] = self.a['patient']
        self.write()
        initial = self.invoke()
        self.assertEqual(len(initial['origins']['sources']), 2)
        self.assertNotEqual(initial['results'][0]['meta']['id'], initial['results'][1]['meta']['id'])
        self.spec['sources'][1]['issuer'] = self.b['issuer'] = 'ALPHA/'
        self.write()
        self.output = self.folder / 'repeated.json'
        with self.assertRaises(ValueError):
            self.invoke()

    def test_roundtrip(self):
        initial = self.invoke()
        self.assertEqual(len(initial['warnings']),3)
        self.assertEqual(initial['patient'],'Local/private-demo')
        self.assertNotEqual(initial['results'][0]['meta']['id'],initial['results'][1]['meta']['id'])
        self.assertNotEqual(initial['notes'][0]['id'],initial['notes'][3]['id'])
        self.assertNotEqual(initial['encounters'][0]['episodeId'],initial['encounters'][1]['episodeId'])
        self.assertEqual(initial['notes'][2]['review']['evidenceId'],initial['notes'][1]['id'])
        self.assertEqual(initial['results'][1]['meta']['visitId'],initial['notes'][3]['id'])
        self.assertEqual(json.loads((self.folder / 'Alpha.json').read_text()),self.a)
        self.spec['sources'].reverse()
        self.output = self.folder / 'reordered.json'
        self.write()
        self.assertEqual(initial,self.invoke())
        self.a['results'][0]['row'].update(time='08:20',value='5',status='corrected')
        self.output = self.folder / 'update.json'
        self.write()
        change = self.invoke()
        code = r"""
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=['import','catalog','ledger','dimensions','vault'].map(p=>fs.readFileSync('src/'+p+'.js','utf8')).join('\n;\n');
const {Ledger,Vault}=vm.runInNewContext(src+'\n;({Ledger,Vault})',
  {crypto:require('node:crypto').webcrypto,TextEncoder,TextDecoder,atob,btoa});
const [one,two] = JSON.parse(fs.readFileSync(0,'utf8')).map(s=>Ledger.parse(JSON.stringify(s)));
(async () => {
  assert.throws(()=>Ledger.apply({patient:one.patient,rows:[],notes:[],history:[]},one));
  const current=Ledger.apply({rows:[],notes:[],history:[]},one);
  const [a,b]=current.rows;
  assert.notEqual(Ledger.series(current,a),Ledger.series(current,b));
  assert.equal(Ledger.meta(current,a).issuer,'Alpha');
  assert.equal(Ledger.meta(current,b).subject,'Patient/Other');
  assert.equal(Ledger.origin(current,current.notes[3].id).originalId,'v1');
  assert.equal(Ledger.origin(current,current.ledger.encounters[0].episodeId).originalId,'ep1');
  assert.equal(Ledger.meta(current,b).originalId,'shared-local-id');
  assert.equal(Ledger.apply(current,one),current);
  assert.throws(()=>Ledger.apply(current,two));
  const changed=Ledger.apply(current,two,['replace']);
  const pass=require('node:crypto').randomUUID();
  const opened=await Vault.open(await Vault.seal(changed,pass),pass);
  assert.equal(opened.rows.length,2);
  assert.equal(opened.history.length,1);
  assert.equal(Ledger.meta(opened,opened.history[0]).issuer,'Alpha');
  assert.equal(Ledger.apply(opened,two),opened);
  assert.equal(Ledger.apply(opened,one),opened);
  assert.equal(opened.links.length,2);
  assert.ok(!Vault.report(opened.rows,[],false).includes('Patient/Other'));
  for(const edit of [
      p=>delete p.origins,
      p=>p.origins.sources[0].patient='Patient/Unrelated',
      p=>p.origins.entries[0].originalId='rewritten',
      p=>p.origins.entries.pop(),
      p=>p.notes[2].review.evidenceId=p.notes[4].id,
      p=>p.results[0].meta.visitId=p.notes[3].id,
      p=>p.issuer='another-system']) {
    const test=structuredClone(two);
    edit(test);
    assert.throws(()=>Ledger.preview(opened,test));
  }
})().catch(()=>{process.exitCode=1;});
"""
        result = subprocess.run(['node','-e',code],input=json.dumps([initial,change]).encode(),
                                capture_output=True,cwd=ROOT)
        self.assertEqual(result.returncode,0,'Synthetic combined encrypted roundtrip failed.')


if __name__ == '__main__':
    unittest.main()
