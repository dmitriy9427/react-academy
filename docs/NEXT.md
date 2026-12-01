# Следующая сессия — начинать отсюда

**Готово (2026-12-01, Opus):** `BackpressureViz` для 29/03 — `src/components/viz/backpressure/` (модель
`backpressure.ts` + тест: трассы совпадают с настоящим `stream.Writable` и с решениями `createWritable`/`pipe` урока;
стили `src/styles/viz-backpressure.css`). Вставлена в 29/03 после `CodeSteps` «Правильная запись из быстрого
источника». Очередь Sonnet пуста.

## Следующая задача

**Opus:** иллюстрации 29–32 — `ResolverTreeViz` для 30/03 ([ILLUSTRATIONS.md](ILLUSTRATIONS.md), строка 143 и
«Порядок работ», п. 8): дерево резолверов запроса и журнал SQL, переключатель DataLoader (N+1 против одного
`IN (…)`), число запросов к БД. Одна сессия — один компонент. Прочитать:
- задачу «Иллюстрации во всех разделах» в OPUS-TASKS.md (раздел «Очередь»);
- образец модели с тестом — `src/components/viz/backpressure/` (тест сверяет модель с `solution` задач урока через
  `new Function` и с настоящим Node; общие `Chips`, `Legend` — из `modgraph/ModuleGraphViz.tsx`);
- 30/03 `content/30-api/03-graphql.mdx` (202 строки): «Как сервер выполняет запрос: резолверы» (77–107, `Flow`),
  «Проблема N+1 и DataLoader» (108–141, `CodeSteps`); эталоны — `solution` в `03-graphql.ex.ts`: `execute` (строка 99),
  `dataLoader` (221); квиз `nPlusOneQuiz` (3).

## Состояние рабочего дерева

**Всё закоммичено** (BackpressureViz, 29/03).

## Проверка

```bash
npx vitest run src/components/viz/backpressure src/components/viz/nodeloop src/components/viz/burnrate content/content.test.ts --reporter=dot 2>&1 | tail -4
```

```bash
npm run typecheck 2>&1 | tail -5
```

## Находки

- BackpressureViz (2026-12-01): настоящий `stream.Writable` можно гонять **прямо в тесте** (окружение `node`) на
  виртуальном времени: свой планировщик вызывает `cb` записи, а между событиями `await new Promise(r => setImmediate(r))`
  отдаёт управление nextTick. Строка из k символов = k байт, так что порог и длины сравниваются в тех же единицах.
  Node **не** испускает `drain` после `end()` (`!state.ending` в `afterWrite`), а эталон `createWritable` урока —
  испускает; в режиме backpressure это не проявляется. `highWaterMark` по умолчанию с Node 22 — 64 КиБ.
- Проигрывание через `requestAnimationFrame`: не решать «остановиться ли» внутри функции-обновителя `setT(v => …)` —
  React может вызвать её позже, флаг не успеет выставиться, и анимация пойдёт по кругу. Держать время в ref.
- NodeLoopViz (2026-12-01): тест модели может запускать **настоящий Node** — `execFileSync(process.execPath, [файл.cjs])`
  (окружение тестов `node`); код сценария брать из той же строки, что показывается на схеме. Для гонок (setTimeout 0 /
  setImmediate) проверять, что каждый запуск совпадает с одним из вариантов модели. Код главного модуля — именно `.cjs`:
  в ESM микрозадачи идут раньше `nextTick`.
- BurnRateViz (2026-12-01): `hover` браузерной панели двигает `pointermove` у SVG, но координаты, посчитанные до
  прокрутки, устаревают — после `scrollIntoView` пересчитывать. Лабу с кодом в строке удобно гонять в тесте через
  `new Function('console', code)` с подменой констант (`START`, `END`, доля ошибок) — так модель сверяется с самой лабой.
- SentryIssueViz (2026-12-01): бандл и карту для схемы удобно собирать через `source-map-js` (`SourceMapGenerator.addMapping`; без `source` получается запись из одного числа — «код сборщика») и подгонять длину кода под позиции стека урока; тест сверяет с `SourceMapConsumer` по всем колонкам. Выравнивание каретки `^` под символом проверять замером `Range.getBoundingClientRect()`, а не на глаз.
- TraceWaterfallViz (2026-12-01): таблицы внутри статьи получают `.prose table { width: 100% }` и `.prose td`
  с отступами 12 px — стили таблиц визуализации писать с префиксом `.tw-viz` (или своим корневым классом), иначе
  `.prose` побеждает по специфичности и таблица вылезает за рамку на 375 px.

- AstViz (2026-12-01): `acorn` раньше был только транзитивной зависимостью (через espree) — теперь в `dependencies`.
  Деревья acorn совпадают с espree по полям и порядку (`range`, `ChainExpression`, `Literal.raw`), тесты уроков 24
  по-прежнему на готовых деревьях из `snippets/ast-fixtures-gen.mjs`.
- Браузерная панель (DepTreeViz, 2026-12-01): скриншоты приходят в кадре 800 px при `innerWidth` 1024 — координаты
  для клика считать как `getBoundingClientRect() × 800 / innerWidth`. Ширину страницы на 375 px удобно проверять
  переходом по урокам через `history.pushState` + `popstate` без перезагрузки.

- Пагинатор урока (`.pager-next` «Дальше →» с длинным названием, например в 23/02) на 375 px раздвигает страницу до
  388 px — не визуализация, общий стиль страницы; поправить при случае (`overflow-wrap`/`min-width: 0`).
- Растеризатор (38/06): в среде `game` `performance.now()` **виртуальный** — замеры в песочницах и `demo` делать через
  `Date.now()` с повтором кадра. `tests` и `demo` задачи оборачивать в блок `{ … }`, если в них общие `const`
  (`dot`, `normalize`, `mat4`): ученик может объявить такие же.

- Растеризатор (38/08): `runTests` из `src/engine/harness` **асинхронный** — в мутационном скрипте без `await` «убиты»
  все, включая контрольную пустую мутацию. Визуализация шире телефона видна по `innerWidth` > 375 (прокрутки по
  `scrollWidth - innerWidth` нет); виновника искать по `getBoundingClientRect().right`.

- Растеризатор (38/04): в песочницах `env: 'webgl'` имя `test` занято тестовой средой («Identifier 'test' has already
  been declared»); намеренно несобирающийся шейдер — `errors: true`. `content/webgl.test.ts -t "38-rasterizer"` прогоняет
  такие песочницы. `transpile` для мутаций — из `src/engine/transpile`, не из `harness`.

- Растеризатор (38/03, Chrome 158): WebGL берёт пиксели на ребре по правилу верхнего левого **в своих рядах** (ряд 0
  снизу) — в нашем кадре (ряд 0 сверху) это «нижнее левое»; M4 Pro (Metal) и SwiftShader одинаковы, 404/404.
  Сверка — скрипт на `playwright-core`: треугольники по одному со смешиванием ONE/ONE, `readPixels`, ряды перевернуть.
  `--use-angle=gl` на маке молча даёт SwiftShader — смотреть `WEBGL_debug_renderer_info`. Спецификации в PDF без
  poppler читаются через PDFKit: `swift` со скриптом `PDFDocument(url:).string`. Вывод `console.log` из временного
  `zz-mut.test.ts` vitest глушит — писать результат в файл в scratchpad. Песочницы `env: 'webgl'` тесты не запускают —
  прогонять код руками в Chrome (`tsx` + `playwright-core`, `canvas` в странице).

