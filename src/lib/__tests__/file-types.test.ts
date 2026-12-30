import { matchesAccept } from '@/lib/uploads/file-types';

describe('matchesAccept', () => {
  it('allows any file without an accept filter', () => {
    expect(matchesAccept('anything.bin', 'application/octet-stream')).toBe(true);
    expect(matchesAccept('anything.bin', 'application/octet-stream', '')).toBe(true);
  });

  it('matches extensions case-insensitively', () => {
    expect(matchesAccept('plugin.so', 'application/octet-stream', '.so')).toBe(true);
    expect(matchesAccept('PLUGIN.SO', '', '.so')).toBe(true);
    expect(matchesAccept('plugin.proto', '', '.so')).toBe(false);
    expect(matchesAccept('archive.so.bak', '', '.so')).toBe(false);
  });

  it('accepts a list of extensions and MIME types', () => {
    expect(matchesAccept('rules.json', '', '.json,application/json')).toBe(true);
    expect(matchesAccept('rules.txt', 'text/plain', '.json,.txt')).toBe(true);
    expect(matchesAccept('rules.json', 'application/json', '.json,application/json')).toBe(true);
    expect(matchesAccept('rules.json', 'text/plain', 'application/json')).toBe(false);
  });

  it('supports MIME wildcards and bare extensions', () => {
    expect(matchesAccept('photo.png', 'image/png', 'image/*')).toBe(true);
    expect(matchesAccept('photo.png', 'text/plain', 'image/*')).toBe(false);
    expect(matchesAccept('lib.so', '', 'so')).toBe(true);
  });
});
