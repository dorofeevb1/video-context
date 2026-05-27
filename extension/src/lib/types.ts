export type UiLang = 'ru' | 'en';
export type SearchLang = 'ru' | 'en' | 'auto';

export type SourceKind =
  | 'wikipedia'
  | 'web'
  | 'duckduckgo'
  | 'wikidata'
  | 'archive'
  | 'openalex'
  | 'scholar'
  | 'youtube';

export interface CaptionTrack {
  baseUrl: string;
  languageCode: string;
  kind?: string;
}

export type TranscriptVia = 'tracks' | 'panel' | 'manual';

export interface TranscriptResult {
  videoId: string;
  text: string;
  language: string;
  fromManual?: boolean;
  via?: TranscriptVia;
}

export interface AnalyzeResult {
  summary: string;
  topics: string[];
  searchQueries: string[];
  usedLlm?: boolean;
}

export interface SearchResult {
  title: string;
  url: string;
  domain: string;
  snippet?: string;
  /** Текст для показа в popup (выдержка, абзац). */
  content?: string;
  source: SourceKind;
  publishedAt?: string;
}

export interface SearchOptions {
  lang: SearchLang;
  limit?: number;
}

export interface SearchProvider {
  id: string;
  search(query: string, opts: SearchOptions): Promise<SearchResult[]>;
}

export interface ContextResult {
  videoId: string;
  videoTitle?: string;
  summary: string;
  topics: string[];
  sources: SearchResult[];
  transcriptLang?: string;
  fromCache?: boolean;
  usedLlm?: boolean;
}

export interface CachedContext {
  result: ContextResult;
  createdAt: number;
  transcriptLang?: string;
}

export type JobPhase = 'idle' | 'transcript' | 'analyze' | 'search' | 'done' | 'error';

export interface JobProgress {
  phase: JobPhase;
  message?: string;
  error?: string;
}

export interface ExtensionSettings {
  uiLang: UiLang;
  searchLang: SearchLang;
  transcriptCharLimit: number;
  maxSources: number;
  enableWikipedia: boolean;
  enableDuckDuckGo: boolean;
  enableWeb: boolean;
  enableSerpApi: boolean;
  enableWikidata: boolean;
  enableInternetArchive: boolean;
  enableOpenAlex: boolean;
  enableSemanticScholar: boolean;
  googleCseKey: string;
  googleCseCx: string;
  serpApiKey: string;
  openaiBaseUrl: string;
  openaiApiKey: string;
  /** Модель для OpenAI-совместимого /v1/chat/completions */
  openaiModel: string;
  domainWhitelist: string;
  domainBlacklist: string;
  encyclopediaOnly: boolean;
}

export const DEFAULT_SETTINGS: ExtensionSettings = {
  uiLang: 'ru',
  searchLang: 'auto',
  transcriptCharLimit: 12000,
  maxSources: 30,
  enableWikipedia: true,
  enableDuckDuckGo: true,
  enableWeb: false,
  enableSerpApi: false,
  enableWikidata: true,
  enableInternetArchive: true,
  enableOpenAlex: true,
  enableSemanticScholar: true,
  googleCseKey: '',
  googleCseCx: '',
  serpApiKey: '',
  openaiBaseUrl: '',
  openaiApiKey: '',
  openaiModel: 'gpt-4o-mini',
  domainWhitelist: '',
  domainBlacklist: 'pinterest.com,aliexpress.com,amazon.com',
  encyclopediaOnly: false,
};

/** Подписи для фильтра в popup и настроек */
export const SOURCE_LABELS: Record<SourceKind, { ru: string; en: string }> = {
  wikipedia: { ru: 'Wikipedia', en: 'Wikipedia' },
  web: { ru: 'Веб', en: 'Web' },
  duckduckgo: { ru: 'DuckDuckGo', en: 'DuckDuckGo' },
  wikidata: { ru: 'Wikidata', en: 'Wikidata' },
  archive: { ru: 'Internet Archive', en: 'Internet Archive' },
  openalex: { ru: 'OpenAlex', en: 'OpenAlex' },
  scholar: { ru: 'Semantic Scholar', en: 'Semantic Scholar' },
  youtube: { ru: 'YouTube', en: 'YouTube' },
};
