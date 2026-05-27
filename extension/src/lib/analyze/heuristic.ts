import { extractNamedEntities, FILLER_WORDS, isNoiseToken, stem } from './normalize';

const STOP_RU = new Set(
  'и в во не что он на я с со как а то все она так его но да ты к у же вы за бы по только ее мне было вот от меня еще нет о из ему теперь когда даже ну вдруг ли если уже или ни быть был него до вас весь там потом себя ничего может они тут где есть надо ней для мы тебя их чем была сам чтоб без будто чего раз тоже себе под ж будет тогда кто этот того потому этого какой совсем ним здесь этом один почти мой тем чтобы нее кажется сейчас были куда зачем сказать всех никогда можно при наконец два об другой хоть после над больше тот через эти нас про всего них какая много разве три эту моя впрочем хорошо свою этой перед иногда лучше чуть том нельзя такой им более всегда конечно всю между ведь это эта эти того томе кому чему'.split(
    ' ',
  ),
);

const STOP_EN = new Set(
  'the a an and or but in on at to for of is are was were be been being have has had do does did will would could should may might must this that these those it its i you he she we they them his her our your their with from as by about into through during before after above below between not no nor so than too very can just'.split(
    ' ',
  ),
);

/** Слова из субтитров-пометок и шума — не темы и не запросы. */
const NOISE_WORDS = new Set([
  'музыка',
  'music',
  'аплодисменты',
  'applause',
  'смех',
  'laughter',
  'звук',
  'audio',
  'видео',
  'youtube',
  'подписывайтесь',
  'subscribe',
]);

export function cleanTranscriptText(text: string): string {
  return text
    .replace(/\[[^\]]{1,40}\]/gi, ' ')
    .replace(/\([^)]{0,30}(?:музык|music|applause|смех)[^)]{0,30}\)/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
}

function isUsefulToken(w: string): boolean {
  if (STOP_RU.has(w) || STOP_EN.has(w) || NOISE_WORDS.has(w) || FILLER_WORDS.has(w)) return false;
  if (w.length < 3) return false;
  return true;
}

/**
 * Группируем токены по stem-форме, считаем частоту, для каждого stem'а возвращаем
 * самую частую оригинальную форму. Так "мигеля" (15 раз) + "мигель" (5 раз) +
 * "мигелю" (3 раза) дают один ключ "мигеля" с весом 23, а не три записи с весами 15/5/3.
 */
export function extractKeywords(text: string, max = 24): string[] {
  const tokens = tokenize(cleanTranscriptText(text));
  /** stem → (originalForm → count) */
  const byStem = new Map<string, Map<string, number>>();
  for (const w of tokens) {
    if (!isUsefulToken(w)) continue;
    if (isNoiseToken(w)) continue;
    const s = stem(w);
    let inner = byStem.get(s);
    if (!inner) {
      inner = new Map();
      byStem.set(s, inner);
    }
    inner.set(w, (inner.get(w) ?? 0) + 1);
  }

  const aggregated: Array<{ word: string; count: number }> = [];
  for (const inner of byStem.values()) {
    let total = 0;
    let bestWord = '';
    let bestCount = -1;
    for (const [w, c] of inner) {
      total += c;
      if (c > bestCount) {
        bestCount = c;
        bestWord = w;
      }
    }
    if (bestWord) aggregated.push({ word: bestWord, count: total });
  }

  return aggregated
    .sort((a, b) => b.count - a.count)
    .slice(0, max)
    .map((e) => e.word);
}

const DATE_RE =
  /\b(1[89]\d{2}|20\d{2})\b|\b\d{1,2}\s+(января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)\b/gi;

export function extractDates(text: string): string[] {
  const found = new Set<string>();
  let m: RegExpExecArray | null;
  const re = new RegExp(DATE_RE.source, DATE_RE.flags);
  while ((m = re.exec(text)) !== null) {
    found.add(m[0]);
    if (found.size >= 8) break;
  }
  return [...found];
}

/** Термины из заголовка ролика — приоритетнее «мусорных» токенов из субтитров при ранжировании. */
export function relevanceAnchorsFromTitle(title?: string): string[] {
  if (!title) return [];
  const phrases = extractTitlePhrases(title);
  const seen = new Set<string>();
  const out: string[] = [];

  const push = (raw: string) => {
    const n = raw.toLowerCase().trim();
    if (n.length < 4) return;
    const first = n.split(/\s+/)[0] ?? '';
    if (NOISE_WORDS.has(first)) return;
    if (STOP_RU.has(first) || STOP_EN.has(first)) return;
    if (seen.has(n)) return;
    seen.add(n);
    out.push(n);
  };

  for (const p of phrases) {
    if (p.length >= 8) push(p);
    for (const w of tokenize(p)) {
      if (isUsefulToken(w) && w.length >= 4) push(w);
    }
  }
  return out.slice(0, 20);
}

