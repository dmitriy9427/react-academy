# Иллюстрации во всех разделах — список и план

Задача из [OPUS-TASKS.md](OPUS-TASKS.md) («Иллюстрации во всех разделах», требование пользователя 2026-11-07). Шаг 1 —
этот список (Opus, 2026-12-01). Правила из задачи: новые визуализации делает Opus, вставлять готовые могут Sonnet и Opus;
образец — `src/components/viz/ci/` (интерактивная имитация на данных урока с подписью «схема, а не снимок экрана»);
настоящие снимки — только своего приложения / Storybook через `playwright-core`; числа — из примеров урока; логику задач
не менять; каждую проверять мышью и глазами.

## Как собран список

Скрипт прошёл все `content/*/*.mdx` и выписал компоненты-визуализации в каждом уроке. Общие схемы `Flow`, `Sequence`,
`CodeSteps` считаются «текстом в рамке»: они объясняют порядок, но не показывают, **как это выглядит**. Итог по модулям —
сколько уроков **без своей визуализации** (только общие схемы или ничего):

| Модули | Без своей визуализации | Комментарий |
|---|---|---|
| 21 E2E | 0 из 4 | есть `AutoWaitViz`, `Fixtures`, `PixelDiff`, `ShrinkViz`; не хватает интерфейса Playwright |
| 22 Сборщики | 6 из 6 | только `Flow`/`CodeSteps` |
| 23 Пакеты | 4 из 4 | только `Flow`/`CodeSteps` |
| 24 Качество кода | 4 из 4 | только `Flow`/`CodeSteps` |
| 25 Git | 4 из 4 | только `Flow`/`CodeSteps` — граф коммитов ни разу не нарисован |
| 26 Docker | 8 из 8 | в 02, 03, 05, 08 нет даже `Flow` |
| 27 CI/CD | 2 из 6 | образец `ci/`; 04 hosting и 06 secrets без своих |
| 28 Наблюдаемость | 3 из 4 | есть `WebVitalsViz` |
| 29–32 Node, API, БД, безопасность | 19 из 20 | только `Flow`/`CodeSteps` |
| 46–49 Архитектура, system design, платформа, за пределами веба | 20 из 20 | только `Flow`/`CodeSteps`/`Sequence` |
| Остальные (00–20, 33–45, 50–53) | см. «Позже» в конце | в основном есть свои визуализации или живые песочницы |

Обозначения типа: **Т** — вывод команды (терминал), **И** — имитация интерфейса инструмента, **М** — механизм
(интерактивная схема), **С** — настоящий снимок своего приложения. Приоритет: **A** — без картинки тему почти не понять,
**B** — сильно помогает, **C** — желательно.

## Переиспользуемые компоненты (делать первыми)

Один компонент закрывает много уроков — так дешевле и единообразнее, чем по визуализации на урок.

| Компонент | Что это | Где используется | Приоритет |
|---|---|---|---|
| `TerminalReplay` | проигрывание сессии терминала по шагам: команда → вывод, подсветка важных строк, подпись «запись, не живой терминал»; данные — массив `{ cmd, out, note }` из урока (сверять с `check.sample` лаб) | все «Лаба» в 22–26, 28; 29/04 (`--prof`), 31/03 (`EXPLAIN`) | **A** |
| `GitGraphViz` | граф коммитов и ссылок (ветки, `HEAD`) с операциями `commit`, `merge` (fast-forward / три стороны), `rebase`, `cherry-pick`, `reset`, `reflog`, `bisect` по шагам | 25/01, 25/03, 25/04; вид объектов (blob/tree/commit) — 25/02 | **A** |
| `DockerLayersViz` | слои образа по строкам Dockerfile: правка строки или файла → какие слои `CACHED`, какие пересобраны; размер слоёв; режим multi-stage — что попадает в финальный образ | 26/02, 26/03, 26/04, 26/08 | **A** |
| `ModuleGraphViz` | граф модулей проекта: резолв, tree shaking (серые выброшенные экспорты), чанки code splitting, хеши в именах (что меняется от правки); режим HMR — граница принятия обновления | 22/01, 22/02, 22/03, 22/06; 23/02 (`sideEffects`) | **A** |
| `DepTreeViz` | `node_modules` на диске: npm (поднятие, дубли версий) против pnpm (хранилище + ссылки); peer-конфликт; режим монорепы — граф пакетов, `affected`, попадания в кэш задач | 23/01, 23/03, 23/04 (теги) | **A** |
| `AstViz` | код ↔ дерево AST: клик по узлу подсвечивает код и наоборот; селектор ESLint подсвечивает совпавшие узлы; режим codemod — дерево до/после | 24/02, 24/03, 22/05 (транспайлер), 22/02 (разбор импортов) | **A** |
| `TraceWaterfallViz` | трасса как в Jaeger/Tempo: span'ы по сервисам на шкале времени, критический путь, `traceparent` в каждом запросе | 28/03; 29/05 (middleware), 46/02 (ретраи) | **B** |
| `RequestInspector` | имитация вкладки Network: запрос и ответ, статус, заголовки, тело; сценарии урока по шагам | 30/01, 30/02 (вместе с готовым `CacheTimeline`), 32/01, 32/03, 30/05 | **B** |
| `CrdtViz` | два клиента правят один текст: операции, их порядок, OT-преобразование против CRDT-идентификаторов, итог слияния | 47/04, 48/03, 48/02 (конфликты) | **B** |

