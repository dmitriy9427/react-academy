# React Academy — полная программа

> Источник правды для контента приложения. Каждый модуль → набор уроков (MDX) + задачи + проект.
>
> **Метки уровня:** `[J]` junior · `[M]` middle · `[S]` senior · `[S+]` staff / «под капотом»
> **Типы практики:** ✍️ напиши код (тесты) · 🔮 предскажи вывод · 🐞 найди баг · ❓ квиз · 🎯 повтори эффект · 🧪 лаба (локально) · 🏗 проект · 🔧 «напиши с нуля»

---

## Формат урока

1. **Зачем** — какую проблему решает, где встретишь в работе.
2. **Теория** — с интерактивными схемами/визуализациями.
3. **Под капотом** `[S+]` — как это реализовано (исходники React, спецификация, движок).
4. **Практика** — 3–10 задач возрастающей сложности.
5. **Типичные ошибки** — антипаттерны с разбором.
6. **На собеседовании** — вопросы по теме и как отвечать.
7. **Шпаргалка** — сжатая выжимка (попадает в раздел «Шпаргалки» и в карточки повторения).
8. **Дальше** — ссылки на первоисточники (спеки, исходники, доклады).

## Сквозной трек «Напиши с нуля» 🔧

Лучший способ понять технологию — реализовать её минимальную версию. Проходит через весь курс:

| Что пишем | Модуль | Что понимаем |
|---|---|---|
| `Promise`, `Promise.all/race/any`, `debounce`, `throttle`, `deepClone`, `EventEmitter` | 01 | асинхронность, замыкания |
| mini-React: `createElement`, render, reconciliation, Fiber, хуки, эффекты | 05–07 | как работает React целиком |
| mini-Redux + middleware, mini-Zustand на `useSyncExternalStore` | 10 | подписки, иммутабельность |
| mini-TanStack Query (кэш, дедупликация, stale/gc) | 10 | серверное состояние |
| mini-Router (History API, вложенные маршруты, loaders) | 12 | роутинг |
| mini-test-runner (`describe/it/expect`, моки) | 19–20 | как устроены тест-фреймворки |
| mini-bundler (граф модулей, резолв, транспиляция, бандл) | 24 | сборщики |
| ESLint-правило и codemod через AST | 26 | AST, статический анализ |
| tween-движок (easing, timeline) | 38 | как устроен GSAP |
| растеризатор треугольника на Canvas 2D | 44 | графический пайплайн |
| mini-three: рендерер на «голом» WebGL | 45 | что делает Three.js |
| игровой движок: loop, ECS, коллизии | 50 | геймдев-архитектура |

---

# Часть I. Фундамент

## 00. Как работает веб
- `[J]` Клиент-сервер, URL, DNS, TCP, TLS-рукопожатие.
- `[M]` HTTP/1.1 → HTTP/2 (мультиплексирование) → HTTP/3 (QUIC); методы, коды, заголовки.
- `[M]` Кэширование: `Cache-Control`, `ETag`, `stale-while-revalidate`, immutable-ассеты с хэшем.
- `[M]` Cookies (`HttpOnly`, `Secure`, `SameSite`), localStorage, sessionStorage, IndexedDB.
- `[M]` CORS полностью: simple/preflight, credentials, почему ошибка в браузере, а не на сервере.
- `[S]` Пайплайн рендеринга браузера: parse HTML → DOM, CSSOM → style → layout → paint → composite; что вызывает reflow/repaint; слои GPU.
- `[S]` Critical rendering path, `preload/prefetch/preconnect`, `fetchpriority`, блокирующие ресурсы.
- `[S+]` Архитектура браузера: процессы, renderer, compositor thread, почему `transform` не блокирует main thread.
- Практика: 🔮 «в каком порядке загрузятся ресурсы», ❓ заголовки кэша, 🐞 CORS-ошибки.

## 01. JavaScript глубоко
- `[J]` Типы, приведение типов, `==` vs `===`, truthy/falsy.
- `[J]` Scope, hoisting, TDZ, замыкания.
- `[M]` `this` — 4 правила привязки, стрелочные функции, `call/apply/bind`.
- `[M]` Прототипы, `class` как сахар, наследование, `Object.create`.
- `[M]` Ссылки vs значения, мутабельность, shallow vs deep copy, `structuredClone`.
- `[M]` Event loop: call stack, macrotasks, microtasks, `requestAnimationFrame`, `requestIdleCallback`, рендер-шаг.
- `[M]` Promises, async/await, обработка ошибок, отмена (`AbortController`).
- `[S]` Итераторы, генераторы, async-итераторы, `for await`.
- `[S]` `Proxy`/`Reflect` (как работают реактивные системы — Vue, MobX).
- `[S]` `WeakMap`, `WeakRef`, `FinalizationRegistry`.
- `[S]` Модули: ESM vs CommonJS, live bindings, циклические зависимости, top-level await.
- `[S+]` Память и GC: mark-and-sweep, поколения, утечки (замыкания, listeners, detached DOM), heap snapshot.
- `[S+]` V8: парсинг, Ignition/TurboFan, hidden classes, inline caches, деоптимизации — как писать «быстрый» JS.
- 🔧 `Promise`, `Promise.all/allSettled/race/any`, `debounce`, `throttle`, `memoize`, `curry`, `deepClone`, `deepEqual`, `EventEmitter`, `pipe/compose`.
- 🔮 Задачи на порядок event loop (50+ штук от простых до злых).

## 02. TypeScript глубоко
- `[J]` Базовые типы, interface vs type, union/intersection, литеральные типы.
- `[M]` Narrowing, type guards, `asserts`, discriminated unions, exhaustive check через `never`.
- `[M]` Дженерики, ограничения (`extends`), дефолтные параметры.
- `[M]` Утилиты: `Partial`, `Pick`, `Omit`, `Record`, `ReturnType`, `Parameters`, `Awaited`…
- `[S]` Conditional types, `infer`, distributive conditional types.
- `[S]` Mapped types, key remapping (`as`), template literal types.
- `[S]` `satisfies`, `const` type parameters, branded/nominal types.
- `[S]` Вариантность (covariance/contravariance), почему методы бивариантны.
- `[S]` Декларации `.d.ts`, module augmentation, типизация сторонних библиотек.
- `[S]` `tsconfig` полностью: `strict`, `moduleResolution`, `paths`, project references.
- `[S+]` Type-level programming: реализуем `DeepPartial`, `DeepReadonly`, парсер строк на типах, типобезопасный роутер/`get(obj, "a.b.c")`.
- ✍️ Задачи в стиле type-challenges (проверка через `expectTypeOf`).

