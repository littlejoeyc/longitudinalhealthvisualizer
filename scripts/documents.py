# SPDX-License-Identifier: 0BSD
"""Offline CDA, XDM and ORU data readers. Never extract files or fetch URIs."""
import hashlib
import io
import json
import re
import stat
import zipfile
import zlib
from datetime import datetime
from xml.etree import ElementTree as ET

# Limits apply before expanding an archive, and to each document as it is read.
MIB = 1024 * 1024
MAX_XML = 12 * MIB
MAX_ZIP = 32 * MIB
MAX_TOTAL = 48 * MIB
CDA = '{urn:hl7-org:v3}'
XSI = '{http://www.w3.org/2001/XMLSchema-instance}type'
NS = {'c': 'urn:hl7-org:v3'}


class ORUWithdrawal(ValueError):
    """The message contains a withdrawal that cannot be staged safely."""
    guidance = ('ORU deletion or wrong-result notice (OBX-11 D/W). No output written. '
                'Earlier saved results are unchanged. Set aside affected results and summaries. '
                'Ask the issuer for a definitive export and reconcile before reuse.')

    def __init__(self):
        super().__init__(self.guidance)


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def digest(*parts):
    token = json.dumps(parts, ensure_ascii=True, separators=(',', ':')).encode()
    return hashlib.sha256(token).hexdigest()


class _BoundedTree(ET.TreeBuilder):
    def __init__(self):
        super().__init__()
        self.depth = self.count = 0

    def start(self, name, attrs):
        self.depth += 1
        self.count += 1
        require(self.count <= 200000 and self.depth <= 80 and len(attrs) <= 80,
                'Document exceeds XML complexity limits.')
        return super().start(name, attrs)

    def end(self, name):
        self.depth -= 1
        return super().end(name)

    def doctype(self, name, public_id, system_id):
        raise ValueError('XML document types are unsupported.')


def _xml(raw):
    require(0 < len(raw) <= MAX_XML, 'Check XML document size.')
    try:
        contents = raw.decode('utf-8-sig')
        require('\x00' not in contents and '<!DOCTYPE' not in contents and '<!ENTITY' not in contents,
                'Use UTF-8 XML without a DTD or entity declarations.')
        encoding = re.match(r"""\s*<\?xml\s+[^?]*encoding\s*=\s*['"]([^'"]+)""", contents)
        require(not encoding or encoding[1].lower() in ('utf-8', 'utf8'),
                'Use UTF-8 XML.')
        root = ET.fromstring(contents, parser=ET.XMLParser(target=_BoundedTree()))
    except (UnicodeError, ET.ParseError, LookupError):
        raise ValueError('Cannot read the source as UTF-8 XML.') from None
    return root


def _archive(raw):
    """Read XML members in memory only, reject links, traversal and duplicates."""
    require(0 < len(raw) <= MAX_ZIP, 'Check XDM archive size.')
    try:
        with zipfile.ZipFile(io.BytesIO(raw)) as z:
            members = z.infolist()
            require(len(members) <= 512, 'Too many archive entries.')
            seen = set()
            total = 0
            for item in members:
                name = item.orig_filename
                path = name.rstrip('/').split('/')
                kind = stat.S_IFMT(item.external_attr >> 16)
                require(name == item.filename and name.casefold() not in seen and
                        not any(p in ('', '.', '..') for p in path) and
                        not re.search(r'[\\:\x00-\x1f]', name) and
                        kind in (0, stat.S_IFREG, stat.S_IFDIR),
                        'Unsafe or duplicate archive entry.')
                require(not (item.flag_bits & 1) and item.compress_type in
                        (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED),
                        'Encrypted or unsupported archive entry.')
                seen.add(name.casefold())
                total += item.file_size
                require(total <= MAX_TOTAL, 'Expanded archive exceeds size limit.')
            for item in members:
                if item.is_dir() or not item.filename.lower().endswith('.xml'):
                    continue
                require(0 < item.file_size <= MAX_XML, 'Check the size of each XML member.')
                with z.open(item) as member:
                    data = member.read(MAX_XML + 1)
                require(len(data) == item.file_size, 'Unexpected archive member size.')
                yield data
    except (OSError, EOFError, zipfile.BadZipFile, RuntimeError, UnicodeError, zlib.error):
        raise ValueError('Cannot safely read this XDM archive.') from None


