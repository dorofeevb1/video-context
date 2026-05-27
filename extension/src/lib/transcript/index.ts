import type { SearchLang, TranscriptResult } from '../types';
import { type Segment } from './innertube';
import { segmentsToPlainText, trimTranscript } from './normalize';
import { fetchCaptionsFromTab } from './page-captions';

export async function fetchYouTubeTranscript(
  videoId: string,
  tabId: number,
  searchLang: SearchLang,
  charLimit: number,
  onCaptionPhase?: (phase: 'tracks' | 'panel') => void,
): Promise<TranscriptResult> {
  const prefer = searchLang === 'auto' ? 'auto' : searchLang;

  const { segments, language, via } = await fetchCaptionsFromTab(
    tabId,
    videoId,
    prefer,
    onCaptionPhase,
  );

  if (!segments.length) throw new Error('NO_CAPTIONS');

  const text = trimTranscript(segmentsToPlainText(segments), charLimit);
  return { videoId, text, language, via };
}

export function transcriptFromManual(videoId: string, text: string): TranscriptResult {
  return {
    videoId,
    text: text.trim(),
    language: 'manual',
    fromManual: true,
    via: 'manual',
  };
}

export { segmentsToPlainText, trimTranscript, type Segment };
