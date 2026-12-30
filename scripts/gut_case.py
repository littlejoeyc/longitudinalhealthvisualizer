# SPDX-License-Identifier: 0BSD AND CC0-1.0
"""Present the two releases of one fictional lab field. No personal inputs."""
DAY = '2022-09-21'
CLOCK = '15:24'


def transform(data, before):
    if (data.get('issuer') != 'fiction-gut-v2' or data.get('patient') != 'Patient/Fiction-gut-v2'
            or data.get('practice') is not True):
        raise ValueError('Expected the fictional Crohn’s example.')
    draws = [item['row'] for item in data['results'] if
             item['row']['test'] == 'Hemoglobin' and item['row']['source'] == 'Clinic lab'
             and item['row']['date'] == DAY and item['row']['time'] == CLOCK]
    if len(draws) != 1 or draws[0]['value'] != ('12.7' if before else '11.7'):
        raise ValueError('Check the fictional September correction.')
    row = draws[0]
    if before:
        # The blood count is already amended. Do not chart the obsolete field.
        row.update(value='', flag='', status='missing', note=(
            'The earlier feed showed 12.7 g/dL. This field is unresolved in this copy. '
            'The other blood count results already reflect the amendment.'))
        data['warnings'].append(
            'Practice update • This copy has an outdated hemoglobin entry for September 21, 2022 '
            'at 15:24. It stays out of calculations until you import the amended report.')
    else:
        row['note'] = 'The amended report replaces the earlier entry with 11.7 g/dL. Use this draw once.'