def _timestamp(raw):
    """Preserve the reported day. Never invent a zone or infer a collection clock."""
    match = re.fullmatch(r'([0-9]{8})(?:([0-9]{2})([0-9]{2})([0-9]{2}(?:\.[0-9]{1,9})?)?'
                         r'(Z|[+-][0-9]{4})?)?', raw)
    require(match, 'Review incomplete or unsupported timestamps.')
    day, hour, minute, second, zone = match.groups()
    try:
        date = datetime.strptime(day, '%Y%m%d').date().isoformat()
    except ValueError:
        raise ValueError('Invalid date in source.') from None
    if not hour:
        return date, ''
    require(int(hour) < 24 and int(minute) < 60 and
            (not second or int(second[:2]) < 60), 'Invalid time in source.')
    if zone and zone != 'Z':
        require(zone != '-0000' and int(zone[1:3]) <= 14 and int(zone[3:]) <= 59 and
                (zone[1:3] != '14' or zone[3:] == '00'), 'Invalid time offset.')
        zone = zone[:3] + ':' + zone[3:]
    if second and zone:
        return date, hour + ':' + minute + ':' + second + zone
    if second or zone:
        # A minute with a zone or a local second cannot be represented by Intake.
        # Keep the raw timestamp as provenance and exclude it from exact pairing.
        return date, ''
    return date, hour + ':' + minute


def _iso(raw):
    if not raw:
        return ''
    date, time = _timestamp(raw)
    if len(raw) <= 8:
        return date
    if not time:
        clock = raw[8:]
        time = clock[:2] + ':' + clock[2:4]
        tail = clock[4:]
        if tail[:1].isdigit():
            time += ':' + tail
        else:
            time += tail if tail == 'Z' else tail[:3] + ':' + tail[3:]
    return date + 'T' + time


def _text(node, path, attr=''):
    item = node.find(path, NS)
    if item is None:
        return ''
    return (item.get(attr, '') if attr else item.text or '').strip()


def _identifier(node, path='c:id'):
    ids = {(e.get('root', '').strip(), e.get('extension', '').strip()) for e in node.findall(path, NS)
           if e.get('root') and not e.get('nullFlavor')}
    require(len(ids) <= 1, 'Review multiple source identifiers before importing.')
    return next(iter(ids), ('', ''))


def _label(node):
    return (_text(node, 'c:code', 'displayName') or _text(node, 'c:code/c:originalText')
            or _text(node, 'c:code', 'code'))


def _when(node):
    return (_text(node, 'c:effectiveTime', 'value')
            or _text(node, 'c:effectiveTime/c:low', 'value'))


def _bound(value, limit):
    require(isinstance(value, str) and len(value.encode('utf-16-le')) <= limit * 2
            and not re.search(r'[\x00-\x1F\x7f-\x9f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]', value),
            'Review unsupported or overlong source text.')
    return value


def _decimal(value):
    require(re.fullmatch(r'[+-]?(?:[0-9]+(?:\.[0-9]{1,12})?|\.[0-9]{1,12})', value)
            and len(value.lstrip('+-').replace('.', '').lstrip('0')) <= 15
            and abs(float(value)) <= 1e12, 'Review numeric precision or unit.')
    return value