- Растеризатор (38/02, Chrome): `data.set(color, NaN)` пишет в начало массива, а проверка границ `NaN` пропускает —
  деление на ноль видно точкой в пикселе (0, 0). Скрытая панель браузера не запускает песочницы `game` (холст «не на
  экране»): код можно прогнать через `await import('/content/….ex.ts')` и настоящий `<canvas>` в `javascript_tool`.

- SVG-эффекты (36/08, Chrome): пиксели масок и фильтров удобно читать так — строка SVG → `data:`-URL → `Image` →
  `OffscreenCanvas` → `getImageData`. На M4 Pro фильтры с видеокартой не видны по кадрам: цену мерить растеризацией с
  `willReadFrequently`. Тест `interview.test.ts` требует 4–6 вопросов — прогонять его вместе с тестами урока.

- SVG (36/07, Chrome): модель viewBox и дуг сверяется скриптом `scripts/svggeom-vs-chrome.mts` (`getScreenCTM`,
  `getPointAtLength`; `page.evaluate` строкой). В happy-dom `getScreenCTM` нет — в тестах задач только модель. `useId` в
  `url(#…)` работает в Chrome как есть.

- Web Audio (36/11, Chrome 158, `OfflineAudioContext` + `suspend(t)` в скрипте `playwright-core`): сглаживание
  анализатора применяется один раз на квант рендера — два чтения подряд дают одно значение; полный синус — ≈ −13,6 дБ,
  байты упираются в 255 уже на −30 дБ. Сцены урока одной картинкой для просмотра глазами: `createGameRuntime` +
  `OffscreenCanvas` по всем `game`-экспортам, `convertToBlob` → PNG в scratchpad.

- Canvas (36/04–06, Chrome 158): шлейф `rgba(…, a)` на обычном холсте застревает в `≈ 0,5 / a` от цвета фона (с
  `willReadFrequently` — иначе); 1000 чтений по пикселю 152 мс против 0,9 мс с `willReadFrequently`; воркер с
  `OffscreenCanvas` рисует при занятом главном потоке; без `setPointerCapture` мышь не присылает `pointerup` вне
  элемента; `touch-action: auto` → `pointercancel` после двух движений (эмуляция касания через CDP
  `Input.dispatchTouchEvent`). Мутации задач `env: 'js'` / `'game'` — временный `content/zz-mut.test.ts` (список
  `[задача, from, to]`, `runTests(transpile(код), transpile(тесты), { extraGlobals: gameTestGlobals() })`, первая
  строка списка — пустая мутация для контроля). Все сцены урока в настоящем Chrome — в панели браузера:
  `await import('/src/engine/game.ts')` → `createGameRuntime` с `OffscreenCanvas`, 180–240 кадров.

- Canvas (36/03, Chrome 158): опыты — скрипт в scratchpad на `playwright-core` (`channel: 'chrome'`); настоящий
  `devicePixelContentBoxSize` — только с `args: ['--force-device-scale-factor=2']` (эмуляция `deviceScaleFactor` его не
  меняет); CORS проверять двумя локальными `createServer` (ответы `route.fulfill` пропускают CORS). Градиент холста
  смешивает без premultiplied (затухание в `transparent` темнеет); тень не зависит от матрицы; `drawImage` с
  отрицательной шириной не отражает.

- Матрицы холста (36/02, Chrome 158): путь контекста переводится матрицей при команде пути, `Path2D` — при рисовании,
  точка `isPointInPath` не переводится; `canvas.width = …` и `reset()` чистят матрицу и стек `save`; настоящая
  `DOMMatrix.inverse()` вырожденной матрицы — `NaN` и `is2D: false`; в воркере `DOMMatrix` есть. Мутация «`reverse()`
  массива на месте» выживает, если тест сверяет массив после чётного числа вызовов.

- Canvas (36/01, сверено в Chrome): холст хранит цвет **умноженным на альфу** в 8 битах — `putImageData` пикселя
  `(9, 9, 9, 9)` и обратно `getImageData` даёт `(0, 0, 0, 9)`; самописец это повторяет. `fillRect` на дробных краях
  закрашивает частично (доля площади → альфа, точно как в Chrome); наклонные `stroke` в Chrome отличаются от точной
  площади до 12 %. `stroke`/`arc`/текст в пиксели самописца не рисуют — пиксельные тесты строить на `fillRect` и
  `putImageData`. Подпути из одной точки (хвост после `closePath`, одиночный `moveTo`) в `calls[i].path` не попадают.

- Motion drag (35/05, исходник + Chrome): точка пальца пишется **каждый кадр**, пока жест идёт (`frame.update(updatePoint,
  true)` в `PanSession`), а не на каждое `pointermove`; на `pointerup` новой точки нет. Поэтому пауза перед отпусканием
  гасит скорость и мышью, и пальцем. При `dragElastic` 0 пружина у границы 1e6/1e7 — встаёт в следующем кадре. Мобильная
  проверка страниц: в контексте `isMobile` широкий контент растягивает `innerWidth` (794 вместо 375) — сравнивать с 375,
  а не `scrollWidth` с `innerWidth`.

- Песочница в браузере (2026-11-27): `typeof process` в браузере `undefined`, и библиотеки, проверяющие его (Motion
  `invariant`, RTK), молчат даже в dev — заглушка в `src/preview/process-shim.ts`. В Chrome `validity.tooShort`
  включается только правкой пользователя, программный `value` (и `userEvent.type`) его не ставит. Прогон задач в
  Chrome не на `localhost` ломает `crypto.randomUUID` (нужен безопасный контекст).

- Motion + React Router (35/09): уходящая страница с `<Outlet />` показывает новую; `useOutlet()` замораживает элемент,
  но не `useLocation` и не `useLoaderData`. В тестах `exit` по прозрачности без `initial`/`animate` проходит мгновенно
  (в happy-dom нет вычисленной `opacity`) — опыт тогда врёт.

- Motion (35/04): `layout` в тестах — подменить `HTMLElement.prototype.getBoundingClientRect` (Motion меряет только им),
  помощник `LAYOUT` / `withLayout(rectOf, fn)` в `04-layout.ex.ts`; анимация стартует на первом кадре после изменения.
  happy-dom не принимает `border-radius` угла вида `10% 20%` — коррекцию скругления в DOM не прочитать.

- Motion (35/05): жесты в тестах — помощники `withGestures` / `pointer` / `gesture` из `05-gestures.ex.ts` (подмена
  `EventTarget` и `pageX`, кадр до и после движения, `pointercancel` в `finally`). Проверка задач и песочниц в настоящем
  Chrome без панели: `playwright-core`, `page.route` отдаёт dev-сборку (`NODE_ENV=development vite build --mode
  development --outDir <scratch>`), на `/preview.html` — `postMessage({ type: 'test', code, tests })`; в `tsx` добавить
  `addInitScript('window.__name = (f) => f')`.
- Motion (35/08): системную настройку движения Motion запоминает один раз — в тестах помощник `withSystemMotion` (подмена
  `matchMedia` + сброс `hasReducedMotionListener` / `prefersReducedMotion`). Любой тест с анимацией держать внутри
  `withClock`, иначе в выводе необработанный `AbortError`. Возможности `LazyMotion` проверять «вечным» загрузчиком: до
  `release()` ничего не должно двигаться.
