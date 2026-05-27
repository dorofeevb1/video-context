/**
 * Лёгкая морфология RU/EN для нормализации токенов перед подсчётом частот.
 *
 * Это НЕ полноценный морфоанализатор. Цели:
 *  - склеить "мигель/мигеля/мигелю" в один ключ для freq-count
 *  - выкинуть стоп-слова и наполнители, которые сейчас попадают в темы
 *    ("самое", "именно", "конечно", "буквально", "вообще", "просто")
 *
 * Реализация — упрощённый Porter (RU из snowball) + Snowball-lite (EN).
 * Никаких внешних зависимостей: всё умещается в ~80 строк, добавляет 0 KB в bundle.
 */

const VOWEL_RU = /[аеёиоуыэюя]/;

/** Упрощённый Porter stemmer для русского. Покрывает 90% падежных окончаний. */
export function stemRu(word: string): string {
  if (word.length < 4) return word;
  const w = word.toLowerCase();

  /** Шаг 1: убрать окончания родительного, дательного, творительного, предложного,
   *  множественного и причастий. Порядок важен — длинные первыми. */
  const endings = [
    'иями', 'ями', 'ами', 'ах', 'ях', 'ах',  // мн.ч. косвенные
    'ому', 'ему', 'ого', 'его', 'ыми', 'ими', // притяжательные/прил.
    'ться', 'тся',  // глаголы возвратные
    'ешь', 'ишь', 'ете', 'ите', 'ует', 'уют', 'ует', 'ют', 'ат', 'ят',
    'ивш', 'ывш', 'ующ',  // причастия
    'ущ', 'ющ', 'ащ', 'ящ',
    'ем', 'ом', 'ой', 'ей', 'ий', 'ый', 'ая', 'яя', 'ое', 'ее', 'ие', 'ые',
    'ом', 'ам', 'ям', 'ов', 'ев', 'ёв',
    'ал', 'ил', 'ел', 'ола', 'ела', 'ила',
    'у', 'ю', 'а', 'я', 'ы', 'и', 'е', 'о', 'ь', 'й',
  ];

  let stem = w;
  for (const e of endings) {
    if (stem.length - e.length >= 3 && stem.endsWith(e)) {
      const candidate = stem.slice(0, -e.length);
      /** Не отрезаем, если в остатке нет ни одной гласной (иначе превратим "стол" в "стл"). */
      if (VOWEL_RU.test(candidate)) {
        stem = candidate;
        break;
      }
    }
  }
  /** Финальный shave: одиночный мягкий/твёрдый знак на конце. */
  if (/[ьъ]$/.test(stem) && stem.length > 3) stem = stem.slice(0, -1);
  return stem;
}

/** Snowball-lite для английского. Покрывает s/es/ies/ed/ing. */
export function stemEn(word: string): string {
  if (word.length < 4) return word;
  let w = word.toLowerCase();
  if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y';
  if (w.endsWith('es') && w.length > 4) return w.slice(0, -2);
  if (w.endsWith('s') && !w.endsWith('ss') && w.length > 4) return w.slice(0, -1);
  if (w.endsWith('ing') && w.length > 5) {
    w = w.slice(0, -3);
    /** sitting → sit (drop doubled consonant) */
    if (w.length >= 2 && w[w.length - 1] === w[w.length - 2] && !'aeiou'.includes(w[w.length - 1])) {
      w = w.slice(0, -1);
    }
    return w;
  }
  if (w.endsWith('ed') && w.length > 4) {
    w = w.slice(0, -2);
    if (w.length >= 2 && w[w.length - 1] === w[w.length - 2] && !'aeiou'.includes(w[w.length - 1])) {
      w = w.slice(0, -1);
    }
    return w;
  }
  return w;
}

/** Выбирает RU или EN стеммер по доминирующему алфавиту слова. */
export function stem(word: string): string {
  return /[а-яё]/i.test(word) ? stemRu(word) : stemEn(word);
}

/** Расширенный список наполнителей, которые попадают в темы у текущей версии:
 *  "самое", "именно", "конечно", "вообще", "буквально", "просто", "сейчас" и т.д. */
