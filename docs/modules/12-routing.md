# Модуль 12 — Роутинг (`content/12-routing/`)

Переделка этапа 5. **Общие требования** — [00-web.md](00-web.md), раздел «Что требуется от переделки». Программа —
[CURRICULUM.md](../CURRICULUM.md), раздел «12». Готовые визуализации: `RouteMatcher`, `NavTimeline`, `CodeSteps`.
Уроки уже содержательные (по 6 задач) — нужны введения, глубина в теории и «На собеседовании».

Статусы: ⬜ · 🟡 · ✅.

## 01-router — роутер своими руками (M→S) ⬜

Добавить: History API (`pushState`, `popstate`, почему нет события на `pushState`), hash-роутинг против history и
настройка сервера (отсылка 26/05 — nginx `try_files`); сопоставление путей и ранжирование (RouteMatcher) на 5
маршрутах; вложенные маршруты и `Outlet`; `Link` (перехват клика, модификаторы Ctrl/Cmd, внешние ссылки);
восстановление прокрутки; guards и редиректы.
Есть: `matchPath`, `matchRoutes`, `outlet`, `link`, `linkQuiz`, `historyQuiz`.
Новые: `rankRoutes` (js, S, 🔧 — очки специфичности маршрута), `guardRedirect` (react, M — защищённый маршрут с
возвратом после входа), `refresh404Bug` (quiz, M, 🐞 — 404 при обновлении страницы на хостинге).
Собеседование: «как работает клиентский роутинг», «почему 404 при обновлении страницы», «hash против history».

## 02-data-routers — загрузчики, навигация, code splitting (S) ⬜

Добавить: данные — забота маршрута (водопад в компонентах против параллельных загрузчиков) — NavTimeline на
числах; actions и ревалидация; ошибки на уровне маршрута; навигация как процесс (pending, отмена, гонка
переходов); предзагрузка по намерению (наведение, видимость); code splitting по маршрутам и `lazy`; TanStack
Router: типобезопасные пути и search params.
Есть: `loaders`, `navigator`, `preload`, `typedParams`, `navigationQuiz`, `splittingQuiz`.
Новые: `searchParamsSchema` (js, M — разбор и валидация search params), `navigationRaceBug` (js, S, 🐞 — медленный
старый переход перезаписывает новый).
Собеседование: «что такое loaders и чем лучше `useEffect`», «как делить код по маршрутам», «React Router против
TanStack Router».

---

# Практикумы на настоящих библиотеках (LIST.md, решение пользователя 2026-11-24)

Пожелание пользователя: «подробно, сложные примеры с полным разбором, где и как столкнуться на практике; каждое
свойство разобрано; приёмы применения TanStack Router». Уроки 01–02 остаются, практикумы 03–05 идут после них.
**Общие правила** — в [10-state.md](10-state.md), раздел «Практикумы». В песочнице — история в памяти
(`createMemoryRouter` / `createMemoryHistory`), адресная строка — своя полоска над превью (задача Opus «Песочница
для практикумов»).

Статусы: ⬜ · 🟢 · ✅.

## 03-react-router-practice — React Router: админка магазина (S) ✅

