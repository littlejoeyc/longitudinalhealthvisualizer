# SPDX-License-Identifier: 0BSD
"""Check the public fixture adapter without patient inputs."""
from pathlib import Path
import sys
import unittest

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
import prepare
import rehearse
import practice


class Rehearsal(unittest.TestCase):
    def test_gut(self):
        current=rehearse.canonical('gut')
        prior=rehearse.canonical('gut',before=True)
        self.assertEqual(current['package'],prepare.fixture('gut'))
        self.assertEqual(prior['package'],prepare.fixture('gut',before=True))
        self.assertEqual(len(current['labels']),3080)
        self.assertEqual(len(current['package']['results']),3080)
        self.assertEqual(len(current['package']['encounters']),201)
        self.assertEqual(sum(a!=b for a,b in zip(prior['package']['results'],current['package']['results'])),1)


    def test_move(self):
        wrapper=rehearse.canonical('move')
        self.assertEqual(wrapper['package'],prepare.fixture('move'))
        stats=rehearse.stats(wrapper)
        self.assertEqual((stats['results'],stats['labels'],stats['unlabeled'],stats['linked']),(2129,1698,431,2109))
        self.assertEqual(stats['numeric'],2127)
        self.assertEqual({x['specimen'] for x in stats['unlabeled_contexts']},{'Arterial whole blood','Capillary whole blood'})

    def test_heart(self):
        wrapper=rehearse.canonical('heart')
        self.assertEqual(wrapper['package'],prepare.fixture('heart'))
        stats=rehearse.stats(wrapper)
        self.assertEqual((stats['results'],stats['labels'],stats['unlabeled'],stats['linked']),(2341,1822,519,2341))
        self.assertEqual((stats['numeric'],stats['notes'],stats['encounters']),(2341,185,120))
        rows=wrapper['package']['results']
        self.assertEqual({r['row']['source'] for r in rows if r['row']['test']=='Creatinine'},
                         {'Center A laboratory','Center B laboratory','Community laboratory'})
        self.assertEqual({r['row']['specimen'] for r in rows if r['row']['test']=='pH'},
                         {'Arterial whole blood','Venous whole blood'})

    def test_hosted_handoffs(self):
        for profile in practice.profiles(hosted=True):
            expected=rehearse.canonical(profile['key'])
            self.assertEqual(profile['intake'],expected['package'])
            self.assertEqual(profile['labels'],expected['labels'])
            if profile['key']=='gut':
                self.assertEqual(profile['prior'],rehearse.canonical('gut',before=True))
            else:
                self.assertIsNone(profile['prior'])


if __name__=='__main__':
    unittest.main()