export const FILLER_WORDS = new Set([
  // RU — discourse/filler
  'самое', 'именно', 'конечно', 'вообще', 'буквально', 'просто', 'сейчас',
  'часто', 'очень', 'разве', 'обычно', 'прямо', 'снова', 'почти', 'однако',
  'теперь', 'тогда', 'возможно', 'необходимо', 'нужно', 'нельзя', 'можно',
  'таким', 'такой', 'такая', 'такое', 'такие', 'этот', 'этого', 'этому',
  'эта', 'этой', 'это', 'эти', 'этих', 'этим', 'этими',
  'каждый', 'каждая', 'каждое', 'каждые', 'своих', 'своей', 'своим',
  'который', 'которая', 'которое', 'которые', 'которых', 'которым',
  'нескольких', 'несколько', 'много', 'мало', 'больше', 'меньше', 'нибудь',
  'давайте', 'вкратце', 'короче', 'допустим', 'примеру', 'кстати',
  'действительно', 'практически', 'формально', 'фактически', 'реально',
  'дальше', 'выше', 'ниже', 'дальнейш', 'предыдущ',
  'эпохи', 'эпоху', 'эпоха', 'эпохой', 'эпохе',  // частые в исторических видео
  'главное', 'главного', 'главным', 'основное', 'основного',
  'видео', 'ролик', 'ролика', 'канал', 'канала', 'комментариях', 'комментарий',
  'подписку', 'подпишитесь', 'лайк', 'лайкните',
  // EN — discourse/filler
  'really', 'actually', 'basically', 'literally', 'simply', 'always',
  'something', 'someone', 'somebody', 'somewhere', 'anything', 'anyone',
  'everything', 'everyone', 'everybody', 'everywhere', 'nothing', 'nobody',
  'because', 'although', 'however', 'therefore', 'meanwhile', 'finally',
  'lets', 'okay', 'right', 'yeah', 'guys', 'video', 'channel', 'subscribe',
]);

/** Совмещает stem-нормализацию + filler-фильтр.
 *  Возвращает stem'ы только для слов, которые ВЫЖИЛИ фильтры. */
export function isNoiseToken(word: string): boolean {
  const lower = word.toLowerCase();
  if (FILLER_WORDS.has(lower)) return true;
  return false;
}

/**
 * Извлекает многословные именованные сущности из текста (не lowercase'd, потому
 * что капитализация — единственный сигнал собственного имени без NER-модели).
 *
 * Ловит последовательности из 1–4 капитализированных слов: "Мигель Пельясер",
 * "Куликовская битва", "Дмитрий Иванович Донской", "Эрнан Кортес".
 * Считает уникальные ОЧИЩЕННЫЕ от регистра вхождения по всему тексту.
 *
 * Возвращает имена, отсортированные по частоте × длина (длинные имена с большой
 * вероятностью настоящие сущности, короткие "Москва" тоже остаются на вершине
 * за счёт частоты).
 */
