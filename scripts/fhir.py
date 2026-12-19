# SPDX-License-Identifier: 0BSD
"""Offline, bounded FHIR R4 extraction. No URLs are fetched or HTML parsed."""
from datetime import date, datetime
from decimal import Decimal
from hashlib import sha256
import json
import re

_ID = r'[A-Za-z0-9.-]{1,64}'
_DATE = re.compile(
    r'[0-9]{4}-[0-9]{2}-[0-9]{2}'
    r'(?:T(?:[01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](?:\.[0-9]{1,9})?'
    r'(?:Z|[+-](?:(?:0[0-9]|1[0-3]):[0-5][0-9]|14:00)))?')
_REST = re.compile(
    r'(https://[a-zA-Z0-9.-]+(?::[0-9]{1,5})?(?:/[a-zA-Z0-9_.~-]+)*)/'
    r'([A-Z][A-Za-z0-9]+/' + _ID + r')')
_CLINICAL = {'Observation', 'Encounter', 'DiagnosticReport', 'MedicationRequest',
             'MedicationAdministration', 'MedicationStatement', 'DocumentReference',
             'Condition', 'Specimen'}


def _require(ok, reason='Unexpected FHIR field or structure. Check the original locally.'):
    if not ok:
        raise ValueError(reason)


def _object(pairs):
    result = dict(pairs)
    _require(len(result) == len(pairs), 'Repeated FHIR JSON key.')
    return result


def _load(raw):
    _require(isinstance(raw, (bytes, str)) and len(raw) <= 16 * 1024 * 1024,
             'Use a UTF-8 FHIR file up to 16 MiB.')
    try:
        text = raw.decode('utf-8-sig') if isinstance(raw, bytes) else raw
        doc = json.loads(text, object_pairs_hook=_object, parse_int=Decimal, parse_float=Decimal,
                         parse_constant=lambda _: _require(False))
    except (ValueError, ArithmeticError, RecursionError):
        raise ValueError('Malformed, repeated or unsupported FHIR JSON. Check the original locally.') from None
    stack = [(doc, 0)]
    count = 0
    while stack:
        item, depth = stack.pop()
        count += 1
        _require(depth <= 40 and count <= 400000, 'Split the FHIR file into smaller, simpler parts.')
        if isinstance(item, dict):
            # A modifier may invert the meaning of an otherwise familiar field.
            _require('modifierExtension' not in item and 'implicitRules' not in item,
                     'Review FHIR modifier extensions or implicit rules separately.')
            stack.extend((x, depth + 1) for x in item.values())
        elif isinstance(item, list):
            stack.extend((x, depth + 1) for x in item)
    _require(isinstance(doc, dict))
    return doc


def _text(value, limit=160):
    _require(isinstance(value, str) and value.strip() and len(value.encode('utf-16-le')) <= 2 * limit
             and not re.search(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\ud800-\udfff\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]', value)
             and (limit >= 2000 or not re.search(r'[\t\r\n\u2028\u2029]', value)),
             'A FHIR field is empty, unsafe or too long. Review it separately.')
    return value.strip()


def _identifier(value):
    _require(isinstance(value, str) and re.fullmatch(_ID, value) and value not in ('.', '..'),
             'A valid FHIR resource ID is needed.')
    return value


def _many(obj, name):
    items = obj.get(name, [])
    _require(isinstance(items, list) and all(isinstance(item, dict) for item in items))
    return items


def _stamp(value):
    _require(isinstance(value, str) and _DATE.fullmatch(value) and not value.endswith('-00:00'),
             'Use complete dates or FHIR date-times with seconds and an explicit zone.')
    try:
        date.fromisoformat(value[:10])
    except ValueError:
        raise ValueError('Invalid FHIR calendar day.') from None
    return value


def _token(*parts):
    return 'fhir-' + sha256(json.dumps(parts, ensure_ascii=False).encode()).hexdigest()[:40]


