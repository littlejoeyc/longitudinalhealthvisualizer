# SPDX-License-Identifier: 0BSD
"""Prepare a local intake package. No server, network, directory crawl or in-place edits."""
import argparse
import csv
import io
from hashlib import sha256
import json
import os
from pathlib import Path
import stat
import sys

ROOT = Path(__file__).resolve().parent.parent
CASES = ('gut', 'move', 'heart')
KINDS = {'Clinic', 'Therapy', 'Urgent', 'Emergency', 'Admission', 'Surgery',
         'Follow-up', 'Telehealth', 'Planned admission', 'Other'}
MAX = 24 * 1024 * 1024


def fixture(case, before=False, *, expected=None):
    """Convert the public tables to the documented intake format, never arbitrary paths."""
    if case not in CASES or (before and case != 'gut'):
        raise ValueError('Unknown fictional case or stage.')

    def table(name):
        path = ROOT / 'gallery' / 'data' / f'{case}-{name}.csv'
        if not path.is_file() or path.is_symlink() or path.resolve().parent != ROOT / 'gallery' / 'data':
            raise ValueError('Expected the public synthetic tables.')
        if path.stat().st_nlink != 1 or path.stat().st_size > MAX:
            raise ValueError('Expected an ordinary fictional table.')
        raw = path.read_bytes()
        if expected is not None and sha256(raw).hexdigest() != expected.get(path.name):
            raise ValueError('The practice table differs from the case generator.')
        with io.StringIO(raw.decode('utf-8-sig'), newline='') as source:
            return list(csv.DictReader(source, strict=True))

    def key(row):
        parts = [row[k] for k in ('source', 'date', 'time', 'test', 'code', 'panel', 'specimen')]
        return sha256(json.dumps(parts).encode()).hexdigest()[:24]

    patient = 'Patient/Fiction-' + case + '-v2'
    visits = {v['id']: v for v in table('encounters')}
    notes, results = [], []
    for n in table('notes'):
        note = {k: v for k, v in n.items() if v}
        if 'review' in note:
            note['review'] = json.loads(note['review'])
        if note['id'] in visits:
            v = visits[note['id']]
            note['encounterKind'] = v['kind'] if v['kind'] in KINDS else 'Other'
            if v['end']:
                note['through'] = v['end']
        notes.append(note)
    prior = {key(r): r for r in table('history')}
    for idx, current in enumerate(table('results'), 1):
        rid = key(current)
        r = dict(prior.get(rid, current) if before else current)
        r['patient'] = patient
        meta = dict(id=case + '-' + rid, document='Fictional ' + case + ' results',
                    locator='Observation ' + str(idx), lab=r.pop('_lab') == 'True',
                    revision='2' if rid in prior and not before else '1')
        if case == 'gut' and rid in prior:
            meta['updated'] = '2022-09-21T23:10:00Z' if before else '2022-09-22T17:05:00Z'
        visit = r.pop('_visit')
        if visit:
            meta['visitId'] = visit
        results.append(dict(row=r, meta=meta))
    data = dict(format='lhv-intake-1', practice=True, patient=patient, issuer='fiction-' + case + '-v2', results=results,
                notes=notes, encounters=[dict(id=v['id'], kind=v['kind'], start=v['date'], end=v['end']) for v in visits.values()],
                warnings=['This is an invented example for practice. Keep it separate from personal records.'])

    # All enhancements live on the fictional path, never on a personal import.
    if case == 'gut':
        import gut_case
        gut_case.transform(data, before)
        handoff(data)
    import review_dates
    review_dates.validate(data)
    import enrich_demo
    enrich_demo.transform(case, data)
    return data


def handoff(data):
    """Two authored contacts in one fictional episode. Never infer links from a date."""
    edge = '2025-04-14T11:46:00-06:00'
    ed = 'gut-ed-20250414'
    stays = [v['id'] for v in data['encounters'] if v['kind'] == 'Admission'
             and v['start'] == edge[:10] and v['end'] == '2025-04-16']
    if len(stays) != 1:
        raise ValueError('Check the fictional transfer episode.')
    admission = stays[0]
    episode = 'gut-dehydration-20250414'
    note = dict(id=ed, date=edge[:10], kind='Episode', encounterKind='Emergency',
                text='The emergency team checked fluid losses and collected a blood sample. '
                     'The inpatient team took over at 11:46.',
                topic='Dehydration', status='Encounter', specialty='Pediatric emergency medicine',
                source='Hospital', revision=ed+'-v1')
    for entries, item in [(data['notes'], note), (data['encounters'],
            dict(id=ed, kind='Emergency', start='2025-04-14T09:53:00-06:00', end=edge, episodeId=episode))]:
        i = next(i for i, entry in enumerate(entries) if entry['id'] == admission)
        if entries is data['encounters']:
            entries[i].update(start=edge, end='2025-04-16T13:08:00-06:00', episodeId=episode)
        entries.insert(i, item)
    for result in data['results']:
        if result['meta'].get('visitId') != admission:
            continue
        r = result['row']
        if r['test'] == 'C-reactive protein' and r['date'] == edge[:10]:
            r.update(time='', note=(r['note'] + ' Collection time unavailable on the transfer date. '
                'The report names the admission. Timing relative to the handoff is unknown.').strip())
        elif r['time']:
            if len(r['time']) != 5:
                raise ValueError('Check fictional collection clock.')
            if r['date'] == edge[:10] and r['time'] < edge[11:16]:
                result['meta']['visitId'] = ed
            r['time'] += ':00-06:00'


