import { findContext, type FindContextInput } from '../app/use-cases/findContext';
import { getCached } from '../lib/cache';
import { clearContextHistory, getContextHistory } from '../lib/history';
import {
  beginJob,
  cancelJob,
  getLastResult,
  getProgress,
  setProgress,
} from '../lib/job-state';
import { t } from '../lib/i18n';
import { track as plausibleTrack } from '../infra/analytics/plausible';

/**
 * First-install lifecycle:
 *  - open the welcome page so the user has somewhere to land that explains
 *    the extension (and where the analytics opt-out lives).
 *  - fire the `install` Plausible event. No-op when PLAUSIBLE_HOST is unset
 *    or the user opted out.
 */
chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') {
    chrome.tabs.create({ url: chrome.runtime.getURL('welcome.html') });
    void plausibleTrack('install');
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  const type = msg?.type as string;

  if (type === 'GET_PROGRESS') {
    sendResponse({ progress: getProgress(), result: getLastResult() });
    return false;
  }

  if (type === 'GET_HISTORY') {
    getContextHistory().then((entries) => sendResponse({ entries }));
    return true;
  }

  if (type === 'CLEAR_HISTORY') {
    clearContextHistory().then(() => sendResponse({ ok: true }));
    return true;
  }

  if (type === 'GET_CACHED') {
    const videoId = msg.videoId as string;
    getCached(videoId).then((r) => sendResponse({ result: r }));
    return true;
  }

  if (type === 'CANCEL') {
    cancelJob();
    sendResponse({ ok: true });
    return false;
  }

  if (type === 'FIND_CONTEXT') {
    beginJob();
    findContext(msg.payload as FindContextInput)
      .then((result) => {
        // First successful find-context = activation. trackActivateOnce is
        // idempotent and no-ops after the first call per browser profile.
        void import('../infra/analytics/plausible').then((m) =>
          m.trackActivateOnce(),
        );
        sendResponse({ ok: true, result });
      })
      .catch((e: Error) => {
        const code = e.message;
        setProgress({
          phase: 'error',
          error:
            code === 'NO_CAPTIONS'
              ? `${t('noCaptions')}. ${t('noCaptionsHint')}`
              : e.message,
        });
        sendResponse({ ok: false, error: code });
      });
    return true;
  }

  return false;
});