## 03. HTML и CSS для сеньора
- `[J]` Семантика, формы, нативная валидация.
- `[J]` Box model, flexbox, grid.
- `[M]` Каскад, специфичность, наследование, `@layer`.
- `[M]` Позиционирование, stacking context (почему `z-index: 9999` не работает), BFC.
- `[M]` Адаптивность: media/container queries, `clamp()`, fluid typography, логические свойства.
- `[S]` Современный CSS: `:has()`, subgrid, nesting, `@scope`, anchor positioning, View Transitions API, scroll-driven animations.
- `[S]` CSS-переменные как API компонентов, темизация, dark mode.
- `[S]` Производительность CSS: `contain`, `content-visibility`, `will-change`.
- `[S]` Архитектура стилей: BEM, CSS Modules, Tailwind, CSS-in-JS (runtime vs zero-runtime) — компромиссы.
- 🎯 Повтори вёрстку, 🐞 «почему не работает z-index/sticky».

---

# Часть II. React

## 04. Основы React
- `[J]` JSX → `React.createElement` / `jsx()`; выражения, фрагменты.
- `[J]` Компоненты, props, `children`, композиция.
- `[J]` State, события, синтетические события.
- `[J]` Условный рендер, списки, `key` (и почему index — плохо).
- `[J]` Формы: controlled/uncontrolled.
- `[J]` Подъём состояния, однонаправленный поток данных.
- `[M]` «Думать на React»: декомпозиция UI, минимальное состояние, производные данные.
- 🏗 Проект: todo → kanban с drag&drop.

## 05. Модель рендеринга изнутри
- `[M]` Render vs commit; что такое «рендер» на самом деле.
- `[M]` Причины ре-рендера; почему ре-рендер — не проблема сам по себе.
- `[M]` Батчинг (automatic batching в 18+), `flushSync`.
- `[M]` StrictMode: двойной рендер и эффекты — зачем.
- `[S]` Reconciliation: сравнение по типу и `key`, почему смена типа сбрасывает state.
- `[S]` Идентичность компонента и позиция в дереве; сброс state через `key`.
- `[S+]` Fiber: структура узла (`child/sibling/return`), current vs workInProgress (double buffering).
- `[S+]` Work loop, `beginWork/completeWork`, bailouts.
- `[S+]` Фазы commit: before mutation → mutation → layout → passive effects.
- `[S+]` Scheduler, lanes и приоритеты, time slicing (MessageChannel), concurrent rendering.
- `[S+]` Система событий: делегирование на root, приоритеты событий.
- `[S+]` Suspense изнутри: выброс промиса, fallback, повторный рендер.
- `[S+]` Гидратация: алгоритм, mismatch-ошибки, selective hydration.
- 🔧 **mini-React**: createElement → render → reconciliation → Fiber → work loop → хуки → эффекты.
- 🔮 «Сколько раз отрендерится и что выведет консоль».

## 06. Встроенные хуки — каждый до дна
Для каждого хука: API → ментальная модель → edge cases → под капотом → задачи.
- `[J]` `useState`: функциональное обновление, ленивая инициализация, `Object.is`, батчинг.
- `[M]` `useReducer`: когда вместо `useState`, редьюсер как чистая функция, `dispatch` стабилен.
- `[M]` `useEffect`: синхронизация с внешним миром (а не «lifecycle»), зависимости, cleanup, гонки запросов, «You Might Not Need an Effect».
- `[M]` `useLayoutEffect`: тайминг, измерение DOM, мерцание; `useInsertionEffect` для CSS-in-JS.
- `[M]` `useRef`: мутабельный контейнер, DOM-рефы, callback refs, `ref` как prop в React 19.
- `[M]` `useMemo`/`useCallback`: когда реально нужны, стоимость, ссылочное равенство, React Compiler.
- `[M]` `useContext`: распространение изменений, почему ре-рендерит всех потребителей.
- `[M]` `useId`: SSR-безопасные id.
- `[S]` `useTransition`, `useDeferredValue`: concurrent-фичи, неблокирующий UI.
- `[S]` `useSyncExternalStore`: подписка на внешние сторы, tearing.
- `[S]` `useImperativeHandle`: императивный API компонента.
- `[S]` React 19: `use()` (промисы и контекст), `useOptimistic`, `useActionState`, `useFormStatus`.
- `[S]` `useEffectEvent`: отделение «событий» от реактивных зависимостей.

## 07. Как устроены хуки
- `[S]` Хуки как связный список на Fiber (`memoizedState`), курсор текущего хука.
- `[S]` Почему «правила хуков» — следствие реализации, а не прихоть.
- `[S]` Очередь обновлений (update queue), eager state, bailout.
- `[S]` Как хранятся эффекты, флаги, порядок выполнения cleanup.
- `[S]` Stale closures: природа, диагностика, решения (refs, функциональные апдейты, `useEffectEvent`).
- `[S+]` Читаем исходники `ReactFiberHooks.js` вместе: mount vs update диспетчеры.
- 🔧 Реализуем `useState`, `useReducer`, `useEffect`, `useMemo`, `useRef` в mini-React.
- 🐞 Набор багов: бесконечные циклы, устаревшие замыкания, пропущенные зависимости.

## 08. Свои хуки
- `[M]` Принципы: один хук — одна ответственность, возвращаемый API (tuple vs object), стабильные ссылки.
- `[M]` Композиция хуков, хуки поверх хуков.
- `[S]` Проектирование API: options-объект, колбэки через ref, SSR-безопасность, cleanup.
- `[S]` Типизация дженерик-хуков.
- `[S]` Тестирование хуков (`renderHook`), фейковые таймеры.
- ✍️ **Библиотека из ~35 хуков** с тестами: `useToggle`, `usePrevious`, `useDebounce`, `useThrottle`, `useInterval`, `useTimeout`, `useEventListener`, `useOnClickOutside`, `useLocalStorage` (с синхронизацией вкладок), `useMediaQuery`, `useWindowSize`, `useResizeObserver`, `useIntersectionObserver`, `useFetch` (AbortController, кэш), `useAsync`, `useHover`, `useFocusTrap`, `useKeyPress`/`useHotkeys`, `useCopyToClipboard`, `useScrollLock`, `useUndo/useHistoryState`, `useStateMachine`, `useInfiniteScroll`, `useVirtualList`, `useDrag`, `useGeolocation`, `useNetworkState`, `useIdle`, `useIsMounted`, `useUpdateEffect`, `useDeepCompareEffect`, `useLatest`, `useEvent`, `useBroadcastChannel`, `useWebSocket`.
- 🏗 Опубликовать свою библиотеку хуков в npm (связь с модулем 25).