def _number(value):
    _require(isinstance(value, Decimal) and value.is_finite()
             and value.as_tuple().exponent >= -12 and abs(value.as_tuple().exponent) <= 12
             and len(value.as_tuple().digits) <= 15 and value.copy_abs() <= 10**12,
             'Review a nonnumeric or high-precision quantity in the original report.')
    return format(value, 'f')


def _concept(obj):
    """Keep the original label and at most one fully identified coding."""
    _require(isinstance(obj, dict))
    codes = _many(obj, 'coding')
    _require(len(codes) <= 1, 'Review a concept with more than one coding before conversion.')
    item = codes[0] if codes else {}
    label = obj.get('text') or item.get('display') or item.get('code')
    system = _text(item['system']) if 'system' in item else ''
    code = _text(item['code']) if 'code' in item else ''
    _require(not system or code)
    _require('|' not in system + code)
    return _text(label), _text(system + '|' + code) if system else code, system


def _dimension(concept, limit=160):
    # Identical display labels need not mean the same method or specimen type.
    label, code, _ = _concept(concept)
    return _text(label + (' [' + code + ']' if code else ''), limit)


def _note_text(resource):
    return '\n'.join(_text(entry.get('text'), 2000) for entry in _many(resource, 'note'))


def _quantity(item):
    _require(isinstance(item, dict))
    unit_code = _text(item['code'], 48) if 'code' in item else ''
    unit = _text(item.get('unit', unit_code), 48)
    _require(bool(item.get('system')) == bool(unit_code), 'A coded unit requires both system and code.')
    _require(item.get('system', 'http://unitsofmeasure.org') == 'http://unitsofmeasure.org',
             'Review a unit from an unsupported coding system.')
    comparator = item.get('comparator', '')
    _require(comparator in ('', '<', '<=', '>', '>='))
    return comparator + _number(item.get('value')), unit, unit_code


def _reading(item, row, meta, warn):
    choices = [key for key in item if key.startswith('value') or key == 'dataAbsentReason']
    _require(len(choices) == 1, 'Review an ambiguous observation value.')
    field = choices[0]
    value = item[field]
    if field == 'valueQuantity':
        row['value'], row['unit'], meta['unitCode'] = _quantity(value)
        ranges = _many(item, 'referenceRange')
        if len(ranges) == 1 and set(ranges[0]) <= {'low', 'high'}:
            for key, limit in ranges[0].items():
                number, unit, code = _quantity(limit)
                _require(not limit.get('comparator') and unit == row['unit']
                         and (not code or not meta['unitCode'] or code == meta['unitCode']),
                         'A reference limit uses a different unit or a comparator.')
                row[key] = number
            _require(not row['low'] or not row['high'] or Decimal(row['low']) <= Decimal(row['high']),
                     'The reported interval is reversed.')
        elif ranges:
            warn('Check complex or conditional reference intervals in the report. No limits were selected.')
    else:
        row['status'] = 'missing'
        if field == 'dataAbsentReason':
            message = 'Data absent. ' + _concept(value)[0]
        else:
            if field == 'valueCodeableConcept':
                label, code, _ = _concept(value)
                value = label + (' [' + code + ']' if code else '')
            elif field == 'valueBoolean' and isinstance(value, bool):
                value = str(value).lower()
            elif field != 'valueString':
                raise ValueError('Unsupported observation value type. Review the original locally.')
            meta['qualitative'] = _text(value, 512)
            message = 'Qualitative result. ' + meta['qualitative']
        row['note'] = '\n'.join(filter(None, [message, row['note']]))
    flags = _many(item, 'interpretation')
    if flags:
        _require(len(flags) == 1, 'Review multiple interpretations on one observation.')
        row['flag'] = _text(_concept(flags[0])[0], 80)


