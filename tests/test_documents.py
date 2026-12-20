# SPDX-License-Identifier: 0BSD
"""Invented data only. Exercise the same adapter as the local CLI."""
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import zipfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import documents


def read(data, issuer='Fictional issuer'):
    return documents.parse(data, issuer=issuer, document='Training document')


def cda():
    return b'''<ClinicalDocument xmlns="urn:hl7-org:v3" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
      <id root="doc" extension="first"/><effectiveTime value="20240303"/>
      <recordTarget><patientRole><id root="source" extension="fiction"/></patientRole></recordTarget>
      <component><structuredBody><component><section>
      <code codeSystem="2.16.840.1.113883.6.1" code="30954-2"/>
      <text>Repeated in the narrative. Index A 6.25</text>
      <entry><encounter moodCode="EVN"><id root="visit" extension="one"/>
      <code displayName="Training visit"/><statusCode code="completed"/>
      <effectiveTime><low value="20240301"/><high value="20240302"/></effectiveTime>
      <entryRelationship typeCode="COMP"><organizer><id root="panel" extension="alpha"/>
      <code displayName="Invented panel"/><component><observation>
      <id root="draw" extension="one"/><code code="A" displayName="Index A" codeSystem="local"/>
      <statusCode code="completed"/><effectiveTime value="20240301"/>
      <value xsi:type="PQ" value="6.25" unit="u"/><methodCode displayName="Fictional apparatus"/>
      <specimen><specimenRole><specimenPlayingEntity><code displayName="Sample A"/>
      </specimenPlayingEntity></specimenRole></specimen>
      <referenceRange><observationRange><value><low value="5" unit="u"/><high value="8" unit="u"/>
      </value></observationRange></referenceRange></observation></component></organizer></entryRelationship>
      </encounter></entry>
      <entry><observation><id root="draw" extension="two"/><code displayName="Index B"/>
      <statusCode code="completed"/><effectiveTime value="20240302"/>
      <value xsi:type="CE" displayName="Not observed"/></observation></entry>
      <entry><observation><id root="draw" extension="three"/><code displayName="Index C"/>
      <statusCode code="completed"/><effectiveTime value="20240302"/>
      <value nullFlavor="UNK"/></observation></entry>
      </section></component></structuredBody></component></ClinicalDocument>'''


def archive(*entries):
    data = io.BytesIO()
    with zipfile.ZipFile(data, 'w', zipfile.ZIP_DEFLATED) as z:
        for name, value in entries:
            z.writestr(name, value)
    return data.getvalue()


def message():
    return (b'MSH|^~\\&|Training|Clinic|||20240303||ORU^R01|fiction|P|2.5.1\r'
            b'PID|||fiction^^^issuer\rOBR|1||Order-A|Panel^Demo|||20240302\r'
            b'OBX|1|SN|A^Index A^local||<^7|u^u^UCUM|2-8|L|||F\r')


