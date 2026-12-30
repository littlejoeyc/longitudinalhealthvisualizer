# SPDX-License-Identifier: 0BSD
"""Offline, bounded FHIR R4 extraction. No URLs are fetched or HTML parsed."""
from datetime import date, datetime
from decimal import Decimal
from hashlib import sha256
import json
import re
from typing import Optional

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
             'Condition', 'Specimen', 'EpisodeOfCare'}


def _require(ok, reason='Unexpected FHIR field or structure. Check the original locally.'):
    if not ok:
        raise ValueError(reason)


def _object(pairs):
    result = dict(pairs)
    _require(len(result) == len(pairs), 'Repeated FHIR JSON key.')
    return result


def _decimal(token):
    _require(len(token) <= 64)
    return Decimal(token)


def _load(raw):
    maximum = 16 * 1024 * 1024
    _require(isinstance(raw, (bytes, str)) and len(raw) <= maximum
             and (isinstance(raw, bytes) or len(raw.encode('utf-8')) <= maximum),
             'Use a UTF-8 FHIR file up to 16 MiB.')
    try:
        text = raw.decode('utf-8-sig') if isinstance(raw, bytes) else raw.removeprefix('\ufeff')
        doc = json.loads(text, object_pairs_hook=_object, parse_int=_decimal, parse_float=_decimal,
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
            _require(not any(re.search(r'[\ud800-\udfff]', key) for key in item))
            stack.extend((x, depth + 1) for x in item.values())
        elif isinstance(item, list):
            stack.extend((x, depth + 1) for x in item)
        elif isinstance(item, str):
            _require(not re.search(r'[\ud800-\udfff]', item))
    _require(isinstance(doc, dict) and 'format' not in doc)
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
    if field == 'valueInteger':
        _require(isinstance(value, Decimal) and value.as_tuple().exponent == 0 and -2147483648 <= value <= 2147483647)
        row['value'], row['unit'], meta['representation'] = str(value), '1', 'Integer'
    elif field == 'valueQuantity':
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
            label, code, _ = _concept(value)
            meta['absent'] = _text(label + (' [' + code + ']' if code else ''), 512)
            message = 'Data absent. ' + label
        else:
            if field == 'valueCodeableConcept':
                label, code, system = _concept(value)
                if system:
                    meta['answerCode'] = code
                if value.get('coding') and value['coding'][0].get('version'):
                    meta['answerVersion'] = _text(value['coding'][0]['version'])
                value = label + (' [' + code + ']' if code else '')
            elif field == 'valueBoolean' and isinstance(value, bool):
                value = str(value).lower()
            elif field != 'valueString':
                raise ValueError('Unsupported observation value type. Review the original locally.')
            meta['representation'] = field[5:]
            meta['qualitative'] = _text(value, 512)
            message = 'Qualitative result. ' + meta['qualitative']
        row['note'] = '\n'.join(filter(None, [message, row['note']]))
    flags = _many(item, 'interpretation')
    if flags:
        _require(len(flags) == 1, 'Review multiple interpretations on one observation.')
        label, code, _ = _concept(flags[0])
        row['flag'] = _text(label, 80)
        if code:
            meta['interpretation'] = code


def _issuer(value):
    """Accept a plain source label or one HTTPS service base, never a sign-in URL."""
    _require(_text(value, 256) == value and not value.endswith('/'),
             'Use a stable issuer without a trailing slash.')
    if not value.startswith('https://'):
        _require(not re.search(r'[/\\?#@]', value)
                 and not re.match(r'(?:https?|file|data|javascript|combined):', value, re.I),
                 'Use a stable source label or an exact HTTPS FHIR server base.')
        return ''
    authority, *path = value[8:].split('/')
    host, _, port = authority.partition(':')
    _require(_REST.fullmatch(value + '/Patient/test') and len(host) <= 253
             and all(re.fullmatch(r'[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?', label)
                     for label in host.split('.'))
             and (not port or 0 < int(port) <= 65535)
             and not any(p in ('.', '..', '_history') for p in path),
             'Use an HTTPS server base without credentials, query or fragment.')
    return value


class IssuerRequired(ValueError):
    """The export has no shared service base. Never fall back to a display name."""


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
        self.base = _issuer(issuer) if issuer is not None else ''
        self.resources, self.aliases = {}, {}
        self.patient = None
        for entry in entries:
            resource = entry.get('resource')
            _require(isinstance(resource, dict))
            kind = _text(resource.get('resourceType'))
            _require(kind == resource['resourceType'] and re.fullmatch(r'[A-Z][A-Za-z0-9]*', kind))
            _require(not _many(resource, 'contained'), 'Resolve contained resources before conversion.')
            url = entry.get('fullUrl', '')
            if url != '':
                _require(_text(url, 512) == url)
            rest = _REST.fullmatch(url)
            if rest:
                base, path = rest.groups()
                if issuer is None and not self.base:
                    self.base = _issuer(base)
                _require(self.base == base,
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
        self.issuer = issuer if issuer is not None else self.base
        if not self.issuer:
            raise IssuerRequired('Supply a verified issuing system for this file.')
        patients, skipped = set(), {}
        for path, resource in self.resources.items():
            kind = resource['resourceType']
            if kind == 'Patient':
                patients.add(path)
            if kind in _CLINICAL:
                owner = 'patient' if kind == 'EpisodeOfCare' else 'subject'
                _require(owner in resource, 'Every clinical resource needs an explicit patient.')
            for field in ('subject', 'patient'):
                if field in resource:
                    patients.add(self.ref(resource[field], 'Patient'))
            if kind not in _CLINICAL and kind not in ('Patient', 'Organization', 'Medication'):
                skipped[kind] = skipped.get(kind, 0) + 1
        _require(len(patients) == 1, 'Use a single, verifiable patient per FHIR file.')
        self.patient = patients.pop()
        # Even a withdrawal can affect previously imported readings.
        for resource in self.resources.values():
            if resource['resourceType'] == 'Observation':
                for focus in _many(resource, 'focus'):
                    _require(self.ref(focus, 'Patient') == self.patient,
                             'Review observations with a different focus from the chart owner.')
        for kind, count in sorted(skipped.items()):
            warn(f'Unsupported FHIR type {kind} · {count} skipped. Review the original separately.')

    def ref(self, obj, *kinds):
        _require(isinstance(obj, dict))
        ref = _text(obj.get('reference'), 512)
        _require(ref == obj['reference'])
        if ref in self.aliases:
            ref = self.aliases[ref]
        elif self.base and ref.startswith(self.base + '/'):
            ref = ref[len(self.base) + 1:]
        kind, _, key = ref.partition('/')
        _require(kind in kinds and _identifier(key),
                 'Use an unambiguous reference in the same FHIR source.')
        _require('type' not in obj or obj['type'] in (kind, 'http://hl7.org/fhir/StructureDefinition/' + kind),
                 'FHIR reference type mismatch.')
        return ref


def _revision(resource):
    meta = resource.get('meta', {})
    _require(isinstance(meta, dict))
    return _identifier(meta['versionId']) if 'versionId' in meta else ''


def _updated(resource, entry):
    # Do not substitute collection or issue time for a source revision instant.
    meta = resource.get('meta', {})
    if 'lastUpdated' in meta:
        entry['updated'] = _stamp(meta['lastUpdated'])
        _require('T' in entry['updated'], 'A FHIR update needs a time with seconds and an explicit zone.')


def _period(period):
    _require(isinstance(period, dict))
    start = _stamp(period['start']) if 'start' in period else ''
    end = _stamp(period['end']) if 'end' in period else ''
    _require(not end or start[:10] <= end[:10], 'Period dates are reversed.')
    if 'T' in start and 'T' in end:
        def instant(text):
            return datetime.fromisoformat(text[:19] + ('+00:00' if text.endswith('Z') else text[-6:]))
        def fraction(text):
            return text[20:].split('Z')[0].split('+')[0].split('-')[0].ljust(9, '0') if text[19] == '.' else '0' * 9
        _require((instant(start), fraction(start)) <= (instant(end), fraction(end)),
                 'Period times are reversed.')
    return start, end


def _visit(resource):
    start, end = _period(resource.get('period', {}))
    _require(start, 'Use an encounter with an explicit start.')
    category = resource.get('class', {})
    _require(isinstance(category, dict))
    code = category.get('code', '')
    types = _many(resource, 'type')
    names = [_concept(t)[0] for t in types]
    original = _text(category.get('display') or code or 'Encounter')
    kind = names[0] if len(names) == 1 else original
    broad = 'Other'
    if category.get('system') == 'http://terminology.hl7.org/CodeSystem/v3-ActCode':
        broad = {'EMER': 'Emergency', 'IMP': 'Admission', 'ACUTE': 'Admission', 'NONAC': 'Admission', 'VR': 'Telehealth', 'AMB': 'Clinic'}.get(code, 'Other')
    detail = ' · '.join([original, resource['status']] + names + [start] + ([end] if end else []))
    return kind, broad, start, end, detail


def _episode(index, resource):
    # The episode is a separate source note, never an extra visit. Its stable
    # ID matches the episodeId on each explicitly associated encounter.
    status = _text(resource.get('status'), 80)
    start, end = _period(resource.get('period', {}))
    parts = ['EpisodeOfCare · ' + status]
    parts.extend('Type ' + _dimension(item, 512) for item in _many(resource, 'type'))
    if start:
        parts.append('Start ' + start)
    if end:
        parts.append('End ' + end)
    if 'managingOrganization' in resource:
        org = resource['managingOrganization']
        _require(isinstance(org, dict))
        label = org.get('display')
        if 'reference' in org:
            path = index.ref(org, 'Organization')
            label = label or index.resources.get(path, {}).get('name')
            label = _text(label) + ' [' + path + ']' if label else path
        else:
            label = _text(label)
        parts.append('Managing organization ' + label)
    return start[:10], '\n'.join(parts)


def _observation_term(obj):
    codes = _many(obj, 'coding')
    if len(codes) < 2:
        return (*_concept(obj), '', codes[0].get('version') if codes else '')
    primary = [c for c in codes if c.get('system') in ('http://loinc.org', 'https://loinc.org', 'urn:oid:2.16.840.1.113883.6.1')]
    _require(len(codes) <= 16 and len(primary) == 1, 'Review competing observation identifiers in the source.')
    translations = []
    for c in codes:
        label, code, system = _concept({'coding': [c]})
        _require(system and code)
        translations.append([code, _text(c['version']) if c.get('version') else '', label])
    return (*_concept(dict(obj, coding=primary)),
            _text(json.dumps(translations, ensure_ascii=False, separators=(',', ':')), 8192), primary[0].get('version'))


def _observations(index, path, source, document, issuer, visit_id, warn):
    status = source.get('status')
    if status not in ('final', 'corrected', 'amended'):
        warn('Preliminary or unsupported observation statuses were excluded. Check the original.')
        return
    members = _many(source, 'hasMember')
    if members:
        warn('Review panel membership in the original. Included members are processed only once as observations.')
        for member in members:
            if index.ref(member, 'Observation') not in index.resources:
                warn('A referenced panel member was not included in this file. Check the original report.')
    _require(not any(k.startswith('effective') and k != 'effectiveDateTime' for k in source),
             'Review competing observation dates.')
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
    body_site = _dimension(source['bodySite'], 512) if 'bodySite' in source else ''
    # Match the viewer's site labels in saved results and series keys.
    from_specimen, from_both = 'Specimen collection · ', 'Observation and specimen collection · '
    _require(not body_site.startswith((from_specimen, from_both)),
             'Review an observation site that overlaps a reserved collection label.')
    specimen = accession = collected = ''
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
            if 'collection' in item:
                c = item['collection']
                _require(isinstance(c, dict))
                if 'bodySite' in c:
                    site = _dimension(c['bodySite'], 512)
                    _require(not body_site or body_site == site,
                             'Observation and specimen collection sites differ. Review the source before converting this file.')
                    body_site = _text((from_both if body_site else from_specimen) + site, 512)
                if 'collectedPeriod' in c:
                    _require('collectedDateTime' not in c, 'Review competing specimen collection times.')
                    warn('Check the specimen collection period in the source. Only observation time was plotted.')
                elif 'collectedDateTime' in c:
                    collected = _stamp(c['collectedDateTime'])
                    if collected != stamp:
                        warn('Specimen collection and observation timestamps differ. Check both before comparing.')
            if 'accessionIdentifier' in item:
                accession = _text(item['accessionIdentifier'].get('value'))
        else:
            specimen = _text(ref.get('display'))
    lab = any(code.get('system') == 'http://terminology.hl7.org/CodeSystem/observation-category'
              and code.get('code') == 'laboratory'
              for category in _many(source, 'category') for code in _many(category, 'coding'))
    if not source.get('category'):
        warn('Uncategorized observations are not counted as confirmed laboratory results.')
    parent = _observation_term(source.get('code'))[0]
    components = _many(source, 'component')
    readings = [(part, '/component/' + str(i)) for i, part in enumerate(components)]
    if any(k.startswith('value') or k == 'dataAbsentReason' for k in source):
        readings.insert(0, (source, ''))
    if not readings:
        _require(members, 'An observation lacks a supported value or panel members.')
    if components and any(k in source for k in ('referenceRange', 'interpretation')) and readings[0][1]:
        warn('Panel-level ranges and interpretations were not assigned to individual components.')
    seen = set()
    _require(len(readings) <= 5000, 'Request a smaller panel.')
    comment = _note_text(source)
    if comment:
        _text(comment, 2000)
    for part, suffix in readings:
        label, code, system, translations, version = _observation_term(part.get('code'))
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
        meta['sourceStatus'] = status
        if version:
            meta['codeVersion'] = _text(version)
        if translations:
            meta['translations'] = translations
        if any(c.get('code') == 'social-history' and c.get('system') == 'http://terminology.hl7.org/CodeSystem/observation-category'
               for group in source.get('category', []) for c in group.get('coding', [])):
            meta['categoryCode'] = 'social-history'
        if body_site:
            meta['bodySite'] = body_site
        if collected:
            meta.update(effective=stamp, collected=collected)
        _updated(source, meta)
        _reading(part, row, meta, warn)
        if status != 'final':
            row['note'] = ('FHIR status ' + status + '. ' + row['note']).strip()
        if row['note']:
            _text(row['note'], 2000)
        yield dict(row=row, meta=meta)


def _medicine_quantity(item):
    value, unit, code = _quantity(item)
    _require(item['value'] >= 0, 'Review a negative medication quantity in the original.')
    return value + ' ' + unit + (' [' + code + ']' if code and code != unit else '')


def _medicine_amounts(item, administration=False):
    """Keep each quantity, range or ratio together with its own unit and role."""
    if 'type' in item:
        yield 'Amount type ' + _dimension(item['type'], 512)
    for label, fields in [('Dose', ('dose',) if administration else ('doseQuantity', 'doseRange')),
                          ('Rate', ('rateQuantity', 'rateRatio', 'rateRange'))]:
        keys = [key for key in fields if key in item]
        _require(len(keys) <= 1, 'Review competing dose or rate fields in the original.')
        if not keys:
            continue
        key = keys[0]
        amount = item[key]
        _require(isinstance(amount, dict))
        if key.endswith('Range'):
            limits = [k + ' ' + _medicine_quantity(amount[k]) for k in ('low', 'high') if k in amount]
            _require(limits)
            reason = 'Review a reversed or inconsistent medication range.'
            _require(not any(amount.get(k, {}).get('comparator') for k in ('low', 'high')), reason)
            if len(limits) == 2:
                low, high = amount['low'], amount['high']
                _, unit, code = _quantity(low)
                _, unit_high, code_high = _quantity(high)
                _require(low['value'] <= high['value'] and unit == unit_high
                         and (not code or not code_high or code == code_high), reason)
            yield label + ' range · ' + ' · '.join(limits)
        elif key == 'rateRatio':
            a, b = amount.get('numerator'), amount.get('denominator')
            value = _medicine_quantity(a) + ' / ' + _medicine_quantity(b)
            _require(b['value'] > 0, 'Review a rate with a zero denominator.')
            yield label + ' ' + value
        else:
            yield label + ' ' + _medicine_quantity(amount)


def _positive_integer(value):
    shown = _number(value)
    _require(value > 0 and value == int(value), 'Use positive whole numbers for sequence, count and frequency.')
    return shown


def _schedule(timing, check_fields):
    """Display supplied repeat fields literally. Never expand a schedule into administrations."""
    check_fields(timing, {'event', 'repeat', 'code'})
    if 'code' in timing:
        yield 'Schedule ' + _dimension(timing['code'], 512)
    events = timing.get('event', [])
    _require(isinstance(events, list))
    for event in events:
        yield 'Scheduled event ' + _stamp(event)
    repeat = timing.get('repeat', {})
    fields = ('count', 'countMax', 'duration', 'durationMax', 'durationUnit', 'frequency',
              'frequencyMax', 'period', 'periodMax', 'periodUnit', 'dayOfWeek', 'timeOfDay', 'when', 'offset')
    check_fields(repeat, set(fields) | {'boundsPeriod'})
    for name in ('duration', 'period'):
        if name in repeat or name + 'Max' in repeat:
            _require(name + 'Unit' in repeat, 'Review schedule duration or period with no unit.')
    if 'boundsPeriod' in repeat:
        start, end = _period(repeat['boundsPeriod'])
        if start:
            yield 'Schedule start ' + start
        if end:
            yield 'Schedule end ' + end
    details = []
    for name in fields:
        if name not in repeat:
            continue
        value = repeat[name]
        if name in ('dayOfWeek', 'timeOfDay', 'when'):
            _require(isinstance(value, list) and value)
            shown = ', '.join(_text(v, 48) for v in value)
        elif name.endswith('Unit'):
            shown = _text(value, 48)
        elif name in ('count', 'countMax', 'frequency', 'frequencyMax'):
            shown = _positive_integer(value)
        else:
            shown = _number(value)
            _require(value >= 0 and (name != 'offset' or value == int(value)))
        details.append(name + ' ' + shown)
    if details:
        yield 'Schedule repeat · ' + ' · '.join(details)


def _directions(resource, warn):
    """Use the correct R4 dosage shape and preserve the grouping of instructions."""
    partial = False

    def check_fields(item, supported):
        nonlocal partial
        _require(isinstance(item, dict))
        if set(item) - supported - {'id'}:
            partial = True

    kind = resource['resourceType']
    administration = kind == 'MedicationAdministration'
    field = 'dosageInstruction' if kind == 'MedicationRequest' else 'dosage'
    items = ([resource[field]] if field in resource else []) if administration else _many(resource, field)
    shared = {'text', 'route', 'site', 'method'}
    allowed = ({'dose', 'rateQuantity', 'rateRatio'} if administration else
               {'sequence', 'patientInstruction', 'additionalInstruction', 'timing', 'asNeededBoolean',
                'asNeededCodeableConcept', 'doseAndRate'})
    for i, item in enumerate(items, 1):
        check_fields(item, shared | allowed)
        if len(items) > 1:
            yield 'Instruction ' + str(i)
        if 'sequence' in item:
            yield 'Sequence ' + _positive_integer(item['sequence'])
        for key, caption in [('text', 'Directions'), ('patientInstruction', 'Patient instruction')]:
            if key in item:
                yield caption + ' ' + _text(item[key], 2000)
        for instruction in _many(item, 'additionalInstruction'):
            yield 'Additional instruction ' + _dimension(instruction, 512)
        for name in ('route', 'site', 'method'):
            if name in item:
                yield name.capitalize() + ' ' + _dimension(item[name], 512)
        if 'asNeededBoolean' in item:
            _require(isinstance(item['asNeededBoolean'], bool) and 'asNeededCodeableConcept' not in item)
            yield 'As needed ' + ('yes' if item['asNeededBoolean'] else 'no')
        if 'asNeededCodeableConcept' in item:
            yield 'As needed ' + _dimension(item['asNeededCodeableConcept'], 512)
        if 'timing' in item:
            yield from _schedule(item['timing'], check_fields)
        if administration:
            yield from _medicine_amounts(item, True)
        else:
            amounts = _many(item, 'doseAndRate')
            for j, amount in enumerate(amounts, 1):
                check_fields(amount, {'type', 'doseQuantity', 'doseRange', 'rateQuantity', 'rateRatio', 'rateRange'})
                if len(amounts) > 1:
                    yield 'Amount ' + str(j)
                yield from _medicine_amounts(amount)
    if partial:
        message = 'Some dosage fields were not included. Check the complete instructions in the original.'
        warn(message)
        yield message


def _medication_kind(resource):
    order = (resource['resourceType'] == 'MedicationRequest' and resource.get('intent') == 'order'
             and not resource.get('doNotPerform'))
    return 'Order' if order else 'Medication'


def _medication(index, resource, warn, episode_context, parts):
    kind = resource['resourceType']
    when = ''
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
    if kind == 'MedicationRequest':
        _require(isinstance(resource.get('doNotPerform', False), bool))
        if 'intent' in resource:
            parts.append(_text(resource['intent']))
        if resource.get('doNotPerform'):
            parts.append('Do not perform')
        if 'statusReason' in resource:
            parts.append('Status reason ' + _dimension(resource['statusReason'], 512))
        if 'authoredOn' in resource:
            when = _stamp(resource['authoredOn'])
            parts.append('Authored ' + when)
        parts.append('A request alone cannot confirm use or administration.')
    else:
        for reason in _many(resource, 'statusReason'):
            parts.append('Status reason ' + _dimension(reason, 512))
        if 'effectivePeriod' in resource:
            _require('effectiveDateTime' not in resource, 'Review competing medication dates.')
            when, end = _period(resource['effectivePeriod'])
            if when:
                parts.append('Effective start ' + when)
            if end:
                parts.append('Effective end ' + end)
        elif 'effectiveDateTime' in resource:
            when = _stamp(resource['effectiveDateTime'])
            parts.append('Effective ' + when)
        if kind == 'MedicationStatement':
            if 'dateAsserted' in resource:
                parts.append('Asserted ' + _stamp(resource['dateAsserted']))
            if 'informationSource' in resource:
                info = resource['informationSource']
                _require(isinstance(info, dict))
                if 'reference' in info:
                    ref = index.ref(info, 'Patient', 'Practitioner', 'PractitionerRole',
                                    'RelatedPerson', 'Organization')
                    _require(not ref.startswith('Patient/') or ref == index.patient,
                             'Check the patient named in the medication statement.')
                    parts.append('Information source ' + ref.split('/')[0])
                else:
                    parts.append('Information source ' + _text(info.get('display')))
            parts.append('A statement alone cannot confirm administration.')
        else:
            parts.append('Check the administration status and original details.')
    if episode_context:
        parts.append('Episode context ' + episode_context)
    parts.extend(_directions(resource, warn))
    warn('Medication entries show selected source fields. Verify directions, status and actual use in the original.')
    return _medication_kind(resource), when, label


def _narrative(index, resource, warn, episode_context=''):
    """Return a sourced entry. Do not infer use, current medication or a diagnosis."""
    kind = resource['resourceType']
    when = topic = ''
    # The family's print selection retains the note body but omits metadata.
    # A cancelled order or not-done administration must keep that qualification.
    status = _text(resource['status'], 80) if 'status' in resource else ''
    if kind != 'Condition' and not status:
        warn('Review entries with no supplied status against the original document.')
    parts = [kind if kind == 'Condition' else kind + ' · ' + (status or 'status unavailable')]
    if kind == 'DiagnosticReport':
        category = 'Report'
        when = _stamp(resource['effectiveDateTime']) if 'effectiveDateTime' in resource else ''
        period = resource.get('effectivePeriod', {})
        if period != {}:
            _require(not when, 'Review competing report dates.')
            when, end = _period(period)
            parts.append('Period ' + ' – '.join(filter(None, (when, end))))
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
        when = _stamp(resource['date']) if 'date' in resource else ''
        parts.append(_text(resource.get('description', 'Document reference only'), 3000))
        warn('Document descriptions only. Referenced content and attachments were not opened.')
    elif kind == 'Condition':
        category = 'Evidence'
        when = _stamp(resource['recordedDate']) if 'recordedDate' in resource else ''
        for name in ('code', 'clinicalStatus', 'verificationStatus'):
            if name in resource:
                label, code, _ = _concept(resource[name])
                parts.append(' '.join([label, code]).strip())
        parts.append('Recorded entry. Check status and supporting evidence.')
    else:
        category, when, topic = _medication(index, resource, warn, episode_context, parts)
    if when and not topic:
        parts.append(when)
    text = '\n'.join(filter(None, parts + [_note_text(resource)]))
    return category, when[:10], text, topic


def _convert(raw, issuer, document):
    _require(_text(document, 512) == document)
    warnings = []

    def warn(message):
        if message not in warnings:
            _require(len(warnings) < 1000, 'Split the file to review all FHIR warnings.')
            warnings.append(message)

    index = _Index(_load(raw), issuer, warn)
    issuer = index.issuer
    if any('extension' in r or 'text' in r for r in index.resources.values()):
        warn('This reader uses selected structured fields only. Review extensions and narratives locally.')
    results, notes, encounters, visits = [], [], [], {}

    def note(path, kind, day, text, **extra):
        _require(len(notes) < 1000, 'Use at most 1,000 entries.')
        src = index.resources[path]
        entry = dict(id=_token(issuer, index.patient, path), kind=kind, date=day,
                     text=_text(text, 4000), source=path, **extra)
        if 'status' in src:
            entry['status'] = _text(src['status'], 80)
        # Preserve existing note identities on an upgrade.
        entry['revision'] = _token(_revision(src), json.dumps(entry, sort_keys=True))
        if entry['kind'] != 'Withdrawal' and _revision(src):
            entry['sourceVersion'] = _revision(src)
        _updated(src, entry)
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
        episode_id = ''
        if episode:
            ref = index.ref(episode[0], 'EpisodeOfCare')
            target = index.resources.get(ref)
            if not target:
                warn('An episode reference has no source entry in this file. Only its identifier was retained.')
            if not target or target.get('status') != 'entered-in-error':
                episode_id = _token(issuer, index.patient, ref)
        details = {'through': end[:10]} if end else {}
        visit_id = note(path, 'Visit', start[:10], detail, encounterKind=broad, **details)
        visits[path] = visit_id
        encounters.append(dict(id=visit_id, kind=original, start=start, end=end, episodeId=episode_id))

    for path, src in index.resources.items():
        kind = src['resourceType']
        if kind not in _CLINICAL or kind in ('Encounter', 'Specimen'):
            continue
        if kind == 'Observation' and src.get('status') in ('cancelled', 'entered-in-error'):
            note(path, 'Withdrawal', '',
                 'Observation · ' + src['status'] + '. Do not use this result or its components.')
            warn('Withdrawn observations and their components move to History.')
            continue
        if (kind in ('DiagnosticReport', 'DocumentReference')
                and (src.get('status') == 'entered-in-error'
                     or (kind == 'DiagnosticReport' and src.get('status') == 'cancelled'))):
            note(path, 'Report', '', 'The source withdrew this report. Its earlier text is no longer current.')
            warn('A withdrawn report is excluded. Separately issued observations keep their own status.')
            continue
        if (src.get('status') == 'entered-in-error'
                and kind in ('MedicationRequest', 'MedicationAdministration', 'MedicationStatement')):
            # Keep the source identity for review without carrying forward
            # a withdrawn event, medication label, dose, date or visit.
            note(path, _medication_kind(src), '',
                 'This medication record was marked in error. Do not use it as evidence of treatment.',
                 topic='Withdrawn medication record')
            warn('A withdrawn medication record moves to History automatically.')
            continue
        verification = src.get('verificationStatus', {}) if kind == 'Condition' else {}
        is_error = any(item.get('code') == 'entered-in-error' for item in _many(verification, 'coding'))
        if src.get('status') == 'entered-in-error' or is_error:
            warn('Entries marked in error were skipped. Check earlier imports for withdrawals.')
            continue
        if kind == 'EpisodeOfCare':
            day, text = _episode(index, src)
            note(path, 'Clinical note', day, text, topic='Episode of care')
            continue
        visit_id = episode_context = ''
        link = 'context' if kind in ('MedicationAdministration', 'MedicationStatement') else 'encounter'
        if link in src:
            ref = (index.ref(src[link], 'Encounter', 'EpisodeOfCare') if link == 'context'
                   else index.ref(src[link], 'Encounter'))
            if ref.startswith('EpisodeOfCare/'):
                episode_context = ref
                warn('A medication names an episode of care. Its source reference was kept without assigning a visit.')
            elif ref in visits:
                visit_id = visits[ref]
            else:
                warn('An encounter reference could not be resolved. No link was added.')
        if kind == 'Observation':
            for reading in _observations(index, path, src, document, issuer, visit_id, warn):
                results.append(reading)
                _require(len(results) <= 5000, 'Use at most 5,000 results.')
        else:
            category, when, text, topic = _narrative(index, src, warn, episode_context)
            extra = {'visitId': visit_id} if visit_id else {}
            if topic:
                extra['topic'] = topic
            note(path, category, when, text, **extra)
    _require(results or notes, 'No supported observations or notes in this file.')
    return dict(format='lhv-intake-1', patient=index.patient, issuer=issuer,
                results=results, notes=notes, encounters=encounters, warnings=warnings)


def parse(raw: bytes, *, issuer: Optional[str] = None, document: str) -> dict:
    """Build one intake. Only a shared HTTPS fullUrl base can supply an omitted issuer."""
    try:
        return _convert(raw, issuer, document)
    except (TypeError, AttributeError, KeyError, IndexError, ArithmeticError, UnicodeError):
        raise ValueError('Unexpected FHIR fields. Review the original document locally.') from None