## Список по урокам

### 21 E2E (Playwright)

| Урок | Что показать | Есть | Что сделать | Тип | Пр. |
|---|---|---|---|---|---|
| 01 playwright | Как выглядит прогон: UI mode / Trace Viewer — шаги теста, снимок DOM до/после действия, сеть; локатор подсвечен на странице | `AutoWaitViz`, `Sequence` | `PlaywrightTraceViz`: имитация Trace Viewer на тесте урока. Сначала проверить, можно ли снять **настоящий** отчёт своих e2e-тестов через `playwright-core` (браузеры в песочнице?) — тогда **С** | И/С | A |
| 02 fixtures-ci | Порядок фикстур (setup/teardown), HTML-отчёт с ретраями и flaky, раскладка по шардам | `Fixtures`, `Sequence` | шарды — режим в `PlaywrightTraceViz` или отдельная полоса времени «4 шарда × тесты»; отчёт — **С**, если получится | И | B |
| 03 visual | Отчёт визуальной регрессии: эталон / факт / разница | `PixelDiff` | достаточно; при желании — рамка «как в отчёте Playwright» вокруг `PixelDiff` | — | C |
| 04 property-mutation-contract | Отчёт мутаций (Stryker: выжившие мутанты по строкам) | `ShrinkViz` | `MutationReportViz`: код урока, мутанты на строках, «убит / выжил» | И | B |

### 22 Сборщики

| Урок | Что показать | Есть | Что сделать | Тип | Пр. |
|---|---|---|---|---|---|
| 01 why-bundling | Путь файла: исходники → граф → бандл с хешами; что меняется в именах после правки | `Flow`×2, `CodeSteps`×2 | `ModuleGraphViz` (режим «хеши») | М | A |
| 02 how-bundler-works | Граф модулей, tree shaking, разбиение на чанки | `CodeSteps` | `ModuleGraphViz` (режимы «граф», «tree shaking», «чанки») на проекте из задач урока | М | A |
| 03 vite | Dev: браузер просит модули по одному (сеть); pre-bundling; HMR — какой модуль заменён; вывод `vite build` | `Flow` | `ModuleGraphViz` (режим HMR) + `TerminalReplay` (вывод `vite` и `vite build` из лабы) | М/Т | A |
| 04 webpack | Цепочка loaders, хуки плагинов, вывод сборки / анализ бандла | `Flow`×3 | `TerminalReplay` (лаба) + цепочка loaders как `Flow` достаточно; карта бандла — **C** | Т | B |
| 05 transpilers | Код → AST → преобразованный код | `Flow` | `AstViz` (режим «до/после трансформации») | М | B |
| 06 vite-plugin | Порядок хуков плагинов на запрос модуля | `Flow` | `ModuleGraphViz`/`TerminalReplay` с журналом хуков из лабы | Т | B |

### 23 Пакеты

| Урок | Что показать | Есть | Что сделать | Тип | Пр. |
|---|---|---|---|---|---|
| 01 package-managers | `node_modules` на диске: npm против pnpm, lock-файл, semver-диапазон → версия | `Flow`×2 | `DepTreeViz`; semver — маленький калькулятор диапазона в нём же | М | A |
| 02 library-build | Как Node выбирает файл по `exports` (условия по порядку); dual package hazard | `Flow`, `CodeSteps` | готовый `ds/ExportsResolver` — проверить, подходит ли; если да — вставить | М | A |
| 03 monorepo | Граф пакетов, порядок сборки, `affected`, кэш задач | `Flow`×2, `CodeSteps` | `DepTreeViz` (режим монорепы) + `TerminalReplay` (`pnpm -r`) | М/Т | A |
| 04 publishing | Теги `latest`/`next`, changesets → версия и CHANGELOG | `Flow` | готовый `ds/ReleasePlan` — проверить, подходит ли; `TerminalReplay` для `npm publish --dry-run` | М/Т | B |

