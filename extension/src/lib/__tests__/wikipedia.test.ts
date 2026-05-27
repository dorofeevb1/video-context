import { describe, expect, it } from 'vitest';
import { filterWikipediaResults, inferCuratedWikiTitles } from '../../infra/search/providers/wikipedia';
import type { SearchResult } from '../types';

const item = (title: string): SearchResult => ({
  title,
  url: `https://ru.wikipedia.org/wiki/${title}`,
  domain: 'ru.wikipedia.org',
  source: 'wikipedia',
});

describe('filterWikipediaResults', () => {
  const anchors = ['Куба', 'Остров НЕсвободы', 'история Кубы'];

  it('drops Kuban false positives for Cuba video', () => {
    const in_ = [
      item('Куба'),
      item('Кубань (футбольный клуб)'),
      item('История Кубы'),
      item('История Крыма'),
      item('Медведев, Дмитрий Анатольевич'),
      item('Август 2021 года'),
    ];
    const out = filterWikipediaResults(in_, anchors);
    const titles = out.map((r) => r.title);
    expect(titles).toContain('Куба');
    expect(titles).toContain('История Кубы');
    expect(titles).not.toContain('Кубань (футбольный клуб)');
    expect(titles).not.toContain('История Крыма');
    expect(titles).not.toContain('Медведев, Дмитрий Анатольевич');
    expect(titles).not.toContain('Август 2021 года');
    expect(titles).not.toContain('Музыка Японии');
  });

  it('drops unrelated music article for Cuba anchors', () => {
    const out = filterWikipediaResults(
      [item('Куба'), item('Музыка Японии')],
      anchors,
    );
    expect(out.map((r) => r.title)).not.toContain('Музыка Японии');
  });
});

describe('inferCuratedWikiTitles', () => {
  it('returns Cuba articles for Cuba anchors', () => {
    const t = inferCuratedWikiTitles(['Куба', 'Остров НЕсвободы']);
    expect(t).toContain('История Кубы');
    expect(t).toContain('Санкции США против Кубы');
  });
});
