import { describe, expect, it } from 'vitest';
import { reconstructOpenAlexAbstract } from '../../infra/search/providers/openalex';

describe('reconstructOpenAlexAbstract', () => {
  it('rebuilds text from inverted index', () => {
    const text = reconstructOpenAlexAbstract({
      Hello: [0],
      world: [1],
      again: [2],
    });
    expect(text).toBe('Hello world again');
  });

  it('returns empty for missing index', () => {
    expect(reconstructOpenAlexAbstract(undefined)).toBe('');
  });
});
