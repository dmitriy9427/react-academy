# Модуль 48 — Браузерные API и платформа (`content/48-platform/`)

Документ для передачи между сессиями. Программа — [CURRICULUM.md](../CURRICULUM.md), раздел «48». Среда задач — `js`:
браузерных API в песочнице нет, поэтому ядро каждой темы моделируется чистой функцией или объектом с подставными
`cache`/`storage`/`send` (стратегии Service Worker, очередь синхронизации, слияние изменений, протокол сообщений воркера).
Новых визуализаций нет: `Flow`, `CodeSteps`, таблицы. Уроки начинаются с «О чём урок и зачем».

Статусы: ⬜ не начато · ✅ готово и проверено (`npx vitest run content -t "48-platform"`).

## 01-service-worker-pwa — Service Worker и PWA (S, ~60 мин) ✅

Жизненный цикл (install / waiting / activate), scope, стратегии кэширования (cache-first, network-first, stale-while-revalidate),
Workbox, офлайн-страница, manifest и установка, push, обновление версии. Задачи: `staleCacheNames` (J), `pickStrategy` (M),
🔧 `createFetchHandler` (S) + 2 квиза.

## 02-indexeddb-offline — IndexedDB и офлайн-first (S, ~60 мин) ✅

Транзакции и индексы IndexedDB, idb/Dexie, миграции версий, очередь исходящих мутаций, синхронизация, конфликты.
Задачи: `pendingMigrations` (J), `mergeServerChanges` (M), 🔧 `createSyncQueue` (S) + 2 квиза.

## 03-collab-yjs — Realtime-коллаборация: Yjs, presence (S, ~60 мин) ✅

CRDT на практике (Yjs: Y.Doc, обновления как двоичные патчи, awareness), провайдеры, курсоры и presence, офлайн-слияние.
Опирается на 47/04. Задачи — модель presence (таймауты), векторные часы/state vector, слияние патчей.

## 04-workers-wasm — Web Workers, SharedWorker, BroadcastChannel, WebAssembly (S, ~65 мин) ✅

Протокол сообщений с воркером (запрос/ответ по id), пул воркеров, SharedArrayBuffer и Atomics (идея), BroadcastChannel (выбор лидера вкладки),
WebAssembly: когда нужен, подключение Rust/C++. Задачи — `createRpc`, пул задач, выбор лидера.

## 05-platform-apis — File System Access, Clipboard, Drag&Drop, WebRTC (S, ~55 мин) ✅

Разрешения и feature detection, Clipboard async API, DataTransfer, File System Access, WebRTC (обзор: сигналинг, ICE, STUN/TURN).
Задачи — разбор `DataTransfer`-подобных структур, машина состояний соединения.

## Статус
- 01–05 ✅ (модуль готов, закоммичен)
Задачи: 03 — activePeers (J), missingRanges (M), 🔧 createReplica (S); 04 — splitIntoChunks (J), pickLeader (M), 🔧 createRpc + 🔧 createPool (S); 05 — matchesAccept (J), parseDataTransfer (M), 🔧 createPeer (S, perfect negotiation); по 2 квиза в каждом. Отличия от плана: в 04 две S-задачи, в 05 вместо «разбора DataTransfer-подобных структур» две задачи (accept и DataTransfer). Использованы Flow, CodeSteps, Sequence; новые визуализации не нужны (в браузере не открывал).