def private_path(path):
    # Restrict both ends of a conversion. New files are exclusive, owner-readable only.
    resolved = path.resolve()
    if path.is_symlink() or ROOT == resolved or ROOT in resolved.parents:
        raise ValueError('Use an ordinary file outside the software directory.')
    return resolved


def read_private(source, limit):
    """Read one named file once. Never follow a leaf link or open a device or pipe."""
    src = private_path(source)
    if not src.is_file():
        raise ValueError('Expected an ordinary private file.')
    flags = os.O_RDONLY | getattr(os, 'O_NOFOLLOW', 0) | getattr(os, 'O_NONBLOCK', 0)
    with os.fdopen(os.open(src, flags), 'rb') as f:
        info = os.fstat(f.fileno())
        if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1 or not 0 < info.st_size <= limit:
            raise ValueError('Check file size and links.')
        raw = f.read(info.st_size + 1)
    if len(raw) != info.st_size:
        raise ValueError('The file changed while being read.')
    return raw


def convert(source, kind, issuer, document):
    raw = read_private(source, MAX)
    if kind == 'fhir':
        import fhir as reader
    elif kind == 'document':
        import documents as reader
    else:
        raise ValueError('Unknown adapter.')
    return reader.parse(raw, issuer=issuer, document=document)


def encode(package):
    data = json.dumps(package, ensure_ascii=False, allow_nan=False, separators=(',', ':')).encode('utf-8')
    if len(data) > MAX:
        raise ValueError('Package exceeds 24 MiB. Prepare a smaller export.')
    return data


def save(package, output):
    write_new(encode(package), output)


def write_new(data, output):
    dest = private_path(output)
    fd = os.open(dest, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    try:
        with os.fdopen(fd, 'wb') as f:
            f.write(data)
    except BaseException:
        dest.unlink()
        raise


class PrivateParser(argparse.ArgumentParser):
    """Never echo paths, private labels or unrecognized option values to stderr."""

    def error(self, message):
        self.exit(2, 'Check the options with --help.\n')


def main():
    p = PrivateParser(description=__doc__, allow_abbrev=False)
    arg = p.add_mutually_exclusive_group(required=True)
    arg.add_argument('--demo', choices=CASES, help='Prepare one public fictional example.')
    arg.add_argument('--fhir', type=Path, help='Approved local FHIR R4 export.')
    arg.add_argument('--document', type=Path, help='Approved XML, XDM or supported ORU file.')
    p.add_argument('--before-correction', action='store_true', help='Earlier fictional gut result for replay.')
    p.add_argument('--issuer', help='Stable source namespace for one issuing system.')
    p.add_argument('--document-id', help='A stable private report label. Avoid names and paths.')
    p.add_argument('--out', type=Path, required=True, help='New private JSON file outside the software tree.')
    args = p.parse_args()
    if args.demo:
        pkg = fixture(args.demo, args.before_correction)
    else:
        if args.before_correction or not args.issuer or not args.document_id:
            p.error('Provide --issuer and --document-id for an approved local source.')
        pkg = convert(args.fhir or args.document, 'fhir' if args.fhir else 'document',
                      args.issuer, args.document_id)
    save(pkg, args.out)
    print('Plaintext package prepared. Keep it private. Inspect the preview and warnings before applying.')


if __name__ == '__main__':
    from documents import ORUWithdrawal

    try:
        main()
    except FileExistsError:
        sys.exit('Choose a new output path. Existing files are never overwritten.')
    except ORUWithdrawal:
        sys.exit(ORUWithdrawal.guidance)
    except ValueError as exc:
        # Show only fixed guidance. A parser can include private values in its exception.
        if str(exc) == 'Set issuer to the exact HTTPS FHIR server base, including its path before ResourceType/id.':
            sys.exit('Check the issuer. It must match the shared HTTPS server and path before ResourceType/id in the fullUrl entries. See docs/fhir.md. No output written.')
        if str(exc) == 'Use an ordinary file outside the software directory.':
            sys.exit('Choose regular files outside the source folder for both input and output. Avoid links.')
        if str(exc) == 'Use a UTF-8 FHIR file up to 16 MiB.':
            sys.exit('Use a UTF-8 FHIR export up to 16 MiB. Ask the issuer for smaller exports if necessary.')
        sys.exit('Could not prepare input. Check ownership, stable identifiers, supported formats and size limits.')
    except (OSError, KeyError, TypeError, OverflowError, RecursionError, csv.Error):
        sys.exit('Could not prepare input. Check ownership, stable identifiers, supported formats and size limits.')
    except Exception:
        sys.exit('Conversion stopped. Check the local format guide. Do not share private input or logs.')
