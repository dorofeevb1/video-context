import type { ContextResult, SourceKind } from '../lib/types';
import { SOURCE_LABELS } from '../lib/types';
import type { HistoryVideoEntry } from '../lib/history';
import { parseYouTubeVideoId } from '../lib/platform/youtube';
import { mountDonationFooter, trackActivateOnce, trackInstallOnce } from '../shared/monetization';

const SOURCE_I18N: Record<SourceKind, string> = {
  wikipedia: 'sourceWikipedia',
  web: 'sourceWeb',
  duckduckgo: 'sourceDuckDuckGo',
  wikidata: 'sourceWikidata',
  archive: 'sourceArchive',
  openalex: 'sourceOpenAlex',
  scholar: 'sourceScholar',
  youtube: 'sourceYoutube',
};

type ThemeChoice = 'auto' | 'light' | 'dark';
const THEME_KEY = 'uiTheme';
const THEME_CYCLE: ThemeChoice[] = ['auto', 'light', 'dark'];

function $(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id}`);
  return el;
}

function applyI18n(): void {
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (!key) return;
    const msg = chrome.i18n.getMessage(key);
    if (!msg) return;
    if (el.children.length > 0) return;
    el.textContent = msg;
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (!key) return;
    if (!(el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement)) return;
    const msg = chrome.i18n.getMessage(key);
    if (msg) el.placeholder = msg;
  });
  document.querySelectorAll('[data-i18n-title]').forEach((el) => {
    const key = el.getAttribute('data-i18n-title');
    if (!key || !(el instanceof HTMLElement)) return;
    const msg = chrome.i18n.getMessage(key);
    if (msg) el.title = msg;
  });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
    const key = el.getAttribute('data-i18n-aria');
    if (!key || !(el instanceof HTMLElement)) return;
    const msg = chrome.i18n.getMessage(key);
    if (msg) el.setAttribute('aria-label', msg);
  });
}

let currentTabId: number | null = null;
let currentUrl = '';
let currentVideoId: string | null = null;
let pollTimer: number | null = null;
let lastResult: ContextResult | null = null;
let activeSourceFilter: SourceKind | 'all' = 'all';

// ───────── Theme handling ─────────
function applyTheme(t: ThemeChoice): void {
  document.documentElement.setAttribute('data-theme', t);
}

async function loadTheme(): Promise<ThemeChoice> {
  try {
    const got = await chrome.storage.sync.get(THEME_KEY);
    const v = (got?.[THEME_KEY] as ThemeChoice | undefined) ?? 'auto';
    return THEME_CYCLE.includes(v) ? v : 'auto';
  } catch {
    return 'auto';
  }
}

async function saveTheme(t: ThemeChoice): Promise<void> {
  try {
    await chrome.storage.sync.set({ [THEME_KEY]: t });
  } catch {
    /* ignore */
  }
}

async function cycleTheme(): Promise<void> {
  const cur = (document.documentElement.getAttribute('data-theme') as ThemeChoice) ?? 'auto';
  const next = THEME_CYCLE[(THEME_CYCLE.indexOf(cur) + 1) % THEME_CYCLE.length];
  applyTheme(next);
  await saveTheme(next);
}

// ───────── Toast ─────────
type ToastVariant = 'info' | 'error';

function showToast(message: string, variant: ToastVariant = 'info', durationMs = 3000): void {
  const host = document.getElementById('toast-host');
  if (!host || !message) return;
  const toast = document.createElement('div');
  toast.className = variant === 'error' ? 'toast toast-error' : 'toast';
  toast.setAttribute('role', variant === 'error' ? 'alert' : 'status');

  const icon = document.createElement('span');
  icon.className = 'toast-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = variant === 'error' ? '!' : 'i';

  const body = document.createElement('div');
  body.className = 'toast-body';
  body.textContent = message;

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'toast-close';
  close.setAttribute('aria-label', chrome.i18n.getMessage('toastClose') || 'Dismiss');
  close.textContent = '×';

  let timer: number | null = window.setTimeout(dismiss, durationMs);
  function dismiss(): void {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    toast.remove();
  }
  close.addEventListener('click', dismiss);

  toast.append(icon, body, close);
  host.appendChild(toast);
}

// ───────── UI state helpers ─────────
function showManual(show: boolean): void {
  $('manual-panel').classList.toggle('hidden', !show);
}

function showSkeleton(show: boolean): void {
  $('skeleton').classList.toggle('hidden', !show);
}

function showEmptyState(show: boolean): void {
  $('empty-state').classList.toggle('hidden', !show);
}

function setBusy(busy: boolean): void {
  ($('btn-find') as HTMLButtonElement).disabled = busy || !currentVideoId;
  $('btn-cancel').classList.toggle('hidden', !busy);
}

function uiLang(): 'ru' | 'en' {
  return chrome.i18n.getUILanguage().startsWith('en') ? 'en' : 'ru';
}

function sourceLabelFor(source: SourceKind): string {
  const key = SOURCE_I18N[source];
  const msg = chrome.i18n.getMessage(key);
  if (msg) return msg;
  const labels = SOURCE_LABELS[source];
  return labels ? labels[uiLang()] : source;
}

function countBySource(sources: ContextResult['sources']): Map<SourceKind, number> {
  const m = new Map<SourceKind, number>();
  for (const s of sources) {
    m.set(s.source, (m.get(s.source) ?? 0) + 1);
  }
  return m;
}

function renderSourceFilters(r: ContextResult): void {
  const wrap = $('source-filters');
  wrap.replaceChildren();
  const counts = countBySource(r.sources);
  const kinds = [...counts.keys()].sort();

  const addChip = (id: SourceKind | 'all', label: string, count: number) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `filter-chip${activeSourceFilter === id ? ' active' : ''}`;
    btn.textContent = label;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(activeSourceFilter === id));
    if (count > 0) {
      const span = document.createElement('span');
      span.className = 'count';
      span.textContent = String(count);
      btn.appendChild(span);
    }
    btn.addEventListener('click', () => {
      activeSourceFilter = id;
      renderSourcesList(r);
      renderSourceFilters(r);
    });
    wrap.appendChild(btn);
  };

  addChip(
    'all',
    chrome.i18n.getMessage('filterAll') || (uiLang() === 'ru' ? 'Все' : 'All'),
    r.sources.length,
  );
  for (const kind of kinds) {
    addChip(kind, sourceLabelFor(kind), counts.get(kind) ?? 0);
  }
}

function buildSourceCard(s: ContextResult['sources'][number]): HTMLLIElement {
  const li = document.createElement('li');
  li.className = 'source-card';

  const meta = document.createElement('div');
  meta.className = 'source-meta';

  // Domain initial avatar — pure DOM/CSS, no external network calls.
  // Replaces previous google.com/s2/favicons fetch (CSP + privacy concern).
  const fav = document.createElement('span');
  fav.className = 'source-favicon';
  fav.setAttribute('aria-hidden', 'true');
  const initial = (s.domain || '?').replace(/^www\./i, '').charAt(0).toUpperCase() || '?';
  fav.textContent = initial;

  const domainText = document.createElement('span');
  domainText.textContent = `${s.domain} · ${sourceLabelFor(s.source)}`;

  meta.append(fav, domainText);

  const titleLink = document.createElement('a');
  titleLink.className = 'source-title';
  titleLink.href = s.url;
  titleLink.target = '_blank';
  titleLink.rel = 'noopener noreferrer';
  titleLink.textContent = s.title;

  const body = (s.content || s.snippet || '').trim();
  const noPreview =
    chrome.i18n.getMessage('sourceCardNoPreview') ||
    (uiLang() === 'ru'
      ? 'Описание не загрузилось — откройте ссылку.'
      : 'No preview — open the link.');

  const excerpt = document.createElement('p');
  excerpt.className = 'source-excerpt';
  excerpt.textContent = body || noPreview;

  li.append(meta, titleLink, excerpt);

  if (body.length > 280) {
    excerpt.classList.add('collapsed');
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'excerpt-toggle';
    const moreLabel = () =>
      chrome.i18n.getMessage('excerptMore') || (uiLang() === 'ru' ? 'Ещё' : 'More');
    const lessLabel = () =>
      chrome.i18n.getMessage('excerptLess') || (uiLang() === 'ru' ? 'Свернуть' : 'Less');
    toggle.textContent = moreLabel();
    toggle.addEventListener('click', () => {
      const collapsed = excerpt.classList.toggle('collapsed');
      toggle.textContent = collapsed ? moreLabel() : lessLabel();
    });
    li.appendChild(toggle);
  }
  return li;
}

function renderSourcesList(r: ContextResult): void {
  const list = $('sources');
  list.replaceChildren();
  const filtered =
    activeSourceFilter === 'all'
      ? r.sources
      : r.sources.filter((s) => s.source === activeSourceFilter);

  const countEl = document.getElementById('sources-count');
  if (countEl) {
    countEl.textContent =
      filtered.length === r.sources.length
        ? ` (${filtered.length})`
        : ` (${filtered.length}/${r.sources.length})`;
  }

  for (const s of filtered) list.appendChild(buildSourceCard(s));
}

function renderResult(r: ContextResult): void {
  /** Guard against rendering a result for a video the user already navigated
   *  away from — happens when poll returns for video A but currentVideoId
   *  switched to B, or when GET_CACHED stale-hits across videoIds. */
  if (currentVideoId && r.videoId && r.videoId !== currentVideoId) {
    showEmptyState(true);
    $('results').classList.add('hidden');
    return;
  }
  lastResult = r;
  void trackActivateOnce();
  showSkeleton(false);
  showEmptyState(false);
  $('results').classList.remove('hidden');
  $('cache-badge').classList.toggle('hidden', !r.fromCache);
  const aiBadge = document.getElementById('ai-badge');
  if (aiBadge) aiBadge.classList.toggle('hidden', !r.usedLlm);
  $('summary-text').textContent = r.summary;
  const topicsEl = $('topics');
  topicsEl.replaceChildren();
  for (const topic of r.topics) {
    const span = document.createElement('span');
    span.className = 'chip';
    span.textContent = topic;
    topicsEl.appendChild(span);
  }
  renderSourceFilters(r);
  renderSourcesList(r);
  ($('btn-copy') as HTMLButtonElement).disabled = false;
  ($('btn-refresh') as HTMLButtonElement).disabled = !currentVideoId;
}

function formatHistoryAt(at: number): string {
  try {
    const locale = chrome.i18n.getUILanguage().startsWith('en') ? 'en-US' : 'ru-RU';
    return new Date(at).toLocaleString(locale, {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  } catch {
    return '';
  }
}

async function renderHistoryList(): Promise<void> {
  const details = document.getElementById('history-details');
  const list = document.getElementById('history-list');
  if (!details || !list) return;

  const res = await chrome.runtime.sendMessage({ type: 'GET_HISTORY' });
  const entries = (res?.entries as HistoryVideoEntry[]) ?? [];
  if (!entries.length) {
    details.classList.add('hidden');
    return;
  }
  details.classList.remove('hidden');
  list.replaceChildren();

  for (const e of entries) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'history-item';
    if (currentVideoId === e.videoId) btn.classList.add('current');

    const titleSpan = document.createElement('span');
    titleSpan.className = 'history-title';
    titleSpan.textContent =
      e.videoTitle && e.videoTitle.trim().length > 0
        ? e.videoTitle.trim()
        : `YouTube · ${e.videoId}`;

    const metaSpan = document.createElement('span');
    metaSpan.className = 'history-meta';
    metaSpan.textContent = `${e.videoId} · ${formatHistoryAt(e.at)}`;

    btn.append(titleSpan, metaSpan);
    btn.addEventListener('click', () => void openHistoryEntry(e.videoId));
    li.appendChild(btn);
    list.appendChild(li);
  }
}

async function openHistoryEntry(videoId: string): Promise<void> {
  const { result } = await chrome.runtime.sendMessage({
    type: 'GET_CACHED',
    videoId,
  });
  if (!result) {
    showToast(chrome.i18n.getMessage('historyCacheMiss') ?? '', 'info');
    await renderHistoryList();
    return;
  }
  activeSourceFilter = 'all';
  renderResult(result as ContextResult);
  await renderHistoryList();
}

function toMarkdown(r: ContextResult): string {
  const lines = [
    `# ${r.videoTitle ?? r.videoId}`,
    '',
    r.summary,
    '',
    '## Topics',
    ...r.topics.map((t) => `- ${t}`),
    '',
    '## Sources',
    ...r.sources.map((s) => {
      const body = (s.content || s.snippet || '').trim();
      return body
        ? `- [${s.title}](${s.url}) — ${s.domain}\n  ${body}`
        : `- [${s.title}](${s.url}) — ${s.domain}`;
    }),
  ];
  return lines.join('\n');
}