class _Index:
    """Look up only literal references in this file. Never match by display name."""
    def __init__(self, doc, issuer, warn):
        if doc.get('resourceType') == 'Bundle':
            _require(doc.get('type') in ('collection', 'document', 'searchset'),
                     'Choose an R4 collection, document or searchset, not a transaction or history.')
            entries = _many(doc, 'entry')
            if any(link.get('relation') == 'next' for link in _many(doc, 'link')):
                warn('The search points to another page. Review additional pages separately.')
        else:
            entries = [{'resource': doc}]
        _require(0 < len(entries) <= 10000, 'Choose between one and 10,000 FHIR resources.')
        self.base, self.resources, self.aliases = '', {}, {}
        if issuer.startswith('https://'):
            _require(_REST.fullmatch(issuer.rstrip('/') + '/Patient/test'),
                     'Use an HTTPS server base without credentials, query or fragment.')
            self.base = issuer.rstrip('/')
        self.patient = None
        for entry in entries:
            resource = entry.get('resource')
            _require(isinstance(resource, dict))
            kind = _text(resource.get('resourceType'))
            _require(re.fullmatch(r'[A-Z][A-Za-z0-9]*', kind))
            _require(not resource.get('contained'), 'Resolve contained resources before conversion.')
            url = entry.get('fullUrl', '')
            if url:
                _text(url, 512)
            rest = _REST.fullmatch(url)
            if rest:
                base, path = rest.groups()
                _require(not any(p in ('.', '..') for p in base.split('/')))
                _require(issuer.rstrip('/') == base,
                         'Set issuer to the exact HTTPS FHIR server base, including its path before ResourceType/id.')
                identifier = resource.get('id', path.split('/')[1])
                _require(path == kind + '/' + _identifier(identifier), 'A resource and fullUrl disagree.')
            else:
                _require(not url or re.fullmatch(r'urn:uuid:[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}', url),
                         'Use local resource IDs, an HTTPS REST fullUrl or an in-file UUID.')
                path = kind + '/' + _identifier(resource.get('id'))
            _require(path not in self.resources and url not in self.aliases,
                     'Repeated FHIR resource. Reconcile each revision separately.')
            self.resources[path] = resource
            if url:
                self.aliases[url] = path
        patients = set()
        for path, resource in self.resources.items():
            kind = resource['resourceType']
            if kind == 'Patient':
                patients.add(path)
            if kind in _CLINICAL:
                _require('subject' in resource, 'Every clinical resource needs an explicit patient.')
            for field in ('subject', 'patient'):
                if field in resource:
                    patients.add(self.ref(resource[field], 'Patient'))
            if kind not in _CLINICAL and kind not in ('Patient', 'Organization', 'Medication'):
                warn('An unsupported resource type was skipped. Check the source inventory.')
        _require(len(patients) == 1, 'Use a single, verifiable patient per FHIR file.')
        self.patient = patients.pop()

    def ref(self, obj, kind):
        _require(isinstance(obj, dict))
        ref = _text(obj.get('reference'), 512)
        _require(not obj.get('type') or obj['type'] in (kind, 'http://hl7.org/fhir/StructureDefinition/' + kind),
                 'FHIR reference type mismatch.')
        if ref in self.aliases:
            ref = self.aliases[ref]
        elif self.base and ref.startswith(self.base + '/'):
            ref = ref[len(self.base) + 1:]
        _require(ref.startswith(kind + '/') and _identifier(ref[len(kind) + 1:]),
                 'Use an unambiguous reference in the same FHIR source.')
        return ref


def _revision(resource):
    meta = resource.get('meta', {})
    _require(isinstance(meta, dict))
    return _identifier(meta['versionId']) if 'versionId' in meta else ''


