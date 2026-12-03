import { ProfileSetupError, readProfile } from './profile-file.js';

describe('readProfile', () => {
  it('reads the example profile the error message points to', () => {
    const example = readProfile(
      new URL('./profile.example.md', import.meta.url),
    );
    expect(example).toContain('# Candidate profile');
  });

  it('says to copy the example when the profile is missing', () => {
    const missing = new URL('./no-such-profile.md', import.meta.url);
    expect(() => readProfile(missing)).toThrow(ProfileSetupError);
    expect(() => readProfile(missing)).toThrow(
      "Can't read apps/api/src/scoring/profile.md. Copy apps/api/src/scoring/profile.example.md to apps/api/src/scoring/profile.md and fill it in.",
    );
  });
});