**Статус (Sonnet, 2026-11-24):** 🟢 урок ~6 300 слов, 100 мин. Версия `react-router` **8.5.1** (в пакете лежит `docs/` — сверял с ним и запуском). Задачи (все `env: 'react'`, каждая со своим `makeRouter(path)`): `productLoader` (M), `editAction` (M), `likeFetcher` (M), `adminGuard` (M), `breadcrumbs` (S, 🔧), `waterfallBug` (🐞); квизы `revalidateQuiz`, `fetcherQuiz`; песочница `adminDemo` (вся админка с `AddressBar`, кнопкой «сломать запрос» и журналом). Мутации: 48, убиты 47; выживший эквивалентен (`return redirect(...)` из `requireAdmin` вместо `throw`: loader, возвращающий redirect-ответ, тоже работает). Из первого прогона закрыты пробелы: нулевой и дробный id, цена `0`, пробелы в названии и число вместо строки (читать сохранённое через `api.products.get`), «неверный пароль» — проверять `role="alert"`, а не текст (страница ошибки роутера тоже печатает `message`).
**Проверено запуском (и записано в тексте как «проверено»):** когда loaders перезапускаются (смена параметра — только свой; любой `?search`, любой успешный action, переход на тот же адрес — все; `#хэш` — никто); `request.signal` отменяет прошлый переход; `navigation.state`: `loading` для перехода, `submitting` → `loading` для action; у fetcher свой `state`, а `navigation.state` остаётся `idle`; `fetcher.formData` живёт до конца перезапуска loaders (откат кнопки после ошибки — позже сообщения); `setSearchParams` — `PUSH`, с `replace` — `REPLACE`; `useBlocker` (`blocked`, `proceed`, `reset`); `Await` с промисом из loader; `lazy` функцией и объектом; ошибка без своей границы всплывает к границе корня и заменяет layout; `redirect` в loader родителя не останавливает loader ребёнка (он уже стартовал), `middleware` — останавливает; `useOutletContext`; **в 8.x у `useMatches()` поле `loaderData`, а не `data`** (`data` — `undefined`).
**Не сверено:** режим framework (плагин Vite, `routes.ts`) описан по документации пакета, запуском не проверялся; `HydrateFallback` — по документации (в тестах первая загрузка просто пустая); `unstable_*` API не трогал.
**Запросы визуализаций:** нет (использованы `Flow` и `NavTimeline`). Возможная: «когда перезапускаются loaders» — таблица из урока как интерактив (клик по ссылке → какие loaders подсветились) — запрос Opus при проверке практикумов.

Пример: админка — список товаров с фильтрами в URL, карточка товара, редактирование, удаление, вход, раздел только
для админа. Версия — актуальная (сейчас `react-router` 8.x в проекте: сверить API по документации), режимы
declarative / data / framework — таблицей, урок — на data-режиме.
Разобрать: `createBrowserRouter` / `createMemoryRouter`, `RouterProvider`; объект маршрута — все поля (`path`,
`index`, `children`, `Component`/`element`, `loader`, `action`, `ErrorBoundary`/`errorElement`, `lazy`, `handle`,
`shouldRevalidate`, `id`); layout-маршруты и `Outlet`, `useOutletContext`; `loader` (params, request, `signal`),
`useLoaderData`, `useRouteLoaderData`; `redirect`, `data`, ответы с ошибкой и `isRouteErrorResponse`; `action` +
`<Form>` + `useActionData` + ревалидация; `useFetcher` (лайк/удаление без перехода, `fetcher.state`,
`fetcher.Form`); `useNavigation` (pending UI), `useNavigate`, `useSearchParams`, `useParams`, `useLocation`,
`useMatches` и хлебные крошки через `handle`; отложенные данные (промис из loader + `Await` + `Suspense`);
`ScrollRestoration`, `useBlocker` (несохранённые изменения); защищённые маршруты (проверка в loader против
компонента-обёртки); `lazy` для code splitting; `NavLink` (активный класс, `end`); тестирование через
`createMemoryRouter` ⚒.
Задачи: `productLoader` (M), `editAction` (M — `Form` + валидация + ошибки), `likeFetcher` (M), `adminGuard` (M —
redirect с возвратом), `breadcrumbs` (S, 🔧 — `handle` + `useMatches`), `waterfallBug` (🐞 — загрузка в
`useEffect` у вложенных маршрутов вместо loaders).
Собеседование: «loader против `useEffect`», «`useFetcher` — зачем», «как защитить маршрут», «как сделать крошки».

## 04-tanstack-router-basics — TanStack Router: основы и типобезопасность (S) ✅