### 24 Качество кода

| Урок | Что показать | Есть | Что сделать | Тип | Пр. |
|---|---|---|---|---|---|
| 01 linters-formatters-hooks | Вывод ESLint и Prettier, срабатывание pre-commit (lint-staged берёт только застейдженные файлы) | `Flow`×2, `CodeSteps` | `TerminalReplay` (лаба: `git commit` → husky → lint-staged → ошибка) | Т | A |
| 02 ast-eslint-rule | Дерево AST примера, обход в глубину, селектор | `Flow`×2, `CodeSteps` | `AstViz` | М | A |
| 03 codemods | Дерево до и после, diff файлов | `Flow`, `CodeSteps` | `AstViz` (режим codemod) | М | A |
| 04 code-review | Как выглядит PR: diff с комментариями, чек-лист, бот | `Flow`, `CodeSteps` | `PrReviewViz`: имитация страницы PR (по образцу `ci/CiPrPreview`) | И | C |

### 25 Git

| Урок | Что показать | Есть | Что сделать | Тип | Пр. |
|---|---|---|---|---|---|
| 01 basics-branches-merge | Три области (рабочая папка, индекс, репозиторий); граф при fast-forward и трёхстороннем слиянии; конфликт | `Flow`×2, `CodeSteps`×2 | `GitGraphViz` + режим «три области» | М | A |
| 02 object-model | blob / tree / commit и ссылки — граф объектов `.git` | `Flow`×2, `CodeSteps` | `GitGraphViz` (режим «объекты») | М | A |
| 03 rebase-recover | rebase как создание новых коммитов, cherry-pick, reflog спасает «потерянное» | `Flow`, `CodeSteps` | `GitGraphViz` (операции по шагам) | М | A |
| 04 bisect-branching | bisect: какие коммиты отсечены на каждом шаге; git flow против trunk-based | `Flow`×2, `CodeSteps` | `GitGraphViz` (режим bisect) | М | A |

### 26 Docker (лабы не прогонялись — выводы брать из `check.sample` и помечать «по документации»)

| Урок | Что показать | Есть | Что сделать | Тип | Пр. |
|---|---|---|---|---|---|
| 01 containers-images | Образ → контейнеры, жизненный цикл (created → running → exited), вывод `docker ps` | `Flow` | `TerminalReplay` + состояние контейнера рядом | Т/М | A |
| 02 dockerfile | Строка Dockerfile → слой; CMD против ENTRYPOINT — какая команда запустится | — | `DockerLayersViz` (базовый режим) + маленький «что выполнится» для CMD/ENTRYPOINT | М | A |
| 03 layers-cache | Правка файла → какие слои `CACHED`; контекст сборки и `.dockerignore` | — | `DockerLayersViz` (режим кэша) + `TerminalReplay` (`docker build --progress=plain`) | М/Т | A |
| 04 multi-stage | Стадии и что копируется в финальный образ, размеры | `Flow` | `DockerLayersViz` (режим multi-stage) | М | A |
| 05 nginx-spa | Запрос → `try_files` → какой файл отдан; заголовки ответа | — | `RequestInspector` со сценариями урока (`/`, `/products/3`, `/assets/app.abc.js`) | И | B |
| 06 runtime-config | Переменная на этапе сборки против запуска: где «запекается» значение | `Flow` | `TerminalReplay` (entrypoint и `envsubst` из лабы) | Т | B |
| 07 compose-dev | Сервисы, сеть (имя сервиса = адрес), тома, порядок запуска с healthcheck | `Flow` | `ComposeViz`: сервисы и связи, запуск по шагам (`Healthy` → `Started`) + `TerminalReplay` | М/Т | B |
| 08 image-security-ci | Размеры базовых образов, секрет в истории слоёв (`docker history`) | — | `DockerLayersViz` (режим «история» с найденным `ARG NPM_TOKEN`) | М/Т | B |

### 27 CI/CD (образец уже есть)

