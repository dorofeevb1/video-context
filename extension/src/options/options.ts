import { loadSettings, saveSettings } from '../lib/options';
import { DEFAULT_SETTINGS, type ExtensionSettings } from '../lib/types';
import { mountAnalyticsCard, mountWaitlistCard } from '../shared/monetization-ui';

type ThemeChoice = 'auto' | 'light' | 'dark';
const THEME_KEY = 'uiTheme';

const form = document.getElementById('form') as HTMLFormElement;

function applyOptionsI18n(): void {
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (!key) return;
    const msg = chrome.i18n.getMessage(key);
    if (!msg) return;
    if (el instanceof HTMLTitleElement) {
      el.textContent = msg;
      return;
    }
    if (el.children.length > 0) return;
    el.textContent = msg;
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (!key || !(el instanceof HTMLInputElement)) return;
    const msg = chrome.i18n.getMessage(key);
    if (msg) el.placeholder = msg;
  });
}

function setForm(s: ExtensionSettings): void {
  for (const [key, val] of Object.entries(s)) {
    const el = form.elements.namedItem(key);
    if (!el) continue;
    if (el instanceof HTMLInputElement) {
      if (el.type === 'checkbox') el.checked = !!val;
      else el.value = String(val ?? '');
    } else if (el instanceof HTMLSelectElement) {
      el.value = String(val);
    }
  }
}

function pingSaved(name: string): void {
  const ind = document.querySelector<HTMLElement>(`.save-indicator[data-for="${name}"]`);
  if (!ind) return;
  ind.classList.add('show');
  window.setTimeout(() => ind.classList.remove('show'), 1500);
}

function readFieldValue(name: string): unknown {
  const el = form.elements.namedItem(name);
  if (!el) return undefined;
  if (el instanceof HTMLInputElement) {
    if (el.type === 'checkbox') return el.checked;
    if (el.type === 'number') return Number(el.value);
    return el.value;
  }
  if (el instanceof HTMLSelectElement) return el.value;
  return undefined;
}

const numberFields = new Set(['transcriptCharLimit', 'maxSources']);
const checkboxFields = new Set([
  'enableWikipedia',
  'enableWikidata',
  'enableDuckDuckGo',
  'enableInternetArchive',
  'enableOpenAlex',
  'enableSemanticScholar',
  'enableWeb',
  'enableSerpApi',
  'encyclopediaOnly',
]);

async function persistField(name: string): Promise<void> {
  if (name === 'theme') {
    const v = readFieldValue('theme') as ThemeChoice;
    document.documentElement.setAttribute('data-theme', v);
    await chrome.storage.sync.set({ [THEME_KEY]: v });
    pingSaved(name);
    return;
  }

  const raw = readFieldValue(name);
  const patch: Record<string, unknown> = {};
  if (numberFields.has(name)) {
    const n = Number(raw);
    if (Number.isFinite(n)) patch[name] = n;
    else return;
  } else if (checkboxFields.has(name)) {
    patch[name] = !!raw;
  } else if (name === 'openaiModel') {
    patch[name] = String(raw ?? '').trim() || 'gpt-4o-mini';
  } else {
    patch[name] = String(raw ?? '');
  }
  await saveSettings(patch as Partial<ExtensionSettings>);
  pingSaved(name);
}

let saveTimer: number | null = null;
function scheduleSave(name: string, delay = 350): void {
  if (saveTimer) {
    window.clearTimeout(saveTimer);
  }
  saveTimer = window.setTimeout(() => {
    saveTimer = null;
    void persistField(name);
  }, delay);
}

function bindAutosave(): void {
  // Per-field save: input → debounced, change → immediate.
  form.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input,select').forEach((el) => {
    const name = el.name || el.id;
    if (!name) return;

    if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) {
      el.addEventListener('change', () => void persistField(name));
    } else if (el instanceof HTMLSelectElement) {
      el.addEventListener('change', () => void persistField(name));
    } else {
      el.addEventListener('input', () => scheduleSave(name));
      el.addEventListener('blur', () => {
        if (saveTimer) {
          window.clearTimeout(saveTimer);
          saveTimer = null;
        }
        void persistField(name);
      });
    }
  });

  // Theme element lives outside the lib/options storage scope.
  const themeEl = document.getElementById('theme') as HTMLSelectElement | null;
  if (themeEl) {
    themeEl.addEventListener('change', () => void persistField('theme'));
  }
}

async function loadThemeAndApply(): Promise<void> {
  try {
    const got = await chrome.storage.sync.get(THEME_KEY);
    const t = (got?.[THEME_KEY] as ThemeChoice | undefined) ?? 'auto';
    const valid: ThemeChoice = ['auto', 'light', 'dark'].includes(t) ? t : 'auto';
    document.documentElement.setAttribute('data-theme', valid);
    const sel = document.getElementById('theme') as HTMLSelectElement | null;
    if (sel) sel.value = valid;
  } catch {
    /* ignore */
  }
}

void (async () => {
  applyOptionsI18n();
  try {
    const s = await loadSettings();
    setForm(s);
  } catch {
    setForm(DEFAULT_SETTINGS);
  }
  await loadThemeAndApply();
  bindAutosave();
  const host = document.getElementById('monetization-host');
  if (host) {
    await mountWaitlistCard(host);
    await mountAnalyticsCard(host);
  }
})();