async function refreshTabInfo(): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab.url) return;
  currentTabId = tab.id;
  currentUrl = tab.url;
  const nextVideoId = parseYouTubeVideoId(tab.url);
  /** Clear stale UI state when the user switches videos — otherwise a result
   *  from the previous video can keep showing under the new video's title. */
  if (nextVideoId !== currentVideoId) {
    lastResult = null;
    $('results').classList.add('hidden');
    $('cache-badge').classList.add('hidden');
  }
  currentVideoId = nextVideoId;

  const titleEl = $('video-title');
  if (currentVideoId && tab.title) {
    titleEl.textContent = tab.title;
    titleEl.classList.remove('muted');
  } else {
    titleEl.textContent = chrome.i18n.getMessage('openVideoPrompt') ?? '';
    titleEl.classList.add('muted');
  }
  $('video-id').textContent = currentVideoId ? `ID: ${currentVideoId}` : '';
  ($('btn-find') as HTMLButtonElement).disabled = !currentVideoId;
  $('btn-manual-toggle').classList.toggle('hidden', !currentVideoId);

  if (currentVideoId) {
    const { result } = await chrome.runtime.sendMessage({
      type: 'GET_CACHED',
      videoId: currentVideoId,
    });
    if (result) {
      renderResult(result as ContextResult);
    } else {
      showEmptyState(true);
    }
  } else {
    showEmptyState(true);
  }
  await renderHistoryList();
}