def _visit(resource):
    period = resource.get('period', {})
    _require(isinstance(period, dict))
    start = _stamp(period.get('start'))
    end = _stamp(period['end']) if 'end' in period else ''
    _require(not end or start[:10] <= end[:10], 'Encounter dates are reversed.')
    if 'T' in start and 'T' in end:
        def instant(text):
            return datetime.fromisoformat(text[:19] + ('+00:00' if text.endswith('Z') else text[-6:]))
        def fraction(text):
            return text[20:].split('Z')[0].split('+')[0].split('-')[0].ljust(9, '0') if text[19] == '.' else '0' * 9
        _require((instant(start), fraction(start)) <= (instant(end), fraction(end)),
                 'Encounter times are reversed.')
    category = resource.get('class', {})
    _require(isinstance(category, dict))
    code = category.get('code', '')
    types = _many(resource, 'type')
    names = [_concept(t)[0] for t in types]
    original = _text(category.get('display') or code or 'Encounter')
    kind = names[0] if len(names) == 1 else original
    broad = 'Other'
    if category.get('system') == 'http://terminology.hl7.org/CodeSystem/v3-ActCode':
        broad = {'EMER': 'Emergency', 'IMP': 'Admission', 'VR': 'Telehealth'}.get(code, 'Other')
    detail = ' · '.join([original, resource['status']] + names + [start] + ([end] if end else []))
    return kind, broad, start, end, detail


def _observations(index, path, source, document, issuer, visit_id, warn):
    status = source.get('status')
    if status not in ('final', 'corrected', 'amended'):
        warn('Non-final, cancelled, erroneous or unknown observations were excluded. Check for withdrawals.')
        return
    if source.get('hasMember'):
        warn('Review panel membership in the original. Included members are processed only once as observations.')
    stamp = _stamp(source.get('effectiveDateTime'))
    issued = _stamp(source['issued']) if 'issued' in source else ''
    method = _dimension(source['method'], 512) if 'method' in source else ''
    performers = _many(source, 'performer')
    _require(len(performers) <= 1, 'Review the originating lab when multiple performers are present.')
    origin = 'FHIR import'
    if performers:
        p = performers[0]
        if 'reference' in p:
            reference = index.ref(p, 'Organization')
            label = p.get('display') or index.resources.get(reference, {}).get('name')
            origin = _text(_text(label) + ' [' + reference + ']') if label else reference
        elif 'display' in p:
            origin = _text(p['display'])
    if origin == 'FHIR import':
        warn('A performer was not identified. Confirm the originating source before comparing.')
    specimen = accession = ''
    if 'specimen' in source:
        ref = source['specimen']
        _require(isinstance(ref, dict))
        if 'reference' in ref:
            key = index.ref(ref, 'Specimen')
            item = index.resources.get(key, {})
            if 'type' in item:
                specimen = _dimension(item['type'])
            else:
                _require('display' in ref, 'Review the specimen type in the source before converting.')
                specimen = _text(ref['display'])
                warn('A specimen type was unavailable. Verify the supplied specimen display.')
            if 'accessionIdentifier' in item:
                accession = _text(item['accessionIdentifier'].get('value'))
        else:
            specimen = _text(ref.get('display'))
    lab = any(code.get('system') == 'http://terminology.hl7.org/CodeSystem/observation-category'
              and code.get('code') == 'laboratory'
              for category in _many(source, 'category') for code in _many(category, 'coding'))
    if not source.get('category'):
        warn('Uncategorized observations are not counted as confirmed laboratory results.')
    parent = _concept(source.get('code'))[0]
    components = _many(source, 'component')
    readings = [(part, '/component/' + str(i)) for i, part in enumerate(components)]
    if any(k.startswith('value') or k == 'dataAbsentReason' for k in source):
        readings.insert(0, (source, ''))
    if not readings:
        _require(source.get('hasMember'), 'An observation lacks a supported value or panel members.')
    if components and any(k in source for k in ('referenceRange', 'interpretation')) and readings[0][1]:
        warn('Panel-level ranges and interpretations were not assigned to individual components.')
    seen = set()
    _require(len(readings) <= 5000, 'Request a smaller panel.')
    comment = _note_text(source)
    if comment:
        _text(comment, 2000)
    for part, suffix in readings:
        label, code, system = _concept(part.get('code'))
        identity = ('main',)
        if suffix:
            if 'id' in part:
                identity = ('component-id', _identifier(part['id']))
            else:
                identity = ('component-code', code) if code else ('component-label', label)
            _require(identity not in seen, 'Ambiguous panel components. Confirm distinct component identifiers.')
            seen.add(identity)
        row = dict(patient=index.patient, date=stamp[:10], time=stamp[11:], test=label,
                   value='', unit='', low='', high='', source=origin, flag='',
                   status='final' if status == 'final' else 'corrected', note=comment,
                   code=code, specimen=specimen, panel=parent if suffix else '')
        meta = dict(id=_token(issuer, index.patient, path, identity), document=document,
                    issued=issued, revision=_revision(source), accession=accession, method=method,
                    qualitative='', system=system, unitCode='', locator=path + suffix,
                    visitId=visit_id, lab=lab)
        _reading(part, row, meta, warn)
        if status != 'final':
            row['note'] = ('FHIR status ' + status + '. ' + row['note']).strip()
        if row['note']:
            _text(row['note'], 2000)
        yield dict(row=row, meta=meta)


