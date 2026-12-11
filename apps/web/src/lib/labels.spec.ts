import { placeLabel, seniorityLabel, sourceLabel } from './labels';

describe('placeLabel', () => {
  it('shows the location when there is no workplace type', () => {
    expect(placeLabel({ location: 'Argentina', workplaceType: null })).toBe(
      'Argentina',
    );
  });

  it('puts the workplace type in front of a location that lacks it', () => {
    expect(placeLabel({ location: 'Americas', workplaceType: 'Remote' })).toBe(
      'Remote (Americas)',
    );
  });

  it('does not repeat a workplace type the location already says', () => {
    expect(
      placeLabel({
        location: 'Remote (Brazil, Argentina)',
        workplaceType: 'Remote',
      }),
    ).toBe('Remote (Brazil, Argentina)');
  });

  it('writes OnSite the way people do', () => {
    expect(placeLabel({ location: 'London', workplaceType: 'OnSite' })).toBe(
      'On-site (London)',
    );
  });

  it('falls back to the workplace type when there is no location', () => {
    expect(placeLabel({ location: null, workplaceType: 'Hybrid' })).toBe(
      'Hybrid',
    );
  });

  it('says so when the posting lists neither', () => {
    expect(placeLabel({ location: null, workplaceType: null })).toBe(
      'Not listed',
    );
  });
});

describe('sourceLabel', () => {
  it.each([
    ['ashby', 'Ashby'],
    ['getonboard', 'Get on Board'],
    ['himalayas', 'Himalayas'],
  ])('writes %s the way the site does', (source, label) => {
    expect(sourceLabel(source)).toBe(label);
  });

  it('shows a source it has no name for as the API sent it', () => {
    expect(sourceLabel('remoteok')).toBe('remoteok');
  });
});

describe('seniorityLabel', () => {
  it.each([
    ['no_experience', 'No experience'],
    ['junior', 'Junior'],
    ['semi_senior', 'Semi-senior'],
    ['senior', 'Senior'],
    ['expert', 'Expert'],
  ])('writes %s in plain words', (seniority, label) => {
    expect(seniorityLabel(seniority)).toBe(label);
  });

  it('shows a level it has no words for as the API sent it', () => {
    expect(seniorityLabel('Mid-level')).toBe('Mid-level');
  });

  it('says so when the source gives no level', () => {
    expect(seniorityLabel(null)).toBe('Not listed');
  });
});