class _Batch:
    def __init__(self, issuer, document):
        require(issuer.strip() == issuer and document.strip() == document, 'Check source labels for extra spaces.')
        self.issuer = _bound(issuer, 160)
        self.document = _bound(document, 160)
        require(self.issuer and self.document, 'Supply an issuer and a private document label.')
        self.patient = ''
        self.results = {}
        self.encounters = {}
        self.notes = {}
        self.warnings = []

    def identity(self, kind, authority, value):
        require(authority and value, 'Verify both patient identifier and assigning authority.')
        alias = 'Patient/' + digest(self.issuer, kind, authority, value)
        require(not self.patient or self.patient == alias, 'Conflicting patient identities.')
        self.patient = alias

    def warn(self, message):
        if message not in self.warnings:
            self.warnings.append(message)

    def visit(self, uid, kind, start, end=''):
        begin = _iso(start)
        finish = _iso(end)
        require(begin and (not finish or finish[:10] >= begin[:10]), 'Review encounter dates.')
        kind = _bound(kind or 'Other', 120)
        note = dict(id=uid, revision=digest(uid, kind, start, end), date=begin[:10],
                    text=kind, kind='Visit', source=self.issuer,
                    encounterKind=kind if kind in ('Clinic', 'Therapy', 'Urgent', 'Emergency',
                    'Admission', 'Surgery', 'Follow-up', 'Telehealth', 'Planned admission') else 'Other')
        if finish:
            note['through'] = finish[:10]
        entry = dict(id=uid, kind=kind, start=begin, end=finish, episodeId='')
        require(self.encounters.get(uid, entry) == entry, 'Review conflicting encounter versions.')
        require(len(self.notes) < 1000 or uid in self.notes, 'Too many encounters.')
        self.encounters[uid], self.notes[uid] = entry, note
        return uid

    def result(self, uid, when, test, locator, *, value='', unit='', qualitative='', missing='',
               code='', system='', flag='', panel='', low='', high='', issued='', revision='',
               specimen='', method='', visit='', accession='', lab=True, status='final', comment='', unit_code=None,
               body_site='', effective='', filler_order=''):
        require(test and when, 'A test label and observation date are required.')
        day, time = _timestamp(when)
        notes = []
        if len(when) > 8 and not time:
            notes.append('Original observation timestamp ' + when)
            self.warn('Some observation times remain in comments. Review their precision before pairing.')
        if comment:
            notes.append(comment)
        if qualitative or missing:
            require(not value, 'Conflicting numeric and text values.')
            notes.append(('Reported text · ' + qualitative) if qualitative else ('Missing · ' + missing))
            status = 'missing'
        else:
            require(value and unit, 'Numeric results require a reported unit.')
            _decimal(re.sub(r'^[<>]=?', '', value))
        if low:
            _decimal(low)
        if high:
            _decimal(high)
        require(not (low and high) or float(low) <= float(high), 'Check the reported interval.')
        row = dict(patient=self.patient, date=day, time=time, test=test, value=value, unit=unit,
                   low=low, high=high, source=self.issuer, flag=flag, status=status, note=' · '.join(notes),
                   code=code, specimen=specimen, panel=panel)
        for name, text in row.items():
            _bound(text, {'note': 2000, 'flag': 80, 'unit': 48, 'value': 32, 'low': 32,
                          'high': 32, 'time': 24}.get(name, 160))
        meta = dict(id=uid, document=self.document, locator=locator, issued=_iso(issued),
                    accession=accession, method=method, qualitative=qualitative, system=system,
                    unitCode=unit if unit_code is None else unit_code, revision=revision, visitId=visit, lab=lab)
        if body_site:
            meta['bodySite'] = body_site
        if effective:
            meta['effective'] = _iso(effective)
        if filler_order:
            meta['fillerOrder'] = filler_order
        for field, text in meta.items():
            if field != 'lab':
                _bound(text, 512 if field in ('bodySite', 'fillerOrder') else 160)
        if uid in self.results:
            other = self.results[uid]
            require(other['row'] == row and other['meta'].keys() == meta.keys()
                    and all(other['meta'][k] == v for k, v in meta.items() if k != 'locator'),
                    'Conflicting versions of one observation. Ask the local agent to use separate source exports.')
            self.warn('Repeated source identifiers with matching content were counted once.')
            return
        require(len(self.results) < 5000, 'Too many results in the document batch.')
        self.results[uid] = dict(row=row, meta=meta)

    def finish(self):
        require(self.patient and (self.results or self.notes), 'No supported structured records found.')
        return dict(format='lhv-intake-1', issuer=self.issuer, patient=self.patient,
                    results=list(self.results.values()), notes=list(self.notes.values()),
                    encounters=list(self.encounters.values()), warnings=self.warnings)