- Motion (35/07): прокрутка в тестах — помощник `SCROLL` из `07-scroll.ex.ts` (подставные размеры + ручные часы);
  `useInView` в happy-dom не работает, `whileInView` — с подставным `IntersectionObserver`. Проверка задач в настоящем
  Chrome: в панели открыть `/preview.html` и `await import('/src/engine/react-env.ts')` → `runReactTests`; песочницу —
  `window.postMessage({ type: 'preview', code }, '*')`. Панель рисует редко: ждать кадры `requestAnimationFrame`, а не
  миллисекунды.
- Motion (35/06): производные motion value и `controls.time` применяются только в кадре; `useAnimationFrame` в ручном
  режиме тестов может вызываться дважды за отметку. Мутации react-задач — временный тест со списком
  `[задача, метка, from, to]` и `runReactTests(def.solution.replace(from, to), def.tests)`.
- Motion (35/02): дети вариантов регистрируются **при монтировании**; переход родителя детям не достаётся (только
  `MotionConfig`); `delay` в переходе ребёнка заменяет очередь. Тесты с очередью — ручные часы, `duration` линейная,
  `x` из 0 в 100: `x = (время − задержка) / длительность · 100`.

- Практикумы (12/05, TanStack Router 1.170 + Query 5.108): **значения адреса разбираются как JSON** — `?q=123` приходит числом, `z.string().catch('')` молча превращает его в пустой поиск (нужен `z.coerce.string()`); роутер, строя адрес из строки `'123'`, ставит кавычки (`?q=%22123%22`). Схема zod 4 передаётся в `validateSearch` напрямую (Standard Schema). Валидированный `search` — в `router.state.matches.at(-1).search` (`router.state.location.search` — сырой разбор), нормализованный адрес — `location.href` после первого рендера (до `RouterProvider` через `router.load()` адрес не переписан); в тестах параметры адреса — `Object.fromEntries(new URLSearchParams(router.state.location.searchStr))`. `router.history.length` растёт на `push`, не растёт на `replace` — так проверяется «не засорять историю»; `router.history.back()` работает в тестах. `ensureQueryData` + `useSuspenseQuery` в happy-dom **работают** (проблема `use()` из 10/09 их не касается). `mask` в тестах: `router.state.location.pathname` — настоящий адрес, `.maskedLocation?.href` — маска, `AddressBar` показывает маску; `__tempLocation` лежит в `history.state`. Баг `loaderDeps` воспроизводится только при `staleTime` > 0 (при 0 данные просто догружаются). Тесты с `findBy…` на неисполнимое в заготовке — тайм-аут 350–400 мс (заготовки задач 2.5–3 с из лимита 5 с). Мутации: временный `content/zz-mut.test.ts`, список `[задача, метка, from, to]`, `runReactTests(def.solution.replace(from, to), def.tests)`; из 35 выжили 3 эквивалентных (`fetchQuery` при `staleTime` 60 с, приведение id к числу — `api` приводит сам, ключ с `page: 1` — закрыт тестом «страница 2»).

- Практикумы (12/04, TanStack Router 1.170): **активность `Link` — по таблице в уроке:** ссылка без `search` горит на всех подстраницах (включая `/settings`), `exact: true` сравнивает ещё и `search` — без `search` не горит на `/projects/2`, потому что `validateSearch` дописал `?status=todo`. **Бросок из `params.parse` → статус маршрута `error` и английский стандартный `errorComponent`** — для нечислового id возвращать `NaN` и в loader `notFound()`. `staleTime` 0: возврат на открытый адрес снова вызывает loader; `defaultStaleTime: 60_000` в `createRouter` меняет счёт 3 → 2. `notFound()` рисует ближайший вверх `notFoundComponent` (в нём нет данных loader — `useParams`), `reset` не перезагружает данные — `router.invalidate()`. `router.state.cachedMatches` в этой версии нет (кэш — в сторах). Вход в тестах: `useRouter().history.push(...)` после `api.users.login`; `createRootRouteWithContext()({...})` — две пары скобок. Мутации: временный `content/zz-mut.test.ts`, список `[задача, метка, from, to]`, `runReactTests(def.solution.replace(from, to), def.tests)`; из 36 выжили 3 — `exact` у ссылок с `search` и `stringify` для чисел эквивалентны, третий был пробелом: сбой 500 нельзя превращать в «не найден» (добавлен тест). Тесты с `findBy…` на неисполнимое в заготовке — тайм-аут 250–300 мс, иначе заготовка не укладывается в 5 с.

- Практикумы (12/03, React Router 8.5): **в `env: 'react'` `api.delay` «по умолчанию» зависит от места, где стартовал запрос:** внутри `findBy…`/`waitFor` (Testing Library выключает `IS_REACT_ACT_ENVIRONMENT`) он 300 мс, вне — 0. Тест, где запрос стартует после клика, а `findBy` уже ждёт, получает 300 мс неожиданно — в тестах роутера `beforeEach(() => { api.delay = 20; })`. Запрос, не завершённый к концу теста, портит следующий (его ответ запускает перезапрос loaders и съедает `api.failNext`). **`findByText` на тексте ошибки может поймать страницу ошибки роутера** («Unexpected Application Error!» печатает `error.message`) — проверять `getByRole('alert')` и что форма на месте. В 8.x у `useMatches()` поле **`loaderData`** (`data` — `undefined`); `useLoaderData()` в дочернем маршруте даёт данные **своего** маршрута (родительские — `useRouteLoaderData('id')`). `fetcher.formData` живёт и в `loading` — откат оптимистичной кнопки после ошибки приходит после появления `fetcher.data`. Action и loader, вернувшие `undefined`, в клиентском режиме ошибкой не считаются. Loader родителя с `throw redirect` не останавливает уже стартовавший loader ребёнка; `middleware` — останавливает. Опыты без React: `createMemoryRouter` + `await router.navigate(...)` + `router.subscribe` (последовательность `navigation.state`). Мутации: из 48 выжил один эквивалентный (`return redirect` вместо `throw` из хелпера, который отдаёт loader).

- Практикумы (11/08, приёмы форм): **`required` у native `select` в RHF 7.92 читает DOM** — чужой регион после смены страны ловит случайно; без `required` в `onSubmit` уходит стейл-значение (на этом сделана задача-баг, поле необязательное). `shouldUnregister: true` без `key` у условных `input` на одном месте дерева ничего не убирает (узел переиспользуется). `userEvent` отсеивает файлы по `accept` — `userEvent.setup({ applyAccept: false })`; `URL.createObjectURL/revokeObjectURL`, `File`, `XMLHttpRequest` в happy-dom есть (в тестах подменять счётчиками, возвращать в `finally`). Подмена `api.geo.regions` с `delay` на страну — способ воспроизвести гонку ответов. Мутации: из 40 выжили 4 эквивалентных (см. статус 11/08).

- Практикумы (11/07, Actions React 19.3.1): **в `env: 'react'` имена кода задачи и тестов — одна область** (`wait` в коде → тест называет `tw`, иначе «Identifier has already been declared»). Форма сбрасывается после action даже при возвращённой ошибке; `userEvent.type` после программного сброса поля продолжает со «старым» значением — перед вводом `user.clear`. Подмену `api.comments.create` в тесте возвращать в `finally`. Кадры страницы (мигание дубля) ловит `MutationObserver` на `document.body` в тесте. Тела запросов в `api.log` нет — смотреть подменой метода. Мутации: временный `content/zz-mut.test.ts`, список `[задача, метка, from, to]`, `runReactTests(def.solution.replace(from, to), def.tests)`; из 32 первый прогон оставил 6 выживших — все пробелы данных тестов (сервер обрезал пробелы за код).