## 09. Паттерны компонентов
- `[M]` Композиция vs наследование, `children` как слот, несколько слотов.
- `[M]` Controlled/uncontrolled + гибридный режим (как в Radix).
- `[M]` Compound components (через контекст).
- `[M]` Render props, HOC — когда ещё уместны.
- `[S]` Headless-компоненты и хуки (как Downshift, TanStack Table).
- `[S]` Polymorphic `as` и `asChild` (Slot) с корректной типизацией.
- `[S]` Prop getters, state reducer pattern (инверсия управления).
- `[S]` Порталы, модалки, всплытие событий через портал.
- `[S]` Error Boundaries, стратегия обработки ошибок, повторы.
- `[S]` Suspense-архитектура: границы загрузки, waterfall vs параллельная загрузка.
- 🏗 Набор headless-компонентов: Tabs, Accordion, Select/Combobox, Dialog, Tooltip, Menu.

## 10. Управление состоянием
- `[M]` Классификация: локальное, общее UI, серверное, URL, форма — где что хранить.
- `[M]` Context: правильное разделение, мемоизация value, селекторы.
- `[M]` Zustand: сторы, селекторы, middleware (persist, devtools, immer).
- `[M]` Redux Toolkit: slices, thunks, RTK Query, нормализация (`createEntityAdapter`).
- `[S]` Jotai/Recoil: атомарная модель; сигналы (Preact Signals, Solid) — почему другие фреймворки ушли от VDOM.
- `[S]` TanStack Query глубоко: ключи, `staleTime` vs `gcTime`, инвалидация, оптимистичные апдейты, infinite queries, prefetch, SSR-гидратация, дедупликация.
- `[S]` Конечные автоматы и XState: моделирование сложных UI-флоу.
- `[S]` Состояние в URL (nuqs / search params) как источник правды.
- 🔧 mini-Redux + middleware; mini-Zustand на `useSyncExternalStore`; mini-TanStack Query.

## 11. Формы
- `[M]` Нативные формы, FormData, валидация в браузере.
- `[M]` React Hook Form: uncontrolled-подход, `register`, `Controller`, field arrays.
- `[M]` Zod / Valibot: схемы, вывод типов, общая валидация клиент/сервер.
- `[S]` Многошаговые формы, автосохранение, черновики, dirty-state, асинхронная валидация.
- `[S]` Формы в React 19: actions, `useActionState`, progressive enhancement.
- `[S]` Доступность форм: ошибки, `aria-describedby`, фокус на первой ошибке.

## 12. Роутинг
- `[M]` React Router: вложенные маршруты, layout, параметры, guards.
- `[S]` Data APIs: loaders, actions, `defer`, ошибки на уровне маршрута.
- `[S]` TanStack Router: типобезопасные маршруты и search params.
- `[S]` Code splitting по маршрутам, prefetch при наведении.
- 🔧 mini-router на History API.

## 13. Производительность
- `[M]` Измерять, а не гадать: React DevTools Profiler, Performance panel, flame charts.
- `[M]` `memo`, стабильные пропсы, «спуск состояния вниз» и «поднятие контента вверх».
- `[M]` React Compiler: что делает, ограничения, как проверить.
- `[S]` Виртуализация (TanStack Virtual), пагинация vs бесконечный скролл.
- `[S]` Code splitting, `lazy`, анализ бандла, tree shaking, тяжёлые зависимости.
- `[S]` Web Vitals: LCP, INP, CLS — причины и лечение каждого.
- `[S]` Изображения и шрифты: форматы (AVIF/WebP), `srcset`, lazy, `font-display`, subset.
- `[S]` Web Workers и Comlink: вынос тяжёлых вычислений.
- `[S+]` Long tasks, `scheduler.yield()`, разбиение работы, memory profiling.
- 🐞 «Почини медленное приложение» — 10 кейсов с профилированием.

## 14. SSR, Server Components, Next.js
- `[M]` CSR vs SSR vs SSG vs ISR — компромиссы.
- `[S]` Гидратация, ошибки mismatch, streaming SSR (`renderToPipeableStream`).
- `[S]` React Server Components: модель, граница `"use client"`, сериализация, что можно передать в клиент.
- `[S+]` RSC payload (Flight protocol) — разбираем по байтам.
- `[S]` Next.js App Router: layouts, loading/error, параллельные и перехватывающие маршруты.
- `[S]` Кэширование в Next.js: все слои, ревалидация, `use cache`.
- `[S]` Server Actions: устройство и **безопасность** (это публичные эндпоинты).
- `[S]` Middleware, Edge vs Node runtime.
- `[S]` Альтернативы: React Router framework mode, Astro (islands), TanStack Start — когда что.
- 🏗 Проект: блог/магазин на Next.js с RSC, Server Actions, auth.

## 15. Доступность (a11y)
- `[M]` WCAG 2.2: принципы POUR, уровни A/AA.
- `[M]` Семантика vs ARIA, первое правило ARIA.
- `[S]` Паттерны WAI-ARIA: dialog, combobox, tabs, menu, tree, grid.
- `[S]` Управление фокусом, roving tabindex, focus trap, skip links.
- `[S]` Live regions, анонсы для скринридеров.
- `[S]` Тестирование: axe, Lighthouse, VoiceOver/NVDA вручную.

## 16. Дизайн-система и библиотека компонентов
- `[S]` Дизайн-токены (цвет, типографика, отступы), темы, Style Dictionary.
- `[S]` Основа: Radix / React Aria / Ark UI; shadcn/ui-подход.
- `[S]` Storybook: stories, controls, interaction tests, визуальные регрессии.
- `[S]` API компонентов: варианты (cva), композиция, обратная совместимость.
- `[S]` Версионирование, changesets, публикация, миграции и codemods.
- 🏗 Своя мини-дизайн-система, опубликованная в npm.

---

# Часть III. Тестирование и моки

## 17. Теория тестирования
- `[M]` Зачем тесты; пирамида vs «трофей»; unit/integration/e2e.
- `[M]` Тестовые двойники: dummy, stub, spy, mock, fake — точная терминология.
- `[M]` Что тестировать, а что нет; тестирование поведения, а не реализации.
- `[S]` Тестируемая архитектура: инверсия зависимостей, чистые функции, порты и адаптеры.
- `[S]` Стратегия тестов для команды/проекта; метрики (coverage — что значит и что нет).
- `[S]` TDD: red-green-refactor на реальных задачах.