**Статус (Sonnet, 2026-11-25):** 🟢 урок ~5 300 слов, 100 мин. Версия `@tanstack/react-router` **1.170.46** (сверял с `skills/` пакетов `react-router` и `router-core` и запуском). Задачи (все `env: 'react'`): `routeTree` (M), `typedLink` (M), `projectLoader` (M), `authBeforeLoad` (S, 🔧), `notFoundProject` (M), `stringParamBug` (🐞); квизы `typeQuiz`, `staleQuiz`; песочница `cabinetDemo` (весь кабинет с входом, фильтром, 404 и «сломать запрос»). Мутации: 34, убиты все, кроме эквивалентных (`exact` у ссылок с `search` — активность и без него та же; `stringify` для числа — умолчание справляется); из первого прогона закрыты пробелы: сбой 500 не должен превращаться в «не найден».
**Проверено запуском (записано в тексте как «проверено»):** `routeId` (`__root__`, `/projects`, индекс — `/projects/`, `/projects/$projectId`) и `params` у каждого совпадения — весь набор; `/nope` совпадает только с корнем; `notFound()` из loader — `status: notFound`, рисуется ближайший `notFoundComponent` (оболочка остаётся); `params.parse` даёт число (и в `matches`, и в `buildLocation`), **бросок из `parse` → статус `error` и английский стандартный `errorComponent`**; `validateSearch` нормализует `?status=bogus` в `?status=todo` в адресе; **таблица активности `Link`** (без `search` горит везде, включая `/settings`; `exact` без `search` не горит даже на `/projects/2`, потому что `?status=todo` добавлен нормализацией; ссылка с `search` — только при совпадении); `staleTime`: по умолчанию 3 вызова loader на цепочке todo → done → todo, при `defaultStaleTime: 60_000` — 2; переход на тот же адрес при `staleTime: 0` снова вызывает loader; `abortController.signal` отменяет запрос при уходе (в `api.log` статус `-1`); `pendingMs/pendingMinMs` (30/120: заглушка с ~40 мс, держится до ~120 мс после показа); `beforeLoad`: редирект с `/login?redirect=%2Fsettings`, возвращённый `{ user }` попадает в `context` детей (`{ auth, user }`); слой `id: '_auth'` даёт `routeId` `/_auth`; предзагрузка по наведению (`preload="intent"`): loader 1 → 2 при наведении, клик третий вызов не делает; сообщения компилятора на 5 ссылок (4 ошибки: путь, `params`, `search`, имя параметра) и на `useParams`/`useSearch` — настоящий `tsc`.
**Значения по умолчанию из `router.d.ts`/кода пакета:** `pendingMs` 1000, `pendingMinMs` 500, `staleTime` 0, `gcTime` 5 минут, `preloadStaleTime` 30 с, `defaultPreloadDelay` 50 мс, `defaultPreload: false`.
**Не сверено:** файловые маршруты и плагин Vite (в песочнице нет сборки — по документации пакета); `DevTools`; `lazy` и `createLazyRoute` (по документации); `getRouteApi`, `notFound({ routeId })`, `useParams({ strict: false })`, `createRootRouteWithContext` с `context` в `RouterProvider` — по документации (`skills/`), запуском проверен только контекст в `createRouter`. Тип `Register` для задач в среде `types` недоступен (там нет пакета) — ошибки компилятора показаны в тексте, проверены отдельным `tsc` на временном файле.
**Запросы визуализаций:** нет (использованы `Flow` и таблицы). Возможная: «матрица активности Link» (клик по адресу → какие ссылки горят) — запрос Opus при проверке практикумов.

Пример: кабинет — проекты, проект по `$projectId`, задачи проекта, настройки; вход.
Разобрать: зачем (типы путей, params и search проверяются компилятором — пример ошибки TS); дерево маршрутов кодом:
`createRootRoute` / `createRootRouteWithContext`, `createRoute` (`getParentRoute`, `path`, `component`), `addChildren`,
`createRouter`, `declare module … Register`; file-based маршруты и генератор (`__root.tsx`, `$param`, `_layout`,
`index`, `route.tsx`, `.lazy.tsx`) — как называются файлы и во что превращаются (таблица) ⚒ для деталей плагина;
`Link` (`to`, `params`, `search`, `activeProps`, `preload`), `useNavigate`, `Navigate`, `redirect`; `useParams` /
`Route.useParams()` и `strict`; `loader` (`params`, `context`, `deps`, `abortController`), `Route.useLoaderData()`,
`pendingComponent`, `pendingMs`/`pendingMinMs`, `errorComponent`, `notFoundComponent` и `notFound()`; `beforeLoad` и
контекст роутера (авторизация, `redirect` с `search.redirect`); `Outlet`, layout-маршруты без пути; кэш loader'ов
(`staleTime`, `gcTime`) ⚒; DevTools ⚒.
Задачи: `routeTree` (M), `typedLink` (M), `projectLoader` (M), `authBeforeLoad` (S, 🔧), `notFoundProject` (M),
`stringParamBug` (🐞 — забыли `parseParams`, id — строка, сравнение с числом ложно).
Собеседование: «чем TanStack Router отличается от React Router», «как работает типобезопасность путей».

