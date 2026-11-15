# Модуль 13 — Производительность (`content/13-performance/`)

Документ для передачи между сессиями: что задумано в каждом уроке, какие задачи, статус. Общие правила — в
[../PROGRESS.md](../PROGRESS.md). Каждая задача — с `walkthrough` (обязателен для 09–16).

Визуализации: `src/components/viz/perf/` (RenderProfiler, VirtualListViz, WebVitalsViz, LongTaskViz), стили
`src/styles/viz-perf.css`. Плюс общие CodeSteps, Flow, RerenderTree.

Статусы: ⬜ не начато · 🟡 в работе · ✅ готово и проверено (`npx vitest run content -t "13-performance"`).

## 01-measure-memo — измерение и мемоизация (S, ~50 мин)

Зачем мерить; React Profiler (пламя, причины, коммиты) → RenderProfiler; что вызывает рендер; `memo`, `useMemo`,
`useCallback`; стабильность ссылок; «опусти состояние вниз» и «children как props» вместо memo.

| Задача | Тип | Что проверяет |
|---|---|---|
| `shallowEqual` | js, J | поверхностное сравнение пропсов, как в `memo` (Object.is, разное число ключей, null) |
| `memoQuiz` | quiz, M | почему `memo` не помогает: инлайн-объект/функция/children в пропсах |
| `memoFix` | react, M, bug | список с memo-строками перерисовывается целиком; починить `useCallback` + стабильный объект |
| `moveStateDown` | react, M | вынести быстрый state в отдельный компонент — тяжёлый сосед не рендерится, без memo |
| `memoizeOne` | js, S | кэш последнего вызова с `isEqual` по аргументам (как `useMemo` по deps) |

## 02-compiler-virtual — React Compiler и виртуализация (S, ~50 мин)

Что делает React Compiler (авто-мемоизация на уровне JSX/значений, правила React, мутации ломают), CodeSteps «до →
после компиляции»; виртуальный список → VirtualListViz; переменные высоты, префиксные суммы и бинпоиск; overscan.

| Задача | Тип | Что проверяет |
|---|---|---|
| `compilerQuiz` | quiz, S | какой код компилятор не оптимизирует (мутация пропсов/значений во время рендера) |
| `fixedRange` | js, J | окно фиксированной высоты: start/end/offset с overscan и границами |
| `variableRange` | js, S | переменные высоты: префиксные суммы + бинпоиск, totalHeight и offsetY |
| `virtualList` | react, S | компонент `VirtualList`: в DOM только видимые строки, прокрутка меняет окно |

## 03-web-vitals-assets — Web Vitals и ресурсы (S, ~50 мин)

LCP / CLS / INP, пороги и p75; WebVitalsViz; картинки (размеры, `fetchpriority`, `loading=lazy`), шрифты
(`font-display`, `size-adjust`), preload/preconnect, бюджет.

| Задача | Тип | Что проверяет |
|---|---|---|
| `rateP75` | js, J | p75 по выборке и оценка good/needs-improvement/poor по порогам |
| `cls` | js, S | CLS по окнам сессии: разрыв < 1 с, окно ≤ 5 с, `hadRecentInput` исключается |
| `inp` | js, S | INP: группировка по `interactionId`, максимум в группе, выброс 1 худшего на каждые 50 |
| `lcpQuiz` | quiz, M | что реально ускорит LCP-картинку |

## 04-workers-long-tasks — длинные задачи и воркеры (S, ~50 мин)

Long tasks (> 50 мс), почему страдает INP; LongTaskViz; разбиение и уступка (`scheduler.yield`, `setTimeout`,
микрозадачи не уступают); `isInputPending`; Web Workers, передача данных (structured clone, transferable), RPC.

| Задача | Тип | Что проверяет |
|---|---|---|
| `yieldPredict` | predict, M | микрозадачи не дают таймерам выполниться — порядок вывода |
| `chunked` | js, S | обработка массива кусками с бюджетом времени и `yieldToMain` (инжектируемые `now`, `yieldToMain`) |
| `rpc` | js, S | мини-Comlink: `expose`/`wrap` поверх пары портов, id запросов, ошибки, Proxy-вызовы |
| `transferQuiz` | quiz, M | что происходит с ArrayBuffer после `postMessage(buf, [buf])` |

## Статус

- 01-measure-memo ✅ (5 задач, все проверки контента зелёные; RenderProfiler проверен в браузере: кнопки работают, ошибок в консоли нет).
  Отличие от плана: в уроке Flow «кого задевает setState», CodeSteps «useCallback(fn, [todos]) против функционального обновления».
- 02-compiler-virtual ✅ (4 задачи, проверки контента и typecheck зелёные). Формула окна во всех задачах как в
  VirtualListViz: `last` по пикселю `scrollTop + viewport - 1`, `end = min(n, last + 1 + overscan)` не включительно.
  Отличия от плана: CodeSteps «до → после компиляции» (`_c(n)`/useMemoCache); `variableRange` состоит из трёх функций
  (`buildOffsets`, `findIndex`, `variableRange`), бинпоиск проверяется Proxy-счётчиком чтений; Callout про
  неизвестные высоты/ResizeObserver и `content-visibility`.
