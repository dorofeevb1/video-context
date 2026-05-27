import { describe, expect, it } from 'vitest';
import { segmentsToPlainText, trimTranscript } from '../transcript/normalize';

describe('segmentsToPlainText', () => {
  it('joins segments and skips duplicates + empties', () => {
    const out = segmentsToPlainText([
      { start: 0, end: 1, text: 'Hello' },
      { start: 1, end: 2, text: 'world' },
      { start: 2, end: 3, text: '   ' },
      { start: 3, end: 4, text: 'world' },
      { start: 4, end: 5, text: '   again  ' },
    ]);
    expect(out).toBe('Hello world again');
  });
});

describe('trimTranscript', () => {
  it('returns text unchanged when within limit', () => {
    expect(trimTranscript('short', 100)).toBe('short');
  });

  it('trims from middle when exceeding limit', () => {
    const text = 'a'.repeat(100) + 'MIDDLE' + 'b'.repeat(100);
    const out = trimTranscript(text, 60);
    expect(out).toContain('…');
    expect(out.startsWith('a')).toBe(true);
    expect(out.endsWith('b')).toBe(true);
  });
});
