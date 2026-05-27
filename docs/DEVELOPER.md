# Разработка

## Стек

- Manifest V3, TypeScript strict, Vite 5, `@crxjs/vite-plugin`
- Pipeline: `transcript → analyze → search → rank → cache`

## Сообщения service worker

| type | описание |
|------|----------|
| `FIND_CONTEXT` | `{ tabId, url, manualText?, skipCache? }` |
| `GET_PROGRESS` | фаза и последний результат (`getLastResult`) |
| `CANCEL` | отмена |
| `GET_CACHED` | `{ videoId }` → закэшированный `ContextResult` или `null` |
| `GET_HISTORY` | последние до 20 записей `{ videoId, videoTitle?, at }` для popup |

## Структура

```
extension/src/
  background/service-worker.ts
  popup/, options/
  lib/{transcript,analyze,search,rank,cache,history,platform,...}
```

## Сборка

```bash
cd extension && npm run build
```

Артефакт: `extension/dist/`.

## CI

В репозитории — GitHub Actions (`.github/workflows/ci.yml`): `npm ci`, `npm test`, `npm run build` в каталоге `extension/`.

То же локально: `make test` и `make build` из корня репозитория.