- 03-web-vitals-assets ✅ (4 задачи, проверки контента, typecheck и компиляция MDX зелёные). Функции в задачах:
  `percentile75`/`rate`/`rateP75` (ближайший ранг, пороги включительно — как `rate` в WebVitalsViz), `computeCLS`
  (записи в мс), `computeINP` (`null` без взаимодействий). Отличия от плана: окно CLS строго `< 5 с` (как в web-vitals
  и визуализации, а не ≤); в уроке Flow «LCP = четыре отрезка», CodeSteps окон CLS по сценарию «плохо» из
  визуализации, таблица resource hints, разделы про шрифты (`size-adjust`) и бюджет.
- 04-workers-long-tasks ✅ (4 задачи: `yieldPredict`, `chunked` = `processInChunks`, `rpc` = `expose`/`wrap`,
  `transferQuiz`). Отличия от плана: в `chunked` добавлена отмена через `signal` (проверка после каждой уступки);
  в `rpc` порты фейковые (queueMicrotask + structuredClone), требование `api.then === undefined`. В уроке Flow
  «один оборот цикла событий», CodeSteps «кусками с бюджетом», `isInputPending` — Callout note (устарел в пользу
  `scheduler.yield`), Callout про конкурентный рендер React, SharedArrayBuffer/COOP/COEP.
- Подключение viz в `main.tsx` и `mdx-components.tsx` ✅ (все четыре perf-визуализации и `viz-perf.css`)
- `npm test` / typecheck / build / браузер (все 4 урока: viz-кнопки кликаются, ошибок в консоли нет) ✅
- Коммит ✅ (модуль 13 целиком; черновики 14/15/16 не включены)

## Этап 5 — доработка под собеседования (план Opus, 2026-11-08)

Общие требования — [00-web.md](00-web.md), «Что требуется от переделки». Уроки по 1 000–1 300 слов: введение и
`walkthrough` есть, нужны глубина до уровня 42 и раздел «На собеседовании». Новые задачи — к существующим.

- **01-measure-memo** ✅ (2026-11-11, Sonnet; проверен Opus в волне 4: настройка «Record why each component rendered», подсказка «Why did this render?», серые полосы — верно; 2 900 слов, 8 exercise/quiz/predict: добавлены `profilerSummary`, `contextMemoBug`, `profilerQuiz`, `interviewPredict`; пометки ⚒: dev-замеры, `<Profiler>` в проде, `arePropsEqual`, Compiler; не сверено: «Why did this render»/цвета пламени в DevTools): Profiler по шагам (флеймграф, «почему отрендерилось»), Performance-панель и long tasks,
  `<Profiler onRender>`; как мерить до и после. Новые: `profilerSummary` (js, M — агрегировать данные `onRender`),
  `contextMemoBug` (react, M, 🐞). Вопросы: «как найти причину тормозов в React-приложении», «memo везде — хорошо?».
- **02-compiler-virtual** ⬜: что компилятор генерирует (CodeSteps до/после), правила React, `'use no memo'`;
  виртуализация — расчёт на числах для 10 000 строк. Новые: `compilerBailout` (quiz, S, 🐞), `infiniteScroll`
  (react, S, 🔧 — подгрузка при приближении к концу). Вопросы: «как отрисовать 100 000 строк», «что делает React Compiler».
- **03-web-vitals-assets** ✅ (2026-11-11, Sonnet; проверен Opus в волне 4: «LCP breakdown» в Insights, 40/<10/40/<10 % (web.dev), INP вместо FID 12.03.2024 — верно, задача `lcpPhases` проверена; 3 400 слов, 6 задач: добавлены `lcpPhases` (js, M) и `clsFix` (квиз 🐞); пометки ⚒: шрифты, подсказки браузеру, бюджет, DevTools/PerformanceObserver для LCP и CLS, bfcache; не сверено: «LCP breakdown» в панели Insights, дата замены FID на INP 12.03.2024 (по памяти), доля сжатия AVIF/WebP «десятки процентов» без замера; запросов визуализаций нет — взята готовая `WebVitalsViz`). План: LCP по фазам на числах (TTFB, задержка загрузки, загрузка, отрисовка), CLS и
  резервирование места, INP по фазам (задержка ввода, обработка, отрисовка); картинки (форматы AVIF/WebP, размеры).
  Новые: `lcpPhases` (js, M), `clsFix` (quiz, M, 🐞). Вопросы: «что такое Core Web Vitals и как улучшить каждый»,
  «как ускорить LCP».
- **04-workers-long-tasks** ⬜: `scheduler.yield`, `isInputPending`; Comlink-подобный RPC; `SharedArrayBuffer` и
  COOP/COEP — для любопытных. Новые: `workerPool` (js, S, 🔧). Вопросы: «как не блокировать основной поток»,
  «когда Web Worker».
- **05-bundle-size** ⬜ новый урок: анализ бандла (что показывает анализатор), code splitting, tree shaking на
  практике, тяжёлые зависимости и замены, `import()` по событию, бюджет размера в CI (отсылка 22, 27). Задачи:
  `chunkPlan` (js, M — какие модули попадут в какие чанки), `budgetCheck` (js, J), `barrelBug` (quiz, M, 🐞 —
  реэкспорт через `index.ts` тянет всё). Вопросы: «как уменьшить бандл», «что такое code splitting».