export function extractTitlePhrases(title?: string): string[] {
  if (!title) return [];
  const clean = title
    .replace(/\s*[-|•]\s*YouTube\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return [];

  const phrases: string[] = [];
  const parts = clean.split(/[.|•–—]/).map((p) => p.trim()).filter((p) => p.length > 2);
  for (const p of parts) {
    if (p.length >= 3 && p.length <= 80) phrases.push(p);
  }
  if (phrases.length === 0 && clean.length <= 80) phrases.push(clean);
  return [...new Set(phrases)].slice(0, 4);
}

function pickSummaryParagraphs(text: string, maxLen: number): string {
  const cleaned = cleanTranscriptText(text);
  const paras = cleaned
    .split(/[.!?]\s+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 40 && !/^\[/.test(p));
  const scored = paras.map((p) => ({
    p,
    score: tokenize(p).filter(isUsefulToken).length,
  }));
  scored.sort((a, b) => b.score - a.score);
  let out = '';
  for (const { p } of scored) {
    if (out.length + p.length + 2 > maxLen) break;
    out += (out ? '. ' : '') + p;
  }
  if (out.length < 80) return cleaned.slice(0, maxLen);
  return out.slice(0, maxLen);
}

export function buildTopics(
  keywords: string[],
  dates: string[],
  titlePhrases: string[] = [],
  namedEntities: string[] = [],
): string[] {
  const topics: string[] = [];
  const seen = new Set<string>();
  const push = (t: string) => {
    const k = t.toLowerCase().trim();
    if (!k || seen.has(k)) return false;
    if (topics.length >= 12) return false;
    seen.add(k);
    topics.push(t);
    return true;
  };

  /** 1. Фразы заголовка — самый сильный сигнал. */
  for (const phrase of titlePhrases) push(phrase);

  /** 2. Многословные именованные сущности из NER — это и есть "Мигель Пельясер". */
  for (const ne of namedEntities) {
    if (topics.length >= 10) break;
    if (ne.includes(' ')) push(ne);  // приоритет multi-word
  }

  /** 3. Однословные сущности из NER (длинные имена/топонимы). */
  for (const ne of namedEntities) {
    if (topics.length >= 10) break;
    if (!ne.includes(' ') && ne.length >= 5) push(ne);
  }

  /** 4. Тематические keyword'ы — добавочный материал. */
  for (const k of keywords) {
    if (topics.length >= 10) break;
    if (k.length < 5) continue;
    push(k);
  }

  /** 5. Даты в самый низ — они полезны как фильтр для поиска. */
  for (const d of dates.slice(0, 2)) push(d);

  return topics.slice(0, 12);
}

export function buildSearchQueries(
  topics: string[],
  keywords: string[],
  titlePhrases: string[] = [],
): string[] {
  const queries: string[] = [];

  for (const phrase of titlePhrases) {
    if (phrase.length >= 4) queries.push(phrase);
  }

  const titleLower = titlePhrases.join(' ').toLowerCase();
  if (titleLower.includes('куб')) {
    queries.push('история Кубы', 'Куба XX век', 'Республика Куба');
  }

  const substantive = keywords.filter((k) => k.length >= 4).slice(0, 6);
  if (substantive.length >= 2) {
    queries.push(substantive.slice(0, 3).join(' '));
  }

  for (const t of topics) {
    if (queries.length >= 4) break;
    if (t.length < 6) continue;
    if (NOISE_WORDS.has(t.split(/\s+/)[0] ?? '')) continue;
    if (!queries.includes(t)) queries.push(t);
  }

  const unique = [...new Set(queries)].filter(
    (q) => q.length >= 4 && !/^музыка\b/i.test(q),
  );

  // Короткое «Куба» даёт Кубань/Кубала — оставляем только вместе с длинными запросами.
  const longOnes = unique.filter((q) => q.length >= 10 || q.split(/\s+/).length >= 2);
  const pool = longOnes.length >= 2 ? longOnes : unique;
  return pool.slice(0, 4);
}

export function analyzeHeuristic(
  text: string,
  videoTitle?: string,
): {
  summary: string;
  topics: string[];
  searchQueries: string[];
} {
  const cleaned = cleanTranscriptText(text);
  const titlePhrases = extractTitlePhrases(videoTitle);
  const keywords = extractKeywords(cleaned);
  const dates = extractDates(cleaned);
  /** NER работает на ОРИГИНАЛЬНОМ тексте (cleanTranscriptText сохраняет регистр). */
  const namedEntities = extractNamedEntities(cleaned);
  const topics = buildTopics(keywords, dates, titlePhrases, namedEntities);
  const body = pickSummaryParagraphs(cleaned, 450);
  const lead =
    titlePhrases[0] ??
    topics.find((t) => t.length >= 5 && !NOISE_WORDS.has(t.split(/\s+/)[0] ?? '')) ??
    topics[0];
  const summary = lead
    ? `${lead}. ${body}`.slice(0, 500)
    : body.slice(0, 500);
  const searchQueries = buildSearchQueries(topics, keywords, titlePhrases);
  return { summary, topics, searchQueries };
}
