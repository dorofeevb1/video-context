import { test, expect } from '@playwright/test';
import {
  getExtensionId,
  launchWithExtension,
  openOptions,
  openPopup,
  NETWORK_SKIP,
} from './_helpers/extension';

test.describe('video-context popup', () => {
  test('shows empty state on a non-YouTube tab', async () => {
    const ctx = await launchWithExtension();
    try {
      const extId = await getExtensionId(ctx);

      // Default `about:blank` already isn't YouTube; navigate to a stable
      // non-video page to be explicit.
      const blank = await ctx.newPage();
      await blank.goto('about:blank');

      const popup = await openPopup(ctx, extId);

      // Primary CTA is disabled when no video is detected.
      const findBtn = popup.locator('#btn-find');
      await expect(findBtn).toBeDisabled();

      // Empty state visible with the localised prompt.
      const empty = popup.locator('#empty-state');
      await expect(empty).toBeVisible();

      // Either Russian or English copy is acceptable — the manifest decides.
      const emptyText = (await empty.innerText()).toLowerCase();
      expect(
        emptyText.includes('youtube') ||
          emptyText.includes('видео') ||
          emptyText.includes('video') ||
          emptyText.includes('контекст') ||
          emptyText.includes('context'),
      ).toBe(true);
    } finally {
      await ctx.close();
    }
  });

  test('renders sources or an error toast for a YouTube video', async () => {
    test.skip(NETWORK_SKIP, 'CI_NO_NETWORK set');

    const ctx = await launchWithExtension();
    try {
      const extId = await getExtensionId(ctx);

      // Stable video used by many tutorial tests.
      const yt = await ctx.newPage();
      await yt.goto('https://www.youtube.com/watch?v=dQw4w9WgXcQ', {
        waitUntil: 'domcontentloaded',
      });
      await yt.bringToFront();

      const popup = await openPopup(ctx, extId);
      const findBtn = popup.locator('#btn-find');

      // Wait for tab detection to enable the button.
      await expect(findBtn).toBeEnabled({ timeout: 15_000 });

      await findBtn.click();

      // Either the results pane shows up or a toast surfaces an error —
      // both are valid "did not hang" outcomes.
      const resultsOrToast = popup
        .locator('#results, #toast-host .toast, .results-section:not(.hidden)')
        .first();
      await expect(resultsOrToast).toBeVisible({ timeout: 30_000 });
    } finally {
      await ctx.close();
    }
  });

  test('persists provider toggle across reload', async () => {
    const ctx = await launchWithExtension();
    try {
      const extId = await getExtensionId(ctx);
      const opts = await openOptions(ctx, extId);

      const wiki = opts.locator('input[name="enableWikipedia"]');
      await expect(wiki).toBeVisible();

      // Read current state and flip it.
      const wasChecked = await wiki.isChecked();
      await wiki.click();
      // Autosave is debounced — wait until the indicator shows "saved", or
      // simply wait long enough for the debounce window.
      await opts.waitForTimeout(800);

      // Reload and confirm the new state survived.
      await opts.reload();
      const wikiAfter = opts.locator('input[name="enableWikipedia"]');
      await expect(wikiAfter).toBeVisible();
      const nowChecked = await wikiAfter.isChecked();
      expect(nowChecked).toBe(!wasChecked);
    } finally {
      await ctx.close();
    }
  });
});
