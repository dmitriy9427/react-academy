# Следующая сессия — начинать отсюда

**Очередь Sonnet пуста** (SONNET-TASKS: «Хвост этапа 5» и «Отложено» — только по команде пользователя).
**Модуль 39 проверен и закоммичен** (Opus, 2026-11-24). Следующая задача — **Opus, «Запросы от Sonnet»** ([OPUS-TASKS.md](OPUS-TASKS.md)),
первая невыполненная: визуализация **`UniformLayoutViz`** для 39/14 (строка 10, «не блокирует»). Дальше по порядку там же: 39/13
(`BlendOrderViz`, `GpuMemoryViz`), 39/08 (`BlendViz`, `DepthPrecisionViz`), 39/06 (`TextureUnitsViz`, `TexelSamplingViz`), 39/05 (`UniformStateViz`).

Начни новую сессию в папке react-academy на модели **Opus** и напиши: `работай по OPUS-TASKS`.

## Прочитать (для Opus, `UniformLayoutViz`)

- [OPUS-TASKS.md](OPUS-TASKS.md), строка 10 — что заказано и числа проверки.
- `content/39-webgl/14-webgl-webgpu.mdx`: раздел «Платим вниманием: раскладка структуры» (`grep -n "раскладка структуры"`), таблица
  измеренных структур; решение `layoutStruct` в `14-webgl-webgpu.ex.ts` — модель визуализации должна совпасть с ним.
- Образец визуализации модуля со сверкой в Chrome: `src/components/viz/webgl/PrimitiveAssemblyViz.tsx` и его тест; стили — `src/styles/viz-webgl.css`.
- WebGPU в Chrome без окна: `navigator.gpu` есть только на защищённой странице
  (`page.route('https://example.test/', r => r.fulfill({ contentType: 'text/html', body: '<html></html>' }))`, потом `page.goto`); `evaluate` — строкой.

## Состояние рабочего дерева

Модуль 39 закоммичен. Не закоммичено: правки модуля 43 (`content/43-gamedev/02, 05`, `src/engine/game*`, `GameCanvas.tsx`,
`viz-game.css`) — незаконченная задача автопилота из «Находок» ниже; в коммит визуализаций не класть.

## Проверка

```bash
NO_COLOR=1 npx vitest run src/components/viz/webgl --no-file-parallelism 2>&1 | grep -E "Tests|×"
NO_COLOR=1 npx vitest run content/webgl.test.ts --no-file-parallelism -t "14-webgl-webgpu" 2>&1 | grep -E "Tests|×"
NO_COLOR=1 npx vitest run content/content.test.ts src/data 2>&1 | grep -E "Tests|×"
NO_COLOR=1 npm test 2>&1 | grep -E "^ +(Tests|Test Files)|FAIL"
npm run typecheck 2>&1 | tail -5
npx vite build 2>&1 | grep -E "built in|error"
```

В полном `npm test` под нагрузкой иногда падают 4 теста `content/react.test.ts` (52/05 live-coding) и тесты с Chrome (`mvp.test.ts`) по времени —
отдельно проходят.

## Находки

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