| Урок | Что показать | Есть | Что сделать | Тип | Пр. |
|---|---|---|---|---|---|
| 04 hosting | Как запрос доходит до статики: CDN, кэш на краю, инвалидация при деплое | `Flow` | `RequestInspector` (заголовки `cache-control`, `age`, `x-cache: HIT/MISS`) | И | B |
| 06 environments-secrets | Где живёт секрет на каждом этапе, маскировка в логе | `Sequence`, `Flow`, `CodeSteps` | режим «лог» в `ci/CiRuns` с `***` | И | C |

### 28 Наблюдаемость

| Урок | Что показать | Есть | Что сделать | Тип | Пр. |
|---|---|---|---|---|---|
| 01 sentry-sourcemaps | Карточка ошибки: минифицированный стек → source map → строка исходника; группировка событий | `Sequence`, `Flow`, `CodeSteps` | `SentryIssueViz`: переключатель «без карты / с картой», счётчик событий в группе | И | A |
| 02 rum-web-vitals | — | `WebVitalsViz` | достаточно | — | — |
| 03 logs-tracing | Трасса клика через два сервиса, критический путь | `Sequence`, `Flow` | `TraceWaterfallViz` на трассе из лабы | И | A |
| 04 alerts-slo | Бюджет ошибок и burn rate во времени; почему один порог шумит | `Flow` | `BurnRateViz`: график сжигания с двумя окнами и моментом алерта, числа из симуляции лабы | М | A |

### 29 Node.js

| Урок | Что показать | Есть | Что сделать | Тип | Пр. |
|---|---|---|---|---|---|
| 01 event-loop | Фазы цикла Node (timers → poll → check …), где `nextTick` и микрозадачи | `Flow`×2, `CodeSteps` | `NodeLoopViz` по образцу `js/LoopEnvViz`, примеры порядка из урока | М | A |
| 02 modules-process | `require` по шагам: резолв, кэш, циклическая зависимость (частично заполненный `exports`) | `Flow`×2, `CodeSteps` | `CodeSteps` достаточно; цикл — маленькая схема двух модулей | М | C |
| 03 streams-events | Backpressure: буфер, `highWaterMark`, `write() → false`, `drain` | `Flow`×2, `CodeSteps` | `BackpressureViz`: производитель и потребитель с ползунками скоростей | М | A |
| 04 workers-profiling | Флеймграф профиля, блокировка цикла против worker | `Flow`×2, `CodeSteps` | `FlameGraphViz` (пригодится и в 13 performance) | И | B |
| 05 http-server | Запрос через цепочку middleware и обратно | `Flow`, `CodeSteps` | `TraceWaterfallViz` (режим «middleware») или `Sequence` | М | C |

### 30 API

| Урок | Что показать | Есть | Что сделать | Тип | Пр. |
|---|---|---|---|---|---|
| 01 rest-design | Запросы и ответы: методы, статусы, пагинация курсором, повтор POST с ключом идемпотентности | `Flow`, `CodeSteps` | `RequestInspector` со сценариями урока | И | B |
| 02 http-caching | Свежесть, `304`, `stale-while-revalidate` | `Flow`, `CodeSteps` | готовый `CacheTimeline` (00/03) — вставить; `RequestInspector` для `ETag` | М | B |
| 03 graphql | Выполнение запроса по резолверам; N+1 против DataLoader (число запросов к БД) | `Flow`, `CodeSteps` | `ResolverTreeViz`: дерево резолверов и журнал SQL, переключатель DataLoader | М | A |
| 04 trpc-openapi | Ошибка типа в редакторе при смене контракта | `Flow`, `CodeSteps` | имитация подсказки редактора (как в 12/04) — **C** | И | C |
| 05 realtime | Поток SSE / WebSocket во времени, обрыв, heartbeat, backoff | `Flow`×2 | `RealtimeTimelineViz` (пригодится в 47/03) | М | B |

### 31 Базы данных

| Урок | Что показать | Есть | Что сделать | Тип | Пр. |
|---|---|---|---|---|---|
| 01 sql-select | Логический порядок SELECT: таблица после FROM → WHERE → GROUP BY → … по шагам | `Flow`, `CodeSteps` | `SqlStepsViz`: промежуточные таблицы на данных урока | М | A |
| 02 joins-group | Виды соединений на двух таблицах; nested loop против hash join | `CodeSteps` | `SqlStepsViz` (режим JOIN) | М | A |
| 03 indexes | Поиск по B-дереву против полного просмотра; план `EXPLAIN` | `Flow`, `CodeSteps` | `BTreeViz` + `TerminalReplay` (`EXPLAIN ANALYZE`) | М/Т | A |
| 04 transactions-orm | Аномалии изоляции: две транзакции на общей шкале, что видит каждая | `Flow`×2, `CodeSteps` | `TxTimelineViz` с уровнем изоляции | М | A |
| 05 redis | Cache-aside, rate limiting (окно / ведро) | `Flow` | `RateLimitViz`: запросы во времени, какие отклонены | М | C |

