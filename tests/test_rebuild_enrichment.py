# SPDX-License-Identifier: 0BSD
"""Offline checks for source provenance, input confinement and reproducibility."""
import hashlib
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import condition_index
import lab_index
import rebuild_enrichment as rebuild
import rx_index


class EnrichmentBuildTests(unittest.TestCase):
    def test_snapshot(self):
        catalog = rebuild.manifest()
        rows = {r['path']: r['sha256'] for r in catalog['inputs']}
        for module, folder in [(lab_index, 'labs/'), (condition_index, 'dx/'), (rx_index, '')]:
            for name, digest in module.PINS.items():
                self.assertEqual(rows.pop(folder + name), digest)
        classes = {name for name in rows if name.startswith('atc/') and name != 'atc/ver'}
        self.assertEqual(len(classes), 94)
        for name in classes:
            self.assertRegex(name, r'^atc/[A-Z][0-9]{2}$')
        clinical = ('npi.zip pos udi.zip fda.zip cvx mvx VG TRADENAME cvx_vis get_all_ndc_display2 '
                    'sdoh.tgz pcs.zip ccsr.zip pcl.zip hc.zip rbcs.csv ucum.xml meshfull LRABR '
                    'LRSPL LRAGR mplus uberon').split()
        genes = 'hg wd nc.gz cg cp'.split()
        self.assertEqual(set(rows) - classes, {'atcall', 'atc/ver'} |
                         {'refs/' + x for x in clinical} | {'genbench/' + x for x in genes})
        for name, spec in catalog['outputs'].items():
            self.assertTrue(rebuild.matches(rebuild.ROOT / 'resources' / name, spec), name)

    def test_input_selection_and_mismatch(self):
        with tempfile.TemporaryDirectory() as tmp:
            source, staged = Path(tmp) / 'raw', Path(tmp) / 'staged'
            source.mkdir()
            item = source / 'unit'
            data = {'inputs': [{'path': 'unit', 'bytes': 1, 'sha256': hashlib.sha256(b'A').hexdigest()}]}
            with self.assertRaisesRegex(ValueError, 'Missing'):
                rebuild.check_inputs(source, data)
            item.write_bytes(b'B')
            with self.assertRaisesRegex(ValueError, 'Different SHA-256'):
                rebuild.check_inputs(source, data)
            item.write_bytes(b'A')
            (source / 'stale').write_bytes(b'X')
            rebuild.check_inputs(source, data, staged)
            self.assertEqual([f.name for f in staged.iterdir()], ['unit'])
            self.assertEqual((staged / 'unit').read_bytes(), b'A')
            with self.assertRaisesRegex(ValueError, 'new output'):
                rebuild.reproduce(source, staged, data)

    def test_repository_boundary(self):
        for child in ('resources', 'offline', '.'):
            with self.assertRaises(ValueError):
                rebuild.outside(rebuild.ROOT / child)


if __name__ == '__main__':
    unittest.main()