- Практикумы (11/06, мастер на RHF 7.92): **без `key` у компонента шага React переиспользует `<input>`** (одинаковое место и тип в дереве) — значения «переезжают» между шагами; в задачах `key={STEPS[step].id}`. **Enter в форме без кнопки submit и с ≥ 2 полями ничего не отправляет** (в happy-dom так же) — «Далее» делать `type="submit"` и один `onSubmit`; отмену отправки проверять `expect(fireEvent.submit(form)).toBe(false)`.
  `trigger(имена)` с общим `zodResolver` пишет в `errors` только названные поля; `shouldUnregister: true` стирает значения закрытых шагов; `watch(cb)` на `reset` приходит с `name === undefined`. Мутации: **тест «ждущее сохранение после отправки» делать с `delay` ≥ 800 мс** — при 250 мс
  таймер успевал сработать до `reset` (отправка в тестах ~300 мс) и мутант выживал. Подмену `api.applications.create` в тесте возвращать в `finally`; два `render` в одном тесте — `view.unmount()` между ними (иначе «Found multiple elements»). Фокус на `<h2 tabIndex={-1}>` в happy-dom работает (и без `tabIndex` — тоже).

- Практикумы (11/05, zod 4.6.7): **zod в `env: 'js'` недоступен — все задачи `env: 'react'`** (там `import { z } from 'zod'` и `export` в коде задачи); чистые схемы тестируются `safeParse` + `z.flattenError(error).fieldErrors` или `error.issues.map(i => [i.path.join('.'), i.message])`.
  Проверено запуском (подробнее — в статусе 11/05 [modules/11-forms.md](modules/11-forms.md)): `refine` пропускается только при `invalid_type`, при `too_small` запускается; `superRefine` запускается и при `invalid_format`; `Date.parse('2025-02-30')` — не `NaN`, а 2 марта; `pick`/`omit` после `refine` бросают;
  `z.coerce.number()` на `''` и `null` — `0`. Мутации (53) — тот же способ, что в 11/04; из первого прогона 4 пробела тестов (граница длины пароля, дробный `id`, лишнее поле верхнего уровня, `default([])`) и 2 ошибки в строке «из» самой мутации.

- Практикумы (11/04, React Hook Form 7.92): **проверка асинхронная** — после `click` по «Отправить» сообщение появляется через микрозадачи, в тестах `await screen.findByText(текст, {}, { timeout: 500 })`; `getByText` сразу — ложное падение. В заготовке проверку «падает сразу» держать короткой (`timeout: 300–500`), иначе 5 с на файл. **`<fieldset>` — это `role="group"`**: группы строк массива искать `getAllByRole('group', { name: /^Место/ })`. Поведение, проверенное запуском (всё в тексте урока): `isValid` в 7.92 пересчитывается и в режиме по умолчанию; `valueAsNumber` на пустом поле — `NaN`; `z.coerce.number()` на `''` — `0`; `minLength` у `useFieldArray` молчит на пустом массиве (работают `required` и `validate`); ошибка массива — `errors.x.root`; `register` игнорирует свои правила при заданном `resolver`; `setFocus` — через `setTimeout` (в happy-dom фокус не переезжает); `append`/`prepend` переводят фокус на новую строку; `key={index}` ломает не поля RHF, а локальное состояние и `defaultValue` без `register`; `root.serverError` снимает следующая отправка, а не правка поля; `useFormState({ control, name })` не перерисовывает корень, а `formState.errors` из контекста — перерисовывает один раз при появлении ошибки. `window.__x = …` в теле компонента при рендере обнуляется каждым рендером — писать в обработчик.
  Мутации: из 49 первый прогон оставил 12 выживших — 6 пробелов тестов (граница `max`, 13 цифр, удаление средней/последней строки, «root-ошибку правка поля не снимает», устаревшее «Анкета отправлена») закрыты, 6 эквивалентных.
  `api.employees.create` в тесте подменяется обёрткой и возвращается в `finally` (подмена методов `api` общий сброс не откатывает).

- Практикумы (10/14, архитектура состояния): **в `env: 'react'` задача `env: 'js'` без `export`, а `react` — с `export`**; тесты задач с zustand `persist`: `useCart.setState({ lines: {} })` и `localStorage.clear()` в `beforeEach`; формат записи `{"state":{…},"version":0}`. Адрес в живом примере: у `AddressBar` есть кнопки `←`/`→` — в тестах кнопки страниц называть через `aria-label`, иначе `getByText('→')` находит две. Опыты с роутером без React: `createMemoryRouter([...])` + `await router.navigate(...)` в `it`, `router.state.location.search`. Мутации: из 37 первый прогон оставил 7 выживших — 3 пробела тестов (нет теста «запрос не уходит без выбора», «Убрать» при количестве больше 1, позиция вне каталога), 4 эквивалентных (`staleTime: Infinity` при ручной инвалидации; `partialize`, пока поле одно; `sort` целочисленных ключей объекта; `rows.length ? total : 0`).
  Не удалось открыть сайт FSD из подагента (отклонено классификатором) — слои в уроке помечены как «сверять с документацией»; Opus при проверке практикумов может сверить.

- Практикумы (10/13, Effector 23): **каждому тесту `env: 'react'` — свежая модель** (`createSearchModel()` в тесте или `beforeEach(() => filtersReset())` для модуля с глобальными сторами). Гонку запросов в тестах воспроизводят **явной задержкой в обработчике эффекта** (`api.products.list(q, { delay })`), а не `api.delay` (он общий на все запросы). Последним тестам с таймерами нужно дожидаться всех запросов: хвост запроса попадает в `api.log` следующего теста. `sample` читает хранилища **после** `.on` того же события; `.on(…, () => undefined)` — пропуск + `console.error`; `fx.done` приходит в порядке завершения; событие после `await` внутри эффекта теряет `scope` (нужен `scopeBind`); `serialize(scope)` без `sid` (плагин Babel/SWC) пуст. `createStore(undefined)` бросает исключение. В `useUnit` объект-форма удобнее всего; события возвращаются стабильными функциями. `await fx()` бросает ошибку, `fx` через `sample` — нет (в Node нет `unhandledRejection`).
  Мутации: из 50 первый прогон оставил 4 выживших — все были пробелами **данных** теста (медленный запрос страницы, проверка «Ничего не найдено» во время загрузки), код тут ни при чём.

