# SPDX-License-Identifier: 0BSD
"""Check the public Crohn’s training data exactly as prepared for the viewer."""
from collections import defaultdict
from pathlib import Path
from statistics import mean, stdev
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import gut_case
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

    def test_one_unresolved_result_and_one_amendment(self):
        self.assertEqual(len(self.prior['results']), 2652)
        self.assertEqual(len(self.latest['results']), 2652)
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
        self.assertIn('Unresolved', old['note'])
        self.assertIn('11.3 g/dL', old['note'])
        self.assertEqual((new['value'], new['flag'], new['status']), ('10.3', 'L', 'corrected'))
        self.assertEqual((new['date'], new['time'], new['test']), ('2023-07-10', '08:16', 'Hemoglobin'))
        # The later 11.3 is an independent draw, never a second version of this one.
        for package in (self.prior, self.latest):
            self.assertEqual([r['row']['value'] for r in package['results']
                              if r['row']['date'] == '2024-01-10' and r['row']['test'] == 'Hemoglobin'],
                             ['11.3'])

    def test_amended_red_cell_indices(self):
        draw = {r['row']['test']: float(r['row']['value']) for r in self.latest['results']
                if r['row']['date'] == '2023-07-10' and r['row']['time'] == '08:16'
                and r['row']['panel'] == 'Complete blood count'}
        hb = draw['Hemoglobin']
        self.assertEqual(draw['Mean corpuscular hemoglobin'], round(10 * hb / draw['Red blood cells'], 1))
        self.assertEqual(draw['Mean corpuscular hemoglobin concentration'], round(100 * hb / draw['Hematocrit'], 1))

    def test_chemistry_and_red_cell_patterns(self):
        # Pin the reported checks for this particular story, not clinical thresholds.
        for tests, sizes, expected in [
            (('Creatinine', 'Alkaline phosphatase'), [61, 30, 31], [-.289, .607, -.504]),
            (('Mean corpuscular volume', 'Red cell distribution width'), [67, 36, 31], [-.895, -.895, -.889]),
        ]:
            pairs = clinic_pairs(self.latest, *tests)
            bands = [pairs, [p for p in pairs if p[0] < '2022-04-08'],
                     [p for p in pairs if p[0] >= '2022-04-08']]
            self.assertEqual([len(b) for b in bands], sizes)
            self.assertEqual([round(correlation(b), 3) for b in bands], expected)
        for value in {mcv for _, mcv, _ in pairs}:
            widths = [rdw for _, mcv, rdw in pairs if mcv == value]
            if len(widths) > 2:
                self.assertGreater(len(set(widths)), 1)
        self.assertEqual(len({rdw for _, _, rdw in pairs}), 39)

    def test_hospital_chemistry_preserved(self):
        self.assertEqual(sorted((r['date'], r['time'], r['value']) for item in self.latest['results']
                                for r in [item['row']] if r['test'] == 'Creatinine' and r['source'] == 'Hospital lab'),
                         [('2023-05-15', '12:16:00-07:00', '0.89'), ('2023-05-15', '19:42:00-07:00', '0.75'),
                          ('2023-05-16', '06:28:00-07:00', '0.66')])

    def test_refuse_other_case(self):
        with self.assertRaises(ValueError):
            gut_case.transform(dict(issuer='fiction-move', patient='Patient/Fiction-move'), False)


if __name__ == '__main__':
    unittest.main()
