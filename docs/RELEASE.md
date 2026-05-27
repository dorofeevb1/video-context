# Release process

## 1. Pre-release checklist

- [ ] Working tree clean (`git status`).
- [ ] `npm run lint`, `npm run typecheck`, `npm test` all green in
      `extension/`.
- [ ] `npm run build` succeeds and `extension/dist/` looks right.
- [ ] `web-ext lint --source-dir extension/dist` shows zero errors.
- [ ] No new `console.log` calls outside `src/shared/logger.ts`.
- [ ] No new permissions in `manifest.json` without a paragraph in
      [SECURITY.md](../SECURITY.md).

## 2. Bump version

Update three files in lock-step:

1. `extension/manifest.json` → `"version": "X.Y.Z"`.
2. `extension/package.json` → `"version": "X.Y.Z"`.
3. `CHANGELOG.md` → move items from `[Unreleased]` into a new
   `[X.Y.Z] - YYYY-MM-DD` block.

Versioning follows Keep-a-Changelog and SemVer:

- Patch (`X.Y.Z` → `X.Y.Z+1`): bug fixes only.
- Minor: new providers, new UI features, no breaking message changes.
- Major: changes to the message contract or storage shape (bump
  `PREFIX` in `cache.repo.ts` too).

## 3. Build the release ZIPs

```bash
cd extension
npm ci
npm run build
cd dist
zip -r ../../dist/video-context-extension-vX.Y.Z-chrome.zip . -x "*.map"
```

The ZIP is what you upload to the Chrome Web Store.

## 4. Tag and push

```bash
git add CHANGELOG.md extension/manifest.json extension/package.json
git commit -m "release: vX.Y.Z"
git tag vX.Y.Z
git push origin main --tags
```

## 5. Chrome Web Store

1. Open the developer dashboard:
   https://chrome.google.com/webstore/devconsole/.
2. Open the listing → **Package** → upload the ZIP.
3. Update store metadata if anything user-visible changed (description,
   screenshots from `store-assets/screenshots/`, promo tile).
4. Confirm permissions justifications match `SECURITY.md`.
5. Submit for review. Typical turn-around: 1–3 business days.

## 6. GitHub release

`https://github.com/<org>/<repo>/releases/new`:

- Tag: `vX.Y.Z`
- Title: `vX.Y.Z`
- Body: paste the new `CHANGELOG.md` block.
- Attach `video-context-extension-vX.Y.Z-chrome.zip`.

## 7. Post-release

- Watch the Web Store review queue.
- Confirm `chrome://extensions` auto-updates installed copies within ~24h
  after approval.
- Tweet / Habr / Product Hunt — see GROWTH-AGENT scope in `TEAM_PLAN.md`.