## 05-tanstack-router-practice — TanStack Router: приёмы (S) ✅

**Статус (Sonnet, 2026-11-25):** 🟢 урок ~6 600 слов (с кодом), 110 мин. Версия `@tanstack/react-router` **1.170.46**, `@tanstack/react-query` 5.108.4, zod 4.6 (сверял с `skills/` пакета и запуском). Задачи (все `env: 'react'`): `tableSearch` (M, схема zod + `stripSearchParams`), `searchNavigate` (M, `navigate`/`Link` с функцией, `replace`), `queryLoader` (S, `ensureQueryData` + `useSuspenseQuery` + `invalidateQueries`), `modalRoute` (S, 🔧, маршрут окна + маршрут страницы + `mask`), `searchDepsBug` (🐞, `loaderDeps` без `status` при `staleTime`); квизы `numberQuiz`, `maskQuiz`; песочница `tasksDemo` (таблица задач целиком: фильтры, окно, крошки, индикатор, сбои). Мутации: 35, выжили 3 эквивалентных (`fetchQuery` вместо `ensureQueryData` при `staleTime` 60 с; `Number(...)` для id — `api` и сам приводит строку; ключ с `page: 1` — пробел закрыт тестом «страница 2»).
**Проверено запуском (записано в тексте как «проверено»):** значения адреса разбираются как JSON (`?page=2` — число, `?q=123` — число, `?q=true` — булево, `?q=007` — строка); схема zod 4 передаётся в `validateSearch` напрямую (без адаптера); `.catch` ловит мусор (`page=abc/0/2.5`, `status=bogus`), без него — ошибка разбора; **`z.string().catch('')` превращает `?q=123` в пустой поиск, `z.coerce.string()` — нет**; роутер сам ставит кавычки в адресе для строки-числа (`?q=%22123%22`); нормализованный search переписывает адрес в браузере (`/z?page=1&q=&status=all`); `stripSearchParams` убирает поля, равные умолчанию; `retainSearchParams(['lang'])` дописывает `lang` в ссылки (в том числе без `search`); `useSearch` — 4 способа (`Route.useSearch`, `getRouteApi`, `{ from }`, `{ strict: false }`); `navigate` со `search`-функцией сохраняет остальное, `replace: true` не растит историю, `push` растит на 1; управляемое поле `value={search.q}` + `navigate(replace)` работает с `userEvent.type`; ключ кэша `params` + `loaderDeps` (баг со `staleTime` 30 с воспроизведён: список не меняется, подпись меняется), возврат на открытый фильтр из кэша (2 запроса вместо 3); `ensureQueryData` в loader + `useSuspenseQuery` работают в happy-dom (проблемы `use()` нет), `queryClient.setQueryData` заранее — открытие без запроса, `invalidateQueries` обновляет видимый список; `Wrap`, `context`, `createRootRouteWithContext()({...})`; `useRouterState({ select: s => s.isLoading })` (true в загрузке); `staticData` с функцией + `useMatches` (крошки); `mask`: настоящий адрес `/tasks/5/modal?status=done`, `maskedLocation` `/tasks/5`, адресная строка показывает маску, «Назад» закрывает окно, прямой `/tasks/5` — маршрут страницы; `createRouteMask` + `routeMasks`; `useBlocker({ shouldBlockFn, withResolver: true })` (`blocked`, `proceed`, `reset`); «Повторить» (`router.invalidate()`) после сбоя `ensureQueryData` (pendingMinMs держит заглушку ~500 мс).
**Не сверено:** `unmaskOnReload` и «маска переживает обновление страницы» (в песочнице нет настоящей перезагрузки) — по `skills/`; `scrollRestoration` — по типам пакета; `parseSearch`/`stringifySearch` — по документации; адаптер `@tanstack/zod-adapter` для zod 3 и SSR-интеграция Query (`setupRouterSsrQueryIntegration`) — по документации; расширение типа `StaticDataRouteOption` — по документации; поведение быстрого набора в боевом браузере (лишние запросы, скачки курсора) описано как практика, не проверялось; в `skills/` пакета Query-метод `queryClient.query(...)` (есть в 5.108) — в уроке не использован, взят `ensureQueryData`.
**Запросы визуализаций:** нет (использованы `Flow`, `CodeSteps`, таблицы). Возможные: интерактив «ключ кэша loader» (смена фильтра → какие записи появились и когда loader вызван) и «mask» (настоящий адрес против адресной строки) — запрос Opus при проверке практикумов.