def _cda_result(out, node, organizer, doc, issued, revision, visit, lab, ordinal):
    if (_text(node, 'c:statusCode', 'code') != 'completed' or
            node.get('moodCode', 'EVN') != 'EVN' or node.get('negationInd', 'false') != 'false'):
        out.warn('Non-final, negated or planned observations need separate review.')
        return
    identifier = _identifier(node)
    values = node.findall('c:value', NS)
    require(len(values) == 1, 'Review composite or empty observations.')
    item = values[0]
    typ = item.get(XSI, '').split(':')[-1]
    missing = item.get('nullFlavor', '')
    value = unit = qualitative = ''
    if not missing:
        if typ in ('PQ', 'INT', 'REAL') or (not typ and item.get('unit')):
            value, unit = item.get('value', ''), item.get('unit', '')
        elif typ in ('CD', 'CE', 'CV', 'ST', 'BL'):
            qualitative = item.get('displayName') or item.get('code') or item.get('value') or (item.text or '').strip()
            require(qualitative, 'Review empty qualitative results.')
        else:
            raise ValueError('Review an unsupported CDA value type.')
    code = _text(node, 'c:code', 'code')
    system = _text(node, 'c:code', 'codeSystem')
    if system == '2.16.840.1.113883.6.1':
        system = 'http://loinc.org'
    elif system and re.fullmatch(r'[0-9]+(?:\.[0-9]+)+', system):
        system = 'urn:oid:' + system
    panel = _label(organizer) if organizer is not None else ''
    accession = _identifier(organizer)[1] if organizer is not None else ''
    collection = _when(node) or (_when(organizer) if organizer is not None else '')
    low = high = ''
    ranges = node.findall('c:referenceRange/c:observationRange', NS)
    if ranges:
        interval = ranges[0].find('c:value', NS)
        limits = [] if interval is None else list(interval)
        if (len(ranges) == 1 and unit and limits and
                all(el.tag in (CDA + 'low', CDA + 'high') and el.get('unit') == unit
                    and el.get('inclusive', 'true') == 'true' and el.get('value') for el in limits)
                and len(set(el.tag for el in limits)) == len(limits)):
            low = _text(interval, 'c:low', 'value')
            high = _text(interval, 'c:high', 'value')
        else:
            out.warn('An ambiguous or text-only reference interval was left in its original report.')
    if identifier[0]:
        uid = digest(out.issuer, 'cda-observation', identifier)
    else:
        out.warn('Some observations have only document-local identifiers. Check repeats across documents.')
        uid = digest(out.issuer, 'cda-local', doc, ordinal)
    path = 'c:specimen/c:specimenRole/c:specimenPlayingEntity/c:code'
    specimens = set()
    for source in (node, organizer):
        if source is not None:
            for term in source.findall(path, NS):
                label = term.get('displayName') or term.get('code')
                if label:
                    specimens.add(label.strip())
    require(len(specimens) <= 1, 'Review multiple reported specimen labels.')
    specimen = next(iter(specimens), '')
    if lab and not specimen:
        out.warn('Results without an explicit specimen stay unclassified as laboratory measurements.')
        lab = False
    out.result(uid, collection, _label(node), doc + '/observation/' + str(ordinal),
               value=value, unit=unit, qualitative=qualitative, missing=missing, code=code,
               system=system, panel=panel, accession=accession, flag=_text(node, 'c:interpretationCode', 'code'),
               low=low, high=high, issued=issued, revision=revision, visit=visit, lab=lab,
               method=_text(node, 'c:methodCode', 'displayName') or _text(node, 'c:methodCode', 'code'),
               specimen=specimen)