function stopPoll(): void {
  if (pollTimer !== null) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

function startPoll(): void {
  stopPoll();
  pollTimer = window.setInterval(async () => {
    const { progress, result } = await chrome.runtime.sendMessage({ type: 'GET_PROGRESS' });
    /** Don't leak phase tokens like "done" / "idle" into the UI — only show
     *  human-readable `message` strings; on `done` clear the line entirely. */
    const phase = progress.phase as string | undefined;
    if (phase === 'done' || phase === 'idle' || !progress.message) {
      $('progress').textContent = '';
    } else {
      $('progress').textContent = progress.message;
    }
    if (progress.phase === 'error') {
      const errMsg = progress.error ?? chrome.i18n.getMessage('errGeneric') ?? 'Error';
      $('progress').textContent = '';
      showToast(errMsg, 'error');
      stopPoll();
      setBusy(false);
      showSkeleton(false);
      if (
        progress.error?.includes('Субтитры') ||
        progress.error?.includes('Captions')
      ) {
        showManual(true);
      }
    }
    if (progress.phase === 'done' && result) {
      renderResult(result as ContextResult);
      void renderHistoryList();
      stopPoll();
      setBusy(false);
    }
  }, 400);
}

async function findContext(skipCache = false): Promise<void> {
  if (!currentTabId || !currentUrl || !currentVideoId) return;
  const manual = ($('manual-text') as HTMLTextAreaElement).value.trim();
  setBusy(true);
  $('results').classList.add('hidden');
  showEmptyState(false);
  showSkeleton(true);
  $('progress').textContent = manual
    ? (chrome.i18n.getMessage('phaseAnalyzeManual') ?? '')
    : (chrome.i18n.getMessage('phaseTranscript') ?? '');
  startPoll();

  const res = await chrome.runtime.sendMessage({
    type: 'FIND_CONTEXT',
    payload: {
      tabId: currentTabId,
      url: currentUrl,
      manualText: manual || undefined,
      skipCache,
    },
  });

  if (!res?.ok) {
    setBusy(false);
    showSkeleton(false);
    if (res?.error === 'NO_CAPTIONS') {
      showManual(true);
      const hint = chrome.i18n.getMessage('noCaptionsHint') ?? '';
      const title = chrome.i18n.getMessage('noCaptions') ?? '';
      showToast(hint ? `${title}. ${hint}` : title, 'error', 5000);
    } else if (res?.error) {
      showToast(res.error, 'error');
    }
  }
}

// ───────── Bootstrap ─────────
void (async () => {
  applyTheme(await loadTheme());
  applyI18n();

  $('btn-manual-toggle').addEventListener('click', () => {
    showManual(true);
    ($('manual-text') as HTMLTextAreaElement).focus();
  });
  $('btn-options').addEventListener('click', () => chrome.runtime.openOptionsPage());
  $('btn-find').addEventListener('click', () => findContext(false));
  $('btn-refresh').addEventListener('click', () => findContext(true));
  $('btn-clear-history')?.addEventListener('click', async () => {
    await chrome.runtime.sendMessage({ type: 'CLEAR_HISTORY' });
    await renderHistoryList();
  });
  $('btn-cancel').addEventListener('click', async () => {
    await chrome.runtime.sendMessage({ type: 'CANCEL' });
    stopPoll();
    setBusy(false);
    showSkeleton(false);
  });
  $('btn-copy').addEventListener('click', async () => {
    const r =
      lastResult ??
      ((await chrome.runtime.sendMessage({ type: 'GET_PROGRESS' }))?.result as
        | ContextResult
        | null
        | undefined);
    if (r) {
      await navigator.clipboard.writeText(toMarkdown(r));
      showToast(chrome.i18n.getMessage('copied') || 'Copied', 'info', 1800);
    }
  });
  $('btn-theme').addEventListener('click', () => void cycleTheme());

  void trackInstallOnce();
  const donationHost = document.getElementById('donation-host');
  if (donationHost) void mountDonationFooter(donationHost);

  void refreshTabInfo();
})();