## 18. Vitest глубоко
- `[J]` `describe/it/expect`, матчеры, `beforeEach/afterEach`.
- `[M]` Асинхронные тесты, `test.each`, `test.concurrent`.
- `[M]` Окружения: node, jsdom, happy-dom, **browser mode**.
- `[M]` Snapshot и inline snapshot — когда полезны, когда вредны.
- `[S]` Конфиг, setup-файлы, workspace, coverage (v8 vs istanbul), фильтры, CI.
- `[S]` Типовые тесты (`expectTypeOf`).
- 🔧 mini-test-runner: `describe/it/expect` + `fn()`-моки.

## 19. Моки — полный разбор
- `[M]` `vi.fn()`: вызовы, аргументы, `mockReturnValue`, `mockResolvedValue`, `mockImplementation(Once)`.
- `[M]` `vi.spyOn`: шпион на методе объекта, getters/setters.
- `[M]` `clear` vs `reset` vs `restore` — разница и когда что.
- `[M]` `vi.mock`: моки модулей, **hoisting** и почему переменные «не видны», `vi.hoisted`.
- `[S]` Частичные моки (`importOriginal`), default vs named exports, моки ESM.
- `[S]` `vi.doMock`, `vi.resetModules` — разные моки в разных тестах.
- `[M]` Фейковые таймеры: `useFakeTimers`, `advanceTimersByTime`, `runAllTimers`, связка с промисами и user-event.
- `[M]` Мок даты/времени (`setSystemTime`), `Math.random`, `crypto.randomUUID`.
- `[S]` Моки браузерных API: `matchMedia`, `IntersectionObserver`, `ResizeObserver`, `localStorage`, `fetch`, `WebSocket`, `canvas`/WebGL, `navigator.clipboard`.
- `[M]` **MSW**: handlers, сценарии (ошибка, задержка, пустой ответ), `server.use` в тесте, GraphQL, общий слой моков для тестов, Storybook и dev.
- `[S]` Моки контекстов, провайдеров, роутера, Zustand/Redux-сторов, TanStack Query (свежий `QueryClient` на тест).
- `[S]` Fake vs mock: in-memory репозитории вместо моков.
- `[S]` Антипаттерны: мокаем всё подряд, тесты, проверяющие моки, хрупкие проверки вызовов.
- 🐞 «Почему мок не работает» — 15 кейсов. ✍️ замокай и протестируй.

## 20. React Testing Library
- `[M]` Философия: тестируй как пользователь; приоритет запросов (`getByRole` прежде всего).
- `[M]` `getBy/queryBy/findBy`, `within`, `screen`.
- `[M]` `user-event` vs `fireEvent`.
- `[M]` Асинхронщина: `findBy`, `waitFor`, `waitForElementToBeRemoved`, ошибка `act(...)` — что значит.
- `[S]` Кастомный `render` с провайдерами, тестирование хуков, порталов, Suspense, Error Boundaries.
- `[S]` Тестирование форм, модалок, таблиц, drag&drop.

## 21. E2E и прочее
- `[M]` Playwright: локаторы, авто-ожидания, ассерты.
- `[S]` Фикстуры, Page Object Model, сохранение auth-состояния.
- `[S]` Перехват сети (`page.route`), моки API в e2e.
- `[S]` Визуальные регрессии (скриншоты — в Docker для стабильности, см. модуль 28).
- `[S]` Trace viewer, отладка, ретраи, борьба с flaky-тестами, шардинг в CI.
- `[S]` Компонентное тестирование (Playwright CT, Vitest browser mode).
- `[S+]` Property-based testing (fast-check), mutation testing (Stryker), contract testing (Pact).
- `[S]` Тестирование canvas/WebGL/анимаций: детерминизм, контроль времени, скриншоты.

---

# Часть IV. Инструменты и инфраструктура

## 22. Сборщики
- `[M]` Зачем сборка: модули, транспиляция, минификация, ассеты.
- `[S]` Как работает бандлер: граф модулей, резолв, tree shaking, code splitting, chunk hashing.
- `[S]` Vite: dev (нативные ESM + esbuild) vs build (Rollup → Rolldown), HMR изнутри.
- `[S]` Webpack: loaders, plugins, Module Federation.
- `[S]` Babel / SWC / esbuild / Oxc — что делают и чем отличаются.
- `[S]` Пишем свой Vite-плагин.
- 🔧 mini-bundler.

## 23. Пакеты и монорепозитории
- `[M]` npm/pnpm/yarn, lock-файлы, semver, `peerDependencies`, `exports` в package.json.
- `[S]` Сборка библиотеки: ESM/CJS, типы, `sideEffects`, tsup/tsdown.
- `[S]` Монорепо: pnpm workspaces, Turborepo/Nx, кэширование задач, границы пакетов.
- `[S]` Публикация, changesets, приватные реестры.

## 24. Качество кода
- `[M]` ESLint (flat config), Prettier, Biome; husky + lint-staged, commitlint.
- `[S]` AST: astexplorer, пишем своё ESLint-правило.
- `[S]` Codemods (jscodeshift/ts-morph) — массовые миграции.
- `[S]` Код-ревью: чек-лист, как давать и получать фидбэк.

## 25. Git глубоко
- `[J]` Основы, ветки, merge.
- `[M]` Rebase (в т. ч. interactive), cherry-pick, stash, reflog — спасение потерянного.
- `[S]` Внутреннее устройство: blobs, trees, commits, refs.
- `[S]` `bisect` для поиска регрессий; стратегии ветвления (trunk-based, GitFlow), conventional commits.

## 26. Docker для фронтенд-разработчика
> В браузере Docker не запустить, поэтому модуль идёт в формате 🧪 **лаб**: пошаговые инструкции с командами, которые выполняешь локально, + проверочные вопросы, разбор Dockerfile-ов в редакторе с подсветкой ошибок, 🐞 «найди проблему в Dockerfile».