- Практикумы (10/12, MobX 7): **в 7.1 нет `observable.ref` / `observable.shallow`** — аннотации экспортируются отдельно (`observableRef`, `observableShallow`, `observableDeep`, `observableStruct`), компараторы — `compareShallow`,
  `compareStructural`, `compareDefault`, `compareIdentity` (записи `comparer.shallow` из старых статей нет); `isObservable(obj, 'prop')` с двумя аргументами бросает — для свойства `isObservableProp` / `isComputedProp`.
  `reaction` с `delay` — окно от **первого** изменения (не debounce); `dispose()` отменяет ожидающий эффект. Отмена `flow` (`promise.cancel()`) отклоняет промис `FlowCancellationError` — в тесте `promise.catch(() => {})`.
  `reaction(() => store.draft, …)` не видит правок вложенных полей. Геттер вне реакции не кэшируется (3 чтения — 3 вычисления). В тестах `observer` обновляется внутри `fireEvent`/`act` как в браузере; счётчики
  перерисовок — `export const renders = { … }` в коде задачи, тест обнуляет в `beforeEach`. Свежий `RootStore`/стор — на каждый тест. Задача с таймерами (`delay`) — реальные таймеры, `delay: 20` и ожидание `delay * 3` дают ~1 с на файл.
  Мутации: из 46 первый прогон оставил 11 выживших — пять были пустыми или недостижимыми (мутант не менял поведение), остальные — пробелы данных тестов (граница `>=` ровно 3000, `Math.round(99.5)`, граница в 10 цифр телефона).

- Практикумы (10/11, Context + useReducer): в тестах `env: 'react'` ошибку «хук вне провайдера» ловит `expect(() => renderHook(() => useX())).toThrow('текст')` — React 19 пробрасывает исключение из `renderHook`;
  `console.error` на время теста заглушить (`const original = console.error; console.error = () => {}` и `finally`). Контекстные провайдеры в тестах — `renderHook(…, { wrapper: CartProvider })`.
  Различие «читает только dispatch» против «читает весь объект» ловится счётчиком перерисовок в компоненте, объявленном **в тестах** (префикс `T…`, чтобы не конфликтовать с именами из кода ученика). Дети провайдера,
  созданные тестом (`<CartProvider><TBadge/></CartProvider>`), не перерисовываются без подписки — это нужно для теста «не просыпается». Вызов `reducer` в `StrictMode` — 2 раза на действие; без него — 1.
  Возврат того же состояния из `useReducer`: функция провайдера вызывается ещё 1 раз, потребители контекста — 0. Тестовое хранилище вместо `localStorage` — пропс `storage` у провайдера (`getItem`/`setItem` с счётчиками).
  Фиктивный «выживший» мутант говорит о пробеле **данных** теста, а не кода: ветка (скидка не больше суммы корзины) была недостижима при исходной таблице промокодов — добавили код `GIFT1500`.

- Практикумы (10/10, XState 5): **в таблице markdown `|` внутри кода (`!a || !b`) рвёт строку таблицы** — сборка падает «Unexpected end of file in expression» (ошибка видна только в `npx vite build`,
  тесты контента её не ловят): в ячейках писать `&&` или без `||`. **Цель перехода внутри вложенного состояния ищется среди соседей** (`'done'` в `payment.paying` = `payment.done`; опечатка — исключение при
  создании автомата), наружу — `'#id.состояние'`. Переход в себя (`target` = то же состояние) в XState 5 не запускает `exit`/`entry` — нужен `reenter: true`. `invoke` без `onError` → статус снимка `'error'`.
  Тесты автомата в `env: 'react'` не требуют React: `createActor(machine.provide({ actors: { pay: fromPromise(...) }, delays: { payTimeout: 40 } }), { input })`, ждать `await new Promise(r => setTimeout(r, 20))`
  (реальные таймеры); тайм-аут одного теста 2 с — укладываться в 300 мс на тест. Мутации 46 штук прогоняются за ~25 с тем же способом, что в 10/09 (`runReactTests(def.solution.replace(from, to), def.tests)`,
  результат в файл); мутант «from не найден» — ошибка в списке, а не выживший.

- Практикумы (10/09, Jotai 3): **`use(promise)` в тестовой среде `react` (happy-dom) не возобновляется** — компонент в `<Suspense>` остаётся на запасном виде даже после
  выполнения промиса (проверено на голом `use` без Jotai; `throw promise` работает). Поэтому в задачах не использовать Suspense-сценарии с `use()` (`useAtomValue` на промис-атоме,
  `React.use`, `useSuspenseQuery` в версии, где он на `use`) — вместо них `unwrap` / свой `loadable` / состояние машины. Запрос на разбор — в OPUS-TASKS. Ещё: `atomWithStorage` с
  `getOnInit: true` читает хранилище при **создании атома** (загрузка модуля), поэтому в тестах стор нужно подписать (`store.sub`), иначе значение — «на момент загрузки»; стор по
  умолчанию без `Provider` общий между тестами — в задачах стор создаётся на тест (`createStore()`) и подаётся пропсом. Мутации задач — временный `zz-*.test.ts` со списком
  `[задача, метка, что, на что]` и `runReactTests(def.solution.replace(…), def.tests)` (43 мутанта прогоняются за ~30 с); перед записью «выжил» проверять, что `from` нашёлся в решении.

- Практикумы (10/08, TanStack Query): в тестах `env: 'react'` тайм-аут одного теста 2 с, а проверка «заготовка не виснет» — 5 с на весь файл: в начале каждого
  теста ставить быструю проверку, которая в заготовке падает сразу (иначе `waitFor` на 1–2 с набегает до 5 с). Мутация, которой помешал перезапрос
  (`onSettled` возвращает промис → мутация `pending`, пока идёт перезапрос), ловится тестом «`api.failNext(2, 500)`: упали и мутация, и перезапрос». Запрос
  в полёте, не завершённый к концу теста, портит следующий (данные `api` сбрасываются, а его ответ ещё применится): в тесты — `afterEach(() =>
  waitFor(() => expect(api.log.every((r) => r.end !== -1)).toBe(true)))`. `fireEvent.click` по `fetchNextPage` два раза подряд не успевает увидеть
  `disabled` (обновление идёт асинхронно) — двойной клик в тесте: дождаться «Загружаем…» и кликнуть ещё раз. Результаты временных тестов — в файл.

- Практикумы (10/07, Zustand): стор на уровне модуля живёт между тестами — в тестах `beforeEach(() => store.setState(store.getInitialState(), true))`,
  `localStorage.clear()` для persist (харнесс его **не** чистит, а `api` сбрасывает сам). Мутации react-задач — временный `content/zz-*.test.ts`
  (`// @vitest-environment happy-dom`, список `[задача, что, на что]`, `runReactTests(def.solution.replace(…), def.tests)` с `Promise.race` 15 с);
  выжившие мутанты показали пробелы тестов (индекс −1, `nextId` по длине вместо максимума, `redo` не кладёт в `past`) — выдумывать данные теста так,
  чтобы «длина» и «максимум» различались. Опыты с библиотекой — тот же файл: код в строке, `run()` и `expect(JSON.stringify(OUT)).toBe('x')`, результат
  в тексте падения. Рендер с селектором, возвращающим новый объект, падает с «Maximum update depth exceeded» (тест ловит `render` как ошибку).

- Практикумы (10/06): код задачи и тестов — одна область видимости, но повторный `import { api } from '@academy/api'`
  в тестах допустим (Sucrase даёт разные имена модулей). `toHaveTextContent('Оплачен')` ловит и текст кнопки в той же
  строке — проверять «A-1030: Оплачен». Текст, разбитый тегами (`<b>`), — через `document.body.textContent`.
  Теги RTK Query инвалидируются и после ошибки мутации (проверено).

