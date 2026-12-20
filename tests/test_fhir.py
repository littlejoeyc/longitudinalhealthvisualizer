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


def episode(**changes):
    record = dict(resourceType='EpisodeOfCare', id='one', patient=OWNER, status='finished',
                  type=[{'text': 'Example course'}],
                  managingOrganization={'reference': 'Organization/center'},
                  period={'start': '2023-09-12T14:30:20-04:00', 'end': '2023-09-15'})
    record.update(changes)
    return record


def medications():
    concept = {'text': 'Example medicine', 'coding': [{'system': 'urn:example', 'code': 'Ex'}]}
    quantity = {'value': 2.5, 'unit': 'milligrams', 'code': 'mg', 'system': 'http://unitsofmeasure.org'}
    route = {'text': 'Example route', 'coding': [{'system': 'urn:route', 'code': 'X'}]}
    instruction = dict(text='Example directions', route=route, asNeededBoolean=False,
                       patientInstruction='Example instruction', additionalInstruction=[{'text': 'More text'}],
                       timing={'code': {'text': 'Example schedule'}, 'event': ['2023-09-14'],
                               'repeat': {'frequency': 2, 'period': 1, 'periodUnit': 'd', 'dayOfWeek': ['mon'],
                                          'timeOfDay': ['08:00:00'], 'boundsPeriod': {'start': '2023-09-13'}}},
                       doseAndRate=[{'type': {'text': 'Example amount'}, 'doseQuantity': quantity}])
    request = clinical('MedicationRequest', 'a', medicationCodeableConcept=concept, status='cancelled',
                       statusReason={'text': 'Superseded'}, intent='order', authoredOn='2023-09-12',
                       dosageInstruction=[instruction, {'asNeededCodeableConcept': {'text': 'Example condition'},
                                                       'doseAndRate': [{'doseRange': {'low': quantity}}]}])
    administration = clinical('MedicationAdministration', 'b', medicationCodeableConcept=concept,
                              status='completed', effectiveDateTime='2023-09-13T08:00:00Z',
                              dosage={'text': 'Example administration', 'dose': quantity, 'route': route,
                                      'rateRatio': {'numerator': quantity, 'denominator': {'value': 1, 'unit': 'h'}}})
    statement = clinical('MedicationStatement', 'c', medicationCodeableConcept=concept, status='not-taken',
                         statusReason=[{'text': 'Reported during review'}], informationSource=OWNER,
                         dateAsserted='2023-09-15', effectivePeriod={'start': '2023-09-12', 'end': '2023-09-14'},
                         context={'reference': 'EpisodeOfCare/one'}, dosage=[instruction],
                         note=[{'text': 'Example statement about use.'}])
    return bundle(request, administration, statement)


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
    def test_specimen_collection_site(self):
        observation = sample(specimen={'reference':'Specimen/one'})
        specimen = clinical('Specimen','one',type={'text':'Fluid'},collection={})
        def meta():
            return read(bundle(observation,specimen))['results'][0]['meta']
        self.assertNotIn('bodySite',meta())
        for site in ('Left knee','Right knee'):
            specimen['collection']['bodySite'] = {'text':site}
            self.assertEqual(meta()['bodySite'],'Specimen collection · '+site)
        observation['bodySite'] = {'text':'Right knee'}
        self.assertEqual(meta()['bodySite'],'Observation and specimen collection · Right knee')
        observation['bodySite'] = {'text':'Left knee'}
        with self.assertRaisesRegex(ValueError,'sites differ'):
            meta()

    def test_site_flag_and_distinct_collection(self):
        system = 'http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation'
        record = sample(bodySite={'coding':[{'system':'urn:local','code':'L','display':'Left'}]},
                        interpretation=[{'coding':[{'system':system,'code':'L','display':'Below interval'}]}],
                        specimen={'reference':'Specimen/s'})
        specimen = dict(resourceType='Specimen', id='s', subject=OWNER, type={'text':'Sample'},
                        collection={'collectedDateTime':'2023-09-13'})
        data = read(bundle(record, specimen))
        result = data['results'][0]
        self.assertEqual(result['row']['flag'], 'Below interval')
        self.assertEqual(result['meta']['interpretation'], system + '|L')
        self.assertEqual(result['meta']['bodySite'], 'Left [urn:local|L]')
        self.assertEqual(result['meta']['collected'], '2023-09-13')
        self.assertEqual(result['meta']['effective'], result['row']['date'])
        self.assertTrue(any('timestamps differ' in w for w in data['warnings']))
        specimen['collection']['collectedPeriod'] = {'start':'2023-09-13'}
        with self.assertRaises(ValueError):
            read(bundle(record, specimen))
        del specimen['collection']['collectedDateTime']
        data = read(bundle(record, specimen))
        self.assertNotIn('collected', data['results'][0]['meta'])
        self.assertTrue(any('collection period' in w for w in data['warnings']))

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
        for issuer in ['https://host:70000', 'https://.invalid', 'https://host/_history',
                       'https://host/../root', 'http://example.invalid', 'source?private', 'source#secret']:
            with self.assertRaises(ValueError) as caught:
                read(sample(), issuer)
            self.assertNotIn(issuer, str(caught.exception))

    def test_auto_issuer_only_from_shared_full_urls(self):
        doc = bundle(sample(), sample(id='second', subject={'reference': BASE + '/Patient/Fiction'}))
        with self.assertRaises(fhir.IssuerRequired):
            read(doc, issuer=None)
        doc['entry'][1]['fullUrl'] = BASE + '/Observation/second'
        self.assertEqual(read(doc, issuer=None), read(doc))
        doc['entry'][0]['fullUrl'] = BASE + '/Observation/report'
        self.assertEqual(read(doc, issuer=None), read(doc))
        for other in [BASE + '/v2', 'https://example.invalid:70000', 'https://.invalid']:
            doc['entry'][0]['fullUrl'] = other + '/Observation/report'
            with self.assertRaises(ValueError):
                read(doc, issuer=None)
        with self.assertRaises(ValueError):
            read(sample(), issuer='')

    def test_focus_and_panel_members(self):
        self.assertEqual(read(sample(focus=[OWNER])), read(sample()))
        for ref in [{'reference': 'Patient/Other'}, {'reference': 'RelatedPerson/other'},
                    {'reference': 'Specimen/one'}, {'display': 'Not a reference'}]:
            for status in ('final', 'preliminary', 'cancelled', 'entered-in-error'):
                with self.assertRaises(ValueError):
                    read(sample(status=status, focus=[OWNER, ref]))
        pkg = read(bundle(sample(), sample(id='pending', status='preliminary', focus=[OWNER]),
                          sample(id='withdrawn', status='cancelled', focus=[OWNER])))
        self.assertEqual(len(pkg['results']), 1)
        self.assertEqual(pkg['notes'][0]['kind'], 'Withdrawal')
        group = sample(hasMember=[{'reference': 'Observation/member'}])
        group.pop('valueQuantity')
        doc = bundle(group, sample(id='member'))
        pkg = read(doc)
        self.assertEqual(len(pkg['results']), 1)
        self.assertEqual(len(pkg['warnings']), 1)
        group['hasMember'].append({'reference': 'Observation/absent'})
        self.assertIn('A referenced panel member was not included in this file. Check the original report.',
                      read(doc)['warnings'])
        for invalid in ['Patient/Fiction', 'https://elsewhere.invalid/Observation/member', 'not-a-reference']:
            group['hasMember'].append({'reference': invalid})
            with self.assertRaises(ValueError):
                read(doc)
            group['hasMember'].pop()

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

    def test_ambulatory_class_uses_exact_code_and_system(self):
        visit = clinical('Encounter', 'v', status='finished', period={'start': '2023-09-14'},
                         type=[{'text': 'Example visit'}])
        standard = 'http://terminology.hl7.org/CodeSystem/v3-ActCode'
        for fields, expected in [({'code': 'AMB', 'system': standard}, 'Clinic'),
                                 ({'code': 'AMB'}, 'Other'), ({'code': 'amb'}, 'Other'),
                                 ({'code': 'AMB', 'system': 'urn:local'}, 'Other'),
                                 ({'code': 'OTHER', 'system': standard}, 'Other')]:
            visit['class'] = dict(fields, display='Ambulatory care')
            package = read(visit)
            self.assertEqual(package['notes'][0]['encounterKind'], expected)
            self.assertIn('Ambulatory care · finished · Example visit', package['notes'][0]['text'])
            self.assertEqual(package['encounters'][0]['kind'], 'Example visit')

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

    def test_episode_is_source_evidence_and_never_an_extra_visit(self):
        original = fiction()
        original['entry'] += [{'resource': episode()},
                              {'resource': {'resourceType': 'Organization', 'id': 'center', 'name': 'Example Center'}},
                              {'resource': clinical('Encounter', 'another', status='finished',
                                                    period={'start': '2023-09-14'})}]
        pkg = read(original)
        self.assertEqual(len(pkg['encounters']), 2)
        self.assertEqual(pkg['encounters'][1]['episodeId'], '')
        entry = next(n for n in pkg['notes'] if n['source'] == 'EpisodeOfCare/one')
        self.assertEqual(entry['id'], pkg['encounters'][0]['episodeId'])
        self.assertEqual(entry['kind'], 'Clinical note')
        self.assertEqual((entry['topic'], entry['status'], entry['date']),
                         ('Episode of care', 'finished', '2023-09-12'))
        for text in ['EpisodeOfCare · finished', 'Example course', 'Example Center [Organization/center]',
                     'Start 2023-09-12T14:30:20-04:00', 'End 2023-09-15']:
            self.assertIn(text, entry['text'])
        self.assertNotIn('through', entry)
        self.assertNotIn('visitId', entry)
        self.assertFalse(any('unsupported' in w.lower() for w in pkg['warnings']))
        current = read(episode(period={'end': '2023-09-15'}))
        self.assertEqual(current['notes'][0]['date'], '')
        self.assertEqual(current['encounters'], [])
        self.assertEqual(current['notes'][0]['id'], entry['id'])
        self.assertNotEqual(current['notes'][0]['revision'], entry['revision'])

    def test_episode_error_unresolved_and_ambiguous_links(self):
        visit = clinical('Encounter', 'v', status='finished', period={'start': '2023-09-14'},
                         episodeOfCare=[{'reference': 'EpisodeOfCare/one'}])
        partial = read(visit)
        self.assertEqual(partial['encounters'][0]['episodeId'], read(episode())['notes'][0]['id'])
        self.assertTrue(any('episode reference' in w for w in partial['warnings']))
        withdrawn = read(bundle(visit, episode(status='entered-in-error')))
        self.assertEqual(withdrawn['encounters'][0]['episodeId'], '')
        self.assertEqual(len(withdrawn['notes']), 1)
        self.assertTrue(any('withdrawals' in w for w in withdrawn['warnings']))
        incomplete = episode(subject=OWNER)
        del incomplete['patient']
        for invalid in [incomplete, episode(status=''), episode(period={'end': '2024-02-30'}),
                        episode(period={'start': '2024-01-01T10:00:00Z', 'end': '2024-01-01T09:00:00Z'}),
                        bundle(visit, episode(patient={'reference': 'Patient/Elsewhere'})),
                        episode(managingOrganization={'reference': 'Patient/Other'}),
                        dict(visit, episodeOfCare=[{'reference': 'EpisodeOfCare/one'},
                                                   {'reference': 'EpisodeOfCare/two'}])]:
            with self.assertRaises(ValueError):
                read(invalid)

    def test_unsupported_names_and_counts_only(self):
        pkg = read(bundle(sample(), {'resourceType': 'Device', 'id': 'one', 'name': 'Do not import'},
                          {'resourceType': 'Device', 'id': 'two'}, {'resourceType': 'Procedure', 'id': 'three'}))
        self.assertEqual(len(pkg['warnings']), 2)
        self.assertIn('Device · 2 skipped', pkg['warnings'][0])
        self.assertIn('Procedure · 1 skipped', pkg['warnings'][1])
        self.assertNotIn('Do not import', json.dumps(pkg))

    def test_medication_details_stay_with_their_source(self):
        pkg = read(json.dumps(medications()).replace('2.5,', '2.500,').encode())
        request, admin, statement = pkg['notes']
        for note in pkg['notes']:
            self.assertEqual(note['topic'], 'Example medicine')
            self.assertEqual(note['text'].splitlines()[1], 'Example medicine urn:example|Ex')
            self.assertIn('Dose 2.500 milligrams [mg]', note['text'])
            self.assertIn('Route Example route [urn:route|X]', note['text'])
            self.assertNotIn('review', note)
        self.assertEqual(request['kind'], 'Order')
        self.assertEqual(request['date'], '2023-09-12')
        for text in ['MedicationRequest · cancelled', 'Status reason Superseded', 'Authored 2023-09-12',
                     'Instruction 1', 'Directions Example directions', 'Additional instruction More text',
                     'Schedule Example schedule', 'Scheduled event 2023-09-14', 'Schedule start 2023-09-13',
                     'frequency 2 · period 1 · periodUnit d · dayOfWeek mon · timeOfDay 08:00:00',
                     'As needed no', 'Instruction 2', 'As needed Example condition', 'Dose range · low']:
            self.assertIn(text, request['text'])
        self.assertEqual(admin['date'], '2023-09-13')
        self.assertIn('MedicationAdministration · completed', admin['text'])
        self.assertIn('Effective 2023-09-13T08:00:00Z', admin['text'])
        self.assertIn('Rate 2.500 milligrams [mg] / 1 h', admin['text'])
        self.assertNotIn('Schedule', admin['text'])
        self.assertNotIn('visitId', statement)
        self.assertEqual(statement['date'], '2023-09-12')
        for text in ['MedicationStatement · not-taken', 'Effective end 2023-09-14', 'Asserted 2023-09-15',
                     'Information source Patient', 'Episode context EpisodeOfCare/one',
                     'Example statement about use.', 'Status reason Reported during review']:
            self.assertIn(text, statement['text'])

    def test_no_medication_date_or_dose_invented(self):
        resource = clinical('MedicationStatement', 's', status='active', dateAsserted='2023-09-14',
                            medicationCodeableConcept={'text': 'Example medicine'})
        note = read(resource)['notes'][0]
        self.assertEqual(note['date'], '')
        self.assertIn('Asserted 2023-09-14', note['text'])
        self.assertNotIn('Dose', note['text'])
        self.assertNotIn('Schedule', note['text'])
        resource['dosage'] = [{'maxDosePerPeriod': {'numerator': {'value': 12, 'unit': 'u'}}}]
        partial = read(resource)
        self.assertIn('Some dosage fields', partial['notes'][0]['text'])
        self.assertTrue(any('Some dosage fields' in w for w in partial['warnings']))

    def test_unsafe_medication_fields(self):
        request, admin, statement = [e['resource'] for e in medications()['entry']]
        for invalid in [dict(statement, informationSource={'reference': 'Patient/Other'}),
                        dict(statement, effectiveDateTime='2023-09-14'),
                        dict(statement, effectivePeriod={'start': '2023-09-14', 'end': '2023-09-13'}),
                        dict(admin, dosage=[{}]), dict(admin, dosage={'dose': {'value': 1}}),
                        dict(admin, dosage={'dose': {'value': -1, 'unit': 'u'}}),
                        dict(admin, dosage={'rateRatio': {'numerator': {'value': 1, 'unit': 'u'},
                                                         'denominator': {'value': 0, 'unit': 'h'}}}),
                        dict(request, doNotPerform='false'), dict(request, dosageInstruction={}),
                        dict(request, dosageInstruction=[{'asNeededBoolean': True,
                                                          'asNeededCodeableConcept': {'text': 'Other'}}]),
                        dict(request, dosageInstruction=[{'doseAndRate': [{'doseQuantity': {}, 'doseRange': {}}]}]),
                        dict(request, dosageInstruction=[{'timing': {'repeat': {'frequency': 'twice'}}}]),
                        dict(request, dosageInstruction=[{'text': 'x' * 2000}] * 2)]:
            with self.assertRaises(ValueError):
                read(invalid)
        for instruction in [{'sequence': -1}, {'timing': {'repeat': {'period': 1}}},
                            {'timing': {'repeat': {'frequency': 0}}},
                            {'doseAndRate': [{'doseRange': {'low': {'value': 5, 'unit': 'mg'},
                                                           'high': {'value': 1, 'unit': 'mg'}}}]},
                            {'doseAndRate': [{'rateRange': {'low': {'value': 1, 'unit': 'u'},
                                                           'high': {'value': 2, 'unit': 'v'}}}]}]:
            with self.assertRaises(ValueError):
                read(dict(request, dosageInstruction=[instruction]))

    def test_medication_withdrawal_retires_earlier_evidence(self):
        doc = medications()
        before = read(doc)
        for entry in doc['entry']:
            entry['resource'].update(status='entered-in-error', context={'reference': 'Encounter/unavailable'},
                                     note=[{'text': 'Withdrawn directions must stay out.'}])
        after = read(doc)
        self.assertEqual(after['warnings'], [
            'A withdrawn medication record moves to History automatically.'])
        self.assertEqual(len(after['notes']), 3)
        for old, new in zip(before['notes'], after['notes']):
            self.assertNotEqual(old['revision'], new['revision'])
            self.assertEqual(new, dict(id=old['id'], source=old['source'], kind=old['kind'], date='',
                                       status='entered-in-error', revision=new['revision'],
                                       topic='Withdrawn medication record',
                                       text='This medication record was marked in error. '
                                            'Do not use it as evidence of treatment.'))
        check = r"""
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const js = ['import','vault','ledger','treatments'].map(x => fs.readFileSync('src/'+x+'.js','utf8')).join('\n');
const {Ledger:L,Treatments:T} = vm.runInNewContext(js+'\n;({Ledger,Treatments})');
const [a,b] = L.parse(fs.readFileSync(0,'utf8'));
const saved = L.apply({rows:[],history:[],notes:[]}, a);
assert.equal(saved.notes.filter(T.completed).length, 1);
const plan = L.preview(saved,b);
assert(plan.entries.every(e => e.kind === 'conflict'));
assert.throws(() => L.apply(saved,b));
assert.equal(L.apply(saved,b,plan.entries.map(()=>'keep')), saved);
const next = L.apply(saved,b,plan.entries.map(()=>'replace'));
assert.equal(next.ledger.priorNotes.length, 3);
assert.equal(next.ledger.priorNotes.filter(item=>T.completed(item.note)).length, 1);
assert(!next.notes.some(T.completed));
assert(next.notes.every(n=>T.roles(n).length===0));
assert(L.preview(next,b).entries.every(e=>e.kind==='duplicate'));
assert(L.preview(next,a).entries.every(e=>e.kind==='stale'));
"""
        subprocess.run(['node', '-e', check], cwd=ROOT, input=json.dumps([before, after]).encode(), check=True)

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
                    sample(subject={'reference': ' Patient/Fiction'}),
                    sample(subject={'reference': 'Patient/Fiction', 'type': None}),
                    sample(resourceType='Observation '), sample(hasMember={}),
                    sample(effectivePeriod={'start': '2023-09-13'}), sample(effectiveTiming={}),
                    sample(effectiveInstant='2023-09-13T12:00:01Z'),
                    clinical('DiagnosticReport', 'a', status='final', code={'text': 'Example'},
                             effectivePeriod={'end': '2023-01-02'}, effectiveDateTime='2023-01-01'),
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
