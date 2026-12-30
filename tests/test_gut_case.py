# SPDX-License-Identifier: 0BSD
"""Check the public Crohn’s training data exactly as prepared for the viewer."""
from collections import defaultdict
from copy import deepcopy
from pathlib import Path
from statistics import mean, stdev
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import gut_case
import review_dates
from prepare import fixture


def clinic_pairs(package, first, second):
    draws = defaultdict(dict)
    for item in package['results']:
        r = item['row']
        if r['source'] == 'Clinic lab' and r['test'] in (first, second):
            key = (r['date'], r['time'], r['panel'], r['specimen'], item['meta']['visitId'])
            if r['test'] in draws[key]:
                raise AssertionError('Ambiguous component in clinic draw')
            draws[key][r['test']] = float(r['value'])
    return sorted((key[0], values[first], values[second]) for key, values in draws.items())


def correlation(pairs):
    # Pearson r, including on Python 3.9 without statistics.correlation.
    _, x, y = zip(*pairs)
    mx, my = mean(x), mean(y)
    cov = sum((a - mx) * (b - my) for a, b in zip(x, y)) / (len(x) - 1)
    return cov / (stdev(x) * stdev(y))


@unittest.skipUnless((ROOT / 'gallery').is_dir(), 'requires fictional gallery inputs')
class GutCaseTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.prior = fixture('gut', before=True)
        cls.latest = fixture('gut')

    def test_reject_altered_practice_inputs_before_embedding(self):
        for key in ('gut', 'heart', 'move'):
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, 'differs from the case generator'):
                fixture(key, expected={key+'-encounters.csv':'0'*64})

    def test_one_unresolved_result_and_one_amendment(self):
        self.assertEqual(len(self.prior['results']), 3080)
        self.assertEqual(len(self.latest['results']), 3080)
        self.assertEqual(self.prior['notes'], self.latest['notes'])
        self.assertEqual(self.prior['encounters'], self.latest['encounters'])
        self.assertTrue(any('outdated hemoglobin' in w for w in self.prior['warnings']))
        self.assertFalse(any('outdated hemoglobin' in w for w in self.latest['warnings']))
        (prior, latest), = ((a, b) for a, b in zip(self.prior['results'], self.latest['results']) if a != b)
        self.assertEqual(prior['meta']['id'], latest['meta']['id'])
        self.assertEqual(prior['meta']['visitId'], latest['meta']['visitId'])
        self.assertEqual((prior['meta']['revision'], latest['meta']['revision']), ('1', '2'))
        old, new = prior['row'], latest['row']
        for field in ('date', 'time', 'source', 'test', 'unit', 'panel', 'specimen', 'code'):
            self.assertEqual(old[field], new[field])
        self.assertEqual((old['value'], old['flag'], old['status']), ('', '', 'missing'))
        self.assertIn('unresolved', old['note'].lower())
        self.assertIn('12.7 g/dL', old['note'])
        self.assertEqual((new['value'], new['flag'], new['status']), ('11.7', 'L', 'corrected'))
        self.assertEqual((new['date'], new['time'], new['test']), ('2022-09-21', '15:24', 'Hemoglobin'))
        self.assertEqual((new['low'], new['high']), ('12', '16'))
        # The later 12.7 is an independent draw, never a second version of this one.
        for package in (self.prior, self.latest):
            later, = (r for r in package['results'] if r['row']['date'] == '2022-11-16'
                      and r['row']['test'] == 'Hemoglobin')
            self.assertEqual((later['row']['value'], later['row']['time']), ('12.7', '09:17'))
            self.assertNotEqual(later['meta']['id'], latest['meta']['id'])

    def test_amended_red_cell_indices(self):
        draw = {r['row']['test']: float(r['row']['value']) for r in self.latest['results']
                if r['row']['date'] == '2022-09-21' and r['row']['time'] == '15:24'
                and r['row']['panel'] == 'Complete blood count'}
        hb = draw['Hemoglobin']
        self.assertEqual(draw['Mean corpuscular hemoglobin'], round(10 * hb / draw['Red blood cells'], 1))
        self.assertEqual(draw['Mean corpuscular hemoglobin concentration'], round(100 * hb / draw['Hematocrit'], 1))

    def test_chemistry_and_red_cell_patterns(self):
        # These correlations describe only the authored example.
        for tests, sizes, expected in [
            (('Creatinine', 'Alkaline phosphatase'), [74, 46, 28], [-.905, -.825, -.013]),
            (('Mean corpuscular volume', 'Red cell distribution width'), [74, 46, 28], [-.757, -.818, -.847]),
        ]:
            pairs = clinic_pairs(self.latest, *tests)
            bands = [pairs, [p for p in pairs if p[0] < '2022-09-21'],
                     [p for p in pairs if p[0] >= '2022-09-21']]
            self.assertEqual([len(b) for b in bands], sizes)
            self.assertEqual([round(correlation(b), 3) for b in bands], expected)
        for value in {mcv for _, mcv, _ in pairs}:
            widths = [rdw for _, mcv, rdw in pairs if mcv == value]
            if len(widths) > 2:
                self.assertGreater(len(set(widths)), 1)
        self.assertEqual(len({rdw for _, _, rdw in pairs}), 27)

    def test_hospital_chemistry_preserved(self):
        self.assertEqual(sorted((r['date'], r['time'], r['value']) for item in self.latest['results']
                                for r in [item['row']] if r['test'] == 'Creatinine' and r['source'] == 'Hospital lab'),
                         [('2025-04-14', '10:36:00-06:00', '1.03'), ('2025-04-14', '13:42:00-06:00', '0.94'),
                          ('2025-04-14', '21:08:00-06:00', '0.83'), ('2025-04-15', '07:13:00-06:00', '0.79'),
                          ('2025-04-16', '07:54:00-06:00', '0.72')])

    def test_refuse_other_case(self):
        for label in ('move', 'move-v2', 'gut'):
            with self.assertRaises(ValueError):
                gut_case.transform(dict(issuer='fiction-' + label, patient='Patient/Fiction-' + label,
                                        practice=True), False)

    def test_review_validation_does_not_repair_broken_links(self):
        review = next(n for n in self.latest['notes'] if 'review' in n)
        source = next(n for n in self.latest['notes'] if n['id'] == review['review']['evidenceId'])
        visit = next(v for v in self.latest['encounters'] if v['id'] == source['visitId'])
        sample = {k: self.latest[k] for k in ('practice', 'issuer', 'patient')}
        sample.update(notes=[source, review], encounters=[visit])
        original = deepcopy(sample)
        review_dates.validate(sample)
        self.assertEqual(sample, original)
        for change in (
            lambda d: d.update(practice=False),
            lambda d: d.update(patient='Patient/Fiction-gut'),
            lambda d: d['notes'].append(source),
            lambda d: d['encounters'].append(visit),
            lambda d: d['notes'][0].update(visitId='absent'),
            lambda d: d['notes'][0].update(revision='changed'),
            lambda d: d['notes'][1].update(revision='changed'),
            lambda d: d['notes'][1].update(date='2000-01-01'),
            lambda d: d['notes'][1]['review'].update(evidenceId=review['id']),
            lambda d: d['notes'][1]['review'].update(evidenceId='absent'),
        ):
            invalid = deepcopy(sample)
            change(invalid)
            snapshot = deepcopy(invalid)
            with self.assertRaises(ValueError):
                review_dates.validate(invalid)
            self.assertEqual(invalid, snapshot)


if __name__ == '__main__':
    unittest.main()