### 32 Безопасность

| Урок | Что показать | Есть | Что сделать | Тип | Пр. |
|---|---|---|---|---|---|
| 01 sessions-jwt | Устройство JWT (header.payload.signature, base64url), флаги cookie | `Flow`, `CodeSteps` | `JwtViz`: токен из урока разбирается на части, подделка подписи; cookie — готовый `net/CookieJar` | М | A |
| 02 xss | Ввод → разметка: что выполнится без экранирования, с ним и с санитайзером | `Flow`, `CodeSteps` | `XssViz`: три колонки «сырой / экранирован / очищен» на примерах урока | М | B |
| 03 csrf-csp | Какие ресурсы политика CSP блокирует (как сообщения в консоли) | `Flow` | `CspViz`: заголовок политики + список загрузок «разрешено / заблокировано и почему» | И | B |
| 04 oauth-pkce | Поток Authorization Code + PKCE между браузером, клиентом и сервером авторизации | `Flow`×2 | `Sequence` с параметрами (`code_challenge`, `state`) — достаточно, перерисовать на `Sequence` | М | B |
| 05 authz-supply-chain | Дерево зависимостей и уязвимый пакет глубоко внутри; вывод `npm audit` | `Flow` | `DepTreeViz` (режим аудита) + `TerminalReplay` | М/Т | C |

### 46 Архитектура

| Урок | Что показать | Есть | Что сделать | Тип | Пр. |
|---|---|---|---|---|---|
| 01 project-structure | Слои FSD и разрешённые импорты: импорт «вверх» подсвечен красным | `Flow` | `LayersImportViz` (переиспользовать в 05 — циклы) | М | B |
| 02 api-layer | Ретраи с backoff и таймаутом во времени | — | `TraceWaterfallViz` (режим ретраев) | М | B |
| 03 errors-states | Пять состояний данных на одном виджете (загрузка, пусто, ошибка, частично, готово) | — | переключатель состояний живого виджета | И | B |
| 04 micro-frontends-bff | Хост и удалённые приложения, общие зависимости (две копии React) | — | `ModuleGraphViz` (режим federation) | М | C |
| 05 adr-fitness | Граф зависимостей модулей с циклом | — | `LayersImportViz` (режим циклов) | М | C |

### 47 System design (интервью-разборы: картинки — схемы ответа)

| Урок | Что показать | Есть | Что сделать | Тип | Пр. |
|---|---|---|---|---|---|
| 01 framework-feed | Схема компонентов ленты и поток данных | `Flow` | архитектурная схема (SVG) — **C** | М | C |
| 02 autocomplete | Debounce и гонка ответов | `Flow`, `CodeSteps` | готовый `DebounceViz` — вставить; гонка — `RealtimeTimelineViz` или маленькая шкала | М | B |
| 03 chat-realtime | Порядок и дубли сообщений, переподключение | `Flow`×2, `CodeSteps` | `RealtimeTimelineViz` (режим чата) | М | B |
| 04 collab-editing | OT против CRDT на двух клиентах | `Flow`, `CodeSteps` | `CrdtViz` | М | A |
| 05 media-uploads | Загрузка по кускам, повтор упавшего куска | `Flow`×2, `CodeSteps` | `UploadChunksViz` | М | C |
| 06 store-board-dashboard | Схемы пяти кейсов | `Flow`×2, `CodeSteps` | по SVG-схеме на кейс — **C** | М | C |

### 48 Платформа

| Урок | Что показать | Есть | Что сделать | Тип | Пр. |
|---|---|---|---|---|---|
| 01 service-worker-pwa | Жизненный цикл SW (installing → waiting → active), стратегии кэша на запросе | `Flow`, `CodeSteps` | `SwLifecycleViz` + режим стратегий (cache-first / network-first / SWR) | М/И | A |
| 02 indexeddb-offline | Как выглядит база в DevTools (хранилища, индексы); очередь офлайн-операций | `Sequence`, `Flow` | готовый `net/StorageTabsViz` — проверить; очередь — `CrdtViz` (режим конфликтов) | И | B |
| 03 collab-yjs | Документ Yjs на двух клиентах, awareness | `Sequence`, `Flow`, `CodeSteps` | `CrdtViz` | М | A |
| 04 workers-wasm | Главный поток и воркер на шкале времени | `Sequence` | готовый `perf/FrameThreadsViz` — проверить, подходит ли | М | C |
| 05 platform-apis | Окна разрешений, drag&drop | `Sequence`, `Flow` | — (живые API в песочнице надёжнее) | — | C |