def _cda(out, root):
    require(root.tag == CDA + 'ClinicalDocument', 'Expected a CDA ClinicalDocument.')
    owners = root.findall('c:recordTarget/c:patientRole', NS)
    require(len(owners) == 1, 'Check the chart owner of this document.')
    out.identity('cda', *_identifier(owners[0]))
    doc_ref = _identifier(root)
    require(doc_ref[0], 'Review the document identifier.')
    doc = digest('cda-document', doc_ref)
    issued = _text(root, 'c:effectiveTime', 'value')
    revision = _text(root, 'c:versionNumber', 'value')
    ordinal = 0
    for section in root.findall('c:component/c:structuredBody//c:section', NS):
        if section.find('c:text', NS) is not None:
            out.warn('Narrative sections were excluded. Compare them privately with the structured entries.')
        code = _text(section, 'c:code', 'code')
        system = _text(section, 'c:code', 'codeSystem')
        if code not in ('30954-2', '8716-3', '46240-8') or system not in ('2.16.840.1.113883.6.1', 'http://loinc.org'):
            out.warn('Sections outside results, vital signs and encounters need separate review.')
            continue
        require(not section.findall('.//c:subject', NS), 'Review the subject of a structured section.')
        for entry in section.findall('c:entry', NS):
            visit = ''
            encounter = entry.find('c:encounter', NS)
            if encounter is not None:
                if (encounter.get('moodCode', 'EVN') != 'EVN' or
                        encounter.get('negationInd', 'false') != 'false' or
                        _text(encounter, 'c:statusCode', 'code') not in ('completed', 'active')):
                    out.warn('Planned or uncertain encounters need separate review.')
                    continue
                key = _identifier(encounter)
                require(key[0], 'Review an encounter without an identifier.')
                visit = out.visit(digest(out.issuer, 'cda-visit', key), _label(encounter), _when(encounter),
                                  _text(encounter, 'c:effectiveTime/c:high', 'value'))
            if code == '46240-8':
                if entry.find('.//c:observation', NS) is not None:
                    out.warn('Review measurements embedded in encounter narratives separately.')
                continue
            parents = [entry] if encounter is None else encounter.findall('c:entryRelationship[@typeCode="COMP"]', NS)
            seen = 0
            for parent in parents:
                groups = [(None, parent.findall('c:observation', NS))]
                for org in parent.findall('c:organizer', NS):
                    if org.get('moodCode', 'EVN') == 'EVN' and org.get('negationInd', 'false') == 'false':
                        groups.append((org, org.findall('c:component/c:observation', NS)))
                for org, observations in groups:
                    for node in observations:
                        ordinal += 1
                        seen += 1
                        _cda_result(out, node, org, doc, issued, revision, visit, code == '30954-2', ordinal)
            if seen != len(entry.findall('.//c:observation', NS)):
                out.warn('Review nested or unsupported observation structures separately.')


def _field(parts, index):
    return parts[index].strip() if index < len(parts) else ''


def _oru_lines(data):
    require(len(data) <= MAX_XML, 'Check HL7 input size.')
    try:
        lines = data.decode('utf-8-sig').replace('\r\n', '\r').replace('\n', '\r').strip('\r').split('\r')
    except UnicodeError:
        raise ValueError('Use UTF-8 HL7 messages.') from None
    require(not any(re.search(r'[\x00-\x1f\x7f-\x9f]', line) for line in lines),
            'Review unsupported HL7 control characters.')
    require(len(lines) <= 20000 and lines[0].startswith('MSH|^~\\&|'), 'Check HL7 message framing.')
    header = lines[0].split('|')
    require(_field(header, 8).split('^')[:2] == ['ORU', 'R01'] and
            re.fullmatch(r'2\.[0-9]{1,2}(?:\.[0-9]{1,2})?', _field(header, 11).split('^')[0]),
            'Only a single ORU R01 version 2 message is supported.')
    return lines