- `[J]` Зачем контейнеры: «работает у меня», контейнер vs виртуальная машина.
- `[J]` Образ, контейнер, реестр; `docker run/ps/logs/exec/stop/rm`.
- `[M]` Dockerfile: `FROM`, `WORKDIR`, `COPY`, `RUN`, `CMD` vs `ENTRYPOINT`, `ENV`, `ARG`, `EXPOSE`.
- `[M]` Слои и кэш: порядок инструкций (`package.json` до исходников), `.dockerignore`.
- `[M]` **Multi-stage build** для SPA: стадия `node` (сборка) → стадия `nginx` (раздача статики).
- `[M]` nginx для SPA: fallback на `index.html`, gzip/brotli, заголовки кэша для хэшированных ассетов, проксирование `/api`.
- `[S]` Env-переменные в SPA: build-time vs **runtime** конфиг (инъекция `config.js` при старте контейнера).
- `[S]` Next.js в Docker: `output: "standalone"`, минимальный образ.
- `[M]` Docker Compose: фронт + бэк + Postgres + Redis, сети, тома, `depends_on` + healthcheck.
- `[M]` Dev-окружение в Docker: hot reload через volumes, проблемы с file watching на macOS, `node_modules` в контейнере.
- `[S]` Оптимизация размера: alpine vs slim vs distroless, `npm ci --omit=dev`, BuildKit cache mounts.
- `[S]` Безопасность: non-root пользователь, сканирование уязвимостей (Trivy/Docker Scout), секреты при сборке (`--secret`), закреплённые версии образов.
- `[S]` Multi-platform сборки (arm64 на Mac M-серии vs amd64 на серверах), `buildx`.
- `[S]` Playwright в Docker: одинаковые скриншоты на всех машинах и в CI.
- `[S]` Dev Containers (VS Code): одинаковое окружение для всей команды.
- `[S]` Docker в CI: сборка, кэш слоёв, пуш в реестр, теги по коммиту.
- `[S+]` Kubernetes для фронтендера: Pod, Deployment, Service, Ingress, ConfigMap, rolling update — достаточно, чтобы понимать деплой и общаться с DevOps.
- 🏗 Проект: упаковать приложение курса в Docker (prod-образ + compose для dev) и задеплоить.

## 27. CI/CD и деплой
- `[M]` GitHub Actions: workflows, jobs, matrix, кэш, артефакты, секреты.
- `[M]` Пайплайн: lint → typecheck → test → build → e2e → deploy.
- `[S]` Preview-деплои на каждый PR.
- `[S]` Хостинг: Vercel/Netlify vs self-hosted (Docker + VPS) vs S3 + CloudFront; CDN, edge.
- `[S]` Релизные стратегии: feature flags, canary, blue-green, мгновенный откат.
- `[S]` Окружения: dev/staging/prod, управление конфигом и секретами.

## 28. Наблюдаемость
- `[M]` Sentry: ошибки, source maps, breadcrumbs, release tracking.
- `[S]` RUM: сбор Web Vitals с реальных пользователей, дашборды.
- `[S]` Логирование на фронте, трейсинг (OpenTelemetry) от клика до бэкенда.
- `[S]` Алерты, error budget, postmortem.

---

# Часть V. Бэкенд для фронтендера (full-stack)

## 29. Node.js
- `[M]` Event loop в Node (фазы libuv), отличия от браузера.
- `[M]` Модули, `fs`, `path`, `process`, переменные окружения.
- `[S]` Streams и backpressure, Buffer.
- `[S]` `worker_threads`, cluster, профилирование Node.
- `[M]` Сервер на Fastify/Hono/Express: роутинг, middleware, валидация.

## 30. API
- `[M]` REST: ресурсы, статусы, пагинация (offset vs cursor), версионирование, идемпотентность.
- `[S]` GraphQL: схема, резолверы, N+1 и DataLoader, Apollo/urql на клиенте, кэш.
- `[S]` tRPC: сквозная типизация.
- `[S]` Realtime: WebSocket, SSE, long polling — когда что; переподключение, heartbeats.
- `[S]` OpenAPI → генерация типизированного клиента.

## 31. Базы данных
- `[M]` SQL: SELECT, JOIN, GROUP BY, транзакции.
- `[M]` PostgreSQL, Prisma/Drizzle, миграции.
- `[S]` Индексы, EXPLAIN, нормализация, N+1.
- `[S]` Redis: кэш, сессии, rate limiting.

## 32. Аутентификация и безопасность
- `[M]` Сессии vs JWT, где хранить токены и почему не в localStorage.
- `[S]` OAuth 2.0 / OIDC, Authorization Code + PKCE, refresh tokens, ротация.
- `[S]` Авторизация: RBAC/ABAC, проверки на сервере.
- `[M]` XSS: типы, как React защищает и где нет (`dangerouslySetInnerHTML`, `href="javascript:"`), санитизация.
- `[S]` CSP, Trusted Types, SRI.
- `[S]` CSRF, clickjacking, open redirect.
- `[S]` Supply chain: зависимости, lock-файлы, `npm audit`, атаки через пакеты.
- `[S]` Секреты на фронте: что никогда нельзя класть в бандл.

---

# Часть VI. Анимации

## 33. Основы анимации в вебе
- `[J]` CSS transitions, keyframes, timing functions, cubic-bezier.
- `[M]` Производительность: composite-only свойства, слои, `will-change`, 60/120 fps, бюджет кадра.
- `[M]` Web Animations API.
- `[M]` FLIP-техника.
- `[M]` View Transitions API (в т. ч. между страницами), scroll-driven animations на CSS.
- `[M]` `prefers-reduced-motion` и доступность анимаций.
- `[S]` Принципы анимации (12 принципов Disney применительно к UI), motion design-системы.
- `[S]` Физика: пружины (spring), инерция, затухание — математика и реализация.

## 34. GSAP глубоко
- `[J]` `gsap.to/from/fromTo/set`, свойства, длительность, задержка.
- `[M]` Easing: встроенные, CustomEase, как читать график.
- `[M]` Timeline: позиционный параметр, метки, вложенные таймлайны, управление (play/reverse/seek/timeScale).
- `[M]` Stagger: сетки, from, distribution.
- `[M]` GSAP в React: `useGSAP`, scope, контексты, **cleanup**, `contextSafe`, рефы.
- `[M]` ScrollTrigger: триггеры, `scrub`, `pin`, `snap`, маркеры, batch, горизонтальный скролл, refresh и ресайз.
- `[S]` ScrollSmoother, Observer (жесты/колесо).
- `[S]` SplitText (символы/слова/строки, маски), ScrambleText, TextPlugin.
- `[S]` Flip plugin: анимация между состояниями лейаута.
- `[S]` SVG: DrawSVG, MorphSVG, MotionPath.
- `[S]` Draggable + Inertia.
- `[S]` GSAP + Three.js/R3F: анимация uniforms, камеры, объектов по скроллу.
- `[S]` Производительность, `quickTo/quickSetter`, `matchMedia` для адаптивных анимаций.
- 🔧 Свой tween-движок (rAF, easing, timeline).
- 🎯 15+ разборов уровня Awwwards: hero-заставки, текстовые reveal-эффекты, параллакс, горизонтальные галереи, page transitions, курсор-эффекты, магнитные кнопки.