def _narrative(index, resource, warn):
    """Return a sourced entry. Do not infer use, current medication or a diagnosis."""
    kind = resource['resourceType']
    when = ''
    # The family's print selection retains the note body but omits metadata.
    # A cancelled order or not-done administration must keep that qualification.
    status = _text(resource['status'], 80) if 'status' in resource else ''
    if kind != 'Condition' and not status:
        warn('Review entries with no supplied status against the original document.')
    parts = [kind if kind == 'Condition' else kind + ' · ' + (status or 'status unavailable')]
    if kind == 'DiagnosticReport':
        category = 'Report'
        when = resource.get('effectiveDateTime', '')
        period = resource.get('effectivePeriod', {})
        if period:
            when = period.get('start', '')
            parts.append('Period ' + ' – '.join(_stamp(period[k]) for k in ('start', 'end') if k in period))
        if 'issued' in resource:
            parts.append('Issued ' + _stamp(resource['issued']))
        parts.append(_concept(resource.get('code'))[0])
        if 'conclusion' in resource:
            parts.append(_text(resource['conclusion'], 3000))
        pointers = [index.ref(x, 'Observation') for x in _many(resource, 'result')]
        if pointers:
            parts.append('References ' + ', '.join(pointers))
            if any(p not in index.resources for p in pointers):
                warn('A referenced observation was not included in this file.')
        if 'presentedForm' in resource:
            warn('Report attachments were not opened or imported.')
    elif kind == 'DocumentReference':
        category = 'Report'
        when = resource.get('date', '')
        parts.append(_text(resource.get('description', 'Document reference only'), 3000))
        warn('Document descriptions only. Referenced content and attachments were not opened.')
    elif kind == 'Condition':
        category = 'Evidence'
        when = resource.get('recordedDate', '')
        for name in ('code', 'clinicalStatus', 'verificationStatus'):
            if name in resource:
                label, code, _ = _concept(resource[name])
                parts.append(' '.join([label, code]).strip())
        parts.append('Recorded entry. Check status and supporting evidence.')
    else:
        category = 'Order' if kind == 'MedicationRequest' else 'Medication'
        if 'medicationCodeableConcept' in resource:
            _require('medicationReference' not in resource)
            concept = resource['medicationCodeableConcept']
        else:
            med = resource.get('medicationReference')
            _require(isinstance(med, dict))
            concept = {}
            if 'reference' in med:
                concept = index.resources.get(index.ref(med, 'Medication'), {}).get('code', {})
            if not concept:
                concept = {'text': med.get('display')}
        label, code, _ = _concept(concept)
        parts.append(' '.join([label, code]).strip())
        if category == 'Order':
            if resource.get('intent') != 'order' or resource.get('doNotPerform'):
                category = 'Medication'
            when = resource.get('authoredOn', '')
            if 'intent' in resource:
                parts.append(_text(resource['intent']))
            if resource.get('doNotPerform'):
                parts.append('Do not perform')
        else:
            when = resource.get('effectiveDateTime', '')
            if 'effectivePeriod' in resource:
                period = resource['effectivePeriod']
                when = period.get('start', '')
                for key in ('start', 'end'):
                    if key in period:
                        parts.append(key + ' ' + _stamp(period[key]))
        parts.append('Check the original for directions, administration and current use.')
        warn('Medication entries are source summaries. Doses, schedules and use were not reconstructed.')
    if when:
        parts.append(_stamp(when))
    text = '\n'.join(filter(None, parts + [_note_text(resource)]))
    return category, when[:10], text