Пример: таблица задач с фильтрами, сортировкой и страницами в URL, карточка задачи в модальном окне поверх списка,
крошки, связка с TanStack Query.
Разобрать: search params как состояние: `validateSearch` с zod (через адаптер или вручную — сверить), значения по
умолчанию, `useSearch`, `navigate({ search: prev => … })`, `search.middlewares` (`retainSearchParams`,
`stripSearchParams`) ⚒; `loaderDeps` от search; связка с Query: `queryClient` в контексте, `ensureQueryData` в
loader, `useSuspenseQuery` в компоненте; предзагрузка (`defaultPreload: 'intent'`, `preloadDelay`); модальные
маршруты через `mask`; крошки через `staticData` / `context` + `useMatches`; `useBlocker` для несохранённой формы;
code splitting `.lazy` / `createLazyRoute`; восстановление прокрутки; `useRouterState` и индикатор загрузки.
Задачи: `tableSearch` (M — `validateSearch` с дефолтами), `searchNavigate` (M), `queryLoader` (S — `ensureQueryData`),
`modalRoute` (S, 🔧 — `mask`), `searchDepsBug` (🐞 — loader не зависит от search, данные не обновились при смене
фильтра).
Собеседование: «зачем хранить фильтры в URL», «как связать роутер и TanStack Query», «модальные маршруты».

**Проверка практикумов Opus (2026-11-25):** уроки 03–05 — тесты проходят. Сверено по пакетам: в TanStack Router 1.170
есть `getRouteApi`, `notFound`, `createRootRouteWithContext`, `createLazyRoute`, `useBlocker`, `parseSearchWith` /
`stringifySearchWith`; у `createRouter` опции `scrollRestoration`, `parseSearch`, `stringifySearch` есть в типах;
в React Router 8.5 — `useBlocker`, `ScrollRestoration`, `HydrateFallback` (через `withHydrateFallbackProps`).
`unmaskOnReload` в настоящем браузере не проверялось — остаётся «не сверено».

**Проверка модуля Opus (2026-12-01, «Проверка модулей Sonnet»):** тесты модуля 141 проходят, 12 уже в
`WALKTHROUGH_REQUIRED`. Три 🐞-задачи прогнаны на **заготовках**: `waterfallBug` (03), `stringParamBug` (04),
`searchDepsBug` (05) — каждая падает ровно на своём баге (запросы не одновременно; «Задач в проекте: 0»; список не
меняется с фильтром), нейтральные тесты проходят. Практикум 03 прочитан целиком глазами новичка; со сверкой по
установленному `react-router` 8.5.1 подтверждены: нет `json()`, есть `data()`, стабильный `middleware` и `createContext`,
проп `defaultShouldRevalidate` у `Link`/`Form`. Исправлено: ответ «в data-режиме SSR нет» → его собирают вручную
(`createStaticHandler`, `StaticRouterProvider`), обычно берут framework; грамматика в абзаце о живом примере и во фразе про
`Outlet`. Песочницы в браузере не открывались (CLAUDE.md). Практикумы Sonnet 03–05 — ✅.