def _oru(out, data, identifier_types):
    lines = _oru_lines(data)
    # Keep the explicit warning if any part of a withdrawal batch is ambiguous.
    try:
        _oru_entries(out, lines, identifier_types)
    except ValueError:
        if any(line.startswith('OBX|') and _field(line.split('|', 12), 11) in ('D', 'W')
               for line in lines[1:]):
            raise ORUWithdrawal() from None
        raise


def _oru_entries(out, lines, identifier_types):
    header = lines[0].split('|')
    require(_field(header, 9), 'Check message control identifier.')
    minor = int(_field(header, 11).split('^')[0].split('.')[1])
    doc = digest('oru-message', out.issuer, header[9])
    order = []
    visit = ''
    for line_number, line in enumerate(lines[1:], 2):
        parts = line.split('|')
        tag = parts[0]
        require('~' not in line and '\\' not in line, 'Review repetitions and escaped fields manually.')
        if tag == 'PID':
            require(not out.patient, 'Review each patient separately.')
            person = _field(parts, 3).split('^')
            # Earlier packages stored only the assigning authority and ID.
            # Keep that alias for untyped and medical record identifiers.
            # Do not collapse a different identifier namespace into it.
            identifier_type = person[4] if len(person) > 4 else ''
            require(identifier_type in ('', 'MR'), 'Review the ORU patient identifier type separately.')
            require(_field(person, 0) not in ('', '""') and _field(person, 3) not in ('', '""'),
                    'Verify both patient identifier and assigning authority.')
            out.identity('oru', _field(person, 3), person[0])
            if identifier_types is not None:
                require(identifier_types.setdefault(out.patient, identifier_type) == identifier_type,
                        'Review inconsistent ORU patient identifier types separately.')
            out.warn('Verify the chart identifier type against prior ORU exports. Earlier records omit the type.')
        elif tag == 'PV1':
            require(out.patient and not visit and not order, 'Review ambiguous visit context.')
            key = _field(parts, 19)
            require(key, 'Review visit identifier.')
            visit = out.visit(digest(out.issuer, 'oru-visit', key), _field(parts, 2),
                              _field(parts, 44), _field(parts, 45))
        elif tag == 'OBR':
            require(out.patient and _field(parts, 3).split('^')[0].strip() not in ('', '""'),
                    'Check the patient and order identifiers.')
            order = parts
        elif tag == 'OBX':
            require(order, 'A result is missing its order context.')
            status = _field(parts, 11)
            if status not in ('F', 'C', 'D', 'W'):
                out.warn('Review results that were not marked final or corrected.')
                continue
            typ = _field(parts, 2)
            test, units, panel = (_field(parts, 3).split('^'), _field(parts, 6).split('^'),
                                  _field(order, 4).split('^'))
            require(test[0].strip() not in ('', '""'), 'Review incomplete ORU results.')
            value = _field(parts, 5)
            system = _field(test, 2)
            if system == 'LN':
                system = 'http://loinc.org'
            body_site, discriminator = _field(parts, 20), _field(parts, 21)
            require(minor >= 6 or not (body_site or discriminator),
                    'Review OBX-20 and OBX-21 with the sender for versions before 2.6.')
            if discriminator:
                require(_field(discriminator.split('^'), 0) not in ('', '""'),
                        'Review the ORU observation instance identifier.')
                out.warn('Verify the sender uses OBX-21 as a persistent observation identifier.')
                uid = digest(out.issuer, 'oru-result', discriminator)
            else:
                uid = digest(out.issuer, 'oru-order-result', order[3], test[0], system, _field(parts, 4))
                require(uid not in out.results, 'Check separate draws with the same order and code.')
            marker = 'oru-' + uid
            require(marker not in out.notes, 'Review repeated withdrawal identifiers.')
            if status in ('D', 'W'):
                require(uid not in out.results, 'A result and its withdrawal share one identifier.')
                # Use the identical result ID and locator namespace as older ORU imports.
                # Neither message control IDs nor display text identify the target.
                disposition = 'cancelled' if status == 'D' else 'entered-in-error'
                out.notes[marker] = dict(id=marker, revision=digest(doc, uid, status),
                    kind='Withdrawal', date='', source='ORU/' + uid, status=disposition,
                    text='ORU · OBX-11 ' + status + '. Do not use this result.')
                out.warn('ORU withdrawal. Check matching results in History. If an expected result was not '
                         'retired, stop and reconcile source identifiers with the issuer. Earlier files are unchanged.')
                continue
            require(value, 'Review incomplete ORU results.')
            low = high = comment = qualitative = ''
            if typ in ('ST', 'CE', 'CWE', 'CNE'):
                qualitative, value = value, ''
            elif typ == 'SN':
                num = value.split('^')
                require(len(num) == 2 and num[0] in ('<', '>', '<=', '>='), 'Review structured numeric result.')
                value = ''.join(num)
            elif typ != 'NM':
                raise ValueError('Unsupported ORU result type.')
            interval = _field(parts, 7)
            if interval:
                match = re.fullmatch(r'([+-]?[0-9.]+)\s*-\s*([+-]?[0-9.]+)', interval)
                if match and units[0] and not qualitative:
                    low, high = match.groups()
                else:
                    comment = 'Reported interval · ' + interval
            observed, ordered_time = _field(parts, 14), _field(order, 7)
            if observed and ordered_time and observed != ordered_time:
                out.warn('OBX and OBR observation times differ. Verify the original observation and collection times.')
                comment = ' · '.join(filter(None, (comment, 'OBR-7 observation time ' + ordered_time)))
            out.result(uid, observed or ordered_time, _field(test, 1) or test[0],
                       doc + '/OBX/' + str(line_number), value=value, unit=units[0], qualitative=qualitative,
                       unit_code=units[0] if _field(units, 2) == 'UCUM' else '', code=test[0], system=system,
                       panel=_field(panel, 1) or panel[0], flag=_field(parts, 8), low=low, high=high,
                       body_site=body_site, effective=observed or ordered_time, filler_order=order[3],
                       method=_field(parts, 17), issued=_field(order, 22), visit=visit,
                       status='corrected' if status == 'C' else 'final', comment=comment,
                       lab=_field(order, 24) == 'LAB')
        elif tag == 'NTE':
            out.warn('Review source comments in the original message.')
        else:
            raise ValueError('Review unsupported ORU segments before importing.')