- WebGL (39/13): опыты с библиотекой — `lib.mts` в scratchpad (как `run.mts`, но в коде уже `MINI_THREE_13`; тело опыта из файла, результат `JSON.stringify(OUT)` в тексте падения), мутации — `mut.mts` со списком
  `[задача, метка, что, на что]`. **`String.replace` берёт первое вхождение:** в сборке `MT_BASE_12` (ядро 12 под именем `BaseRenderer`) лежит раньше `MT_RENDERER_13`, и мутация строки, общей для обоих, попадает в
  `BaseRenderer` (мутант «выжил» — это ошибка мутации, а не теста): брать строку с уникальным началом (`opaque.sort(`). Заготовки «вырежи метод» — `stub(text, /регулярка/, замена, метка)` с ошибкой при несовпадении.
- `canvas.width = …` очищает буфер до `(0, 0, 0, 0)`, `viewport` не меняется; `drawingBufferWidth` обновляется сразу. В песочнице и тестах холст — `OffscreenCanvas` (стиля нет): код `setSize` проверяет `canvas.style`, тест
  подсовывает `{ width, height, style: {} }` в `renderer.canvas`.
- Имена в тестах и в коде ученика — одна область видимости: сцена с мешем `near` конфликтует с тестовым помощником `near` («Identifier has already been declared») — в сценах `nearGlass`, `farGlass`.
- Тест «Цели не пустое» требует `clear` или draw call от решения + `demo`; для задач-ошибок (`kind: 'bug'`, сцена в коде) `demo` не нужен.

- WebGL (39/12): мутации всех задач урока — `mut.mts` (список `[задача, метка, что, на что]`; задачи `env: 'js'` — через `runTests` из `src/engine/harness`, `webgl` — `chromeWebglTests`).
  Сверка матриц с Three.js — `npx tsx` скрипт с `import * as THREE from '<абс. путь>/node_modules/three/build/three.module.js'` и `new Function(MT_MAT4 + MT_OBJECT3D + … + 'return {…}')`.
  Счёт вызовов кадра в тестах: `const from = glCalls().length; renderer.render(...); glCalls().slice(from)`; uniform по имени — `c.args.startsWith('uniform uColor,')`.
  В визуализации `recordGl(real, createJournal())` из `src/engine/webgl.ts` работает и на странице (журнал как в среде); ASCII-схемы без языка шире ~80 символов вылезают за страницу.
- WebGL (39/09): опыты — `run.mts` в scratchpad (читает тело из файла: `const OUT = {}` … , результат в тексте падения), мутации — `mut.mts`
  (`[задача, метка, что, на что]`; проверять, что замена не ломает синтаксис: замена строки с хвостом-комментарием и обращение к `const` до объявления
  дают «убит» по ошибке, а не по тесту). Сообщения консоли Chrome (тексты предупреждений WebGL) — отдельным скриптом playwright с `page.on('console')`;
  `page.evaluate` — **строкой**, а не стрелкой (tsx добавляет `__name`, в странице его нет).
- Визуализация, которая сама выполняет WebGL-код сценария: код строкой (`SETUP_CODE` + `callToCode(c)`) и `new Function('gl', …)` — один и тот же текст в
  визуализации и в тесте сверки; в визуализации показывать «✓ экран и ошибки = модель». Проверка мышью быстро делается через `javascript_tool`: щёлкнуть
  все вкладки и все шаги, собрать строки «✗».
- В тестах `webgl` `drawCalls()` без аргумента — сумма за **все** кадры; за последний кадр — `drawCalls(glCalls().at(-1).frame)`. Тестовые помощники с
  префиксом `t` (`tRead`), цвета — `WANT_*` (одна область видимости с кодом ученика).
- `pixel()` в тестах читает экран, даже если привязан свой framebuffer; читать свою цель — `gl.readPixels` в тесте (после `bind`).

- WebGL (39/11): **замеры цены вызовов делать на отдельном контексте** `new OffscreenCanvas(w, h).getContext('webgl2')`, а не на `canvas.getContext` среды: журнал после каждого вызова зовёт `getError` (≈ 33 мкс на любой вызов в тесте), а `getError` ученика отвечает из очереди журнала (0 мкс). В опыте с буфером не рисовать тысячи точек в кадре — отрисовка перекроет копирование (первый опыт дал 0,8 мс на 4 МБ вместо 0,11). Скрипты опытов — в scratchpad: `run.mts` читает тело из файла (`OUT = {}`), `task.mts <имена>` прогоняет решение + тесты задач, `mut.mts` — мутации (список `[задача, метка, что, на что]`, для env js — `runTests` из `src/engine/harness`).
- В тестах `webgl`: `glCalls()[i].args` — **строка** (`"ARRAY_BUFFER, 40, Float32Array(3) […]"`, смещение — `Number(args.split(', ')[1])`), `drawCalls(frame)` возвращает **число**; имена `frames` (глобал тестов) нельзя объявлять в коде ученика (SyntaxError) — в песочницах `frameNo`.
- События потери контекста (`webglcontextlost` / `restored`) в тестах: `ext.loseContext(); await new Promise(r => setTimeout(r, 60))` — реальные таймеры работают; без `preventDefault` в обработчике потери `restoreContext()` не возвращает контекст.

- WebGL (39/10): опыты с uniform-массивами — скрипт в scratchpad (`exp.mts` читает тело опыта из файла, печатает `JSON.stringify(OUT)` из текста падения теста). `getUniformLocation('arr')` = элемент 0;
  `uniform3fv` длиннее массива — молча обрезает, не кратно 3 — `INVALID_VALUE`; массив структур по имени без индекса — `null`. Мутации — `mut.mts` по образцу 39/08, пробы песочниц — `pg.mts`
  (`frames(30)` и `pixel` по сетке: убедиться, что нарисовано освещённое).
- Тесты задач на освещение: ожидаемый цвет считать формулой в тесте (`tShade`), пиксель → нормаль аналитически (ортографическая камера, шар — `(X, Y, √(1 − X² − Y²))`; эллипсоид —
  через `M⁻¹`), допуск ±5 при сетке шара 32 × 64 (на 16 × 32 ошибка интерполяции нормали уже заметна). Перспективные сцены (куб) — положение центров граней считать скриптом проекции,
  не на глаз. В тестах имена `const` и функции кода ученика живут в одной области видимости: префиксы `t…` у тестовых помощников (`tDot`, `tUnit`, `tShade`).

- WebGL (39/08): константа уравнения смешивания — `gl.FUNC_REVERSE_SUBTRACT` (`gl.REVERSE_SUBTRACT` — `undefined`, `blendEquation(undefined)` даёт INVALID_ENUM, и опыт молча считает «сложение»). В тестах задач имена констант и переменные заготовки живут в **одной области видимости**: тестовые `const MARK` / `ROAD` конфликтуют с константами сцены («Identifier has already been declared») — префикс `WANT_`.
- Опыты 39/08 — скрипты в scratchpad по тому же образцу: общий `run.mts` читает тело опыта из файла (`const OUT = {}; …`), печатает `JSON.stringify(OUT)` из текста падения теста. Песочницу проверять так же (`pg.mts`: `def.code` + проба пикселей).
- Глубина в Chrome (M-серия): точность совпадает с формулой `Δd ≈ 2⁻²⁴·d²·(f − n)/(f·n)` грубо (граница «шумит» на шаг-другой); для опытов на z-fighting брать расстояние ≥ 50 м и `near` 0.01. Плоские слои с одинаковой z — ровно «равно»: `LESS` проигрывает, `LEQUAL` выигрывает.
- Композитинг холста в тесте проверяется без экрана: `new OffscreenCanvas(...)`, `drawImage(webglCanvas)` на белый 2D-холст, `getImageData` — даёт (255,127,127) для буфера (128,0,0,128) при `premultipliedAlpha: true`.
- Пиксельные пробы в задачах держать подальше от краёв фигур (±1 пиксель на 64×64): в 08 два раза промахнулись по границе столба и по зоне стекла — перед фиксацией пересчитывать `(x + 1) · 32`.