def _convert(raw, issuer, document):
    _require(_text(issuer, 256) == issuer and _text(document, 512) == document)
    _require(not issuer.endswith('/'), 'Use a stable issuer without a trailing slash.')
    warnings = []

    def warn(message):
        if message not in warnings:
            warnings.append(message)

    index = _Index(_load(raw), issuer, warn)
    if any('extension' in r or 'text' in r for r in index.resources.values()):
        warn('This reader uses selected structured fields only. Review extensions and narratives locally.')
    results, notes, encounters, visits = [], [], [], {}

    def note(path, kind, day, text, **extra):
        src = index.resources[path]
        entry = dict(id=_token(issuer, index.patient, path), kind=kind, date=day,
                     text=_text(text, 4000), source=path, **extra)
        if 'status' in src:
            entry['status'] = _text(src['status'], 80)
        entry['revision'] = _token(_revision(src), json.dumps(entry, sort_keys=True))
        notes.append(entry)
        return entry['id']

    for path, src in index.resources.items():
        if src['resourceType'] != 'Encounter':
            continue
        if src.get('status') not in ('in-progress', 'onleave', 'finished'):
            warn('Planned, cancelled or unverified encounters were not used as visits.')
            continue
        original, broad, start, end, detail = _visit(src)
        episode = _many(src, 'episodeOfCare')
        _require(len(episode) <= 1, 'Review an encounter associated with multiple episodes.')
        episode_id = _token(issuer, index.patient, index.ref(episode[0], 'EpisodeOfCare')) if episode else ''
        details = {'through': end[:10]} if end else {}
        visit_id = note(path, 'Visit', start[:10], detail, encounterKind=broad, **details)
        visits[path] = visit_id
        encounters.append(dict(id=visit_id, kind=original, start=start, end=end, episodeId=episode_id))
        _require(len(notes) <= 1000, 'Use at most 1,000 entries.')

    for path, src in index.resources.items():
        kind = src['resourceType']
        if kind not in _CLINICAL or kind in ('Encounter', 'Specimen'):
            continue
        verification = src.get('verificationStatus', {}) if kind == 'Condition' else {}
        is_error = any(item.get('code') == 'entered-in-error' for item in _many(verification, 'coding'))
        if src.get('status') == 'entered-in-error' or is_error:
            warn('Entries marked in error were skipped. Check earlier imports for withdrawals.')
            continue
        visit_id = ''
        link = 'context' if kind in ('MedicationAdministration', 'MedicationStatement') else 'encounter'
        if link in src:
            visit_id = visits.get(index.ref(src[link], 'Encounter'), '')
            if not visit_id:
                warn('An encounter reference could not be resolved. No link was added.')
        if kind == 'Observation':
            for reading in _observations(index, path, src, document, issuer, visit_id, warn):
                results.append(reading)
                _require(len(results) <= 5000, 'Use at most 5,000 results.')
        else:
            category, when, text = _narrative(index, src, warn)
            note(path, category, when, text, **({'visitId': visit_id} if visit_id else {}))
        _require(len(results) <= 5000 and len(notes) <= 1000, 'Split the FHIR record before importing.')
    _require(results or notes, 'No supported observations or notes in this file.')
    _require(len(notes) <= 1000, 'Use at most 1,000 entries.')
    return dict(format='lhv-intake-1', patient=index.patient, issuer=issuer,
                results=results, notes=notes, encounters=encounters, warnings=warnings)


def parse(raw: bytes, *, issuer: str, document: str) -> dict:
    """Build one local intake package without touching the filesystem or network."""
    try:
        return _convert(raw, issuer, document)
    except (TypeError, AttributeError, KeyError, IndexError, ArithmeticError, UnicodeError):
        raise ValueError('Unexpected FHIR fields. Review the original document locally.') from None