### 49 За пределами веба

| Урок | Что показать | Есть | Что сделать | Тип | Пр. |
|---|---|---|---|---|---|
| 01 i18n | Правила множественного числа: число → форма (ru: one/few/many/other) | `Flow`, `CodeSteps` | `PluralViz` на живом `Intl.PluralRules` | М | B |
| 02 react-native | Потоки RN: JS, UI, нативные вызовы (старый мост против JSI) | `Flow`, `CodeSteps` | архитектурная схема — **C** | М | C |
| 03 desktop | Процессы Electron (main, renderer, preload) и IPC | `Sequence`, `CodeSteps` | `Sequence` достаточно | — | C |
| 04 ai-frontend | Ответ модели по токенам (стриминг), tool call в середине | `Sequence`, `CodeSteps` | `StreamingViz`: токены приходят чанками SSE, частичный JSON | М | B |

## Позже (остальные модули)

Уроки без своей визуализации по скрипту: 01-js — 6 из 17, 18-vitest — 3 из 4, 19-mocks — 1 из 7, 34-gsap — 5 из 14,
37-math — 2 из 8, 38-rasterizer — 2 из 8, 42-shaders — 11 из 20, 43-gamedev — 10 из 20, 44-algorithms — 6 из 6,
45-design — 3 из 4, 50–53 — все. В 34, 36–43 почти везде есть живые песочницы (canvas, WebGL, шейдеры), там картинка уже
«настоящая» — эти модули в конце. 44-algorithms (лайвкодинг) — пошаговые визуализации алгоритмов, отдельная задача.
Список по урокам для них составить, когда закончатся 21–32 и 46–49.

## Порядок работ

1. ~~`TerminalReplay`~~ ✅ (Opus, 2026-12-01): `src/components/viz/term/` (`term.ts` + тест, `TerminalReplay.tsx`,
   `styles/viz-term.css`). Берёт команды и вывод **прямо из лабы** (`lab`, `steps`): команда «набирается», вывод
   приходит по строкам, подсвечены строки, на которых срабатывают правила проверки (многострочные правила — все
   накрытые строки), heredoc и `\` — с приглашением `>`. Встроен во **все** лабы (раскрывашка в `<Lab>`); в теорию
   вставлен в 22/03, 23/03, 24/01, 26/01. Флаг `samplesFromDocs` в `LabDef` (26/*, 27/02, 27/03, 27/06 — лабы не
   прогонялись) добавляет подпись «вывод по документации». В 26/03 эталоны — счётчики, там нужен `DockerLayersViz`.
   Вставку в теорию остальных уроков делает Sonnet (SONNET-TASKS, часть XVI).
2. `GitGraphViz` — весь модуль 25.
3. `DockerLayersViz` — модуль 26.
4. `ModuleGraphViz` и `DepTreeViz` — модули 22–23.
5. `AstViz` — 24/02, 24/03, 22/05.
6. 28: `SentryIssueViz`, `TraceWaterfallViz`, `BurnRateViz`.
7. Приоритет A в 29–32: `NodeLoopViz`, `BackpressureViz`, `ResolverTreeViz`, `SqlStepsViz`, `BTreeViz`, `TxTimelineViz`, `JwtViz`.
8. Приоритет A в 46–49: `CrdtViz`, `SwLifecycleViz`; затем B и C.
9. 21: проверить, можно ли снять настоящий отчёт / Trace Viewer своих тестов через `playwright-core`; иначе `PlaywrightTraceViz`.

Одна сессия — один компонент с моделью и тестом (как `ci/ci.ts` + `ci.test.ts`) и вставка во все его уроки. Готовые
компоненты, которые надо только проверить и вставить (`CacheTimeline`, `DebounceViz`, `ExportsResolver`, `ReleasePlan`,
`StorageTabsViz`, `FrameThreadsViz`, `CookieJar`), может вставлять Sonnet — задачей в SONNET-TASKS после проверки Opus.