- Опыты в Chrome из временного теста: `console.log` из vitest не виден — результат писать в файл (`writeFileSync('/private/tmp/claude-501/exp.json', …)`)
  или класть в `expect(JSON.stringify(out)).toBe('')` и читать «Получено» из `res.tests[0].error`. Временный тест — в `src/components/viz/webgl/zz-*.test.ts`,
  после опыта удалить.
- В тестах задач `toEqual` различает `0` и `−0` (`ortho` давал `-0`): округлять как `+v.toFixed(5) + 0`.
- Глубина (39/07): статичная сцена без очистки глубины при `LESS` чернеет со второго кадра, при `LEQUAL` (умолчание Three.js) остаётся — баг виден
  только в движении; `depthMask(false)` действует и на `clear`.

- WebGL (39/06): в `.ex.ts` строки шейдера внутри константы-шаблона (`PROGRAM_TEX`, `VS_UV`) экранируются **один раз** (`\``); двойное экранирование и `.replace`-хаки не нужны — значение константы уже содержит настоящие обратные кавычки для кода ученика.
- Песочница (`playground`) выполняется как `new Function` — **без top-level `await`**: асинхронное (`createImageBitmap`) — через `.then`. В тестах задач (`chromeWebglTests`) `await` на верхнем уровне работает.
- `ImageBitmap`: `UNPACK_FLIP_Y_WEBGL` и `PREMULTIPLY` игнорируются (спецификация + Chrome); переворот — `createImageBitmap(src, { imageOrientation: 'flipY' })`. `OffscreenCanvas` 2D (с `font`) и `createImageBitmap` есть в воркере песочницы и в Chrome-тестах.
- Мутации 39/06 — скрипт `mut.mts` в scratchpad (образец — тот же формат, что у 39/04–05): список `[задача, метка, что заменить, на что]`, `chromeWebglTests(def.solution.replace(from, to), def.tests, def.size)`; «эквивалентные» мутанты (`MIN_FILTER` при чистом увеличении) выживают законно.
- Опыты в Chrome дают точный список ошибок за секунды: `npx tsx exp.mts` с `OUT = {}` и тестом `expect(JSON.stringify(OUT)).toBe('x')`, значения читать в тексте падения. Функция `err(f)` = `gl.getError()` до и после.
- Билинейная фильтрация в Chrome даёт не точные 127.5, а ≈ (128, 131, 64) в пикселе 32 (u = 0.508): в тестах проверять `NEAREST` точно, `LINEAR` — с допуском или не проверять.

- WebGL (39/05): мутации задач — скрипт `mut.mts` в scratchpad по образцу ниже («мутации 39/04»): список `[задача, метка, что заменить, на что]`, `chromeWebglTests` на изменённом решении; 29 мутантов 05 проверены за ~3 минуты. Пиксельные тесты с точкой `gl_PointSize 8` на 64×64 не ловят смещение центра меньше 4 пикселей — проверять границы точки (`pixel` на краях).
- `getUniform` возвращает число, boolean или `Float32Array`: в тестах `typeof v === 'object' ? Array.from(v) : [v]` (`[].concat` не разворачивает типизированный массив).
- `getActiveUniform` отдаёт записи не в порядке объявления в коде (первым оказался `bool`) — не полагаться на порядок.
- `frames(n, dt)` возвращает время в мс — удобно для проверки «uniform = время последнего кадра»; для кадра на целом обороте — `await frames(1, 2000 - (now % 2000))`, где `now = await frames(0)`.
- Тесты с Chrome (`content/webgl.test.ts`, `src/engine/webgl.test.ts`, `src/components/viz/webgl`) при load average > 4
  падают ровно на 5 с (запуск Chrome в нескольких файлах сразу) — прогонять с `--no-file-parallelism`.
- Модель визуализации с картинкой сверять с WebGL2 «счётчиками»: свой framebuffer RGBA8, `blendFunc(ONE, ONE)`,
  фрагмент прибавляет 1/255 в нужный канал — пробы в точках дают число фигур (образец — `primassembly.test.ts`).

- **Незаконченная задача Opus (2026-11-19):** автопилот демо в среде `game` — `autoplay(steps, { loop, reset })` в
  `src/engine/game.ts` (тесты в `game.test.ts`, подсказка «▶ автопилот» в `GameCanvas`). Подключён к 43/02
  `createInputTask`, 43/05 `aabbTask`, `mtvTask`. Осталось (превью выглядят одинаково, пока не нажать клавишу):
  43/02 `tapLoopBug`; 43/03 `pausedGameBug`, `restartLeakBug`; 43/05 `satTask`, `rayTask` (мышь по кругу), `sweptTask`;
  43/06 `dedupeTask`; 43/07 `collideTask` (click + reset шаров); 43/08 `bufferTask` (tap в 0,55 с, reset → drop()),
  `tunnelBug` (проверить глазами); 43/11 `enemyFsmTask` (`FSM_SCENE`); 43/13 `shakeTask`, `zoomAtTask`;
  43/15 `packTask`; 43/17 `jumpBug`; 43/19 `shooterTask` (меню ждёт Space). Вызов — в конце строки demo.

- Задачи `webgl`, где ученик пишет только функцию, — с полем `demo` (иначе превью «Твой код» и «Цель» пустые; тест
  контента это ловит). Образцы `DEMO_*` и `SIGNAL` — в `content/39-webgl/01…04.ex.ts`.

- WebGL (39/04): мутации задач `env: 'webgl'` — скрипт в scratchpad: `import * as ex from '<абс. путь>.ex.ts'`,
  `chromeWebglTests(def.solution.replace(from, to), def.tests, def.size)`, «убит», если есть `res.error` или упавший
  тест. Цвета в тестах `normalized` — не 255 (153): ненормализованный байт 255.0 тоже даёт 255 после зажима.
- Опыты «что нарисовано» быстро читаются строкой пикселей: `row(y)` → `'....####....'` в тексте падения теста.

- WebGL (39/03): **вызов с ошибкой не меняет настоящее состояние** — если атрибут был настроен, неудачный
  `vertexAttribPointer` оставит прошлую настройку и draw call пройдёт; а `getVertexAttrib` в Chrome при этом отвечает
  отвергнутыми значениями. В тестах задач проверять ошибки через `glErrors()`, а не только `getVertexAttrib`. В
  визуализациях с настоящим WebGL — свежий VAO на каждую перерисовку.
- Значения атрибутов точно (без пикселей) ловит transform feedback: `transformFeedbackVaryings` до `linkProgram`,
  `RASTERIZER_DISCARD`, `beginTransformFeedback(POINTS)`, `getBufferSubData` — образец `attriblayout.test.ts`.
- Тест `content/webgl.test.ts` берёт задачи и песочницы нового урока сам (решение проходит, заготовка падает, песочница
  без ошибок за 3 кадра; `errors: true` — ошибки обязательны).
