<div align="center">

<img src="extension/icons/icon-128.png" alt="Контекст по видео" width="96" height="96">

# Контекст по видео

**Субтитры YouTube → темы → ссылки на источники.** Энциклопедии, научные базы, веб — карточки в popup, без своего бэкенда.

[![Chrome MV3](https://img.shields.io/badge/Chrome-MV3-4285F4?style=flat-square&logo=googlechrome&logoColor=white)](docs/INSTALL.md)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=flat-square&logo=typescript&logoColor=white)](extension/)
[![License MIT](https://img.shields.io/badge/License-MIT-green?style=flat-square)](docs/TERMS.md)
[![Version](https://img.shields.io/badge/version-1.0.0-ff0033?style=flat-square)](CHANGELOG.md)
[![CI](https://github.com/dorofeevb1/video-context/actions/workflows/ci.yml/badge.svg)](https://github.com/dorofeevb1/video-context/actions/workflows/ci.yml)

[Установка](#быстрый-старт) · [Возможности](#возможности) · [Документация](#документация) · [Поддержка](#поддержка) · [English](README.en.md)

</div>

---

## О проекте

Расширение для Chrome работает с открытой страницей `youtube.com/watch?v=…`:

1. Читает стенограмму из субтитров (Innertube + панель «Стенограмма» как запасной путь).
2. Считает резюме и темы — эвристикой по тексту или через ваш OpenAI-совместимый ключ.
3. Запрашивает до восьми источников: Wikipedia, Wikidata, DuckDuckGo, OpenAlex, Semantic Scholar, Internet Archive, Google CSE, SerpAPI.
4. Ранжирует и показывает карточки в popup; результат кэшируется на 24 часа.

Собственного сервера нет. Запросы уходят либо к публичным API, либо к сервисам, для которых вы сами ввели ключ.

---

## Возможности

- YouTube `watch?v=…` и Shorts, кнопка **Найти контекст** в popup.
- Стенограмма через Innertube; запасной путь — панель стенограммы в плеере.
- Анализ: эвристический по умолчанию, ИИ — при заданном `openaiApiKey` в настройках (бейдж **AI** в popup, откат на эвристику при ошибке сети).
- Восемь источников, выбор и приоритеты — в настройках расширения (⚙).
- Кэш по `videoId` (24 ч), список последних 20 успешных запросов в popup.
- Локали интерфейса: `ru`, `en` (через `chrome.i18n`); язык поиска переключается отдельно.
- Manifest V3, CSP `script-src 'self'`; ни `eval`, ни инлайновых скриптов.
- Circuit breaker на провайдере: 3 неудачи подряд → 60 с пропуска.

Подробный список — [docs/USER_GUIDE.md](docs/USER_GUIDE.md).

---

## Быстрый старт

```bash
git clone https://github.com/dorofeevb1/video-context-extension.git
cd video-context-extension/extension
npm ci && npm run build
```

В Chrome: `chrome://extensions` → **Режим разработчика** → **Загрузить распакованное** → `extension/dist/`.

Откройте видео на YouTube, нажмите иконку расширения, затем **Найти контекст**.

Установка из Chrome Web Store и Firefox — [docs/INSTALL.md](docs/INSTALL.md).

---

## Скриншоты

Скриншоты и короткие GIF главных потоков — в [docs/media/](docs/media/). На момент текущего тега они помечены как TODO; их собирает QA через Playwright (см. план в `TEAM_PLAN.md`).

---

## Документация

| Документ | Содержание |
|----------|------------|
| [docs/INSTALL.md](docs/INSTALL.md) | Установка из CWS и из исходников |
| [docs/USER_GUIDE.md](docs/USER_GUIDE.md) | Руководство для пользователя |
| [docs/FAQ.md](docs/FAQ.md) | Частые вопросы |
| [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) | Решение проблем |
| [docs/DEVELOPER.md](docs/DEVELOPER.md) | Сборка, тесты, сообщения SW |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Слои, контракты, паттерны |
| [docs/API.md](docs/API.md) | Внутренние интерфейсы и сообщения |
| [docs/RELEASE.md](docs/RELEASE.md) | Процесс релиза, версии, ZIP |
| [docs/PRIVACY_POLICY.md](docs/PRIVACY_POLICY.md) | Политика конфиденциальности (CWS-ready) |
| [docs/TERMS.md](docs/TERMS.md) | Условия использования |
| [SECURITY.md](SECURITY.md) | Reporting и threat model |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Как присылать PR |
| [CHANGELOG.md](CHANGELOG.md) | История изменений |

---

## Разработка

```bash
make install   # npm ci в extension/
make build     # vite build → extension/dist
make test      # vitest
```

Подробнее — [docs/DEVELOPER.md](docs/DEVELOPER.md) и [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Поддержка

- Issues и код: https://github.com/dorofeevb1/video-context-extension
- Контакт: **dorofeevb1@gmail.com** (вопросы, баги, security)
- Добровольная поддержка (RU, карта / СБП): https://pay.cloudtips.ru/p/0290bc9b

---

## Лицензия

MIT. См. [docs/TERMS.md](docs/TERMS.md).
