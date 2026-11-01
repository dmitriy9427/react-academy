# Модуль 30 — API (`content/30-api/`)

Документ для передачи между сессиями. Программа — [CURRICULUM.md](../CURRICULUM.md), раздел «30». В песочнице нет
сети и сервера, поэтому задачи — **модели на JS** (среда `js`): пагинация, идемпотентность, мини-резолвер GraphQL с
DataLoader, роутер процедур в стиле tRPC, клиент реконнекта. Новых визуализаций нет: `Flow`, `CodeSteps`, таблицы.
Уроки начинаются с «О чём урок и зачем» ([../TEMPLATE.md](../TEMPLATE.md)).

Статусы: ⬜ не начато · ✅ готово и проверено (`npx vitest run content -t "30-api"`).

Связь с прошлыми уроками: сервер, middleware, коды ответов — 29/05; потоки и EventEmitter — 29/03; кэш браузера и
HTTP — модуль 10 (производительность), если нужен справочный материал.

## 01-rest-design — REST: ресурсы, пагинация, идемпотентность (M, ~55 мин) ✅

Ресурсы и методы, безопасные и идемпотентные методы, статусы, пагинация (offset vs cursor), версионирование,
идемпотентность POST через `Idempotency-Key`. Задачи: `paginateOffset` (J), `paginateCursor` (M), 🔧
`withIdempotency` (S), два квиза.

## 02-http-caching — HTTP-кэширование (M, ~55 мин) ✅

`Cache-Control`, `ETag`/`If-None-Match`, `304`, `stale-while-revalidate`, `Vary`. Задачи: разбор заголовков,
решение «свежий/устаревший/ревалидировать», мини-кэш.

## 03-graphql — GraphQL (S, ~60 мин) ✅

Схема и запрос, резолверы, N+1, DataLoader (батчинг), кэш клиента. Задачи: мини-резолвер, 🔧 DataLoader.

## 04-trpc-openapi — tRPC и OpenAPI (S, ~60 мин) ✅

Сквозная типизация, процедуры, контракт и кодогенерация (среда `types` для типов). Задачи: роутер процедур, типы.

## 05-realtime — WebSocket, SSE, polling (S, ~60 мин) ✅

Сравнение, переподключение, heartbeat, backoff. Задачи: разбор SSE-потока, 🔧 клиент с реконнектом (виртуальное время).

## Статус
- 01 ✅ (3 задачи + 2 квиза: paginateOffset, paginateCursor, 🔧 withIdempotency)
- 02 ✅ (parseCacheControl J, freshness M, varyKey M, 🔧 httpCache S + 2 квиза)
- 03 ✅ (selectFields J, execute M, 🔧 dataLoader S, normalize M + квиз N+1)
- 04 ✅ (schemaToTs M, handleRpc M, 🔧 procedureBuilder S, clientTypes S в среде `types` + квиз)
- 05 ✅ (parseSse M, backoffDelay M, 🔧 reconnectingClient S на виртуальном времени + 2 квиза). Модуль готов.