## 35. Motion (Framer Motion)
- `[M]` `motion.*`, variants, `initial/animate/exit`, AnimatePresence.
- `[M]` Layout-анимации, `layoutId` (shared element).
- `[M]` Жесты: hover, tap, drag, pan; spring-параметры.
- `[S]` `useScroll`, `useTransform`, `useMotionValue` — анимация без ре-рендеров.
- `[S]` Сравнение Motion vs GSAP vs CSS — когда что.

## 36. Canvas 2D и SVG
- `[M]` Canvas API: пути, трансформации, градиенты, изображения, HiDPI (`devicePixelRatio`).
- `[M]` Цикл анимации, delta time, частицы.
- `[S]` Пиксельные манипуляции (`ImageData`), OffscreenCanvas в воркере.
- `[M]` SVG: viewBox, пути (`d`), анимации, фильтры, маски.
- `[S]` Creative coding: генеративное искусство, flow fields, physics (verlet), audio-reactive (Web Audio `AnalyserNode`).

---

# Часть VII. Графика, 3D, шейдеры, игры

## 37. Математика для графики (интерактивно)
- `[M]` Векторы: сложение, длина, нормализация, скалярное (угол, проекция, освещение) и векторное (нормаль) произведения.
- `[M]` Тригонометрия: `sin/cos` как круг и волна, `atan2`, полярные координаты.
- `[M]` Интерполяция: `lerp`, `inverseLerp`, `remap`, `clamp`, `smoothstep`, easing-функции как математика.
- `[S]` Матрицы: трансформации (перенос, поворот, масштаб), порядок умножения, иерархии объектов.
- `[S]` Системы координат: local → world → view → clip → NDC → screen; матрицы model/view/projection.
- `[S]` Перспективная и ортографическая проекции.
- `[S]` Повороты: углы Эйлера, gimbal lock, кватернионы, slerp.
- `[S]` Кривые: Безье, Catmull-Rom, B-сплайны.
- `[S]` Барицентрические координаты, пересечения (луч–плоскость, луч–сфера, луч–треугольник).
- `[S]` Шум и случайность (вводная к шейдерам).

## 38. Теория компьютерной графики
- `[S]` Как картинка попадает на экран: вершины → растеризация → фрагменты → пиксели.
- 🔧 Растеризатор треугольника на Canvas 2D (z-buffer, интерполяция цвета).
- `[S]` Depth buffer, blending, прозрачность и порядок отрисовки.
- `[S]` Цвет: sRGB vs линейное пространство, гамма-коррекция, HDR, tone mapping.
- `[S]` Сглаживание: MSAA, FXAA, TAA.
- `[S]` Текстуры: фильтрация, mipmaps, анизотропия.

## 39. «Голый» WebGL
- `[S]` Контекст, буферы, атрибуты, шейдерная программа, draw call — вручную.
- `[S]` Uniforms, текстуры, framebuffer.
- `[S]` Матрицы камеры своими руками.
- 🔧 mini-three: свой маленький рендерер — после этого Three.js перестаёт быть магией.

## 40. Three.js глубоко
- `[M]` Scene, Camera, Renderer, Mesh = Geometry + Material.
- `[M]` Геометрии: встроенные, `BufferGeometry` своими руками, атрибуты.
- `[M]` Материалы: Basic, Lambert, Phong, Standard/Physical (PBR) — параметры.
- `[M]` Свет и тени: типы источников, shadow maps, настройка.
- `[M]` Текстуры: color, normal, roughness, metalness, AO; environment maps, HDRI.
- `[M]` Загрузка моделей: GLTF/GLB, Draco, KTX2; анимации моделей (AnimationMixer).
- `[M]` Raycasting: клики и hover по 3D-объектам.
- `[S]` Производительность: draw calls, InstancedMesh, merge, LOD, frustum culling, dispose и утечки памяти GPU.
- `[S]` Пайплайн ассетов: Blender → glTF → оптимизация (gltf-transform), baking освещения.
- `[S]` WebGPURenderer.

## 41. React Three Fiber глубоко
- `[M]` `<Canvas>`, JSX как описание сцены, `useFrame`, `useThree`, события.
- `[M]` drei: OrbitControls, Environment, Text, Html, useGLTF, Float, ScrollControls и др.
- `[S]` Как устроен R3F: собственный reconciler (react-reconciler).
- `[S]` Производительность: никакого `setState` в `useFrame`, мутации через refs, `frameloop="demand"`, инстансинг, `<Instances>`, r3f-perf.
- `[S]` Экосистема pmndrs: postprocessing, rapier (физика), react-spring/three, Leva (отладочные контролы), zustand для игрового состояния.
- `[S]` Анимации в R3F: GSAP, Motion 3D, spring.
- `[S]` Скролл-сцены: синхронизация 3D с HTML-контентом.
- 🎯 Разборы: 3D-лендинг, конфигуратор товара, интерактивная галерея, портфолио-сцена.

## 42. Шейдеры — от нуля до мастерства
> Своя песочница: редактор GLSL + живое превью + uniforms (`uTime`, `uMouse`, `uResolution`, текстуры) + слайдеры для своих uniforms + ошибки компиляции с подсветкой строки + режим «повтори картинку».

**42.1 GPU и пайплайн** `[M]`
- Почему GPU: тысячи параллельных потоков, каждый пиксель независим — «думать как шейдер».
- Вершинный → растеризация → фрагментный; что на входе и выходе у каждого.

**42.2 Язык GLSL** `[M]`
- Типы (`float`, `vec2-4`, `mat2-4`, `sampler2D`), swizzling (`.xyz`, `.rgba`).
- Встроенные функции: `mix`, `step`, `smoothstep`, `fract`, `mod`, `length`, `distance`, `dot`, `cross`, `normalize`, `reflect`.
- `attribute/in`, `uniform`, `varying/out`; precision; GLSL ES 1.0 vs 3.0.

**42.3 Фрагментный шейдер: основы** `[M]`
- UV-координаты, нормализация, соотношение сторон, центрирование.
- Shaping functions: построение графиков прямо в шейдере (step, smoothstep, pow, sin, exp).
- Анимация через время.

**42.4 Цвет** `[M]`
- RGB/HSV/HSL, смешивание, градиенты, косинусные палитры (Inigo Quilez).

**42.5 Фигуры и 2D SDF** `[M]`
- Signed Distance Fields: круг, прямоугольник, скруглённый прямоугольник, многоугольники.
- Булевы операции (union, subtract, intersect), smooth min (капли-метаболы).
- Обводки, тени, свечение, сглаживание через `fwidth`.

