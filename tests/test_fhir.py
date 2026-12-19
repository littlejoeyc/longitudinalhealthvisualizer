# SPDX-License-Identifier: 0BSD
"""Independently invented records for the offline FHIR reader."""
from copy import deepcopy
import json
from pathlib import Path
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import fhir

OWNER = {'reference': 'Patient/Fiction'}
BASE = 'https://example.invalid/fhir'
CATEGORY = 'http://terminology.hl7.org/CodeSystem/observation-category'


def read(value, issuer=BASE):
    raw = value if isinstance(value, bytes) else json.dumps(value).encode()
    return fhir.parse(raw, issuer=issuer, document='Example')


def bundle(*resources):
    return {'resourceType': 'Bundle', 'type': 'collection',
            'entry': [{'resource': source} for source in resources]}


def sample(**details):
    obs = dict(resourceType='Observation', id='report', subject=OWNER, status='final',
               code={'text': 'Fictional measurement'}, effectiveDateTime='2023-09-14',
               performer=[{'display': 'Invented lab'}],
               category=[{'coding': [{'system': CATEGORY, 'code': 'laboratory'}]}],
               valueQuantity={'unit': 'mg/L', 'value': 7.25})
    obs.update(details)
    return obs


def panel():
    record = sample(code={'text': 'Fictional panel'}, encounter={'reference': 'Encounter/first'},
                    meta={'versionId': 'v1'}, specimen={'reference': 'Specimen/spec'},
                    method={'text': 'Method Z'}, issued='2023-09-16T02:36:47Z',
                    effectiveDateTime='2023-09-14T15:36:00.123-07:00')
    record.pop('valueQuantity')
    record['component'] = [
        {'code': {'coding': [{'system': 'urn:example', 'code': 'ax', 'display': 'Example A'}]},
         'valueQuantity': {'unit': 'mg per liter', 'value': 2.3, 'comparator': '<',
                           'system': 'http://unitsofmeasure.org', 'code': 'mg/L'},
         'referenceRange': [{'high': {'value': 9.6, 'unit': 'mg per liter'}}],
         'interpretation': [{'text': 'L'}]},
        {'code': {'text': 'Example B'}, 'valueCodeableConcept': {'text': 'Clear'}},
        {'code': {'text': 'Example C'}, 'dataAbsentReason': {'text': 'No measurement'}}]
    return record


def clinical(kind, key, **kwargs):
    return dict(resourceType=kind, id=key, subject=OWNER, **kwargs)


def fiction():
    visit = {'reference': 'Encounter/first'}
    return bundle(panel(),
                  clinical('Specimen', 'spec', type={'text': 'Serum'}, accessionIdentifier={'value': 'acc'}),
                  clinical('Encounter', 'first', status='finished', type=[{'text': 'Procedure'}],
                           period={'start': '2023-09-14T09:00:00Z', 'end': '2023-09-15'},
                           episodeOfCare=[{'reference': 'EpisodeOfCare/one'}]),
                  clinical('DiagnosticReport', 'summary', status='final', code={'text': 'Test report'},
                           encounter=visit, issued='2023-09-17T06:00:00Z',
                           result=[{'reference': 'Observation/report'}], conclusion='Fictional note.'),
                  clinical('MedicationRequest', 'request', status='active', intent='order',
                           authoredOn='2023-09-15', medicationCodeableConcept={'text': 'Med A'},
                           encounter=visit),
                  clinical('MedicationAdministration', 'given', status='completed',
                           medicationCodeableConcept={'text': 'Med A'}, context=visit,
                           effectiveDateTime='2023-09-15T06:12:00Z'),
                  clinical('DocumentReference', 'desc', status='current',
                           description='Fictional text', content=[{'attachment': {'data': 'Do not read'}}]))


