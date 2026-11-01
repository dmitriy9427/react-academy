# Следующая сессия — начинать отсюда

Первая невыполненная задача из [SONNET-TASKS.md](SONNET-TASKS.md).

## Задача

Модуль **30 API**, последний урок **05 realtime** (WebSocket, SSE, polling). План и статусы —
[modules/30-api.md](modules/30-api.md). Уроки 01–04 готовы. Темы: сравнение polling / long polling / SSE / WebSocket,
формат SSE-потока (`data:`, `event:`, `id:`, `retry:`), переподключение с `Last-Event-ID`, heartbeat, экспоненциальный
backoff с jitter. Задачи-модели: разбор SSE-потока (J/M), backoff (M), 🔧 клиент с реконнектом на виртуальном времени (S),
квиз «что выбрать». Сети нет — только модели на JS (фейковый сокет, виртуальные часы).

## Прочитать

1. [TEMPLATE.md](TEMPLATE.md); 2. [modules/30-api.md](modules/30-api.md);
3. образец стиля — `content/30-api/02-http-caching.ex.ts` (мини-кэш с виртуальным временем) и начало `.mdx`.

## После урока — закрыть модуль

Коммит модуля 30 (вместе с форматом 🧪 «лаба»: `lab()` в types.ts, Lab.tsx, lab.ts — добавил Opus, упомянуть в сообщении):
`npm test`, `npm run typecheck`, `npx vite build`; сообщение по-русски «Модуль 30: API — …» с `Co-Authored-By`.
`CLAUDE.md` содержит правки пользователя — не коммитить и не трогать, если не просили. Добавить строку про
WALKTHROUGH_REQUIRED в «Запросы от Sonnet» (OPUS-TASKS.md).

## Проверка

```bash
npx vitest run content -t "30-api" --reporter=dot 2>&1 | tail -5
npm run typecheck 2>&1 | tail -5
```

MDX-компиляция: `@mdx-js/mdx` `compile` с `remark-gfm` и `remark-frontmatter` (скрипт `.mjs` в корне, затем удалить).
