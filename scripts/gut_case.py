# SPDX-License-Identifier: 0BSD
"""Author the fictional Crohn's practice case only. Never adapt a real import."""
from datetime import date
from hashlib import sha256


# Story centers on separate timelines. These are neither reference intervals
# nor predictions. Only existing draws receive values. See docs/gut-case.md.
_CREATININE = (
    ('2016-03-01', .43), ('2020-04-01', .51), ('2022-09-01', .59),
    ('2023-09-01', .60), ('2026-05-01', .69),
)
_ALP = (
    ('2016-03-01', 197), ('2019-06-01', 202), ('2021-06-01', 253),
    ('2023-05-01', 195), ('2024-10-01', 178), ('2026-05-01', 119),
)
_RDW = (
    ('2016-03-01', 16.0), ('2016-06-01', 17.2), ('2017-02-01', 13.7),
    ('2018-04-01', 13.1), ('2018-12-01', 14.5), ('2019-07-01', 13.3),
    ('2021-11-01', 13.0), ('2022-09-01', 14.7), ('2023-03-01', 16.8),
    ('2023-07-01', 17.3), ('2023-10-01', 17.8), ('2024-04-01', 15.5),
    ('2024-11-01', 13.8), ('2026-05-01', 13.1),
)


def _reading(item, centers, spread, digits):
    """Linear story baseline plus reproducible variation keyed to this component."""
    day = date.fromisoformat(item['row']['date'])
    for (a, start), (b, end) in zip(centers, centers[1:]):
        left, right = date.fromisoformat(a), date.fromisoformat(b)
        if left <= day <= right:
            fraction = (day - left) / (right - left)
            key = item['meta']['id'].encode()
            offset = 2 * int.from_bytes(sha256(key).digest()[:4], 'big') / (2**32 - 1) - 1
            return f'{start + fraction * (end - start) + spread * offset:.{digits}f}'
    raise ValueError('Review the fictional course before adding a new draw.')


def transform(data, before):
    """Adjust the public fixture in place before adding any coded report details."""
    if data['issuer'] != 'fiction-gut' or data['patient'] != 'Patient/Fiction-gut':
        raise ValueError('Expected the fictional Crohn’s example.')
    draw = []
    for item in data['results']:
        row = item['row']
        test = row['test']
        if test == 'Red cell distribution width':
            row['value'] = _reading(item, _RDW, .8, 1)
        # Preserve the authored hospital chemistry during the acute illness.
        if row['source'] != 'Clinic lab':
            continue
        if test == 'Creatinine':
            row['value'] = _reading(item, _CREATININE, .06, 2)
        elif test == 'Alkaline phosphatase':
            row['value'] = _reading(item, _ALP, 25, 0)
        elif test == 'Hemoglobin' and row['date'] == '2023-07-10' and row['time'] == '08:16':
            draw.append(row)

    if len(draw) != 1 or draw[0]['value'] != ('11.3' if before else '10.3'):
        raise ValueError('Check the fictional July hemoglobin correction.')
    if before:
        # This models a stale export field amid newer chart evidence, not an
        # earlier chart. An unresolved number belongs only in the comment.
        draw[0].update(value='', flag='', status='missing', note=(
            'Unresolved in this export. The older feed listed 11.3 g/dL (low). '
            'The notes and blood count indices reflect a later correction. '
            'Check the amended lab report for this draw before using a value.'))
        data['warnings'].append(
            'Practice update • The first file has an outdated hemoglobin entry for July 10, 2023 '
            'at 08:16. Its value is missing from calculations while the notes and other results '
            'already reflect the correction. Compare the amended lab report for that same draw.')
    else:
        draw[0]['note'] = (
            'Amended lab report for the July 10, 2023 draw at 08:16. '
            'The corrected hemoglobin is 10.3 g/dL. Count this sample once.')