class DocumentTests(unittest.TestCase):
    def test_offline_ledger_round_trip(self):
        # Feed invented packages directly to the same JS modules as the viewer.
        # No plaintext or encrypted fixture is written to disk.
        code = r"""
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const source = ['import', 'vault', 'ledger', 'catalog', 'dimensions'].map(
  n => fs.readFileSync('src/' + n + '.js', 'utf8')).join('\n;\n');
const {Vault, Ledger} = vm.runInNewContext(source + '\n;({Vault, Ledger});',
  {crypto: require('node:crypto').webcrypto, TextEncoder, TextDecoder, atob, btoa},
  {codeGeneration:{strings:false, wasm:false}});
(async () => {
  const packages = Ledger.parse(fs.readFileSync(0, 'utf8'));
  for (const [i, pkg] of packages.entries()) {
    const next = Ledger.apply({rows:[], notes:[], history:[]}, pkg);
    const pass = require('node:crypto').randomUUID();
    const reopened = await Vault.open(await Vault.seal(next, pass), pass);
    assert.equal(JSON.stringify(reopened), JSON.stringify(next));
    assert.equal(reopened.rows.length, i === 2 ? 1 : 3);
    assert.equal(reopened.links.length, i === 2 ? 0 : 1);
    assert.equal(reopened.rows[0].value, i === 2 ? '<7' : '6.25');
    assert.ok(Ledger.preview(reopened, pkg).entries.every(e => e.kind === 'duplicate'));
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
"""
        packages = [read(cda()), read(archive(('PROFILE/A.XML', cda()))), read(message())]
        subprocess.run(['node', '-e', code], input=json.dumps(packages).encode(),
                       cwd=Path(__file__).resolve().parents[1], check=True)

    def test_cda_data(self):
        pkg = read(cda())
        self.assertEqual(len(pkg['results']), 3)
        a, b, c = pkg['results']
        self.assertEqual((a['row']['test'], a['row']['date'], a['row']['time']),
                         ('Index A', '2024-03-01', ''))
        self.assertEqual((a['row']['value'], a['row']['low'], a['row']['high']), ('6.25', '5', '8'))
        self.assertEqual(a['meta']['method'], 'Fictional apparatus')
        self.assertEqual(a['row']['specimen'], 'Sample A')
        self.assertTrue(a['meta']['lab'])
        self.assertFalse(b['meta']['lab'])
        self.assertEqual(a['meta']['accession'], 'alpha')
        self.assertEqual(a['meta']['issued'], '2024-03-03')
        self.assertEqual(pkg['notes'][0]['encounterKind'], 'Other')
        self.assertEqual(pkg['encounters'][0]['kind'], 'Training visit')
        self.assertEqual(a['meta']['visitId'], pkg['notes'][0]['id'])
        self.assertFalse(b['meta']['visitId'])
        self.assertEqual(b['meta']['qualitative'], 'Not observed')
        self.assertFalse(c['meta']['qualitative'])
        self.assertEqual(c['row']['status'], 'missing')
        self.assertNotIn('Repeated in the narrative', json.dumps(pkg))
        self.assertEqual(pkg, read(cda()))
        self.assertNotEqual(pkg['patient'], read(cda(), 'Different issuer')['patient'])

    def test_timestamps(self):
        full = '20240301' + '012355.52-0600'
        changed = cda().replace(b'<effectiveTime value="20240301"', ('<effectiveTime value="' + full + '"').encode())
        result = read(changed)['results'][0]
        self.assertEqual(result['row']['time'], '01:23:55.52-06:00')
        self.assertEqual(result['meta']['id'], read(cda())['results'][0]['meta']['id'])
        local = read(changed.replace(b'.52-0600', b''))['results'][0]['row']
        self.assertFalse(local['time'])
        self.assertIn(full[:14], local['note'])
        self.assertEqual(documents._iso('20240301' + '0457+0800'), '2024-03-01T04:57+08:00')
        for bad in ('2023', '20230229', '20240301' + '256000', '20240301' + '012300+1560'):
            with self.assertRaises(ValueError):
                documents._timestamp(bad)

    def test_xdm_replay_and_conflict(self):
        pkg = read(archive(('PROFILE/METADATA.XML', b'<Inventory/>'),
                           ('PROFILE/A.XML', cda()), ('PROFILE/B.XML', cda())))
        self.assertEqual(len(pkg['results']), 3)
        for alternate in (cda().replace(b'20240303', b'20240305'),
                          cda().replace(b'<recordTarget>', b'<versionNumber value="2"/><recordTarget>'),
                          cda().replace(b'fiction', b'new'),
                          cda().replace(b'6.25', b'3.50'),
                          cda().replace(b'root="source"', b'root="another"')):
            for first, second in ((cda(), alternate), (alternate, cda())):
                with self.assertRaises(ValueError):
                    read(archive(('A.xml', first), ('B.xml', second)))

    def test_unsupported_inputs(self):
        for invalid in (b'<!DOCTYPE ClinicalDocument>' + cda(), cda().decode().encode('utf-16'),
                        cda().replace(b'unit="u"', b''), cda().replace(b'<entry>', b'<entry><subject/>'),
                        cda().replace(b'root="source"', b'root=""'), b'PK-invalid',
                        b'<a>' * 100 + b'</a>' * 100, archive(('../escape.XML', cda())),
                        archive(('x.xml', cda()), ('X.XML', cda())), archive(('empty.txt', b'empty'))):
            with self.assertRaises(ValueError):
                read(invalid)

    def test_oru_identifier_types(self):
        original = read(message())
        typed = message().replace(b'^^^issuer', b'^^^issuer^MR')
        self.assertEqual(read(typed)['patient'], original['patient'])
        for other in (b'SS', b'PI', b'mr', b'MR&Other'):
            with self.assertRaises(ValueError):
                read(typed.replace(b'^MR', b'^' + other))
        for missing in (b'""^^^issuer', b'fiction^^^""'):
            with self.assertRaises(ValueError):
                read(message().replace(b'fiction^^^issuer', missing))

    def test_oru(self):
        pkg = read(message())
        a = pkg['results'][0]
        self.assertEqual(a['row']['value'], '<7')
        self.assertEqual((a['row']['low'], a['row']['high']), ('2', '8'))
        self.assertEqual(a['row']['flag'], 'L')
        self.assertEqual(a['meta']['fillerOrder'], 'Order-A')
        self.assertEqual(a['meta']['accession'], '')
        self.assertEqual(a['meta']['effective'], '2024-03-02')
        self.assertEqual(a['meta']['unitCode'], 'u')
        self.assertEqual(a['meta']['system'], 'local')
        revised = read(message().replace(b'|F\r', b'|C\r'))['results'][0]
        self.assertEqual(a['meta']['id'], revised['meta']['id'])
        self.assertEqual(revised['row']['status'], 'corrected')
        for bad in (message() + message(), message().replace(b'|F\r', b'|P\r'),
                    message().replace(b'ORU', b'ADT'), message().replace(b'^^^issuer', b''),
                    message().replace(b'Order-A', b'^Namespace')):
            with self.assertRaises(ValueError):
                read(bad)

    def test_oru_provenance_and_versioned_identifiers(self):
        def result(version, site=b'', key=b''):
            data = message().replace(b'2.5.1', version)
            fields = data.rstrip(b'\r').split(b'\r')
            obx = fields[-1].split(b'|') + [b''] * 10
            obx[14], obx[20], obx[21] = b'20240302120000+0200', site, key
            fields[-1] = b'|'.join(obx)
            return read(b'\r'.join(fields))['results'][0]

        for version in (b'2.5.1', b'2.5', b'2.invalid'):
            with self.assertRaises(ValueError):
                result(version, key=b'instance')
            with self.assertRaises(ValueError):
                result(version, site=b'Left')
        with self.assertRaises(ValueError):
            result(b'2.6', key=b'^Namespace')
        a = result(b'2.6', b'L^Left', b'instance^system')
        b = result(b'2.8.1', b'R^Right', b'other^system')
        self.assertEqual(a['meta']['bodySite'], 'L^Left')
        self.assertEqual(b['meta']['bodySite'], 'R^Right')
        self.assertNotEqual(a['meta']['id'], b['meta']['id'])
        self.assertEqual(a['meta']['effective'], '2024-03-02T12:00:00+02:00')
        self.assertIn('OBR-7 observation time 20240302', a['row']['note'])
        self.assertEqual(result(b'2.6')['meta']['id'], read(message())['results'][0]['meta']['id'])

    def test_oru_withdrawal_preflight(self):
        first = message()
        header, final = first.split(b'OBX|')
        sibling = b'OBX|' + final.replace(b'A^Index A', b'B^Index B')
        for code in (b'D', b'W'):
            notice = b'OBX|' + final.replace(b'|F\r', b'|' + code + b'\r').replace(b'<^7', b'')
            uid = read(first)['results'][0]['meta']['id']
            for body in (notice, sibling + notice, notice + sibling, notice + sibling.replace(b'|F\r', b'|C\r')):
                self.assertTrue(documents.probe(header + body))
                package = read(header + body)
                self.assertEqual(len(package['notes']), 1)
                self.assertEqual(package['notes'][0]['source'], 'ORU/' + uid)
                self.assertEqual(package['notes'][0]['kind'], 'Withdrawal')
                self.assertIn('OBX-11 ' + code.decode(), package['notes'][0]['text'])
                self.assertEqual([r['row']['test'] for r in package['results']],
                                 [] if body == notice else ['Index B'])
            for body in (notice + notice, notice + b'OBX|' + final,
                         b'OBX|' + final + notice, notice.replace(b'A^Index A', b'^Index A')):
                for action in (read, documents.probe):
                    with self.assertRaisesRegex(documents.ORUWithdrawal, 'Earlier saved results'):
                        action(header + body)
            key = b'|'.join([b''] * 10) + b'|persistent^issuer'
            def versioned(body):
                return read(header.replace(b'2.5.1', b'2.6') + body.rstrip(b'\r') + key)
            target = versioned(b'OBX|' + final)['results'][0]['meta']['id']
            self.assertNotEqual(uid, target)
            self.assertEqual(versioned(notice)['notes'][0]['source'], 'ORU/' + target)
            different = read(header + notice.replace(b'local||', b'local|other|'))
            self.assertNotEqual(different['notes'][0]['source'], 'ORU/' + uid)
        prelim = b'OBX|' + final.replace(b'|F\r', b'|P\r')
        self.assertEqual(len(read(header + prelim + sibling)['results']), 1)

    def test_oru_withdrawal_cli_and_atomic_batch(self):
        root = Path(__file__).resolve().parents[1]
        with tempfile.TemporaryDirectory() as directory:
            first, update, output = [Path(directory) / n for n in ('first', 'update', 'out')]
            first.write_bytes(message())
            update.write_bytes(message().replace(b'|F\r', b'|W\r').replace(b'A^Index A', b'^Index A'))
            def invoke(script, *args):
                run = subprocess.run([sys.executable, '-B', 'scripts/' + script, *args, '--out', output],
                                     cwd=root, capture_output=True, text=True)
                self.assertNotEqual(run.returncode, 0)
                self.assertFalse(output.exists())
                self.assertNotIn('fiction', run.stdout + run.stderr)
                self.assertNotIn(str(directory), run.stdout + run.stderr)
                return run
            for script in ('agent.py', 'prepare.py'):
                run = invoke(script, '--document', update, '--issuer', 'Lab', '--document-id', 'Report')
                self.assertIn(documents.ORUWithdrawal.guidance, run.stderr)
            for sources in ([], ['--source', '2', 'Lab']):
                run = invoke('agent.py', '--batch', first, update, '--source', '1', 'Lab', *sources)
                report = json.loads(run.stdout)
                self.assertEqual(report['written'], 0)
                self.assertEqual(report['files'][0]['status'], 'checked')
                self.assertEqual(report['files'][1]['status'], 'review-withdrawal')
                self.assertEqual(report['files'][1]['guidance'], documents.ORUWithdrawal.guidance)


if __name__ == '__main__':
    unittest.main()
