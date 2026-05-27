import { describe, expect, it } from 'vitest';
import {
  analyzeHeuristic,
  buildSearchQueries,
  extractKeywords,
  relevanceAnchorsFromTitle,
} from '../analyze/heuristic';

const WWI_RU = `
Первая мировая война началась в 1914 году. Западный фронт простирался от
Бельгии до Швейцарии. Версальский договор 1919 года завершил конфликт.
`;

describe('analyzeHeuristic', () => {
  it('extractKeywords finds war-related tokens', () => {
    const kw = extractKeywords(WWI_RU);
    expect(kw.some((w) => w.includes('миров') || w.includes('войн'))).toBe(true);
  });

  it('WWI fixture topics mention war', () => {
    const { topics } = analyzeHeuristic(WWI_RU);
    const joined = topics.join(' ').toLowerCase();
    expect(joined.includes('миров') || joined.includes('войн')).toBe(true);
  });

  it('ignores [музыка] noise and uses video title', () => {
    const text =
      '[музыка] [музыка] После Первой мировой цены на сахар растут. Куба выращивает тростник.';
    const { topics, searchQueries } = analyzeHeuristic(text, 'Куба. Остров НЕсвободы');
    expect(topics.some((t) => t.toLowerCase().includes('куб'))).toBe(true);
    expect(topics.some((t) => t.toLowerCase().includes('музык'))).toBe(false);
    expect(searchQueries.some((q) => q.toLowerCase().includes('куб'))).toBe(true);
  });

  it('relevanceAnchorsFromTitle picks title entities', () => {
    const anchors = relevanceAnchorsFromTitle('Куба. Остров НЕсвободы — документалка');
    const joined = anchors.join(' ');
    expect(joined.includes('куб') || joined.includes('остров')).toBe(true);
  });

  it('buildSearchQueries returns 1-4 queries', () => {
    const { topics, searchQueries } = analyzeHeuristic(WWI_RU);
    const q = buildSearchQueries(topics, extractKeywords(WWI_RU));
    expect(q.length).toBeGreaterThanOrEqual(1);
    expect(q.length).toBeLessThanOrEqual(4);
    expect(searchQueries.length).toBeLessThanOrEqual(4);
  });
});
