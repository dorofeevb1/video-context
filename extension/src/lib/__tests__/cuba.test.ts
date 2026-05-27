import { describe, expect, it } from 'vitest';
import { isKubanFalsePositiveTitle, mentionsCubaEntity } from '../relevance/cuba';

describe('cuba relevance', () => {
  it('detects Cuba entity', () => {
    expect(mentionsCubaEntity('Куба')).toBe(true);
    expect(mentionsCubaEntity('История Кубы')).toBe(true);
  });

  it('flags Kuban false positive', () => {
    expect(isKubanFalsePositiveTitle('Кубань')).toBe(true);
    expect(isKubanFalsePositiveTitle('Куба')).toBe(false);
  });
});
