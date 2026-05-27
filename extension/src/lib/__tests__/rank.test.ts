import { describe, expect, it } from 'vitest';
import { bodyTextLength, normalizeUrl, rankResults } from '../rank';
import type { SearchResult } from '../types';

describe('normalizeUrl', () => {
  it('strips utm params', () => {
    const u = normalizeUrl('https://example.com/a?utm_source=x&id=1');
    expect(u).not.toContain('utm_source');
    expect(u).toContain('id=1');
  });

  it('upgrades http to https', () => {
    expect(normalizeUrl('http://example.edu/page')).toBe('https://example.edu/page');
  });
});

describe('rankResults', () => {
  it('prefers wikipedia and dedupes', () => {
    const items: SearchResult[] = [
      {
        title: 'Shop',
        url: 'https://amazon.com/x',
        domain: 'amazon.com',
        source: 'web',
      },
      {
        title: 'WWI',
        url: 'https://ru.wikipedia.org/wiki/WWI',
        domain: 'ru.wikipedia.org',
        source: 'wikipedia',
        content: 'World War I was a global conflict.',
      },
      {
        title: 'WWI dup',
        url: 'https://ru.wikipedia.org/wiki/WWI?utm_source=a',
        domain: 'ru.wikipedia.org',
        source: 'wikipedia',
      },
    ];
    const ranked = rankResults(items, { max: 5 });
    expect(ranked[0].source).toBe('wikipedia');
    expect(ranked.length).toBe(2);
    expect(ranked.filter((r) => r.source === 'wikipedia').length).toBe(1);
  });

  it('caps wikipedia at 6 per type', () => {
    const items: SearchResult[] = Array.from({ length: 10 }, (_, i) => ({
      title: `Wiki ${i}`,
      url: `https://ru.wikipedia.org/wiki/W${i}`,
      domain: 'ru.wikipedia.org',
      source: 'wikipedia' as const,
      content: `Long article body number ${i} with enough text for ranking.`,
    }));
    const ranked = rankResults(items, { max: 30 });
    expect(ranked.filter((r) => r.source === 'wikipedia').length).toBeLessThanOrEqual(6);
  });

  it('prefers items with richer content', () => {
    const items: SearchResult[] = [
      {
        title: 'Empty web',
        url: 'https://example.edu/a',
        domain: 'example.edu',
        source: 'web',
      },
      {
        title: 'Rich web',
        url: 'https://example.edu/b',
        domain: 'example.edu',
        source: 'web',
        content:
          'Detailed explanation of the topic with many facts and context for the reader to understand.',
      },
    ];
    const ranked = rankResults(items, { max: 2 });
    expect(ranked[0].title).toBe('Rich web');
    expect(bodyTextLength(ranked[0])).toBeGreaterThan(60);
  });

  it('boosts .edu over similar non-edu host', () => {
    const body =
      'Economy and economic diplomacy during the embargo period examined with primary sources.';
    const items: SearchResult[] = [
      {
        title: 'Random blog',
        url: 'https://blog.example.net/a',
        domain: 'blog.example.net',
        source: 'duckduckgo',
        snippet: body,
      },
      {
        title: 'Institute brief',
        url: 'https://policy.mit.edu/b',
        domain: 'mit.edu',
        source: 'duckduckgo',
        snippet: body,
      },
    ];
    const ranked = rankResults(items, { max: 2, relevanceTerms: ['economic'] });
    expect(ranked[0].domain).toBe('mit.edu');
  });

  it('boosts .gov similarly', () => {
    const body = 'Sanctions timeline and bilateral agreement text overview.';
    const items: SearchResult[] = [
      {
        title: 'Forum post',
        url: 'https://forum.example/a',
        domain: 'forum.example',
        source: 'web',
        snippet: body,
      },
      {
        title: 'State dept page',
        url: 'https://www.state.gov/b',
        domain: 'state.gov',
        source: 'web',
        snippet: body,
      },
    ];
    const ranked = rankResults(items, {
      max: 2,
      relevanceTerms: ['sanctions'],
    });
    expect(ranked[0].domain).toContain('gov');
  });

  it('penalizes Kuban when anchors mention Cuba', () => {
    const body = 'Republic of Cuba history sanctions government structure island.';
    const items: SearchResult[] = [
      {
        title: 'Кубань',
        url: 'https://ru.wikipedia.org/wiki/Kuban',
        domain: 'ru.wikipedia.org',
        source: 'wikipedia',
        content: body,
      },
      {
        title: 'Куба',
        url: 'https://ru.wikipedia.org/wiki/Cuba',
        domain: 'ru.wikipedia.org',
        source: 'wikipedia',
        content: body,
      },
    ];
    const ranked = rankResults(items, {
      max: 2,
      relevanceTerms: ['куба', 'история кубы'],
      titleAnchors: ['куба', 'остров несвободы'],
    });
    expect(ranked[0].title).toBe('Куба');
  });

  it('injects non-wikipedia source when list is wiki-only', () => {
    const rich =
      'Detailed scholarly overview with enough text for the content threshold in cards.';
    const items: SearchResult[] = [
      ...Array.from({ length: 6 }, (_, i) => ({
        title: `Wiki ${i}`,
        url: `https://ru.wikipedia.org/wiki/W${i}`,
        domain: 'ru.wikipedia.org',
        source: 'wikipedia' as const,
        content: rich,
      })),
      {
        title: 'Archive doc',
        url: 'https://archive.org/details/abc',
        domain: 'archive.org',
        source: 'archive' as const,
        content: rich,
      },
    ];
    const ranked = rankResults(items, { max: 6, minWithContent: 3 });
    expect(ranked.some((r) => r.source === 'archive')).toBe(true);
  });
});