**42.6 Трансформации и паттерны** `[M]`
- Матрицы поворота/масштаба в 2D, тайлинг через `fract`, смещение рядов, симметрия, калейдоскоп.
- Полярные координаты: лучи, спирали, «цветы».

**42.7 Случайность и шум** `[S]`
- Псевдослучайный хэш, value noise, gradient (Perlin) noise, simplex noise — устройство каждого.
- FBM (фрактальный шум), октавы, турбулентность, ridged noise.
- Domain warping — «живые» органические текстуры.
- Клеточный шум / Voronoi / Worley.

**42.8 Вершинные шейдеры** `[S]`
- Смещение вершин: волны, флаг, дыхание объекта, морфинг между формами.
- Пересчёт нормалей после деформации.
- Шейдеры для частиц (`gl_PointSize`, точки-спрайты).

**42.9 Освещение** `[S]`
- Нормали, Lambert (diffuse), Phong / Blinn-Phong (specular), Fresnel / rim light.
- Toon / cel shading, matcaps.
- Основы PBR: микрограни, roughness/metalness, энергосбережение, IBL.

**42.10 Текстуры** `[S]`
- Сэмплинг, UV-искажения, дисторсия, displacement maps.
- Переходы между изображениями (dissolve, ripple, glitch, liquid).
- Flowmaps, матрицы цвета, хроматическая аберрация.

**42.11 Raymarching** `[S+]`
- Идея: луч из камеры, шаги по SDF.
- 3D SDF-примитивы и операции, повторение пространства (бесконечные миры).
- Нормали через градиент, освещение, мягкие тени, ambient occlusion, туман.
- Сцены целиком в фрагментном шейдере (в стиле Shadertoy).

**42.12 Постпроцессинг** `[S]`
- Рендер в текстуру (render target), полноэкранный квад.
- Bloom, blur (Gaussian, kawase), vignette, film grain, chromatic aberration, pixelate, dithering, outline (через depth/normal).
- Свои эффекты в pmndrs/postprocessing.

**42.13 GPGPU и FBO** `[S+]`
- Хранение данных в текстурах, ping-pong буферы.
- Миллион частиц: позиции/скорости на GPU, curl noise, притяжение к мыши.
- Симуляции: жидкость (упрощённая), реакция-диффузия, игра «Жизнь» на GPU.

**42.14 Интеграция с Three.js / R3F** `[S]`
- `ShaderMaterial` vs `RawShaderMaterial`, `shaderMaterial` из drei, обновление uniforms в `useFrame`.
- Расширение стандартных материалов: `onBeforeCompile`, three-custom-shader-material — свои эффекты с сохранением PBR-освещения и теней.
- glslify / vite-plugin-glsl: импорт шейдеров, переиспользование функций.

**42.15 TSL, WebGPU, WGSL** `[S+]`
- Three Shading Language: шейдеры в виде нод на JS, один код для WebGL и WebGPU.
- WGSL: синтаксис, отличия от GLSL.
- Compute shaders: частицы и симуляции нового поколения.

**42.16 Производительность и отладка** `[S]`
- Отладка цветом (вывод значений как RGB), Spector.js, ошибки точности.
- Стоимость: ветвления, overdraw, текстурные выборки, мобильные GPU.

**42.17 Проекты-рецепты** 🎯
Вода (поверхность + каустики), огонь, дым, облака, голограмма, dissolve/burn, силовое поле, планета с атмосферой, процедурный ландшафт, трава (инстансинг + ветер), небо и закат, стекло/преломление, жидкий металл, аура и glow, переходы на сайте при скролле, искажение картинок под курсором.

## 43. Разработка игр
- `[M]` Игровой цикл: `requestAnimationFrame`, delta time, **fixed timestep** + интерполяция.
- `[M]` Ввод: клавиатура, мышь, геймпад (Gamepad API), тач; маппинг действий.
- `[M]` Состояния игры: меню, игра, пауза, game over — конечные автоматы.
- `[S]` Архитектура: ECS (bitECS/miniplex) vs ООП-сущности.
- `[S]` Коллизии: AABB, круги, SAT; broad phase (spatial hash, quadtree).
- `[S]` Физика: свой простой движок → rapier (тела, коллайдеры, сенсоры, джойнты).
- `[S]` ИИ: steering behaviors, поиск пути A*, behavior trees.
- `[S]` Процедурная генерация: подземелья, ландшафт из шума, wave function collapse.
- `[S]` Камеры: follow, плавность, тряска, cinematic.
- `[M]` Звук: Web Audio API, пространственный звук, Howler.
- `[S]` Сохранения, загрузка ассетов, прогресс-бар.
- `[S]` UI поверх игры (React + R3F), HUD, меню.
- `[S+]` Мультиплеер: WebSocket, авторитетный сервер, client-side prediction, интерполяция, lag compensation.
- `[S]` Оптимизация: пулы объектов, инстансинг, профилирование кадра.
- 🔧 Мини-движок: loop + ECS + коллизии.
- 🏗 Проект 1: 2D-игра на Canvas (платформер/шутер).
- 🏗 Проект 2: 3D-игра на R3F + rapier со своими шейдерами (эффекты, вода, частицы).

---

# Часть VIII. Computer Science для фронтенда

## 44. Алгоритмы и структуры данных — прикладные
- `[M]` Big-O на примерах из фронтенда.
- `[M]` Массивы, хэш-таблицы, стек, очередь — где встречаются в UI.
- `[S]` Деревья: DOM, обход, diff деревьев; trie (автокомплит).
- `[S]` Графы: граф зависимостей, топологическая сортировка, BFS/DFS.
- `[S]` Куча / priority queue (как планировщик React), LRU-кэш.
- `[S]` Бинарный поиск, two pointers, sliding window — типовые задачи собеседований.
- ✍️ 100+ задач с тестами, отсортированных по паттернам.

## 45. Проектирование кода
- `[M]` SOLID на примерах React-кода.
- `[S]` Паттерны GoF в JS: Observer, Strategy, Factory, Adapter, Facade, Decorator, Command — где они в React-экосистеме.
- `[S]` Чистая архитектура на фронте, DDD-подход, dependency injection.
- `[S]` Рефакторинг: code smells, безопасные шаги, работа с легаси.

---

# Часть IX. Архитектура и senior-уровень

## 46. Архитектура фронтенда
- `[S]` Структура проекта: по типам vs по фичам; Feature-Sliced Design глубоко (слои, слайсы, public API, правила импортов).
- `[S]` Слой API: клиент, обработка ошибок, ретраи, отмена, типизация, генерация.
- `[S]` Стратегия ошибок и состояний загрузки во всём приложении.
- `[S]` Модульный монолит vs микрофронтенды (Module Federation, single-spa) — когда оправдано.
- `[S]` BFF (Backend for Frontend).
- `[S]` ADR — фиксация архитектурных решений.