class Fhir(unittest.TestCase):
    def test_panel(self):
        pkg = read(fiction())
        self.assertEqual(pkg['patient'], 'Patient/Fiction')
        first, second, third = pkg['results']
        a, m = first['row'], first['meta']
        self.assertEqual((a['value'], a['high'], a['flag'], a['panel']),
                         ('<2.3', '9.6', 'L', 'Fictional panel'))
        self.assertEqual((a['unit'], m['unitCode']), ('mg per liter', 'mg/L'))
        self.assertEqual((a['code'], m['system']), ('urn:example|ax', 'urn:example'))
        self.assertEqual((a['specimen'], m['accession']), ('Serum', 'acc'))
        self.assertEqual((m['revision'], m['method'], m['lab']), ('v1', 'Method Z', True))
        self.assertEqual(a['time'], '15:36:00.123-07:00')
        self.assertEqual(m['issued'], '2023-09-16T02:36:47Z')
        self.assertEqual(second['meta']['qualitative'], 'Clear')
        self.assertIn('Clear', second['row']['note'])
        self.assertEqual(third['meta']['qualitative'], '')
        self.assertIn('No measurement', third['row']['note'])
        self.assertEqual([r['row']['status'] for r in (second, third)], ['missing', 'missing'])
        self.assertEqual(pkg['encounters'][0]['kind'], 'Procedure')
        self.assertTrue(pkg['encounters'][0]['episodeId'])
        self.assertEqual(pkg['encounters'][0]['id'], m['visitId'])
        self.assertEqual(len(pkg['notes']), 5)
        self.assertEqual(pkg['notes'][0]['through'], '2023-09-15')
        self.assertEqual(pkg['notes'][0]['encounterKind'], 'Other')
        self.assertEqual(pkg['notes'][1]['visitId'], m['visitId'])
        self.assertEqual(pkg['notes'][1]['date'], '')
        self.assertEqual([n['kind'] for n in pkg['notes'][2:4]], ['Order', 'Medication'])
        self.assertNotIn('Do not read', json.dumps(pkg))

    def test_source_correction_and_ledger(self):
        before, after = fiction(), fiction()
        current = after['entry'][0]['resource']
        current.update(meta={'versionId': 'v2'}, status='corrected', effectiveDateTime='2023-09-14')
        current['component'][0]['valueQuantity']['value'] = 2.4
        current['component'].reverse()
        a, b = read(before), read(after)
        self.assertEqual(a['results'][0]['meta']['id'], b['results'][2]['meta']['id'])
        self.assertEqual(b['results'][2]['row']['time'], '')
        # Consume the actual adapter output in the same validation path as the offline viewer.
        check = r"""
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const js = ['import', 'vault', 'ledger'].map(x => fs.readFileSync('src/'+x+'.js', 'utf8')).join('\n');
const L = vm.runInNewContext(js+'\n;Ledger');
const [a,b] = L.parse(fs.readFileSync(0,'utf8'));
const r = L.apply({rows:[], history:[], notes:[]}, a);
assert.equal(r.links.length, 3);
assert.equal(L.preview(r,a).entries.every(e => e.kind === 'duplicate'), true);
const next = L.apply(r,b,['replace','replace','replace']);
assert.equal(next.history.length, 3);
assert.equal(next.rows.length, 3);
assert.equal(next.notes.length, 5);
assert.equal(L.preview(next,a).entries.filter(e => e.kind === 'stale').length,3);
"""
        subprocess.run(['node', '-e', check], cwd=ROOT, input=json.dumps([a, b]).encode(), check=True)

    def test_number_preservation(self):
        raw = json.dumps(sample()).replace('7.25', '7.2500').encode()
        self.assertEqual(read(raw)['results'][0]['row']['value'], '7.2500')

    def test_absent_and_pending(self):
        sample1 = sample(encounter={'reference': 'Encounter/unavailable'})
        sample2 = sample(id='second', status='preliminary')
        pkg = read(bundle(sample1, sample2))
        self.assertEqual(len(pkg['results']), 1)
        self.assertFalse(pkg['results'][0]['meta']['visitId'])
        self.assertEqual(len(pkg['warnings']), 2)

    def test_rest_reference_boundary(self):
        doc = bundle(sample(subject={'reference': BASE + '/Patient/Fiction'}))
        doc['entry'][0]['fullUrl'] = BASE + '/Observation/report'
        self.assertEqual(read(doc)['patient'], 'Patient/Fiction')
        with self.assertRaises(ValueError):
            read(doc, issuer='Wrong')
        doc['entry'][0]['fullUrl'] = BASE + '/Observation/wrong'
        with self.assertRaises(ValueError):
            read(doc)

    def test_explicit_uuid_and_episode_boundaries(self):
        target = 'urn:uuid:eddb511d-d02b-4f87-9416-15e78b609ed1'
        visit = clinical('Encounter', 'urgent', status='finished',
                         period={'start': '2025-04-16T11:00:00-03:00', 'end': '2025-04-16T14:30:00Z'})
        visit['class'] = {'system': 'http://terminology.hl7.org/CodeSystem/v3-ActCode', 'code': 'EMER'}
        doc = bundle(sample(encounter={'reference': target}), visit)
        doc['entry'][1]['fullUrl'] = target
        pkg = read(doc)
        self.assertEqual(pkg['notes'][0]['encounterKind'], 'Emergency')
        self.assertEqual(pkg['results'][0]['meta']['visitId'], pkg['notes'][0]['id'])
        visit['period']['end'] = '2025-04-16T13:45:00Z'
        with self.assertRaises(ValueError):
            read(doc)

    def test_intent_and_statement_stay_distinct(self):
        code = {'text': 'Example drug'}
        proposal = clinical('MedicationRequest', 'r', medicationCodeableConcept=code,
                            intent='proposal', status='draft', authoredOn='2024-01-01')
        statement = clinical('MedicationStatement', 's', medicationCodeableConcept=code,
                             status='not-taken', effectivePeriod={'start': '2024-01-02'})
        pkg = read(bundle(proposal, statement))
        self.assertNotEqual(pkg['notes'][0]['kind'], 'Order')
        self.assertIn('proposal', pkg['notes'][0]['text'])
        self.assertEqual(pkg['notes'][1]['status'], 'not-taken')
        self.assertIn('MedicationStatement · not-taken', pkg['notes'][1]['text'])
        self.assertTrue(all('review' not in n for n in pkg['notes']))

    def test_printed_status_and_erroneous_condition(self):
        med = {'text': 'Example drug'}
        cancelled = clinical('MedicationRequest', 'r', medicationCodeableConcept=med,
                             intent='order', status='cancelled', authoredOn='2024-01-01')
        skipped = clinical('MedicationAdministration', 's', medicationCodeableConcept=med,
                           status='not-done', effectiveDateTime='2024-01-02')
        preliminary = clinical('DiagnosticReport', 'p', status='preliminary', code={'text': 'Report'})
        erroneous = clinical('Condition', 'c', code={'text': 'Fictional condition'},
                             verificationStatus={'coding': [{'code': 'entered-in-error'}]})
        pkg = read(bundle(cancelled, skipped, preliminary, erroneous))
        self.assertEqual(len(pkg['notes']), 3)
        self.assertTrue(any('withdrawals' in w for w in pkg['warnings']))
        for entry in pkg['notes']:
            self.assertIn(entry['status'], entry['text'])
        # Use the same deliberately narrow projection as the visit brief.
        check = r"""
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const js = ['import', 'vault', 'ledger'].map(x => fs.readFileSync('src/'+x+'.js', 'utf8')).join('\n');
const V = vm.runInNewContext(js+'\n;Vault');
const notes = JSON.parse(fs.readFileSync(0,'utf8')).map(({date, kind, text})=>({date, kind, text}));
const output = V.report([],notes,false);
for(const status of ['cancelled','not-done','preliminary']) assert(output.includes(status));
assert(!output.includes('Fictional condition'));
"""
        subprocess.run(['node', '-e', check], cwd=ROOT, input=json.dumps(pkg['notes']).encode(), check=True)

    def test_distinct_identifiers_with_the_same_label(self):
        def measurement(key):
            method = {'coding': [{'system': 'urn:m', 'code': key, 'display': 'Technique'}]}
            specimen = {'coding': [{'system': 'urn:s', 'code': key, 'display': 'Sample'}]}
            row = sample(method=method, specimen={'reference': 'Specimen/instance'},
                         performer=[{'display': 'Lab', 'reference': 'Organization/' + key}])
            pkg = read(bundle(row, clinical('Specimen', 'instance', type=specimen)))
            return pkg['results'][0]
        one, two = measurement('one'), measurement('two')
        self.assertNotEqual(one['row']['source'], two['row']['source'])
        self.assertNotEqual(one['meta']['method'], two['meta']['method'])
        self.assertNotEqual(one['row']['specimen'], two['row']['specimen'])
        self.assertNotIn('instance', one['row']['specimen'])
        self.assertIn('urn:m|one', one['meta']['method'])

    def test_unmapped_and_conditional_intervals(self):
        interval = {'low': {'unit': 'mg/L', 'value': 1}, 'text': 'Conditional interval'}
        doc = bundle(sample(referenceRange=[interval]), {'resourceType': 'Device', 'id': 'extra'})
        doc.update(type='searchset', link=[{'relation': 'next', 'url': 'https://example.invalid/ignored'}])
        pkg = read(doc)
        self.assertEqual(pkg['results'][0]['row']['low'], '')
        self.assertEqual(len(pkg['warnings']), 3)

    def test_fail_closed(self):
        duplicate = panel()
        duplicate['component'].append(deepcopy(duplicate['component'][1]))
        for bad in [bundle(sample(), sample(id='next', subject={'reference': 'Patient/Mismatch'})),
                    bundle(sample(), {'resourceType': 'Patient', 'id': 'Other'}),
                    bundle(sample(), sample()), duplicate,
                    sample(subject={'reference': 'Patient/..'}),
                    sample(subject={'reference': 'https://elsewhere.invalid/Patient/Fiction'}),
                    sample(valueString='also a number'), sample(id=None), sample(modifierExtension=[{}]),
                    sample(valueQuantity={'value': 0.123456789012345, 'unit': 'u'}),
                    sample(effectiveDateTime='2025-02-29'), sample(effectiveDateTime='2023-09-14T10:00:00'),
                    sample(referenceRange=[{'low': {'value': 1, 'unit': 'different'}}]),
                    sample(status='preliminary'), b'{"k":0,"k":1}', b'{"x":NaN}', b'{}', b'\xff']:
            with self.assertRaises(ValueError) as caught:
                read(bad)
            self.assertNotIn('Mismatch', str(caught.exception))


if __name__ == '__main__':
    unittest.main()