- Блоки кода без языка (```` ``` ````) не прокручиваются: длинная строка в них раздвигает страницу — строки короче ~80 символов.

- Среда `webgl` (с 39/02): журнал сам спрашивает `COMPILE_STATUS` / `LINK_STATUS` и кладёт лог в `call.log`; в тестах
  `glLogs()`, а `glErrors()` — только ошибки WebGL. Песочница с намеренно сломанным шейдером — `errors: true`. Если код
  берёт `KHR_parallel_shader_compile`, журнал статус не спрашивает.
- Строки шейдеров в `.ex.ts`: внутри шаблонной строки задачи — `\``…`\`` (экранированные обратные кавычки), `#version`
  сразу после кавычки; переводы строк в обычных JS-строках кода ученика — `\\n`. Опыты в Chrome быстрее всего —
  `npx tsx файл.mts` в scratchpad с `chromeWebglTests` и тестом `expect(JSON.stringify(out)).toBe('x')` (данные — в тексте
  падения).
- Цвета в пиксельных тестах — без половинок: 0.6 → 153, 0.2 → 51, 0.8 → 204 (0.5 → 127.5 — неоднозначно).
- Клик `computer` по координатам скриншота в панели иногда промахивается (вьюпорт CSS 1024 при скриншоте 800) —
  надёжнее `find` + `ref`.

- Среда `webgl`: тесты одной задачи делят холст и **время кадров** (`frames` накапливается от теста к тесту) — писать
  тесты с накоплением (`expect(await frames(2, 250)).toBe(750)`). Цвета задач — «круглые» (0.25, 0.5, 0.2):
  `clearColor` хранится во float32, `0.9 → 229`. Антиалиасинг по умолчанию включён — в пиксельных тестах проверять
  центры фигур или `{ antialias: false }`.
- Панель браузера скрыта → скриншоты и React отстают, IntersectionObserver песочниц не срабатывает до прокрутки к
  холсту (`.game-play`). Состояние читать через `javascript_tool`.

- Под нагрузкой (load average > 4) React-тесты и `hostconfig.test.ts` падают по тайм-ауту — перед полным `npm test` смотреть `uptime`.
- Мутации React-задач: временный `content/zz-*.test.ts` с `// @vitest-environment happy-dom`, мутанты как в `mutate.mts`,
  запуск `runReactTests(мутант, def.tests)` с `Promise.race` на 15 с. Задачи с `while`-накопителем (12 `createStepper`)
  исключать: мутант без вычитания виснет синхронно, тайм-аут не срабатывает. Сортировать `Object.entries` модулей
  только по ключу (`sort()` на парах падает: у пространства имён модуля нет `toString`).
- Ошибки разбора `.ex.ts` (например `\\'` в обычной строке) видны в терминале dev-сервера раньше тестов: после правки файла задач —
  сразу `npm run typecheck`.
- `@gsap/react` в Node берёт CJS-копию gsap: в задачах с `useGSAP` писать `gsap.registerPlugin(useGSAP)`.

- Полный `npm test` иногда роняет React-тесты `52-interviews/05-live-coding-react` (тайминги под нагрузкой); по отдельности они
  проходят: `npx vitest run content/react.test.ts -t "52-interviews"`.
- Скрипты правок документов с кириллицей: `python3` через heredoc с `# -*- coding: utf-8 -*-` и `io.open(..., encoding='utf-8')`
  (BSD `sed` на macOS с кириллицей и `/` ломается).
- MDX: фигурные скобки в тексте и заголовках — только внутри обратных кавычек (тест контента), в заголовках «На собеседовании»
  код лучше не писать. Тест контента требует, чтобы каждая экспортированная задача/квиз/песочница из `.ex.ts` была использована в `.mdx`.
- Задачи `env: 'js'`: **без `export`** перед функциями (иначе «Код выполняется без ошибок»); в `env: 'react'` — `export` можно.
- В тестах `env: 'react'` можно `import` (например `import { Suspense } from 'react'`) — глобала `Suspense` нет.
- `vitest` включает только `src/**` и `content/**`: временные опыты класть в `content/zz-*.test.ts` и удалять.
- В `env: 'react'` тесты видят глобалы, объявленные в коде ученика (`globalThis.__loads`, `MODEL` на уровне модуля); `setTimeout`
  внутри тестов — реальные таймеры, `await act(async () => { await wait(80); })` дожидается загрузки. Функция ученика + `export default Scene`
  в одном файле — рабочий образец (`handlersOf`, `sceneBudget`); если тестам нужен `THREE`, `import * as THREE from 'three'` стоит в коде ученика (`takeSnapshot`, `focusCamera`).
- Мутации для `env: 'react'` скриптом `docs/snippets/mutate.mts` не делаются; для `js` — временный тест в `content/` с `runTests` из
  `src/engine/harness`; для `react` — `runReactTests(код, def.tests)` из `src/engine/react-env` (так проверены разборы 41/06).
- Временные опыты с `renderR3F` и drei: файл `content/zz-*.test.ts` (только `.ts`, JSX нет — `React.createElement`), первой строкой
  `// @vitest-environment happy-dom`, вывод — `npx vitest run <файл> --silent=false`; удалять после опыта.
- Подменить классы three в настоящем R3F (счётчик созданий, `dispose`): `renderR3F(null)`, затем `extend({ Mesh: Sub, … })`,
  затем `rerender` — `renderR3F` сам делает `extend(THREE)` и затёр бы подмену (образец — `hostconfig.test.ts`).
- `renderR3F(..., { frameloop: 'demand' })` работает с настоящим `requestAnimationFrame` happy-dom: ждать
  `await act(async () => { await wait(50); })`, считать `r.renders()`; новая стрелочная функция-обработчик в JSX при ререндере
  вызывает `applyProps` → `invalidate`.
- События в `renderR3F`: без кадра (`r.advance()`) мировые матрицы не посчитаны. `r.pointer('pointerdown'…)`, `'pointerup'`,
  `'click'` — щелчок целиком. Корневой `onPointerMissed`: `await r.update((s) => s.set({ onPointerMissed: fn }))`.
- Панель браузера: координаты `computer` — в кадре скриншота (800×600), не в CSS-пикселях; сначала скриншот. Содержимое
  песочниц читается через `document.querySelectorAll('iframe')[i].contentDocument` (тот же origin).
- Время JS на кадр в `renderR3F` мерить так: смонтировать, `advance` 10 кадров разогрева, `performance.now()` вокруг
  `await r.advance(1 / 60, 120)` (образец — замеры 41/07 в статусе 07 [modules/41-r3f.md](modules/41-r3f.md)).
- `delta` из `r.advance(1 / 60)` — не ровно 1/60 (`0.016666666666666663`…): накопители времени в задачах сравнивать с допуском.
- `<Profiler onRender>` внутри `<Canvas>` работает (и в `renderR3F`): годится для табло «сколько React работал».
- `performance.regress()` в тесте: `await r.update((s) => s.performance.regress())`, возврат через `debounce` — ждать
  `await act(async () => { await wait(260); })`.
- Счёт записей `applyProps` в сверке модели: `vi.spyOn(THREE.Vector3.prototype, 'fromArray')` (массивы-пропсы идут через `fromArray`).
- Временный скрипт `npx tsx <файл>` в scratchpad с абсолютным импортом из `src/` — быстро посмотреть числа модели.
