import { logger } from '../../shared/logger';
import { pickCaptionTrack } from '../platform/youtube';
import type { Segment } from './innertube';
import {
  fetchCaptionsInPage,
  fetchTimedtextXmlInPage,
  fetchViaTranscriptPanelInPage,
  getCapturedTimedtextUrlInPage,
  getYouTubeCaptionTracksInPage,
  getYouTubeChaptersInPage,
} from '../../content/youtube-inject';

type PreferLang = 'ru' | 'en' | 'auto';

async function runInPage<T>(
  tabId: number,
  func: (...args: unknown[]) => T | Promise<T>,
  args: unknown[] = [],
): Promise<T> {
  const [result] = await chrome.scripting.executeScript({
    target: { tabId },
    world: 'MAIN',
    func: func as (...a: unknown[]) => T,
    args,
  });
  if (result?.error) {
    throw new Error(String(result.error));
  }
  return result?.result as T;
}

export async function fetchCaptionsFromTab(
  tabId: number,
  videoId: string,
  preferLang: PreferLang,
  onProgress?: (phase: 'tracks' | 'panel') => void,
): Promise<{ segments: Segment[]; language: string; via: 'tracks' | 'panel' }> {
  const errors: string[] = [];

  /** Step 0: re-use the timedtext URL the player itself just fetched (POT-signed by YT).
   *  This bypasses POT-token rollout and the SPA-stale ytInitialPlayerResponse problem. */
  try {
    const capturedUrl = await runInPage(tabId, getCapturedTimedtextUrlInPage);
    if (capturedUrl) {
      const segments = await runInPage(tabId, fetchTimedtextXmlInPage, [capturedUrl]);
      if (segments?.length) {
        const langMatch = capturedUrl.match(/[?&](?:lang|tlang)=([^&]+)/i);
        const language = (langMatch ? decodeURIComponent(langMatch[1]) : preferLang === 'en' ? 'en' : 'ru').split('-')[0];
        return { segments, language, via: 'tracks' };
      }
    }
  } catch (e) {
    errors.push(e instanceof Error ? e.message : String(e));
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const page = await runInPage(tabId, getYouTubeCaptionTracksInPage);
      const tracks = page?.tracks ?? [];
      const track = pickCaptionTrack(tracks, preferLang);

      if (track?.baseUrl) {
        onProgress?.('tracks');
        try {
          const segments = await runInPage(tabId, fetchCaptionsInPage, [
            videoId,
            track.languageCode,
            track.baseUrl,
          ]);
          if (segments?.length) {
            return { segments, language: track.languageCode, via: 'tracks' };
          }
        } catch (e) {
          errors.push(e instanceof Error ? e.message : String(e));
        }

        for (const t of tracks) {
          if (t.baseUrl === track.baseUrl) continue;
          try {
            const segments = await runInPage(tabId, fetchCaptionsInPage, [
              videoId,
              t.languageCode,
              t.baseUrl,
            ]);
            if (segments?.length) {
              return { segments, language: t.languageCode, via: 'tracks' };
            }
          } catch {
            /* next track */
          }
        }
      }
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
    }

    try {
      onProgress?.('panel');
      const segments = await runInPage(tabId, fetchViaTranscriptPanelInPage);
      if (segments?.length) {
        return {
          segments,
          language: preferLang === 'en' ? 'en' : 'ru',
          via: 'panel',
        };
      }
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
    }

    await new Promise((r) => setTimeout(r, 800));
  }

  logger.warn('caption errors:', errors.join(' | '));
  throw new Error('NO_CAPTIONS');
}

/** Тянем главы YouTube из ytInitialPlayerResponse/ytInitialData, фильтруя по videoId
 *  чтобы не подхватить главы предыдущего ролика после SPA-навигации. */
export async function fetchYouTubeChaptersFromTab(
  tabId: number,
  videoId: string,
): Promise<Array<{ title: string; startSec: number }>> {
  try {
    return await runInPage(tabId, getYouTubeChaptersInPage, [videoId]);
  } catch {
    return [];
  }
}
