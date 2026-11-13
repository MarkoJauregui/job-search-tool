import { placeLabel } from './labels';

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
