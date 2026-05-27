/** Заголовок про Республику Куба (не Кубань / Kuban). */
export function mentionsCubaEntity(text: string): boolean {
  const t = text.toLowerCase();
  if (/\bcuba\b/i.test(t)) return true;
  if (/кубин/i.test(t)) return true;
  if (/^куба$/i.test(t.trim())) return true;
  if (/(?:^|[\s«"'[(—–-])куба(?:$|[\s»"')\],.!?—–-])/i.test(t)) return true;
  if (/куб[аыё]/i.test(t) && !/кубан/i.test(t)) return true;
  return false;
}

/** Ложное совпадение «Кубань», «Kuban», «Кубала» при теме про Кубу. */
export function isKubanFalsePositiveTitle(title: string): boolean {
  const t = title.toLowerCase();
  if (/кубала/i.test(t) || /kubala/i.test(t)) return true;
  if (mentionsCubaEntity(title)) return false;
  return /кубань/i.test(t) || /kuban/i.test(t) || /кубан/i.test(t);
}