## 47. Frontend System Design
- `[S]` Фреймворк ответа: требования → компоненты → модель данных → API → оптимизации → доступность → i18n → безопасность.
- `[S]` Кейсы (каждый с полным разбором): лента новостей, автокомплит, чат, Google Docs (OT/CRDT), карусель изображений, видеоплеер, интернет-магазин, Figma-подобный редактор на canvas, Trello-доска, дашборд аналитики, система уведомлений, загрузка больших файлов (чанки, возобновление).

## 48. Браузерные API и платформа
- `[M]` Service Worker и PWA: стратегии кэширования (Workbox), офлайн, push, установка.
- `[S]` IndexedDB (idb/Dexie), офлайн-first, синхронизация.
- `[S]` Realtime-коллаборация: Yjs, presence, курсоры.
- `[S]` Web Workers, SharedWorker, BroadcastChannel, SharedArrayBuffer.
- `[S]` WebAssembly: когда нужен, подключение Rust/C++-модулей.
- `[S]` File System Access, Clipboard, Drag&Drop API, WebRTC (обзор).

## 49. За пределами веба
- `[S]` Интернационализация: ICU, плюрализация, RTL, форматирование дат/валют (`Intl`).
- `[S]` React Native / Expo: что переносится, чем отличается.
- `[S]` Десктоп: Electron vs Tauri.
- `[S]` AI во фронтенде: стриминг ответов LLM в UI, работа с API моделей, генеративный UI, AI в рабочем процессе разработчика.

---

# Часть X. Карьера и рост

## 50. Матрица уровней
Подробная таблица компетенций по уровням Junior → Middle → Senior → Staff → Principal:
- **Технические навыки** — глубина и широта.
- **Самостоятельность** — от задач с инструкцией до определения направления.
- **Масштаб влияния** — задача → фича → продукт → несколько команд → компания.
- **Коммуникация** — от вопросов к RFC и выступлениям.
- **Ответственность** — код → качество системы → бизнес-результат.
- Самооценка: интерактивный чек-лист с прогрессом.

## 51. Навыки сеньора
- `[S]` Принятие технических решений: альтернативы, компромиссы, RFC/ADR.
- `[S]` Оценка сроков и рисков, декомпозиция больших задач.
- `[S]` Технический долг: как измерять, как продавать бизнесу.
- `[S]` Код-ревью как инструмент обучения команды.
- `[S]` Менторство, онбординг, документация.
- `[S]` Инциденты: дежурства, разбор, blameless postmortem.
- `[S+]` Влияние без полномочий: работа с продактами, дизайнерами, бэкендом, руководством.

## 52. Собеседования
- Банк вопросов (JS, TS, React, браузер, сеть, тесты, архитектура) с эталонными ответами.
- Live coding: типовые задачи + тренажёр с таймером.
- System design: тренировки по кейсам модуля 47.
- Поведенческое интервью: метод STAR, банк историй.
- Переговоры о зарплате и оффере.

## 53. Как учиться дальше
- Чтение исходников (React, Zustand, TanStack Query, three.js) — пошаговые экскурсии по коду.
- Чтение спецификаций (ECMAScript, HTML, WCAG).
- Open source: как найти задачу и сделать первый PR.
- Портфолио, блог, выступления.

---

# Финальные проекты

| # | Проект | Что объединяет |
|---|---|---|
| 1 | Kanban с realtime и офлайном | React, состояние, DnD, WebSocket, IndexedDB, тесты |
| 2 | Свой UI-кит в npm | паттерны, a11y, Storybook, тесты, CI, публикация |
| 3 | Full-stack магазин на Next.js | RSC, Server Actions, БД, auth, Docker, CI/CD, мониторинг |
| 4 | Анимационный лендинг уровня Awwwards | GSAP, ScrollTrigger, R3F, шейдеры, производительность |
| 5 | Шейдерная галерея из 20 эффектов | весь модуль 42 |
| 6 | 3D-игра в браузере | R3F, rapier, шейдеры, ECS, звук, UI, сохранения |
| 7 | Figma-подобный редактор на canvas | архитектура, производительность, undo/redo, коллаборация |

---

# Функции приложения

- **Уроки** (MDX) с метками уровня `[J]/[M]/[S]/[S+]` и переключателем «показать под капотом».
- **Песочницы:** React (Sandpack), тесты (Vitest-подобный раннер в браузере), GLSL-шейдеры (своя на WebGL2), R3F/Three, GSAP, TypeScript-типы, Canvas.
- **Задачи** всех типов (✍️🔮🐞❓🎯🔧🧪) с подсказками в 3 уровня, решением и diff.
- **Лабы** для того, что не запустить в браузере (Docker, CI, Node-серверы, БД): пошаговые инструкции + чек-пойнты + проверочные вопросы.
- **Справочник рецептов** «как сделать X» с поиском по Cmd+K.
- **Шпаргалки** по каждому модулю.
- **Карта навыков** — граф зависимостей тем, прогресс, рекомендованный следующий шаг.
- **Треки:** «React-разработчик», «Креативный разработчик (анимации/3D/шейдеры)», «Геймдев в браузере», «Путь к senior», «Подготовка к собеседованию».
- **Интервальное повторение** — карточки из шпаргалок.
- **Прогресс** в IndexedDB, экспорт/импорт.
- **Тёмная/светлая тема**, адаптив.

# Этапы разработки

| Этап | Содержимое |
|---|---|
| 1 | Движок: каркас, MDX, Sandpack, тест-раннер задач, прогресс, поиск, карта навыков. Контент: модули 00–01 |
| 2 | Модули 02–08 (TS, CSS, основы React, рендеринг, хуки, свои хуки) + mini-React |
| 3 | Модули 17–21 (тестирование и моки) |
| 4 | Модули 09–16 (паттерны, состояние, формы, роутинг, perf, Next.js, a11y, дизайн-система) |
| 5 | Модули 22–28 (инструменты, Docker, CI/CD, наблюдаемость) + формат «лаба» |
| 6 | Модули 33–36 (анимации, GSAP, Motion, Canvas) |
| 7 | Модули 37–41 (математика, теория графики, WebGL, Three, R3F) |
| 8 | Шейдерная песочница + модуль 42 |
| 9 | Модуль 43 (игры) + игровой проект |
| 10 | Модули 29–32, 44–53 (бэкенд, CS, архитектура, карьера) + финальные проекты |