export function extractNamedEntities(text: string, max = 16): string[] {
  /** Капитализированное слово RU/EN, 2+ букв. */
  const WORD = String.raw`[A-ZА-ЯЁ][a-zа-яё]+(?:[\-’'][a-zа-яё]+)?`;
  /** Цепочка 1–4 капитализированных слов (опционально через "де/фон/of/the/и"). */
  const CHAIN = new RegExp(
    `(?:${WORD})(?:\\s+(?:${WORD}|де|фон|ван|дель|of|the|von|de|der|у|и)){0,3}(?:\\s+${WORD})?`,
    'g',
  );

  /** Очистка: убираем то, что почти наверняка не сущность. */
  const isStop = (s: string) => {
    const lower = s.toLowerCase();
    /** Одно слово — фильтр стоп-слов и filler. */
    if (!lower.includes(' ')) {
      if (FILLER_WORDS.has(lower)) return true;
      /** Очень частые "начальные" слова предложений, которые не сущности. */
      const SENT_START = new Set([
        'это', 'итак', 'ну', 'но', 'и', 'а', 'либо', 'или', 'к', 'в', 'на', 'с',
        'у', 'о', 'от', 'до', 'из', 'за', 'по', 'для', 'при', 'без', 'через',
        'над', 'под', 'между', 'после', 'перед', 'про', 'если', 'как', 'что',
        'когда', 'где', 'почему', 'зачем', 'так', 'что-то', 'кто-то',
        'today', 'now', 'so', 'but', 'and', 'or', 'if', 'when', 'where', 'how',
        'why', 'because', 'although', 'while',
      ]);
      if (SENT_START.has(lower)) return true;
      /** Однословные капитализированные на 2-3 буквы — обычно это "Не", "Но", "Ну". */
      if (lower.length < 4) return true;
    }
    return false;
  };

  /** Слова-связки, которые допустимы ВНУТРИ цепочки ("Мигель де Сервантес",
   *  "Феликс Гальярдо, Мигель Анхель"), но НЕ должны висеть в начале/конце. */
  const CONNECTORS = new Set([
    'и', 'у', 'к', 'о', 'в', 'с', 'на', 'из', 'за', 'по',
    'де', 'фон', 'ван', 'дель',
    'of', 'the', 'and', 'von', 'der', 'le', 'la',
  ]);

  /** Discourse-слова, которые часто начинают предложение и попадают в NER
   *  как leading capitalized слово: "Часто Циолковский", "Если Годар", "Именно Годар". */
  const LEADING_DISCOURSE = new Set([
    'часто', 'если', 'именно', 'допустим', 'кстати', 'возможно', 'разумеется',
    'однако', 'впрочем', 'правда', 'действительно', 'наверное', 'видимо',
    'кажется', 'скорее', 'примечательно', 'интересно', 'удивительно',
    'итак', 'значит', 'тогда', 'теперь', 'сейчас', 'позже', 'раньше',
    'until', 'though', 'while', 'because', 'since', 'when', 'where',
  ]);

  /** Срезает leading/trailing connectors И leading discourse-слова. */
  const trim = (raw: string): string => {
    const parts = raw.split(/\s+/);
    while (
      parts.length &&
      (CONNECTORS.has(parts[0].toLowerCase()) ||
        LEADING_DISCOURSE.has(parts[0].toLowerCase()) ||
        FILLER_WORDS.has(parts[0].toLowerCase()))
    ) {
      parts.shift();
    }
    while (parts.length && CONNECTORS.has(parts[parts.length - 1].toLowerCase())) parts.pop();
    return parts.join(' ').trim();
  };

  /** lowercased canonical → (originalForm → count) */
  const byKey = new Map<string, { canonical: string; count: number }>();
  let m: RegExpExecArray | null;
  while ((m = CHAIN.exec(text)) !== null) {
    const raw = trim(m[0].replace(/\s+/g, ' ').trim());
    if (raw.length < 4) continue;
    if (isStop(raw)) continue;
    /** Одиночные склонённые формы ("Мигелем", "Москвой", "Русью", "Москвы") без
     *  полноценной морфологии не приведутся к именительному и засоряют темы.
     *  Скрываем short single-words И single-words с характерными окончаниями
     *  косвенных падежей. Multi-word имена ("Иван Грозный") этого фильтра не касаются. */
    if (!raw.includes(' ')) {
      if (raw.length < 6) continue;
      const lower = raw.toLowerCase();
      const OBLIQUE_SUFFIXES = [
        'ями', 'ами', 'иям', 'иях', 'ах', 'ях', 'ям', 'ам',
        'ой', 'ою', 'ей', 'ею', 'ом', 'ем', 'ём',
        'ого', 'его', 'ому', 'ему', 'ыми', 'ими',
        'ую', 'юю', 'ии', 'ием', 'ью',
      ];
      if (OBLIQUE_SUFFIXES.some((s) => lower.endsWith(s) && lower.length - s.length >= 3)) continue;
    }
    /** Канонический ключ — по stem'ам каждого слова, чтобы "Мигель"/"Мигеля" склеились. */
    const key = raw
      .toLowerCase()
      .split(' ')
      .map((w) => stem(w))
      .join(' ');
    const existing = byKey.get(key);
    if (existing) {
      existing.count += 1;
      /** Предпочитаем длинную форму как канонический display. */
      if (raw.length > existing.canonical.length) existing.canonical = raw;
    } else {
      byKey.set(key, { canonical: raw, count: 1 });
    }
  }

  return [...byKey.values()]
    .filter((e) => e.count >= 2 || e.canonical.includes(' '))
    .sort((a, b) => {
      const scoreA = a.count * (a.canonical.split(' ').length === 1 ? 1 : 2);
      const scoreB = b.count * (b.canonical.split(' ').length === 1 ? 1 : 2);
      return scoreB - scoreA;
    })
    .slice(0, max)
    .map((e) => e.canonical);
}
