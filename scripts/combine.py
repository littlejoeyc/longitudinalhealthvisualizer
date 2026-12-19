# SPDX-License-Identifier: 0BSD
"""Compose explicitly checked packages locally. Never infer shared identity."""
import argparse
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import stat
import sys
import unicodedata

import prepare


def require(ok):
    if not ok:
        raise ValueError('Check the approved sources, identities, references and package limits.')


def label(text, limit):
    require(isinstance(text, str) and text and text.strip() == text
            and len(text.encode('utf-16-le')) <= limit * 2
            and not re.search(r'[\x00-\x1f\x7f-\x9f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]', text))
    return text


def fields(obj, expected):
    require(isinstance(obj, dict) and set(obj) == set(expected.split()))


def unique(pairs):
    result = dict(pairs)
    require(len(pairs) == len(result))
    return result


def read(path, limit):
    # Only ordinary files explicitly named in the same private directory.
    # Recheck the descriptor after opening. Never follow a symlink at the leaf.
    resolved = prepare.private_path(path)
    require(resolved.is_file() and resolved.suffix.lower() == '.json')
    flags = os.O_RDONLY | getattr(os, 'O_NOFOLLOW', 0) | getattr(os, 'O_NONBLOCK', 0)
    with os.fdopen(os.open(resolved, flags), 'rb') as f:
        info = os.fstat(f.fileno())
        require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1 and 0 < info.st_size <= limit)
        raw = f.read(limit + 1)
    require(len(raw) == info.st_size)
    # These input schemas contain only strings, booleans, arrays and objects.
    def reject(_):
        raise ValueError('Unsupported JSON value.')
    return json.loads(raw.decode('utf-8-sig'), object_pairs_hook=unique,
                      parse_int=reject, parse_float=reject, parse_constant=reject), len(raw)


def token(*values):
    return sha256(json.dumps(values, separators=(',', ':'), ensure_ascii=True).encode('ascii')).hexdigest()


def identifier(text):
    require(isinstance(text, str) and re.fullmatch(r'[A-Za-z0-9._:-]{1,80}', text))
    return text


def include(out, package, index):
    """Rewrite only local join keys. Leave clinical values and labels alone."""
    require(all(isinstance(package[k], list) for k in ('results', 'notes', 'encounters', 'warnings')))
    require(package['results'] or package['notes'])
    require(len(out['results']) + len(package['results']) <= 5000
            and len(out['notes']) + len(package['notes']) <= 1000
            and len(out['encounters']) + len(package['encounters']) <= 1000)
    subject = package['patient']
    notes, visits, reviews = {}, set(), set()
    entries = {}

    def local(kind, original):
        value = label(original, 256)
        k = f'{index:02}{kind}-' + token(out['issuer'], index, kind, value)
        if k in entries:
            require(kind == 'e' and entries[k] == value)
        else:
            entries[k] = value
            out['origins']['entries'].append({'id': k, 'originalId': value})
        return k

    for note in package['notes']:
        old = identifier(note['id'])
        require(old not in notes)
        identifier(note['revision'])
        notes[old] = local('n', old)
        if note['kind'] in ('Visit', 'Episode'):
            visits.add(old)
        if 'review' in note:
            reviews.add(old)

    def visit(item):
        if item.get('visitId'):
            old = item['visitId']
            require(old in visits)
            item['visitId'] = notes[old]

    for note in package['notes']:
        note['id'] = notes[note['id']]
        visit(note)
        if 'review' in note:
            review = note['review']
            old = review['evidenceId']
            if old:
                require(old in notes and old not in reviews)
                review['evidenceId'] = notes[old]
        out['notes'].append(note)

    seen = set()
    for event in package['encounters']:
        old = event['id']
        require(old in visits and old not in seen)
        seen.add(old)
        event['id'] = notes[old]
        if event.get('episodeId'):
            event['episodeId'] = local('e', event['episodeId'])
        out['encounters'].append(event)

    for item in package['results']:
        fields(item, 'row meta')
        row, meta = item['row'], item['meta']
        require(row['patient'] == subject)
        row['patient'] = out['patient']
        meta['id'] = local('r', meta['id'])
        visit(meta)
        out['results'].append(item)

    for message in package['warnings']:
        require(isinstance(message, str) and len(message.encode('utf-16-le')) <= 2000)
        if message not in out['warnings']:
            out['warnings'].append(message)
        require(len(out['warnings']) <= 1000)


def combine(manifest, output, *, confirm=False):
    require(confirm is True)
    folder = prepare.private_path(manifest).parent
    require(prepare.private_path(output).parent == folder and output.suffix.lower() == '.json')
    spec, _ = read(manifest, 128 * 1024)
    fields(spec, 'format localId samePersonVerified sources')
    require(spec['format'] == 'lhv-combine-1' and spec['samePersonVerified'] is True)
    require(isinstance(spec['sources'], list) and 2 <= len(spec['sources']) <= 20)
    local_id = label(spec['localId'], 40)
    require(re.fullmatch(r'[a-zA-Z0-9_-]{8,40}', local_id))
    alias = 'Local/' + local_id
    files, issuers = set(), set()
    for approved in spec['sources']:
        fields(approved, 'file issuer patient verified')
        require(approved['verified'] is True)
        name = label(approved['file'], 128)
        require(re.fullmatch(r'[A-Za-z0-9_-][A-Za-z0-9_.-]*\.json', name) and name.casefold() not in files)
        files.add(name.casefold())
        issuer = label(approved['issuer'], 256)
        comparable = unicodedata.normalize('NFKC', issuer).casefold().rstrip('/')
        require(comparable and not comparable.startswith('combined:') and comparable not in issuers)
        issuers.add(comparable)
        patient = label(approved['patient'], 80)
        require(not patient.casefold().startswith(('local/', 'patient/fiction-', 'patient/demo')))

    # Stable across reordering, new filenames, late corrections and changed dates.
    sources = sorted(spec['sources'], key=lambda s: s['issuer'])
    roster = [dict(issuer=s['issuer'], patient=s['patient']) for s in sources]
    out = dict(format='lhv-intake-1', issuer='combined:' + token(alias, roster),
               patient=alias, results=[], notes=[], encounters=[],
               warnings=['Multiple issuing systems. Check every original chart and any repeated reports.'],
               origins={'sources': roster, 'entries': []})
    budget = prepare.MAX
    for index, approved in enumerate(sources):
        package, size = read(folder / approved['file'], budget)
        budget -= size
        fields(package, 'format patient issuer results notes encounters warnings')
        require(package['format'] == 'lhv-intake-1' and package['patient'] == approved['patient']
                and package['issuer'] == approved['issuer'])
        include(out, package, index)
    prepare.save(out, output)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--manifest', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--confirm-same-person', action='store_true',
                        help='Only after checking each original chart belongs to the same person.')
    args = parser.parse_args()
    try:
        combine(args.manifest, args.out, confirm=args.confirm_same_person)
    except FileExistsError:
        sys.exit('Choose a new output file. No existing file was replaced.')
    except Exception:
        sys.exit('Combination stopped. Check approvals, original subjects, issuers, paths and sizes privately.')
    print('Unencrypted combined package prepared. Check source ownership again in the offline viewer.')


if __name__ == '__main__':
    main()
