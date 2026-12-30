# SPDX-License-Identifier: 0BSD
"""Check the public fixture adapter without patient inputs."""
from pathlib import Path
import sys
import unittest

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
import prepare
import rehearse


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


if __name__=='__main__':
    unittest.main()