def probe(raw):
    """Check document framing before asking for an issuer. No temporary chart IDs."""
    if raw.startswith(b'PK'):
        return any(_xml(member).tag == CDA + 'ClinicalDocument' for member in _archive(raw))
    if raw.startswith((b'MSH|', b'\xef\xbb\xbfMSH|')):
        _oru(_Batch('Preflight', 'Preflight'), raw, None)
        return True
    return _xml(raw).tag == CDA + 'ClinicalDocument'


def parse(raw: bytes, *, issuer: str, document: str, identifier_types=None) -> dict:
    """Read one approved source into a package for local, human-reviewed staging."""
    require(isinstance(raw, bytes) and isinstance(issuer, str) and isinstance(document, str),
            'Supply an input document and private source labels.')
    out = _Batch(issuer, document)
    if raw.startswith(b'PK'):
        out.warn('Only CDA XML was read. Review the XDM inventory, metadata and other files privately.')
        for member in _archive(raw):
            root = _xml(member)
            if root.tag == CDA + 'ClinicalDocument':
                _cda(out, root)
            elif root.tag.endswith('ClinicalDocument'):
                raise ValueError('Check CDA namespace.')
    elif raw.startswith((b'MSH|', b'\xef\xbb\xbfMSH|')):
        _oru(out, raw, identifier_types)
    else:
        _cda(out, _xml(raw))
    return out.finish()
