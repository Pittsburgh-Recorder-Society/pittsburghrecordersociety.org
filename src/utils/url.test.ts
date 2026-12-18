import { describe, expect, it } from 'vitest';
import { isInSection, pathWithinSite } from './url';

describe('isInSection', () => {
  it('matches home only on the home page', () => {
    expect(isInSection('/', '/')).toBe(true);
    expect(isInSection('/about', '/')).toBe(false);
  });

  it('matches a section and its children but not look-alike prefixes', () => {
    expect(isInSection('/events', '/events')).toBe(true);
    expect(isInSection('/events/april-2026-meeting', '/events')).toBe(true);
    expect(isInSection('/eventsx', '/events')).toBe(false);
  });
});

describe('pathWithinSite', () => {
  it('normalizes trailing slashes', () => {
    expect(pathWithinSite('/about/')).toBe('/about');
    expect(pathWithinSite('/')).toBe('/');
  });
});
