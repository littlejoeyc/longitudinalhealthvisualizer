# SPDX-License-Identifier: 0BSD
"""Check the evidence supplied by the fictional course generators."""
from datetime import date


def validate(data):
    """Reviews retain the authoring date and link to an existing, earlier or same-day source."""
    if (data.get('practice') is not True or data.get('issuer') not in
            ('fiction-gut-v2', 'fiction-heart-v2', 'fiction-move-v2')
            or data.get('patient') != 'Patient/Fiction-' + data['issuer'][8:]):
        raise ValueError('Expected a current practice package.')
    notes = {n['id']: n for n in data['notes']}
    visits = {v['id'] for v in data['encounters']}
    if len(notes) != len(data['notes']) or len(visits) != len(data['encounters']):
        raise ValueError('Duplicate fictional event identifier.')
    for item in notes.values():
        if 'review' not in item:
            continue
        review = item['review']
        source = notes.get(review['evidenceId'])
        if (not source or 'review' in source or source.get('visitId') not in visits
                or source['revision'] != review['evidenceRevision']
                or item['revision'] != review['reviewedRevision']
                or date.fromisoformat(source['date']) > date.fromisoformat(item['date'])):
            raise ValueError('Check the source and date of each fictional review.')
