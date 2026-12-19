# SPDX-License-Identifier: 0BSD AND CC0-1.0
"""Editorial corrections for the two public cases with retrospective reviews.

A review summarizes evidence available by its own date. Its original treatment
source stays on the earlier date. The later note IDs below are explicit editorial
references, never inferred by matching dates or interpreting imported text.
"""

# (review, original source, later record, date of later record)
REVIEWS = {
    'heart': (
        (3, 2, 9, '2009-11-09'),        # Alprostadil stopped
        (16, 15, 17, '2009-11-12'),     # Switch from heparin to aspirin
        (18, 17, 47, '2010-03-16'),     # Shunt removed
        (58, 57, 55, '2010-03-23'),     # Circulatory support ended
        (60, 59, 73, '2010-04-16'),     # Diuretic stopped
        (62, 61, 66, '2010-03-30'),     # Discharge after the repeat potassium
        (175, 174, 225, '2024-05-13'),  # Separate postoperative aspirin course
    ),
    'move': (
        (5, 4, 37, '2011-11-25'),
        (18, 17, 25, '2011-10-11'),
        (38, 37, 46, '2012-01-05'),
        (47, 46, 73, '2012-09-14'),
        (50, 49, 55, '2012-05-23'),
        (74, 73, 77, '2012-11-09'),
        (103, 102, 232, '2025-08-21'),
        (105, 104, 109, '2022-03-14'),
        (190, 189, 191, '2020-11-12'),
        (193, 192, 195, '2020-12-10'),
        (196, 195, 231, '2025-08-21'),
    )
}


def _check(ok):
    if not ok:
        raise ValueError('Recheck the fictional review against its dated sources.')


def transform(data):
    """Revise the public fixture in place, before either gallery or JSON export."""
    key = next((k for k in REVIEWS if data.get('patient') == 'Patient/Fiction-' + k
                and data.get('issuer') == 'fiction-' + k), None)
    if not key or data.get('practice') is not True:
        return
    by_id = {n['id']: n for n in data['notes']}

    def note(number):
        return by_id[f'{key}-{number}']

    for number, original, later, day in REVIEWS[key]:
        item, source, follow = note(number), note(original), note(later)
        review = item['review']
        _check(review['evidenceId'] == source['id'] and review['evidenceRevision'] == source['revision']
               and review['reviewedRevision'] == item['revision'] and item['date'] == source['date']
               and source['date'] < day == follow['date'] and 'review' not in follow)
        item.update(date=day, revision=item['id'] + '-v2')
        review['reviewedRevision'] = item['revision']

    if key == 'move':
        # The decision belongs to the original appointment, before the weight checks.
        note(74)['review']['decision'] = 'The pediatrician ended the infant course on September 14, 2012.'
        return

    note(58)['review']['followUp'] = (
        'Lactate fell over the two days after repair. Circulatory support ended on March 23.')
    note(62)['review']['followUp'] = (
        'Serum potassium was 3.9 mmol/L on March 21. No outpatient course was documented at discharge.')

    # Maintain the documented admission window. The first three notes describe
    # treatment. The fourth records reassessment and a pending culture review.
    admission = note(182)
    _check(admission['date'] == '2023-11-25' and admission['through'] == '2023-11-28')
    for number, day, phrase in ((183, '25', 'started empiric antibiotics'),
                                (184, '26', 'anti-inflammatory treatment'),
                                (185, '27', 'stopped empiric antibiotics'),
                                (186, '28', 'kept the final culture review open')):
        item = note(number)
        _check(item['visitId'] == admission['id'] and item['date'] == '2023-11-' + day
               and item['kind'] == 'Clinical note' and phrase in item['text'])
        if number != 186:
            item.update(kind='Treatment', revision=item['id'] + '-v2')

    # The November 30 report explicitly names the November 25 collection.
    # Keep its report date outside the stay and leave the December visit separate.
    report = note(187)
    _check('collected blood cultures' in note(183)['text'] and not report.get('visitId')
           and report['kind'] == 'Report' and report['date'] == '2023-11-30'
           and 'blood cultures collected November 25' in report['text'])
    report.update(visitId=admission['id'], revision=report['id'] + '-v2')
