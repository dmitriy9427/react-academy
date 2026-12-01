# Модуль 29 — Node.js (`content/29-nodejs/`)

Документ для передачи между сессиями. Программа — [CURRICULUM.md](../CURRICULUM.md), раздел «29». В песочнице нет Node,
поэтому задачи — **модели на JS** (среда `js`): мини-event loop с виртуальным временем, мини-`require`, мини-`Writable`
и `pipe`. Новых визуализаций нет: `Flow`, `CodeSteps`, таблицы. Event loop Node — только через `Flow`/`CodeSteps` и квизы
(`Predict` исполняет код в браузере, где нет `process.nextTick` и `setImmediate`). Уроки начинаются с «О чём урок и
зачем» ([../TEMPLATE.md](../TEMPLATE.md)).

Статусы: ⬜ не начато · ✅ готово и проверено (`npx vitest run content -t "29-nodejs"`).

Связь с прошлыми уроками: event loop браузера, микро- и макрозадачи — модуль 01 (JS); промисы и `async/await` — модуль
01; паттерн Observer — 45/02.

## 01-event-loop — event loop в Node (M, ~55 мин) ✅

Зачем: «почему `setTimeout(0)` и `setImmediate` иногда меняются местами», «почему рекурсивный `process.nextTick` вешает
сервер». Однопоточность и libuv, фазы цикла (timers → poll → check), очереди `nextTick` и микрозадач, отличия от
браузера. Задачи: порядок вывода (квиз), отличия от браузера (квиз), `timerOrder`, `processChunked` (не блокировать
цикл), 🔧 `createLoop` — мини-цикл с фазами.

## 02-modules-process — модули, path, process (M, ~55 мин) ✅

CommonJS и ESM: синхронный `require` и кэш, циклические зависимости, живые привязки, разрешение путей; `path`;
`process.env`, `argv`, коды выхода. Задачи: `.env`-парсер, `resolvePath`, 🔧 `createRequire`, два квиза.

## 03-streams-events — EventEmitter и потоки (S, ~65 мин) ✅

`EventEmitter` (событие `error`, `once`, порядок), `Buffer`, виды потоков, backpressure (`write()` → `false`,
`drain`), `pipe`. Задачи: `createNodeEmitter`, 🔧 `createWritable`, `pipeBackpressure`, два квиза.

## 04-workers-profiling — worker_threads, cluster, профилирование (S) ✅

Когда поток блокируется, `worker_threads` и обмен сообщениями, `cluster`, `--inspect`, `--cpu-prof`, flame graph.
Задачи-модели: пул воркеров на очереди задач, разбор сводки профиля.

## 05-http-server — сервер на Express/Fastify/Hono (M) ✅

Роутинг, middleware-цепочка (`next`), валидация, обработка ошибок. Задачи: 🔧 мини-Express (`use`, `get`, `next`,
ошибки), валидатор схемы.

## Статус
- 01 ✅ (3 задачи + 2 квиза: timerOrder, processChunked, createLoop; иллюстрация `NodeLoopViz` — после «Кто за кем» и после квиза, Opus 2026-12-01)
- 02 ✅ (3 задачи + 2 квиза: parseEnv, resolvePath, createRequire)
- 03 ✅ (3 задачи + 2 квиза: createNodeEmitter, createWritable, pipeBackpressure; иллюстрация `BackpressureViz` — после `CodeSteps` «Правильная запись», Opus 2026-12-01; исправлен факт: `highWaterMark` по умолчанию 64 КиБ с Node 22, а не 16)
- 04 ✅ (4 задачи + 2 квиза: splitRanges, hotFunctions, 🔧 createWorkerPool, createPrimary)
- 05 ✅ (4 задачи + 2 квиза: matchRoute, 🔧 createApp — мини-Express, validate; Opus добавил 🧪 лабу serverLab — свой сервер на node:http и `curl -i`, первый образец формата)

Модуль готов, закоммичен.
