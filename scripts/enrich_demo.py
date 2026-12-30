# SPDX-License-Identifier: 0BSD
"""Author selected, fictional laboratory reports. Never applied to imported data.

See docs/fictional-reports.md for evidence, limits and identifier provenance.
"""
from datetime import date

# Selected reports from these fictional sources have structured result fields.
# The older nursery, bedside and first cardiac center reports stay as supplied.
_SOURCES = {
    'gut': {'Clinic lab', 'Hospital lab'},
    'move': {'Clinic lab', 'Hospital lab'},
    'heart': {'Center B laboratory'},
}

# The units and samples identify specific fixture series. No generic mapper.
_CHEMISTRY = {'Basic metabolic panel', 'Comprehensive metabolic panel', ''}
_COUNT = {'Complete blood count', ''}
_REPORTS = {
    ('Sodium', 'Serum', 'mmol/L'): ('2951-2', 'Indirect potentiometry', _CHEMISTRY),
    ('Potassium', 'Serum', 'mmol/L'): ('2823-3', 'Indirect potentiometry', _CHEMISTRY),
    ('Glucose', 'Serum', 'mg/dL'): ('2345-7', 'Hexokinase', _CHEMISTRY),
    ('C-reactive protein', 'Serum', 'mg/L'): ('1988-5', 'Immunoturbidimetry', {''}),
    ('Hemoglobin', 'Blood', 'g/dL'): ('718-7', 'SLS hemoglobin', _COUNT),
    ('Platelets', 'Blood', '10³/µL'): ('777-3', 'Automated impedance count', _COUNT),
}
# These dates delimit the older-child reports in the three scripts. They do
# not imply an age calculation from the first observed encounter.
_WINDOWS = {
    'gut': (date(2015, 9, 9), date(2026, 11, 13)),
    'move': (date(2023, 1, 23), date(2026, 10, 26)),
    'heart': (date(2024, 2, 27), date(2025, 5, 2)),
}
_LIMITS = {
    'Sodium': ('135', '145'), 'Potassium': ('3.6', '5.2'),
    'Glucose': ('70', '140'), 'Platelets': ('150', '450'),
}


def transform(key, data):
    """Supply report fields only inside the three synthetic intake packages."""
    if (key not in _SOURCES or data.get('practice') is not True
            or data.get('issuer') != 'fiction-' + key + '-v2'
            or data.get('patient') != 'Patient/Fiction-' + key + '-v2'
            or any(item['row']['patient'] != data['patient']
                   or item['meta']['document'] != 'Fictional ' + key + ' results'
                   for item in data['results'])):
        raise ValueError('Expected the public fictional case.')
    start, end = _WINDOWS[key]
    for item in data['results']:
        r, meta = item['row'], item['meta']
        if (not meta['lab'] or r['source'] not in _SOURCES[key] or meta.get('qualitative')
                or r['code'] or any(meta.get(k) for k in ('method', 'system', 'unitCode'))):
            continue
        report = _REPORTS.get((r['test'], r['specimen'], r['unit']))
        if not report or r['panel'] not in report[2]:
            continue
        if r['status'] == 'missing':
            # This exercise withholds an inconsistent reading from a known
            # assay. Keep its identity stable when the correction arrives.
            if (key, r['test'], r['source'], r['date']) != (
                    'gut', 'Hemoglobin', 'Clinic lab', '2022-09-21'):
                continue
        elif r['status'] not in ('final', 'corrected') or not r['value']:
            continue
        r['code'], meta['method'] = report[:2]
        meta['system'] = 'http://loinc.org'
        # Preserve the supplied platelet display unit without asserting a
        # machine unit that would disagree byte-for-byte with that display.
        if r['test'] != 'Platelets':
            meta['unitCode'] = r['unit']
        if (not r['low'] and not r['high'] and r['test'] in _LIMITS
                and start <= date.fromisoformat(r['date']) <= end
                and (key, r['source'], r['test']) != ('gut', 'Hospital lab', 'Potassium')):
            r['low'], r['high'] = _LIMITS[r['test']]
