# Модуль 39 — «Голый» WebGL (`content/39-webgl/`)

Документ для передачи между сессиями. Программа — [CURRICULUM.md](../CURRICULUM.md), раздел «39». Папка —
`content/39-webgl/` (slug `39-webgl` в `src/data/curriculum.ts`). Уроки начинаются с «О чём урок и зачем».

Начат по команде пользователя 2026-11-18 («самую сложную из оставшихся тем, примерно так же, как 42»).

## Главное правило модуля (как в 42)

**Максимально подробно, со всей логикой, много примеров и визуально.** Модуль снимает магию с Three.js: после него
ученик понимает, какие вызовы WebGL стоят за `new THREE.Mesh(...)` и `renderer.render(...)`, и умеет найти, почему
экран чёрный. На практике:

- каждый вызов API разбирается так: **что меняет в состоянии** контекста, **что делает сейчас**, что будет при
  неверном аргументе (какая ошибка в журнале) — и почему API устроен именно так (история OpenGL, GPU-процесс браузера);
- после каждой новой идеи — живая песочница `env: 'webgl'` с журналом вызовов; где важен отдельный пиксель — маленький
  холст и `pixelated`;
- у каждого приёма — «как можно ещё»: как это делает Three.js (`WebGLRenderer`, `WebGLState`, `WebGLPrograms`…),
  как в WebGPU, какие есть альтернативы и их цена;
- числа досчитываются до конца: байты буфера, `stride`/`offset`, матрица на конкретной вершине, пиксель после смешивания;
- 6–8 задач на урок от J до S, хотя бы одна 🐞 и одна 🔧, плюс 2–3 квиза; уроки длинные (60–90 мин), если тема не
  помещается — делить урок, а не сокращать.

## Среда `webgl` (готова, Opus, 2026-11-18)

**Как ученик пишет код.** Обычный JavaScript, без скрытых добавок: сам берёт контекст и делает всё руками.

```js
const gl = canvas.getContext('webgl2');
gl.clearColor(0.1, 0.2, 0.4, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
```

Глобалы кода: `canvas` (OffscreenCanvas размера `size`, `getContext` возвращает контекст с журналом),
`requestAnimationFrame(cb)` / `cancelAnimationFrame(id)` среды (`cb(timeMs)`), `console`.

**Журнал вызовов.** Контекст ученика обёрнут в Proxy (`recordGl` в `src/engine/webgl.ts`): каждый вызов метода
записывается с аргументами по именам констант (`gl.bindBuffer(ARRAY_BUFFER, Buffer 1)`, `gl.clear(COLOR_BUFFER_BIT |
DEPTH_BUFFER_BIT)`, `Float32Array(6) [-1, -1, 1, …]`), объекты WebGL подписываются (`Buffer 1`, `Program 1`,
`uniform uTime`), а после каждого вызова проверяется `gl.getError()` — ошибка приписывается вызову, который её вызвал,
с русской подсказкой (`HINTS` — **дополнять** по мере уроков). Ошибку, которую перехватил журнал, всё равно получит
`gl.getError()` ученика (очередь `pending`). В превью журнал пишет настройку (кадр 0) и кадры 1–2, дальше проверка
`getError` выключается (дорого) и вызовы только считаются для строки статистики.

**Где что лежит:**
- `src/engine/webgl.ts` — `recordGl`, `createWebglRuntime` (холст-обёртка, rAF среды), `webglTestGlobals`, `HINTS`,
  `formatCall`. Тест среды — `src/engine/webgl.test.ts` (в настоящем Chrome).
- `src/engine/webgl.worker.ts` — живое превью: код в воркере на OffscreenCanvas, пауза/кадр, пульс от зависания.
- `src/engine/webgl-page.ts` + `src/engine/webgl-chrome.test-util.ts` — тесты Node: rolldown собирает `harness` +
  `webgl.ts` в один скрипт, его выполняет Chrome без окна (playwright-core, как шейдеры 42). Тест контента —
  `content/webgl.test.ts` (решение проходит, заготовка падает, песочница — без исключений и без ошибок WebGL за 3 кадра).
- `src/components/webgl/` — `WebglCanvas` (холст + строка «кадр, вызовов gl за кадр, draw call» + журнал + консоль),
  `WebglPlayground`, `WebglExercisePreview` («Твой код» и «Цель»). CSS — `src/styles/viz-webgl.css`.

**Песочница в уроке:** `playground({ id, title, env: 'webgl', code, size?: [w, h], pixelated? })` (по умолчанию
320×200), в MDX — `<Playground data={ex.name} />`.

**Задача:** `exercise({ env: 'webgl', size: [w, h], starter, solution, tests, demo? })` — размер по умолчанию 64×64 и
одинаковый в превью и тестах. **Если ученик пишет только функцию** (её вызывают лишь тесты) — обязательно
`demo`: блок `{ … }`, который дописывается к коду ученика и к решению в превью (тесты его не видят), вызывает функцию
в `try/catch` и рисует / печатает результат; для проверки «да/нет» — `showResult(ok, текст)` из константы `SIGNAL`
(зелёная или красная заливка + строка в консоли). Без этого «Твой код» и «Цель» пустые (жалоба пользователя
2026-11-18). Тест контента «превью «Цели» не пустое» требует `clear` или draw call от решения + `demo`. Образцы —
`DEMO_*` в 01–04. Код ученика и тесты — в одной области видимости (видят его `gl` и функции). Глобалы
тестов, кроме глобалов кода:
- `pixel(x, y)` → `[r, g, b, a]` в байтах 0–255, **y снизу** (как `readPixels`); читает экран, даже если ученик
  оставил привязанным свой framebuffer;
- `image()` → `ShaderImage` (каналы 0..1) — для `imageDiff` и `mean()`;
- `await frames(n = 1, dt = 1000/60)` — прогнать n кадров rAF виртуального времени, возвращает время;
- `glCalls(name?)` → `[{ frame, name, args, result?, error?, hint? }]`; `drawCalls(frame?)`; `glErrors()` →
  `[{ name, args, error, hint }]`.

Антиалиасинг холста — какой попросил ученик (по умолчанию в WebGL он **включён**, края треугольников в тестах тогда
дробные: в задачах на пиксели проверять центры фигур или просить `{ antialias: false }`).

## Уроки

Пометка `[Opus]` — урок с новой визуализацией или правкой среды (пишет Opus), без пометки — Sonnet по образцу.

### 01 context-state `[Opus]` ✅ — Контекст, буфер кадра и машина состояний
Что такое WebGL (OpenGL ES 3.0 в браузере, GPU-процесс, ANGLE), WebGL1/2 и WebGPU; `getContext` и атрибуты;
буфер кадра против CSS-размера, `devicePixelRatio`; `clearColor`/`clear`; **машина состояний**: установщики и
действия; как кадр попадает на экран (`preserveDrawingBuffer`, композитинг); `viewport` и `scissor` (viewport не
влияет на clear); ошибки и `getError`; `getParameter`; потеря контекста ⚒; как это у Three.js (`WebGLState`, `resetState`).
Визуализация `GlStateViz` (шаги вызовов → таблица состояния → буфер кадра). Задачи: заливка, полосы ножницами, 🐞
порядок вызовов, `resizeToDisplay` с DPR, пульс через rAF, `readPixel`, `glCheck`, 🔧 `withScissor` (сохранить и
вернуть состояние).

### 02 shaders-program `[Opus]` ✅ — Шейдеры и программа
`createShader` → `shaderSource` → `compileShader` → `getShaderParameter(COMPILE_STATUS)`/`getShaderInfoLog`;
`createProgram` → `attachShader` → `linkProgram` → `LINK_STATUS`; ошибки линковки (несовпадение `out`/`in`); что
делает драйвер (перевод GLSL ESSL → HLSL/MSL через ANGLE, кэш программ); `KHR_parallel_shader_compile` ⚒;
`deleteShader` после линковки; `getAttribLocation`/`getUniformLocation`, −1 и `null`, почему неиспользуемый атрибут
исчезает; `layout(location = N)`, `bindAttribLocation`; интроспекция `getActiveAttrib`/`getActiveUniform`. Задачи:
🔧 `createProgram` с разбором лога и номерами строк, 🐞 опечатка в имени атрибута, `programInfo` (интроспекция).
Визуализация — разбор лога и путь GLSL → драйвер (можно `Flow`).

### 03 buffers-attributes `[Opus]` ✅ — Буферы, атрибуты, VAO и первый треугольник
`createBuffer`, цели `ARRAY_BUFFER`/`ELEMENT_ARRAY_BUFFER`, `bufferData` и usage, типизированные массивы и байты;
`vertexAttribPointer(location, size, type, normalized, stride, offset)` — разбор каждого аргумента на байтах;
перемежающиеся данные; `enableVertexAttribArray`; постоянный атрибут `vertexAttrib4f`; **VAO**; `drawArrays`;
интерполяция цвета между вершинами; clip space. Визуализация `AttribLayoutViz` (байты буфера, stride/offset,
какой атрибут какие байты читает; режим «нормализованный UNSIGNED_BYTE»). Задачи: треугольник с нуля, цветной
треугольник, перемежающийся буфер, 🐞 stride в элементах вместо байтов, 🔧 `createVao(gl, program, layout)`.

### 04 indices-primitives ✅ — Индексы, примитивы и инстансинг
`ELEMENT_ARRAY_BUFFER`, `drawElements`, `UNSIGNED_SHORT`/`UNSIGNED_INT`; режимы (`POINTS`, `LINES`, `LINE_STRIP`,
`TRIANGLE_STRIP`, `TRIANGLE_FAN`), `gl_PointSize`; порядок обхода и `CULL_FACE`/`frontFace`; инстансинг:
`drawArraysInstanced`, `vertexAttribDivisor`. Задачи: квадрат из 4 вершин и 6 индексов, сетка `n×m`, 🐞 обход по
часовой при включённом отсечении, 1000 квадратов одним draw call.

### 05 uniforms-loop ✅ — Uniforms, цикл кадра и размер холста
`uniform*` всех видов, `uniformMatrix*fv`, текущая программа; uniform-буферы (UBO) ⚒; цикл `requestAnimationFrame`,
время и `dt`; ресайз по `ResizeObserver` + DPR, когда менять `viewport`; что пересоздавать, а что нет. Задачи:
анимированный цвет, движение по кругу, 🐞 `uniform` до `useProgram`, 🔧 `uniformSetters(gl, program)` (как
`twgl`/Three.js `WebGLUniforms`).

### 06 textures ✅ — Текстуры
`createTexture`, `activeTexture`/`bindTexture`, юниты и `sampler2D`; `texImage2D` из массива и из картинки
(`ImageBitmap`), `pixelStorei` (`UNPACK_FLIP_Y_WEBGL`, `UNPACK_ALIGNMENT` на RGB-строках), параметры фильтра и
`wrap`, `generateMipmap`, `texStorage2D`, форматы (`RGBA8`, `R8`, `RGBA16F`); сэмплеры ⚒. Задачи: шахматка 2×2 из
байтов, 🐞 выравнивание строк 3-байтовой текстуры, две текстуры в двух юнитах, атлас.

### 07 matrices-camera `[Opus]` ✅ — Матрицы и камера своими руками
`mat4` в столбцовом порядке (column-major) и почему `transpose` = false; модель, вид (`lookAt`), проекция
(`perspective`, `ortho`) — вывод формул на числах; путь вершины до clip space и деления на `w`; буфер глубины,
`DEPTH_TEST`, `depthFunc`, `clear(DEPTH_BUFFER_BIT)`; вращающийся куб. Визуализация `MvpViz` (одна вершина через
три матрицы, числа на каждом шаге; можно опереться на `SpacesViz` 37/05). Задачи: `perspective`, `lookAt`,
`multiply`, куб с глубиной, 🐞 забытая очистка глубины, 🐞 строки вместо столбцов.

### 08 depth-blending ✅ — Глубина, смешивание, трафарет
Тест глубины подробно (z-fighting, точность, `polygonOffset`); `BLEND`, `blendFunc`/`blendFuncSeparate`,
`blendEquation`, premultiplied alpha и атрибут контекста `premultipliedAlpha`; порядок прозрачных (сортировка);
трафарет (`STENCIL_TEST`, `stencilFunc`/`stencilOp`) — обводка и маска. Задачи: смешивание на числах, 🐞 прозрачные
до непрозрачных, маска трафаретом.

### 09 framebuffers `[Opus]` ✅ — Framebuffer: рисование в текстуру
FBO, `framebufferTexture2D`, renderbuffer глубины, `checkFramebufferStatus`, `viewport` под размер цели;
постобработка вторым проходом (полноэкранный треугольник из 42); ping-pong ⚒; MSAA: `renderbufferStorageMultisample`
+ `blitFramebuffer`; `readPixels` и его цена. Визуализация `FramebufferViz` (какой framebuffer привязан, куда пишет
draw, откуда читает текстура; петля обратной связи как ошибка). Задачи: рендер в текстуру и показ, 🐞 текстура
одновременно цель и вход (feedback loop), инверсия цветов вторым проходом, 🔧 `createRenderTarget`.

### 10 lighting ✅ — Нормали и свет вручную
Атрибут нормали, матрица нормалей (обратная транспонированная) и почему не просто модельная; Ламберт и Блинн-Фонг
в вершинном и во фрагментном шейдере (отличие на крупной сетке); несколько источников uniform-массивом. Опора на 42
и 40/03 без повторов. Задачи: нормали куба, освещённая сфера, 🐞 нормали без нормализации после интерполяции.

### 11 performance-debug ✅ — Производительность и отладка
Цена draw call и смены состояния (CPU-сторона, валидация, GPU-процесс); кэш состояния (как `WebGLState` Three.js);
сортировка по программе/текстуре; `bufferSubData` против `bufferData`, orphaning; синхронные точки (`getError`,
`readPixels`, `getParameter`); `WEBGL_debug_renderer_info`; Spector.js ⚒; потеря контекста и восстановление ⚒.
Задачи: 🔧 кэш `useProgram`/`bindTexture`, подсчёт draw call до и после батчинга, 🐞 `getError` в каждом кадре.

### 12 mini-three-core `[Opus]` ✅ — 🔧 mini-three: ядро
Архитектура: `Geometry` (атрибуты → буферы + VAO, ленивое создание), `Material` (шейдеры → программа, кэш программ по
ключу), `Mesh`, `Object3D` с матрицами (из 40/01), `Camera`, `Renderer.render(scene, camera)`: обход графа, сбор
списка, сортировка, установка uniforms. Сравнение со схемой `WebGLRenderer` Three.js. Визуализация `MiniThreeViz`
(вызов `render` → журнал вызовов gl, сгруппированный по объектам). Задачи — по одному классу на задачу, в конце
вращающаяся сцена из нескольких мешей.

### 13 mini-three-features ✅ — mini-three: материалы, текстуры, ресайз, dispose
Материалы с параметрами (цвет, карта), текстуры в рендерере, прозрачные объекты (второй список), `setSize` с DPR,
`dispose` и утечки GPU-памяти (что удалить: буферы, VAO, программы, текстуры); что Three.js делает поверх (световые
uniforms, тени, шейдерные чанки) — куда расти. Задачи: 🐞 утечка буферов при пересоздании геометрии, прозрачность,
`dispose`.

### 14 webgl-webgpu ⚒ ✅ — От WebGL к WebGPU
Что WebGPU меняет (пайплайны заранее, bind groups, командные буферы, нет глобального состояния), тот же треугольник на
WebGPU рядом с WebGL, WGSL против GLSL; когда что выбирать в 2026 году; Three.js `WebGPURenderer` и TSL (связь с 42/20).
Задачи — на чистых функциях (раскладка bind group, размеры буферов с выравниванием 16 байт). Живого WebGPU в тестах
нет (проверить в браузере, есть ли `navigator.gpu` в панели и в Chrome без окна).

## Статус

**Проверка модуля Opus (2026-11-24):** уроки Sonnet 04–06, 08, 10, 11, 13, 14 — тесты модуля 380/380 в Chrome, числа
08 (смешивание, точность глубины) пересчитаны. В Chrome 157 сверено то, что Sonnet оставил несверенным в 14: холст
`getContext('webgpu')` + `configure` даёт (255, 128, 0, 255); `uncapturederror` приходит (асинхронно, `GPUValidationError`
для `createBuffer` с `usage: 0`). Раздел урока 14 «Что мы не проверяли» заменён заметкой «Где цифры могут отличаться»;
оговорки «по памяти / не запускали» в текстах 05, 08, 10, 11 убраны (минимумы 256/224, поля WebGPU `blend`/`depthStencil`/
`alphaMode`, шаг `vec3` в массиве 16 байт, Spector.js — факты верны). Пункты «Не сверено» в статусах ниже, кроме урока 14, —
мелкие и в тексте сформулированы осторожно; визуализации 05, 06, 08, 13, 14 — в очереди Opus.

### 01 context-state — ✅ (Opus, 2026-11-18)
Урок ~5 000 слов, 80 мин. Сделано по плану; отличия: задачи `readPixel` + `readPixelTop` (вместо отдельной про ось y),
`glCheck` (флаги → исключение); 4 песочницы (`firstContext`, `scissorPlay`, `bouncePlay`, `errorsPlay` с флагом
`errors: true` — тест контента ждёт ошибок), 8 задач, 3 квиза, 5 вопросов «На собеседовании».
- `GlStateViz` + модель `glstate.ts` (`src/components/viz/webgl/`): 4 сценария (установщик и действие, ножницы, viewport
  ≠ ножницы, забытые ножницы между кадрами); `glstate.test.ts` сверяет каждый пиксель и состояние с WebGL2 в Chrome.
  Найдено при сверке: цвет очистки хранится во float32 — `0.9 → 229`, а не 230 (в модели `Math.fround`, в уроке — абзац).
- Сверено в Chrome: атрибуты по умолчанию (`getContextAttributes`, есть `xrCompatible`), начальные `SCISSOR_BOX` и
  `VIEWPORT` = весь холст, `COLOR_CLEAR_VALUE` = (0,0,0,0); viewport не влияет на `clear`; OffscreenCanvas в воркере
  без `preserveDrawingBuffer` не оставляет след (`00000100`), с ним — оставляет (`11111100`).
- В браузере: визуализация мышью (сценарии «Ножницы», «Забытые ножницы»), задача `clearScreen` решена вводом в редактор
  (воркер приложения), журнал `errorsPlay` с тремя ошибками и подсказками, 375 px без переполнения.
- Не сверено (по памяти, факты общеизвестные): годы версий (WebGL 1 — 2011, WebGL 2 в Chrome/Firefox — 2017, Safari 15 —
  2021, WebGPU в Chrome 113 — 2023, Safari и Firefox — 2025); что ANGLE на macOS в Chrome работает через Metal; текст
  предупреждения Chrome «too many errors»; лимит ~16 контекстов.

### 02 shaders-program — ✅ (Opus, 2026-11-18)
Урок ~4 500 слов, 80 мин. Сделано по плану; отличия: 🐞 «опечатка в имени» — у uniform (`uColour` → `null`, запись молча
пропускается: тише, чем атрибут), неиспользуемый атрибут — квиз `unusedAttribQuiz`; добавлены первый треугольник без
буферов (`gl_VertexID`, задача `vertexIdTriangle`) и 🐞 `bindLocations` (`bindAttribLocation` после линковки). 7 задач
(`compileShaderEx`, `createProgramEx`, `vertexIdTriangle`, 🐞 `uniformTypo`, `programInfoEx`, 🐞 `bindLocations`,
🔧 `explainShaderLog`), 3 квиза, 4 песочницы (`firstProgram`, `brokenShaders` с `errors: true`, `introspectPlay`,
⚒ `parallelPlay`), 5 вопросов «На собеседовании». Во всех шейдерах `precision highp float` (как советует 42/02).
- **Среда:** журнал сам спрашивает `COMPILE_STATUS` / `LINK_STATUS` после `compileShader` / `linkProgram` и пишет лог
  драйвера в `call.log` (показ — `LogNote` в `WebglCanvas`, счётчик «не скомпилировано»); глобал тестов `glLogs()`,
  `glErrors()` — только настоящие ошибки WebGL. Если ученик включил `KHR_parallel_shader_compile`, журнал статус не
  спрашивает (иначе компиляция стала бы синхронной). Тест песочниц: `errors: true` → есть ошибки **или** логи.
  `HINTS` дополнены ошибками шейдеров и программ (`createShader`, `attachShader`, `getAttribLocation` до линковки,
  `bindAttribLocation` с `gl_`…).
- `ShaderCompileViz` + модель `shaderlog.ts` (`src/components/viz/webgl/`): настоящий WebGL2 страницы компилирует 7
  примеров (опечатка, int → float, пустая строка до `#version`, нет `precision`, две ошибки линковки), лог под строкой,
  этапы, таблицы активных атрибутов/uniform с выкинутыми, исходник после ANGLE (`WEBGL_debug_shaders`), правка на лету.
  `shaderlog.test.ts` сверяет строки ошибок и итог линковки каждого примера с Chrome.
- Сверено в Chrome (ANGLE/Metal, macOS): тексты логов (`ERROR: 0:5: 'foo' : undeclared identifier`, `#version` даёт
  слово-перевод строки и каскад из 5 ошибок, без `precision` — 4 ошибки, `Types of varying 'vColor' differ…`,
  `FRAGMENT varying vNormal does not match any VERTEX varying`, `Fragment shader is not compiled.`, `The program must
  contain objects to form both a vertex and fragment shader.`); неиспользуемые → −1 / `null`; `uniform1f(null)` без
  ошибки; `uLights[0]` с `size`; `bindAttribLocation` действует только после повторной линковки; `DELETE_STATUS` после
  `deleteShader` прикреплённого; `WEBGL_debug_shaders` и `KHR_parallel_shader_compile` есть в Chrome (и в панели
  приложения). Three.js r187 по исходнику `WebGLProgram.js`: проверка лениво в `onFirstUse`, только при
  `LINK_STATUS = false` читаются логи, `deleteShader` после, `detachShader` закомментирован (iOS 9/10),
  `bindAttribLocation(program, 0, 'position')`, `isReady` через `COMPLETION_STATUS_KHR`, `checkShaderErrors: true`.
- В браузере: визуализация мышью (вкладки, «✎ Править» с перекомпиляцией на лету, список ошибок под редактором),
  375 px без переполнения. Песочницы в панели: треугольник `firstProgram`, пометки с логом у `compileShader` и
  `linkProgram` в `brokenShaders` (счётчик «не скомпилировано: 2»), `parallelPlay` — 30 программ отданы за ~29 мс,
  готовы к 6-му кадру.
- Не сверено: что Firefox проверяет GLSL тем же транслятором ANGLE на всех системах; поддержка
  `KHR_parallel_shader_compile` в Firefox и Safari (в тексте — «проверяй `getExtension`»); формат сообщения о
  несовпадении типов uniform между шейдерами (в таблице — без точного текста).

### 03 buffers-attributes — ✅ (Opus, 2026-11-18)
Урок ~5 500 слов, 85 мин. Сделано по плану; отличия: добавлены задача `createVertexBuffer` (обычный массив в
`bufferData` → буфер 0 байт) и 🔧 `createVao` в стиле `InterleavedBuffer` Three.js (stride/offset в числах → байты);
`vertexAttrib4f` — в тексте и в 🔧 (постоянный атрибут не в VAO), отдельной задачи нет. 7 задач (`createVertexBuffer`,
`firstBufferTriangle`, `colorTriangle`, `interleavedTriangle`, 🐞 `strideBug`, `byteColors`, 🔧 `createVao`), 3 квиза,
4 песочницы (`bytesPlay`, `bufferTrianglePlay`, `vaoPlay` с `bufferSubData` в кадре, `attribErrorsPlay` с `errors: true`),
5 вопросов «На собеседовании». Пиксельные тесты цветного треугольника — с допуском ±3 (`expectColor`), значения выведены
в тексте на числах.
- `AttribLayoutViz` + модель `attriblayout.ts` (`src/components/viz/webgl/`): байты буфера (фон — что записано, полоски —
  какой атрибут какой вершины читает), редактор аргументов `vertexAttribPointer` у двух атрибутов, таблица «байты → vec4
  в шейдере», справа тот же буфер в настоящем WebGL2 страницы с `getError` (свежий VAO на каждую перерисовку). 5
  сценариев: только позиции + постоянный цвет, вперемешку, цвет в байтах normalized, 🐞 stride в элементах, 🐞 забыли
  stride. `attriblayout.test.ts`: 11 случаев сверены с Chrome — значения атрибутов через transform feedback (точно, в
  т. ч. normalized BYTE/SHORT, −128 → −1), ошибки `vertexAttribPointer` и `drawArrays` через `getError`.
- **Среда:** `HINTS` дополнены (`vertexAttribPointer` INVALID_OPERATION про байты/кратность, `drawArrays` про чтение за
  концом, `bindBuffer` ARRAY ↔ ELEMENT, `bufferData`, `getBufferSubData`, `vertexAttribIPointer`, `bindVertexArray`).
- Сверено в Chrome: stride 5 / offset 2 у FLOAT → INVALID_OPERATION, stride 256 / size 5 / отрицательные → INVALID_VALUE;
  null-буфер при offset 0 — без ошибки, при offset 8 — INVALID_OPERATION; `bufferData` с обычным массивом — 0 байт без
  ошибки (`[5]` → 5 байт); `drawArrays` за концом буфера → INVALID_OPERATION; `ARRAY_BUFFER` не в VAO,
  `ELEMENT_ARRAY_BUFFER` в VAO, `CURRENT_VERTEX_ATTRIB` общий для всех VAO; повторная привязка буфера к ELEMENT →
  INVALID_OPERATION; `MAX_VERTEX_ATTRIBS` = 16; float32 0.5 → `00 00 00 3f`. **Находка:** неудачный
  `vertexAttribPointer` не меняет настоящее состояние (рисуется прошлая настройка), но `getVertexAttrib` в Chrome 156
  отвечает отвергнутыми значениями — в уроке Callout «mistake». Three.js r187 по исходникам: `WebGLBindingStates` (VAO на
  geometry.id × InstancedMesh × program.id × wireframe, `stride * bytesPerElement`, `vertexAttribIPointer` для INT,
  `defaultAttributeValues` через `vertexAttrib*fv`), `WebGLAttributes` (`bufferData` с `usage`, `bufferSubData` по
  `updateRanges` со склейкой).
- В браузере: визуализация мышью (сценарий «stride в элементах» → ввод 20/20/8 в поля → NO_ERROR, треугольник с
  интерполяцией), узкий экран без переполнения; длинные строки в блоках кода без языка разбиты (иначе вылезали за страницу).
- Не сверено: что WebGPU требует `arrayStride` кратный 4 и формат `unorm8x4` (по памяти, в тексте без лимитов); что
  Three.js отказался от WebGL 1 в r163; что при несовпадении `in ivec4` и `vertexAttribPointer` draw call даёт ошибку
  (WebGL 2) — в Callout «work»; «provoking vertex» — последняя вершина в WebGL 2.

### 04 indices-primitives — ✅ (Opus проверил 2026-11-24; 2026-11-18, по очереди Sonnet; пишет и проверяет урок сам)
Урок ~5 600 слов с кодом, 80 мин. Сделано по плану; отличия: 🐞 сделаны два — `pointSizeBug` (нет `gl_PointSize`,
ошибок нет) и `cullBug` (домик без крыши, обход по часовой); 🔧 — `createGeometry` + `drawGeometry` (продолжение
`createVao` из 03: отдельный буфер на атрибут, тип из массива, индексы в VAO, делитель, четыре вида рисования — как
`BufferGeometry` + `renderBufferDirect`). 6 задач (`indexedQuad`, 🐞 `pointSizeBug`, 🐞 `cullBug`, `createGrid`,
`thousandQuads`, 🔧 `createGeometry`), 3 квиза (`indexBytesQuiz`, `modeCountQuiz`, `divisorQuiz`), 5 песочниц
(`indexPlay`, `modesPlay` — 7 режимов в 7 клетках через `viewport`, `cullPlay` — смена настроек отсечения по времени,
`instancingPlay` — 5000 квадратов одним вызовом, `indexErrorsPlay` с `errors: true`), 4 вопроса «На собеседовании».
Перезапуск примитива — `Callout type="work"`. Мутации задач: 10 ручных мутантов в Chrome, все пойманы (тест
`normalized` усилен: цвет 153, а не 255).
- **Среда:** `HINTS` дополнены — `drawElements` (INVALID_OPERATION подробно: нет буфера в VAO, offset не кратен типу,
  count за концом, индекс за пределами, тип не тот; INVALID_ENUM; INVALID_VALUE), `drawArraysInstanced` /
  `drawElementsInstanced`, `vertexAttribDivisor`, `cullFace`, `frontFace`, `lineWidth`.
- Сверено в Chrome (опытами `chromeWebglTests`): `drawElements` без буфера индексов, offset 1 и 3 у `UNSIGNED_SHORT`,
  индекс 9 при 4 вершинах, count за концом, `Uint16Array` как `UNSIGNED_INT` → INVALID_OPERATION; `FLOAT` и неизвестный
  режим → INVALID_ENUM; count −3 → INVALID_VALUE; offset 6 рисует второй треугольник; `ALIASED_POINT_SIZE_RANGE` =
  [1, 511], `ALIASED_LINE_WIDTH_RANGE` = [1, 1], `lineWidth(5)` без ошибки (LINE_WIDTH отвечает 5), `lineWidth(0)` →
  INVALID_VALUE; точка `gl_PointSize = 10` в центре 64×64 — пиксели 27…36; без `gl_PointSize` — ничего и без ошибки;
  CULL_FACE выключен, BACK + CCW по умолчанию, CW-треугольник отсечён, `frontFace(CW)` возвращает его; полоса-квадрат
  переживает отсечение целиком; `TRIANGLE_FAN` рисует; перезапуск 65535 в полосе делит её; `cullFace(TRIANGLES)`,
  `frontFace(BACK)` → INVALID_ENUM; `vertexAttribDivisor(16 или −1)` → INVALID_VALUE; `drawArraysInstanced` с −1 →
  INVALID_VALUE, с 0 — без ошибки; все атрибуты с делителем 1 — без ошибки, экземпляров больше данных →
  INVALID_OPERATION; делитель в VAO (в своём 1, в VAO по умолчанию 0); `MAX_ELEMENT_INDEX` = 4294967294;
  `OES_element_index_uint` в WebGL 2 не отдаётся; лишние вершины в `LINES`/`TRIANGLES` отбрасываются без ошибки.
- Three.js r187 по исходникам: `WebGLState.setMaterial` (`DoubleSide` → disable CULL_FACE, `BackSide` → `frontFace(CW)`,
  переворот при `frontFaceCW`), `renderBufferDirect` (`matrixWorld.determinantAffine() < 0`), `PlaneGeometry` (строки
  сверху вниз, `a, b, d` и `b, c, d`), `WebGLBindingStates` (`locationSize` номеров с `vertexAttribDivisor(…,
  meshPerAttribute)`), `BufferGeometry.setIndex` + `arrayNeedsUint32` (≥ 65535 → Uint32).
- Не сверено (по памяти): цена draw call «единицы микросекунд»; что ANGLE на Metal перестраивает `TRIANGLE_FAN` в
  индексы; размер кэша вершин «десятки»; `PointsMaterial.sizeAttenuation`; `BatchedMesh` через `WEBGL_multi_draw`;
  WebGPU — нет 8-битных индексов, вееров, `LINE_LOOP`, точки размером 1, `stepMode: 'instance'` без делителя > 1;
  что другие браузеры могут не давать ошибку на индекс за пределами (спецификация разрешает robust access).
- Запрос визуализации — в «Запросах от Sonnet» (`PrimitiveAssemblyViz`, не блокирует). Браузер не открывался (новых
  визуализаций нет); песочницы проверены тестом `content/webgl.test.ts` в Chrome.
- **Opus, 2026-11-19: `PrimitiveAssemblyViz` готова** (`src/components/viz/webgl/PrimitiveAssemblyViz.tsx` + модель
  `primassembly.ts`), вставлена в «Режимы рисования» после таблицы с абзацем «Что попробовать» (ASCII-схема и
  `modesPlay` остались). Вершины тянутся мышью (3–8), 7 режимов, строка индексов Uint16 с кнопками «по порядку / с
  разрывом 65535 / задом наперёд», `CULL_FACE` / `cullFace` / `frontFace`; треугольники со стрелками обхода и знаком s,
  отсечённые пунктиром, у нечётных в полосе «переставлены», поток фишками (разрыв ✂, лишние зачёркнуты), таблица
  фигур; справа настоящий WebGL2 (`gl_FrontFacing`: лицевые синие, задние оранжевые) и его `getError`. Сверка модели
  `primassembly.test.ts`: 7 правил на числах + 19 случаев в Chrome (свой framebuffer, смешивание ONE+ONE, счётчики
  лицевых/задних/линий в пробах); три мутанта модели (без перестановки, разрыв не делит, петля из 2 вершин) пойманы.
  Сверено в Chrome: разрыв 65535 в `TRIANGLES` обрывает незаконченную тройку, `LINE_LOOP` из двух вершин — два
  отрезка, `FRONT_AND_BACK` не трогает отрезки. Мышью: перетаскивание, отсечение, разрыв, индекс за пределами.
- **«Не сверено» — разобрано (Opus, 2026-11-19):** ✅ цена draw call — замер в Chrome на M4 Pro (VAO + uniform + draw
  ≈ 0,6 мкс, JS 0,1–0,3 мкс; three r187: 10 000 мешей → 9 025 вызовов, кадр 6–7 мс, JS 4 мс; `InstancedMesh` — 0,1 мс
  JS, < 1 мс кадр), абзац в уроке переписан по замеру (было «единицы микросекунд»); ✅ ANGLE на Metal строит индексы
  для веера (`AllocateTriangleFanBufferFromPool` в `ContextMtl.mm`), замыкающий отрезок `LINE_LOOP` — отдельно
  (дописано); ✅ `sizeAttenuation` — `gl_PointSize *= scale / −z`, `scale` = половина высоты (`points.glsl.js`,
  `WebGLMaterials`), текст уточнён; ✅ `BatchedMesh` → `multiDrawArraysWEBGL`, без расширения — цикл вызовов с
  `_gl_DrawID` (⚒ снят); ✅ WebGPU опытом в Chrome: `triangle-fan`, `line-loop`, индексы `uint8` — недопустимые значения,
  по спецификации точка — один пиксель, `stepMode` только `vertex` / `instance`. Осталось по памяти: размер кэша
  вершин «десятки» (зависит от видеокарты), robust access в других браузерах.

### 05 uniforms-loop — ✅ (Opus проверил 2026-11-24; 2026-11-19, по очереди Sonnet; пишет и проверяет урок сам)
Урок ~4 700 слов, 80 мин. Сделано по плану; отличия: добавлены раздел «Как это делает Three.js: WebGLUniforms» и «Как это
устроено в WebGPU» (кратко); `ResizeObserver` — кодом без запуска (в воркере песочницы его нет), `device-pixel-content-box` —
в ⚒. 6 задач: `animatedColor` (J), 🐞 `uniformOrderBug` (две программы, uniform «заранее»), `orbit` (M), `createClock` (M, `demo`),
🐞 `resizeBug` (M: viewport + uniform отношения сторон), 🔧 `uniformSetters` + `setUniforms` (S, `demo`, кэш как в Three.js);
3 квиза (`uniformCallQuiz`, `std140Quiz`, `relinkQuiz`), 5 песочниц (`uniformsPlay`, `uniformErrorsPlay` с `errors: true`, `loopPlay` —
«шаг на кадр против шага на секунду» с имитацией тяжёлого кадра, `uboPlay` — один блок на две программы), 4 вопроса «На
собеседовании», ⚒ UBO. Мутации: 29 ручных мутантов в Chrome, выживший (радиус 0.5 у `orbit`) убит добавленным тестом.
- **Среда:** в `src/engine/webgl.ts` дополнены `HINTS` (по просьбе NEXT.md, правка только подсказок): `uniform1fv…4fv`, `uniform2i`,
  `uniform1iv`, `uniform1i:INVALID_VALUE` (сэмплер), `uniformMatrix3fv`, `uniformBlockBinding`, `bindBufferBase`; `uniform1f` и
  `drawArrays` расширены (нет `useProgram`; блок не привязан / буфер меньше блока).
- Сверено в Chrome (опытами `chromeWebglTests`): `uniform*` без `useProgram` → INVALID_OPERATION; `uniform1f` для vec2 / int /
  sampler, `uniform1i` для float / vec2, `uniformMatrix3fv` для mat4, location другой программы → INVALID_OPERATION; для `bool`
  работают и `uniform1i`, и `uniform1f`; `uniform2fv` с 3 числами → INVALID_VALUE, с 4 числами для одного vec2 → INVALID_OPERATION;
  `uniform4fv` для `vec4[3]`: 12 чисел — все три, 8 — первые два, 16 — лишний отброшен без ошибки, 5 → INVALID_VALUE;
  `getUniformLocation` для `uLights` и `uLights[0]` — не `null`, для `uLights[3]` — `null`; `getActiveUniform` отдаёт `uLights[0]`,
  size 3, `FLOAT_VEC4`, порядок записей не совпадает с порядком в коде; начальные значения — нули (mat4 — нулевая, bool — false);
  значения живут при смене программы; `linkProgram` обнуляет значение, старый location → INVALID_OPERATION; `getUniformLocation`
  каждый раз возвращает новый объект; `uniformMatrix4fv` с `transpose = true` в WebGL 2 — без ошибки, 15 чисел → INVALID_VALUE, 32
  числа для не-массива → INVALID_OPERATION; `uniform1i` у сэмплера = 99 → INVALID_VALUE; запись в `null` и `uniform1f(null)`
  — без ошибки; `uniform1fv` с `srcOffset`/`srcLength` (WebGL 2) работает; лимиты Chrome (M-серия): 1024 / 1024 вектора,
  `MAX_UNIFORM_BLOCK_SIZE` 16384, 32 гнезда, 32 текстурных юнита, `UNIFORM_BUFFER_OFFSET_ALIGNMENT` 16; std140-блок
  `{ vec3 a; float b; vec3 c; mat4 m; float arr[2]; vec2 d; }` → смещения 0, 12, 16, 32, 96, 128, шаг массива 16, размер 136;
  блок без имени экземпляра — поля по простым именам; `uniformBlockBinding` с номером 99 → INVALID_VALUE; draw без привязки
  буфера или с буфером в 16 байт при блоке 136 → INVALID_OPERATION.
- Three.js r187 по исходникам: `WebGLUniforms` (интроспекция `getActiveUniform`, `parseUniform`, `getSingularSetter`, кэш
  `cache[0] === v` и `arraysEqual`), `WebGLUniformsGroups` (буфер раз в кадр), `WebGLState.updateUBOMapping` / `uniformBlockBinding`,
  `setSize` (`Math.floor(width * pixelRatio)`, `setViewport`), `WebGLAnimation`; `THREE.Clock` в r187 устарел — вместо него `Timer`;
  R3F зависит от `react-use-measure`.
- **Визуализация `UniformStateViz` (Opus, 2026-11-25)** — после раздела «Куда записывается значение»: две программы A и B с
  одним шейдером (`uTime`, `uColor`) и своими таблицами значений, строка «Контекст: CURRENT_PROGRAM», кнопки-вызовы
  (`useProgram` A / B / null, `linkProgram(progA)`, заново `getUniformLocation`, запись в A и в B, `uniform1f` для `vec3`,
  `uniform1f(null)`), три готовых примера (правильный порядок, запись «заранее», повторная линковка), журнал: ошибка —
  красная `INVALID_OPERATION`, `null` — серая «молча пропущено»; у карточки — номер линковки и «адреса устарели». Под
  таблицами те же вызовы выполняет настоящий WebGL2 страницы (A слева, B справа: цвет `uColor`, столбик `uTime / 3`).
  Модель `uniformstate.ts`, сверка `uniformstate.test.ts` в Chrome — ошибка, значения обеих программ и `CURRENT_PROGRAM`
  после каждого вызова (три примера + все кнопки в разных состояниях); две мутации модели тест ловит. Проверено мышью.
- **«Не сверено» — разобрано (Opus, 2026-11-25, опытом в Chrome):** ✅ все колбэки `requestAnimationFrame` одного кадра
  получают один `t`; ✅ `ResizeObserver` с `box: 'device-pixel-content-box'` отдаёт `devicePixelContentBoxSize` в
  пикселях устройства (101 CSS px при dpr 2 → 202); ✅ `matchMedia('(resolution: 2dppx)')` срабатывает; ✅ R3F 9 берёт
  размер из `react-use-measure` 2.1, а тот — из `ResizeObserver`. Осталось по памяти: rAF в фоновой вкладке, поддержка
  `device-pixel-content-box` в Safari, минимумы спецификации 256 / 224 (Chrome даёт 1024 / 1024), правила WGSL.

### 06 textures ✅ — Текстуры
`createTexture`, `activeTexture`/`bindTexture`, юниты и `sampler2D`; `texImage2D` из массива и из картинки
(`ImageBitmap`), `pixelStorei` (`UNPACK_FLIP_Y_WEBGL`, `UNPACK_ALIGNMENT` на RGB-строках), параметры фильтра и
`wrap`, `generateMipmap`, `texStorage2D`, форматы (`RGBA8`, `R8`, `RGBA16F`); сэмплеры ⚒. Задачи: шахматка 2×2 из
байтов, 🐞 выравнивание строк 3-байтовой текстуры, две текстуры в двух юнитах, атлас.

### 07 matrices-camera `[Opus]` ✅ — Матрицы и камера своими руками
`mat4` в столбцовом порядке (column-major) и почему `transpose` = false; модель, вид (`lookAt`), проекция
(`perspective`, `ortho`) — вывод формул на числах; путь вершины до clip space и деления на `w`; буфер глубины,
`DEPTH_TEST`, `depthFunc`, `clear(DEPTH_BUFFER_BIT)`; вращающийся куб. Визуализация `MvpViz` (одна вершина через
три матрицы, числа на каждом шаге; можно опереться на `SpacesViz` 37/05). Задачи: `perspective`, `lookAt`,
`multiply`, куб с глубиной, 🐞 забытая очистка глубины, 🐞 строки вместо столбцов.

### 08 depth-blending ✅ — Глубина, смешивание, трафарет
Тест глубины подробно (z-fighting, точность, `polygonOffset`); `BLEND`, `blendFunc`/`blendFuncSeparate`,
`blendEquation`, premultiplied alpha и атрибут контекста `premultipliedAlpha`; порядок прозрачных (сортировка);
трафарет (`STENCIL_TEST`, `stencilFunc`/`stencilOp`) — обводка и маска. Задачи: смешивание на числах, 🐞 прозрачные
до непрозрачных, маска трафаретом.

### 09 framebuffers `[Opus]` ✅ — Framebuffer: рисование в текстуру
FBO, `framebufferTexture2D`, renderbuffer глубины, `checkFramebufferStatus`, `viewport` под размер цели;
постобработка вторым проходом (полноэкранный треугольник из 42); ping-pong ⚒; MSAA: `renderbufferStorageMultisample`
+ `blitFramebuffer`; `readPixels` и его цена. Визуализация `FramebufferViz` (какой framebuffer привязан, куда пишет
draw, откуда читает текстура; петля обратной связи как ошибка). Задачи: рендер в текстуру и показ, 🐞 текстура
одновременно цель и вход (feedback loop), инверсия цветов вторым проходом, 🔧 `createRenderTarget`.

### 10 lighting ✅ — Нормали и свет вручную
Атрибут нормали, матрица нормалей (обратная транспонированная) и почему не просто модельная; Ламберт и Блинн-Фонг
в вершинном и во фрагментном шейдере (отличие на крупной сетке); несколько источников uniform-массивом. Опора на 42
и 40/03 без повторов. Задачи: нормали куба, освещённая сфера, 🐞 нормали без нормализации после интерполяции.

### 11 performance-debug ✅ — Производительность и отладка
Цена draw call и смены состояния (CPU-сторона, валидация, GPU-процесс); кэш состояния (как `WebGLState` Three.js);
сортировка по программе/текстуре; `bufferSubData` против `bufferData`, orphaning; синхронные точки (`getError`,
`readPixels`, `getParameter`); `WEBGL_debug_renderer_info`; Spector.js ⚒; потеря контекста и восстановление ⚒.
Задачи: 🔧 кэш `useProgram`/`bindTexture`, подсчёт draw call до и после батчинга, 🐞 `getError` в каждом кадре.

### 12 mini-three-core `[Opus]` ✅ — 🔧 mini-three: ядро
Архитектура: `Geometry` (атрибуты → буферы + VAO, ленивое создание), `Material` (шейдеры → программа, кэш программ по
ключу), `Mesh`, `Object3D` с матрицами (из 40/01), `Camera`, `Renderer.render(scene, camera)`: обход графа, сбор
списка, сортировка, установка uniforms. Сравнение со схемой `WebGLRenderer` Three.js. Визуализация `MiniThreeViz`
(вызов `render` → журнал вызовов gl, сгруппированный по объектам). Задачи — по одному классу на задачу, в конце
вращающаяся сцена из нескольких мешей.

### 13 mini-three-features ✅ — mini-three: материалы, текстуры, ресайз, dispose
Материалы с параметрами (цвет, карта), текстуры в рендерере, прозрачные объекты (второй список), `setSize` с DPR,
`dispose` и утечки GPU-памяти (что удалить: буферы, VAO, программы, текстуры); что Three.js делает поверх (световые
uniforms, тени, шейдерные чанки) — куда расти. Задачи: 🐞 утечка буферов при пересоздании геометрии, прозрачность,
`dispose`.

### 14 webgl-webgpu ⚒ ✅ — От WebGL к WebGPU
Что WebGPU меняет (пайплайны заранее, bind groups, командные буферы, нет глобального состояния), тот же треугольник на
WebGPU рядом с WebGL, WGSL против GLSL; когда что выбирать в 2026 году; Three.js `WebGPURenderer` и TSL (связь с 42/20).
Задачи — на чистых функциях (раскладка bind group, размеры буферов с выравниванием 16 байт). Живого WebGPU в тестах
нет (проверить в браузере, есть ли `navigator.gpu` в панели и в Chrome без окна).

## Статус

**Проверка модуля Opus (2026-11-24):** уроки Sonnet 04–06, 08, 10, 11, 13, 14 — тесты модуля 380/380 в Chrome, числа
08 (смешивание, точность глубины) пересчитаны. В Chrome 157 сверено то, что Sonnet оставил несверенным в 14: холст
`getContext('webgpu')` + `configure` даёт (255, 128, 0, 255); `uncapturederror` приходит (асинхронно, `GPUValidationError`
для `createBuffer` с `usage: 0`). Раздел урока 14 «Что мы не проверяли» заменён заметкой «Где цифры могут отличаться»;
оговорки «по памяти / не запускали» в текстах 05, 08, 10, 11 убраны (минимумы 256/224, поля WebGPU `blend`/`depthStencil`/
`alphaMode`, шаг `vec3` в массиве 16 байт, Spector.js — факты верны). Пункты «Не сверено» в статусах ниже, кроме урока 14, —
мелкие и в тексте сформулированы осторожно; визуализации 05, 06, 08, 13, 14 — в очереди Opus.

### 01 context-state — ✅ (Opus, 2026-11-18)
Урок ~5 000 слов, 80 мин. Сделано по плану; отличия: задачи `readPixel` + `readPixelTop` (вместо отдельной про ось y),
`glCheck` (флаги → исключение); 4 песочницы (`firstContext`, `scissorPlay`, `bouncePlay`, `errorsPlay` с флагом
`errors: true` — тест контента ждёт ошибок), 8 задач, 3 квиза, 5 вопросов «На собеседовании».
- `GlStateViz` + модель `glstate.ts` (`src/components/viz/webgl/`): 4 сценария (установщик и действие, ножницы, viewport
  ≠ ножницы, забытые ножницы между кадрами); `glstate.test.ts` сверяет каждый пиксель и состояние с WebGL2 в Chrome.
  Найдено при сверке: цвет очистки хранится во float32 — `0.9 → 229`, а не 230 (в модели `Math.fround`, в уроке — абзац).
- Сверено в Chrome: атрибуты по умолчанию (`getContextAttributes`, есть `xrCompatible`), начальные `SCISSOR_BOX` и
  `VIEWPORT` = весь холст, `COLOR_CLEAR_VALUE` = (0,0,0,0); viewport не влияет на `clear`; OffscreenCanvas в воркере
  без `preserveDrawingBuffer` не оставляет след (`00000100`), с ним — оставляет (`11111100`).
- В браузере: визуализация мышью (сценарии «Ножницы», «Забытые ножницы»), задача `clearScreen` решена вводом в редактор
  (воркер приложения), журнал `errorsPlay` с тремя ошибками и подсказками, 375 px без переполнения.
- Не сверено (по памяти, факты общеизвестные): годы версий (WebGL 1 — 2011, WebGL 2 в Chrome/Firefox — 2017, Safari 15 —
  2021, WebGPU в Chrome 113 — 2023, Safari и Firefox — 2025); что ANGLE на macOS в Chrome работает через Metal; текст
  предупреждения Chrome «too many errors»; лимит ~16 контекстов.

### 02 shaders-program — ✅ (Opus, 2026-11-18)
Урок ~4 500 слов, 80 мин. Сделано по плану; отличия: 🐞 «опечатка в имени» — у uniform (`uColour` → `null`, запись молча
пропускается: тише, чем атрибут), неиспользуемый атрибут — квиз `unusedAttribQuiz`; добавлены первый треугольник без
буферов (`gl_VertexID`, задача `vertexIdTriangle`) и 🐞 `bindLocations` (`bindAttribLocation` после линковки). 7 задач
(`compileShaderEx`, `createProgramEx`, `vertexIdTriangle`, 🐞 `uniformTypo`, `programInfoEx`, 🐞 `bindLocations`,
🔧 `explainShaderLog`), 3 квиза, 4 песочницы (`firstProgram`, `brokenShaders` с `errors: true`, `introspectPlay`,
⚒ `parallelPlay`), 5 вопросов «На собеседовании». Во всех шейдерах `precision highp float` (как советует 42/02).
- **Среда:** журнал сам спрашивает `COMPILE_STATUS` / `LINK_STATUS` после `compileShader` / `linkProgram` и пишет лог
  драйвера в `call.log` (показ — `LogNote` в `WebglCanvas`, счётчик «не скомпилировано»); глобал тестов `glLogs()`,
  `glErrors()` — только настоящие ошибки WebGL. Если ученик включил `KHR_parallel_shader_compile`, журнал статус не
  спрашивает (иначе компиляция стала бы синхронной). Тест песочниц: `errors: true` → есть ошибки **или** логи.
  `HINTS` дополнены ошибками шейдеров и программ (`createShader`, `attachShader`, `getAttribLocation` до линковки,
  `bindAttribLocation` с `gl_`…).
- `ShaderCompileViz` + модель `shaderlog.ts` (`src/components/viz/webgl/`): настоящий WebGL2 страницы компилирует 7
  примеров (опечатка, int → float, пустая строка до `#version`, нет `precision`, две ошибки линковки), лог под строкой,
  этапы, таблицы активных атрибутов/uniform с выкинутыми, исходник после ANGLE (`WEBGL_debug_shaders`), правка на лету.
  `shaderlog.test.ts` сверяет строки ошибок и итог линковки каждого примера с Chrome.
- Сверено в Chrome (ANGLE/Metal, macOS): тексты логов (`ERROR: 0:5: 'foo' : undeclared identifier`, `#version` даёт
  слово-перевод строки и каскад из 5 ошибок, без `precision` — 4 ошибки, `Types of varying 'vColor' differ…`,
  `FRAGMENT varying vNormal does not match any VERTEX varying`, `Fragment shader is not compiled.`, `The program must
  contain objects to form both a vertex and fragment shader.`); неиспользуемые → −1 / `null`; `uniform1f(null)` без
  ошибки; `uLights[0]` с `size`; `bindAttribLocation` действует только после повторной линковки; `DELETE_STATUS` после
  `deleteShader` прикреплённого; `WEBGL_debug_shaders` и `KHR_parallel_shader_compile` есть в Chrome (и в панели
  приложения). Three.js r187 по исходнику `WebGLProgram.js`: проверка лениво в `onFirstUse`, только при
  `LINK_STATUS = false` читаются логи, `deleteShader` после, `detachShader` закомментирован (iOS 9/10),
  `bindAttribLocation(program, 0, 'position')`, `isReady` через `COMPLETION_STATUS_KHR`, `checkShaderErrors: true`.
- В браузере: визуализация мышью (вкладки, «✎ Править» с перекомпиляцией на лету, список ошибок под редактором),
  375 px без переполнения. Песочницы в панели: треугольник `firstProgram`, пометки с логом у `compileShader` и
  `linkProgram` в `brokenShaders` (счётчик «не скомпилировано: 2»), `parallelPlay` — 30 программ отданы за ~29 мс,
  готовы к 6-му кадру.
- Не сверено: что Firefox проверяет GLSL тем же транслятором ANGLE на всех системах; поддержка
  `KHR_parallel_shader_compile` в Firefox и Safari (в тексте — «проверяй `getExtension`»); формат сообщения о
  несовпадении типов uniform между шейдерами (в таблице — без точного текста).

### 03 buffers-attributes — ✅ (Opus, 2026-11-18)
Урок ~5 500 слов, 85 мин. Сделано по плану; отличия: добавлены задача `createVertexBuffer` (обычный массив в
`bufferData` → буфер 0 байт) и 🔧 `createVao` в стиле `InterleavedBuffer` Three.js (stride/offset в числах → байты);
`vertexAttrib4f` — в тексте и в 🔧 (постоянный атрибут не в VAO), отдельной задачи нет. 7 задач (`createVertexBuffer`,
`firstBufferTriangle`, `colorTriangle`, `interleavedTriangle`, 🐞 `strideBug`, `byteColors`, 🔧 `createVao`), 3 квиза,
4 песочницы (`bytesPlay`, `bufferTrianglePlay`, `vaoPlay` с `bufferSubData` в кадре, `attribErrorsPlay` с `errors: true`),
5 вопросов «На собеседовании». Пиксельные тесты цветного треугольника — с допуском ±3 (`expectColor`), значения выведены
в тексте на числах.
- `AttribLayoutViz` + модель `attriblayout.ts` (`src/components/viz/webgl/`): байты буфера (фон — что записано, полоски —
  какой атрибут какой вершины читает), редактор аргументов `vertexAttribPointer` у двух атрибутов, таблица «байты → vec4
  в шейдере», справа тот же буфер в настоящем WebGL2 страницы с `getError` (свежий VAO на каждую перерисовку). 5
  сценариев: только позиции + постоянный цвет, вперемешку, цвет в байтах normalized, 🐞 stride в элементах, 🐞 забыли
  stride. `attriblayout.test.ts`: 11 случаев сверены с Chrome — значения атрибутов через transform feedback (точно, в
  т. ч. normalized BYTE/SHORT, −128 → −1), ошибки `vertexAttribPointer` и `drawArrays` через `getError`.
- **Среда:** `HINTS` дополнены (`vertexAttribPointer` INVALID_OPERATION про байты/кратность, `drawArrays` про чтение за
  концом, `bindBuffer` ARRAY ↔ ELEMENT, `bufferData`, `getBufferSubData`, `vertexAttribIPointer`, `bindVertexArray`).
- Сверено в Chrome: stride 5 / offset 2 у FLOAT → INVALID_OPERATION, stride 256 / size 5 / отрицательные → INVALID_VALUE;
  null-буфер при offset 0 — без ошибки, при offset 8 — INVALID_OPERATION; `bufferData` с обычным массивом — 0 байт без
  ошибки (`[5]` → 5 байт); `drawArrays` за концом буфера → INVALID_OPERATION; `ARRAY_BUFFER` не в VAO,
  `ELEMENT_ARRAY_BUFFER` в VAO, `CURRENT_VERTEX_ATTRIB` общий для всех VAO; повторная привязка буфера к ELEMENT →
  INVALID_OPERATION; `MAX_VERTEX_ATTRIBS` = 16; float32 0.5 → `00 00 00 3f`. **Находка:** неудачный
  `vertexAttribPointer` не меняет настоящее состояние (рисуется прошлая настройка), но `getVertexAttrib` в Chrome 156
  отвечает отвергнутыми значениями — в уроке Callout «mistake». Three.js r187 по исходникам: `WebGLBindingStates` (VAO на
  geometry.id × InstancedMesh × program.id × wireframe, `stride * bytesPerElement`, `vertexAttribIPointer` для INT,
  `defaultAttributeValues` через `vertexAttrib*fv`), `WebGLAttributes` (`bufferData` с `usage`, `bufferSubData` по
  `updateRanges` со склейкой).
- В браузере: визуализация мышью (сценарий «stride в элементах» → ввод 20/20/8 в поля → NO_ERROR, треугольник с
  интерполяцией), узкий экран без переполнения; длинные строки в блоках кода без языка разбиты (иначе вылезали за страницу).
- Не сверено: что WebGPU требует `arrayStride` кратный 4 и формат `unorm8x4` (по памяти, в тексте без лимитов); что
  Three.js отказался от WebGL 1 в r163; что при несовпадении `in ivec4` и `vertexAttribPointer` draw call даёт ошибку
  (WebGL 2) — в Callout «work»; «provoking vertex» — последняя вершина в WebGL 2.

### 04 indices-primitives — ✅ (Opus проверил 2026-11-24; 2026-11-18, по очереди Sonnet; пишет и проверяет урок сам)
Урок ~5 600 слов с кодом, 80 мин. Сделано по плану; отличия: 🐞 сделаны два — `pointSizeBug` (нет `gl_PointSize`,
ошибок нет) и `cullBug` (домик без крыши, обход по часовой); 🔧 — `createGeometry` + `drawGeometry` (продолжение
`createVao` из 03: отдельный буфер на атрибут, тип из массива, индексы в VAO, делитель, четыре вида рисования — как
`BufferGeometry` + `renderBufferDirect`). 6 задач (`indexedQuad`, 🐞 `pointSizeBug`, 🐞 `cullBug`, `createGrid`,
`thousandQuads`, 🔧 `createGeometry`), 3 квиза (`indexBytesQuiz`, `modeCountQuiz`, `divisorQuiz`), 5 песочниц
(`indexPlay`, `modesPlay` — 7 режимов в 7 клетках через `viewport`, `cullPlay` — смена настроек отсечения по времени,
`instancingPlay` — 5000 квадратов одним вызовом, `indexErrorsPlay` с `errors: true`), 4 вопроса «На собеседовании».
Перезапуск примитива — `Callout type="work"`. Мутации задач: 10 ручных мутантов в Chrome, все пойманы (тест
`normalized` усилен: цвет 153, а не 255).
- **Среда:** `HINTS` дополнены — `drawElements` (INVALID_OPERATION подробно: нет буфера в VAO, offset не кратен типу,
  count за концом, индекс за пределами, тип не тот; INVALID_ENUM; INVALID_VALUE), `drawArraysInstanced` /
  `drawElementsInstanced`, `vertexAttribDivisor`, `cullFace`, `frontFace`, `lineWidth`.
- Сверено в Chrome (опытами `chromeWebglTests`): `drawElements` без буфера индексов, offset 1 и 3 у `UNSIGNED_SHORT`,
  индекс 9 при 4 вершинах, count за концом, `Uint16Array` как `UNSIGNED_INT` → INVALID_OPERATION; `FLOAT` и неизвестный
  режим → INVALID_ENUM; count −3 → INVALID_VALUE; offset 6 рисует второй треугольник; `ALIASED_POINT_SIZE_RANGE` =
  [1, 511], `ALIASED_LINE_WIDTH_RANGE` = [1, 1], `lineWidth(5)` без ошибки (LINE_WIDTH отвечает 5), `lineWidth(0)` →
  INVALID_VALUE; точка `gl_PointSize = 10` в центре 64×64 — пиксели 27…36; без `gl_PointSize` — ничего и без ошибки;
  CULL_FACE выключен, BACK + CCW по умолчанию, CW-треугольник отсечён, `frontFace(CW)` возвращает его; полоса-квадрат
  переживает отсечение целиком; `TRIANGLE_FAN` рисует; перезапуск 65535 в полосе делит её; `cullFace(TRIANGLES)`,
  `frontFace(BACK)` → INVALID_ENUM; `vertexAttribDivisor(16 или −1)` → INVALID_VALUE; `drawArraysInstanced` с −1 →
  INVALID_VALUE, с 0 — без ошибки; все атрибуты с делителем 1 — без ошибки, экземпляров больше данных →
  INVALID_OPERATION; делитель в VAO (в своём 1, в VAO по умолчанию 0); `MAX_ELEMENT_INDEX` = 4294967294;
  `OES_element_index_uint` в WebGL 2 не отдаётся; лишние вершины в `LINES`/`TRIANGLES` отбрасываются без ошибки.
- Three.js r187 по исходникам: `WebGLState.setMaterial` (`DoubleSide` → disable CULL_FACE, `BackSide` → `frontFace(CW)`,
  переворот при `frontFaceCW`), `renderBufferDirect` (`matrixWorld.determinantAffine() < 0`), `PlaneGeometry` (строки
  сверху вниз, `a, b, d` и `b, c, d`), `WebGLBindingStates` (`locationSize` номеров с `vertexAttribDivisor(…,
  meshPerAttribute)`), `BufferGeometry.setIndex` + `arrayNeedsUint32` (≥ 65535 → Uint32).
- Не сверено (по памяти): цена draw call «единицы микросекунд»; что ANGLE на Metal перестраивает `TRIANGLE_FAN` в
  индексы; размер кэша вершин «десятки»; `PointsMaterial.sizeAttenuation`; `BatchedMesh` через `WEBGL_multi_draw`;
  WebGPU — нет 8-битных индексов, вееров, `LINE_LOOP`, точки размером 1, `stepMode: 'instance'` без делителя > 1;
  что другие браузеры могут не давать ошибку на индекс за пределами (спецификация разрешает robust access).
- Запрос визуализации — в «Запросах от Sonnet» (`PrimitiveAssemblyViz`, не блокирует). Браузер не открывался (новых
  визуализаций нет); песочницы проверены тестом `content/webgl.test.ts` в Chrome.
- **Opus, 2026-11-19: `PrimitiveAssemblyViz` готова** (`src/components/viz/webgl/PrimitiveAssemblyViz.tsx` + модель
  `primassembly.ts`), вставлена в «Режимы рисования» после таблицы с абзацем «Что попробовать» (ASCII-схема и
  `modesPlay` остались). Вершины тянутся мышью (3–8), 7 режимов, строка индексов Uint16 с кнопками «по порядку / с
  разрывом 65535 / задом наперёд», `CULL_FACE` / `cullFace` / `frontFace`; треугольники со стрелками обхода и знаком s,
  отсечённые пунктиром, у нечётных в полосе «переставлены», поток фишками (разрыв ✂, лишние зачёркнуты), таблица
  фигур; справа настоящий WebGL2 (`gl_FrontFacing`: лицевые синие, задние оранжевые) и его `getError`. Сверка модели
  `primassembly.test.ts`: 7 правил на числах + 19 случаев в Chrome (свой framebuffer, смешивание ONE+ONE, счётчики
  лицевых/задних/линий в пробах); три мутанта модели (без перестановки, разрыв не делит, петля из 2 вершин) пойманы.
  Сверено в Chrome: разрыв 65535 в `TRIANGLES` обрывает незаконченную тройку, `LINE_LOOP` из двух вершин — два
  отрезка, `FRONT_AND_BACK` не трогает отрезки. Мышью: перетаскивание, отсечение, разрыв, индекс за пределами.
- **«Не сверено» — разобрано (Opus, 2026-11-19):** ✅ цена draw call — замер в Chrome на M4 Pro (VAO + uniform + draw
  ≈ 0,6 мкс, JS 0,1–0,3 мкс; three r187: 10 000 мешей → 9 025 вызовов, кадр 6–7 мс, JS 4 мс; `InstancedMesh` — 0,1 мс
  JS, < 1 мс кадр), абзац в уроке переписан по замеру (было «единицы микросекунд»); ✅ ANGLE на Metal строит индексы
  для веера (`AllocateTriangleFanBufferFromPool` в `ContextMtl.mm`), замыкающий отрезок `LINE_LOOP` — отдельно
  (дописано); ✅ `sizeAttenuation` — `gl_PointSize *= scale / −z`, `scale` = половина высоты (`points.glsl.js`,
  `WebGLMaterials`), текст уточнён; ✅ `BatchedMesh` → `multiDrawArraysWEBGL`, без расширения — цикл вызовов с
  `_gl_DrawID` (⚒ снят); ✅ WebGPU опытом в Chrome: `triangle-fan`, `line-loop`, индексы `uint8` — недопустимые значения,
  по спецификации точка — один пиксель, `stepMode` только `vertex` / `instance`. Осталось по памяти: размер кэша
  вершин «десятки» (зависит от видеокарты), robust access в других браузерах.

### 05 uniforms-loop — ✅ (Opus проверил 2026-11-24; 2026-11-19, по очереди Sonnet; пишет и проверяет урок сам)
Урок ~4 700 слов, 80 мин. Сделано по плану; отличия: добавлены раздел «Как это делает Three.js: WebGLUniforms» и «Как это
устроено в WebGPU» (кратко); `ResizeObserver` — кодом без запуска (в воркере песочницы его нет), `device-pixel-content-box` —
в ⚒. 6 задач: `animatedColor` (J), 🐞 `uniformOrderBug` (две программы, uniform «заранее»), `orbit` (M), `createClock` (M, `demo`),
🐞 `resizeBug` (M: viewport + uniform отношения сторон), 🔧 `uniformSetters` + `setUniforms` (S, `demo`, кэш как в Three.js);
3 квиза (`uniformCallQuiz`, `std140Quiz`, `relinkQuiz`), 5 песочниц (`uniformsPlay`, `uniformErrorsPlay` с `errors: true`, `loopPlay` —
«шаг на кадр против шага на секунду» с имитацией тяжёлого кадра, `uboPlay` — один блок на две программы), 4 вопроса «На
собеседовании», ⚒ UBO. Мутации: 29 ручных мутантов в Chrome, выживший (радиус 0.5 у `orbit`) убит добавленным тестом.
- **Среда:** в `src/engine/webgl.ts` дополнены `HINTS` (по просьбе NEXT.md, правка только подсказок): `uniform1fv…4fv`, `uniform2i`,
  `uniform1iv`, `uniform1i:INVALID_VALUE` (сэмплер), `uniformMatrix3fv`, `uniformBlockBinding`, `bindBufferBase`; `uniform1f` и
  `drawArrays` расширены (нет `useProgram`; блок не привязан / буфер меньше блока).
- Сверено в Chrome (опытами `chromeWebglTests`): `uniform*` без `useProgram` → INVALID_OPERATION; `uniform1f` для vec2 / int /
  sampler, `uniform1i` для float / vec2, `uniformMatrix3fv` для mat4, location другой программы → INVALID_OPERATION; для `bool`
  работают и `uniform1i`, и `uniform1f`; `uniform2fv` с 3 числами → INVALID_VALUE, с 4 числами для одного vec2 → INVALID_OPERATION;
  `uniform4fv` для `vec4[3]`: 12 чисел — все три, 8 — первые два, 16 — лишний отброшен без ошибки, 5 → INVALID_VALUE;
  `getUniformLocation` для `uLights` и `uLights[0]` — не `null`, для `uLights[3]` — `null`; `getActiveUniform` отдаёт `uLights[0]`,
  size 3, `FLOAT_VEC4`, порядок записей не совпадает с порядком в коде; начальные значения — нули (mat4 — нулевая, bool — false);
  значения живут при смене программы; `linkProgram` обнуляет значение, старый location → INVALID_OPERATION; `getUniformLocation`
  каждый раз возвращает новый объект; `uniformMatrix4fv` с `transpose = true` в WebGL 2 — без ошибки, 15 чисел → INVALID_VALUE, 32
  числа для не-массива → INVALID_OPERATION; `uniform1i` у сэмплера = 99 → INVALID_VALUE; запись в `null` и `uniform1f(null)`
  — без ошибки; `uniform1fv` с `srcOffset`/`srcLength` (WebGL 2) работает; лимиты Chrome (M-серия): 1024 / 1024 вектора,
  `MAX_UNIFORM_BLOCK_SIZE` 16384, 32 гнезда, 32 текстурных юнита, `UNIFORM_BUFFER_OFFSET_ALIGNMENT` 16; std140-блок
  `{ vec3 a; float b; vec3 c; mat4 m; float arr[2]; vec2 d; }` → смещения 0, 12, 16, 32, 96, 128, шаг массива 16, размер 136;
  блок без имени экземпляра — поля по простым именам; `uniformBlockBinding` с номером 99 → INVALID_VALUE; draw без привязки
  буфера или с буфером в 16 байт при блоке 136 → INVALID_OPERATION.
- Three.js r187 по исходникам: `WebGLUniforms` (интроспекция `getActiveUniform`, `parseUniform`, `getSingularSetter`, кэш
  `cache[0] === v` и `arraysEqual`), `WebGLUniformsGroups` (буфер раз в кадр), `WebGLState.updateUBOMapping` / `uniformBlockBinding`,
  `setSize` (`Math.floor(width * pixelRatio)`, `setViewport`), `WebGLAnimation`; `THREE.Clock` в r187 устарел — вместо него `Timer`;
  R3F зависит от `react-use-measure`.
- Не сверено (по памяти): `requestAnimationFrame` не вызывается в фоновой вкладке и один `t` на все колбэки кадра; `ResizeObserver`
  с `box: 'device-pixel-content-box'` и `entry.devicePixelContentBoxSize`, поддержка браузеров; запасной путь через
  `matchMedia('(resolution: …dppx)')`; минимумы спецификации WebGL 2 — 256 и 224 вектора; правила WGSL (выравнивание `vec3`) и
  `queue.writeBuffer`, `setBindGroup`; что R3F следит за размером именно через ResizeObserver внутри `react-use-measure`.
- Запрос визуализации — в «Запросах от Sonnet» (`UniformStateViz`, не блокирует). Браузер не открывался; песочницы проверены
  тестом `content/webgl.test.ts` в Chrome (без ошибок за 3 кадра).

### 06 textures — ✅ (Opus проверил 2026-11-24; 2026-11-19, по очереди Sonnet; пишет и проверяет урок сам)
Урок ~5 500 слов, 85 мин. Сделано по плану; отличия: добавлены разделы «Неполная текстура», «Выравнивание строк», «Десять способов испортить
текстуру» (таблица + песочница), «Wrap» с «швом на краю», «Mip-уровни» на числах; `sampler`-объекты, `texelFetch`, `usampler2D` —
в ⚒. 6 задач: `checkerTexture` (J, шахматка 2×2 из 16 байт), 🐞 `rowAlignBug` (M, RGB 3×3 и `UNPACK_ALIGNMENT`), `twoUnits` (M, картинка + маска
в двух юнитах), `mirrorTile` (M, `NEAREST` + `MIRRORED_REPEAT`), 🔧 `createTexture2D` (S, `demo`: форматы 1/3/4, mipmaps, `flipY`, возврат
состояния), `atlasRect` (M, `demo`: прямоугольник кадра с отступом в текселях); 4 квиза (`unitQuiz`, `alignQuiz`, `mipQuiz`, `flipQuiz`),
6 песочниц (`firstTexturePlay`, `wrapPlay`, `mipPlay`, `imagePlay` с `ImageBitmap` из `OffscreenCanvas`, `textureErrorsPlay` с `errors: true`,
⚒ `subImagePlay`), 5 вопросов «На собеседовании». Мутации: 40 ручных мутантов в Chrome, выжили 2 эквивалентных (`MIN_FILTER` при
чистом увеличении; в первой версии выжил пропуск `WRAP_T` — добавлена проверка вертикали).
- **Среда:** `HINTS` дополнены: `texImage2D` (INVALID_VALUE / OPERATION / ENUM подробно), `texSubImage2D`, `texStorage2D`, `activeTexture`,
  `bindTexture`, `texParameteri`, `generateMipmap`, `pixelStorei`.
- Сверено в Chrome (опытами `chromeWebglTests`): `texImage2D` без привязки → INVALID_OPERATION; RGBA 2×2: 15 байт → INVALID_OPERATION, 20 → без
  ошибки; RGB 3×3 при выравнивании 4: 27 → INVALID_OPERATION, 33 и 36 → без ошибки, при выравнивании 1: 27 → без ошибки; R8 3×3: 9 → INVALID_OPERATION, 11 → ок;
  RGB 5×2: 30 → INVALID_OPERATION, 31 → ок; 36 байт «27 + 9 нулей» → строка 1 сдвинута, ошибки нет; RGBA8 + FLOAT → INVALID_OPERATION; RGBA32F + FLOAT, RGBA16F +
  HALF_FLOAT и FLOAT → ок; 5×3 → ок; `border = 1` и размер −2 → INVALID_VALUE, размер 0 → ок; `LUMINANCE` (WebGL 1) работает; RGBA/RGB с несовпадающим
  внутренним форматом → INVALID_OPERATION; `Float32Array` для UNSIGNED_BYTE → INVALID_OPERATION; `MAX_TEXTURE_SIZE` = 16384 (+1 → INVALID_VALUE),
  `MAX_TEXTURE_IMAGE_UNITS` 16, `MAX_COMBINED_TEXTURE_IMAGE_UNITS` 32, `MAX_VERTEX_TEXTURE_IMAGE_UNITS` 16, `activeTexture(5)` и `TEXTURE0 + 99` → INVALID_ENUM;
  `texStorage2D` повторно и `texImage2D` после → INVALID_OPERATION, 4 уровня у 8×8 ок, 5 → INVALID_OPERATION, нескалярный формат → INVALID_ENUM, 0 уровней →
  INVALID_VALUE, `TEXTURE_IMMUTABLE_FORMAT` true; `texStorage2D` после `texImage2D` того же размера → без ошибки; `texSubImage2D` вне границ → INVALID_VALUE, без уровня →
  INVALID_OPERATION, RGBA в R8 → INVALID_OPERATION; параметры по умолчанию (MIN NEAREST_MIPMAP_LINEAR, MAG LINEAR, WRAP REPEAT); `MAG_FILTER = LINEAR_MIPMAP_LINEAR` и `WRAP = LINEAR` →
  INVALID_ENUM; параметры живут в текстуре, а не в юните; без параметров 2×2 → (0,0,0,255); пустой юнит → чёрный; сэмплер типа sampler2D с целочисленной текстурой → INVALID_OPERATION при
  draw; два типа сэмплера на одном юните → INVALID_OPERATION; `NEAREST` даёт четыре квадрата, граница между пикселями 31 и 32; `LINEAR` в центре 2×2 ≈ (128, 131, 64), x = 0:
  CLAMP (251,0,4), REPEAT (131,124,2); строки при scale 2: REPEAT RRGGRRGG, MIRROR RRGGGGRR, CLAMP RRGGGGGG; `flipY` переворачивает и массив; RGB 3×3 при выравнивании 1 — девять цветов;
  R8 → (v,0,0,255); mip: 8×8 белая с цепочкой и `LINEAR_MIPMAP_LINEAR` — белая, без цепочки — чёрная, `LINEAR` без цепочки — белая, цепочка из 2 уровней у 8×8 — чёрная;
  шахматка 16×16 в 4×4: `NEAREST` → четыре чёрных, mip → (128,128,128); число уровней 1:1, 5:3, 16:5, 256:9, 1024:11; `generateMipmap` R8/RGBA8/5×3 ок, нулевой размер → INVALID_OPERATION,
  RGBA16F без `EXT_color_buffer_float` → INVALID_OPERATION, с ним ок, RGBA32F — только с `EXT_color_buffer_float` и `OES_texture_float_linear`; `pixelStorei(UNPACK_ALIGNMENT, 3)` → INVALID_VALUE;
  `ImageBitmap` из `OffscreenCanvas` 2D, без флага — картинка вверх ногами, **`UNPACK_FLIP_Y_WEBGL` игнорируется**, `imageOrientation: 'flipY'` переворачивает; `ImageData`/`OffscreenCanvas`
  принимаются как источники; `texSubImage2D` из bitmap ок; `UNPACK_PREMULTIPLY_ALPHA_WEBGL` у `ImageData` умножает цвет на альфу ((255,0,0,128) → (128,0,0,128)), у bitmap игнорируется,
  `premultiplyAlpha` при создании работает; `createSampler` + `bindSampler` перекрывает параметры текстуры; `usampler2D` + `R8UI` читается (100, 200), с `LINEAR` — чёрный; `EXT_texture_filter_anisotropic`
  есть, максимум 16.
- Спецификация WebGL 2 (registry.khronos.org, 2026-11-19): «первый пиксель соответствует верхнему левому углу источника»; `UNPACK_FLIP_Y_WEBGL` не действует для `ImageBitmap`;
  `UNPACK_ALIGNMENT` и `UNPACK_ROW_LENGTH` игнорируются для TexImageSource. Three.js r187 по исходникам: поля `Texture` (`minFilter`, `wrapS`, `flipY = true`, `unpackAlignment = 4`),
  `WebGLTextures.uploadTexture` (`pixelStorei` кроме ImageBitmap, ветка `useTexStorage` → `texStorage2D` + `texSubImage2D`), `WebGLState.bindTexture` / `activeTexture` (последний юнит
  для загрузки), `allocateTextureUnit`, `DataTexture` (`flipY = false`, `generateMipmaps = false`), `ImageBitmapLoader` (комментарий про `flipY`), `GLTFLoader` (`flipY = false`).
- Не сверено (по памяти): что «bind to edit» — наследие OpenGL (в тексте без дат); что WebGPU не имеет встроенного `generateMipmap` и требует отдельного `createSampler` (в тексте сказано
  как факт — сверить); как именно видеокарта выбирает mip-уровень («производные» объяснены упрощённо); поведение `texelFetch` на неполной текстуре (не описано в уроке).
- **Визуализация `TextureUnitsViz` (Opus, 2026-11-26)** — в «Три слова» после абзаца про «bind to edit»: три колонки SVG (текстуры base 2×2 RGBA8, mask 4×1 R8, noise 2×2 с параметрами и миниатюрой; юниты 0…7 и строка «8…31», ACTIVE; сэмплеры uBase, uMask с тем, что они читают), стрелки текстура → юнит и сэмплер → юнит. Щелчок по юниту — `activeTexture`, по текстуре — `bindTexture` в текущий, перетаскивание мышью — оба вызова, × — освободить; `uniform1i` полями ввода; ошибки `activeTexture(1)` и `uniform1i(uMask, gl.TEXTURE1)`; примеры «Правильно», «Вторая вытеснила первую», «Сэмплер на пустой юнит», «gl.TEXTURE1». Справа настоящий WebGL2 160×80 (`base.rgb × mask.r`, шейдер задачи `twoUnits`). Модель `textureunits.ts`, сверка `textureunits.test.ts` в Chrome: ошибки, ACTIVE_TEXTURE, привязки юнитов 0…7 и 31, `getUniform` сэмплеров и 8 пикселей после каждого вызова (5 тестов; мутация модели ловится). Сверено опытом: `uniform1i(sampler, 33985)`, 32 и −1 → INVALID_VALUE, `activeTexture(TEXTURE0 + 32)` → INVALID_ENUM, пустой юнит → (0,0,0,255), R8 в `uBase` → (r,0,0). Проверено настоящей мышью (перетаскивание, щелчки, поля) и глазами; на 375 px не вылезает. `TexelSamplingViz` — отдельной задачей.
- **Визуализация `TexelSamplingViz` (Opus, 2026-11-26)** — в конце раздела «Фильтры» (перед «Wrap»), с абзацем-подводкой. Верх: картинка 2×2 крупно в области u, v от −1 до 2 — фон рисует настоящий WebGL2 с выбранными фильтром и `WRAP_S`/`WRAP_T`, поверх SVG: сетка текселей, центры, рамка 0…1, затемнение «за краем»; точку тянут мышью или стрелками (шаг 1/256). NEAREST — обведённый тексель; LINEAR — ячейка между четырьмя центрами, линии с толщиной по весу и проценты. Справа расчёт: u′, i0, α, j0, β, таблица «виртуальный тексель → после wrap», цвет, вес, итог (дробный и байт) и цвет настоящего `texture()` в этой точке (зонд шейдера в пиксель 0,0 + `readPixels`). Пресеты: центр LINEAR (128,128,64), край x = 0 CLAMP (251,0,4), REPEAT-шов (131,124,2), MIRRORED за краем. Низ: шахматка 16×16 в 4×4 пикселя — уровни 0…4 вручную (`BASE_LEVEL = MAX_LEVEL`), `NEAREST_MIPMAP_NEAREST` / `LINEAR_MIPMAP_LINEAR` (видеокарта берёт уровень 2), фильтр в уровне, сдвиг 0…2 текселя; точки выборки, взятые тексели, результат модели рядом с настоящим холстом 4×4. Модель `texelsampling.ts` — правила спецификации ES 3.0 (wrap над целыми номерами текселей); сверка `texelsampling.test.ts` в Chrome: 18 сочетаний фильтр × wrap S × wrap T по 103 точкам и 12 режимов mip × 5 сдвигов — 33 теста, допуск 1; проверено, что тест падает при испорченном CLAMP. В браузере протянуто мышью один раз: шахматка уровень 0 NEAREST — чёрная, сдвиг 1 — белая, уровень 2 — серая, всё совпадает с WebGL2.
- Запрос визуализаций — в «Запросах от Sonnet» (`TextureUnitsViz`, `TexelSamplingViz`, не блокируют). Браузер не открывался; песочницы и задачи проверены тестом `content/webgl.test.ts` в Chrome.

### 07 matrices-camera — ✅ (Opus, 2026-11-19)
Урок ~5 600 слов, 85 мин. Опора на 37/04–05 без повторов: формулы `lookAt`/`perspective` даны готовыми (константа `MAT4`), урок — про то, как
математика попадает в видеокарту. Отличия от плана: задачи `perspective` и `lookAt` не повторяются (они есть в 37/05) — вместо них `ortho`
(вывод на числах, «рисовать в пикселях»), 🐞 `aspectBug` и 🔧 `mat4Lib` (мини-gl-matrix: запись в `out`, `out === a`/`b`, без выделений — тест
подменяет `Float32Array` прокси и считает конструирования). 7 задач: `mat4Multiply` (J, `demo`), 🐞 `rowMajorBug` (M), 🔧 `mat4Lib` (S, `demo`),
🐞 `aspectBug` (M, холст 96×48), `orthoMatrix` (M, `demo` + проверка пикселей), `depthCube` (M), 🐞 `depthClearBug` (M); 3 квиза (`glslOrderQuiz`,
`wDivideQuiz`, `depthMaskQuiz`), 4 песочницы (`layoutPlay`, `perspInterpPlay`, `depthPlay`, `cubePlay`), 5 вопросов «На собеседовании».
Общие константы файла: `HELPERS`, `MAT4` (по столбцам), `CUBE` (`createCube`: 24 вершины, 36 индексов, грани разных цветов 1/0.2 → байты 255/51),
`CUBE_SHADERS`, `SIGNAL`, `NEAR` — образец для 08 и 10. Мутации: 13 ручных мутантов в Chrome (по строкам, обратный порядок множителей, без
`DEPTH_TEST`, без минуса z у `ortho`, сдвиги в 3/7/11, временный `Float32Array` и `translate = T·a` в `mat4Lib`, `ALWAYS` вместо очистки и др.) —
все пойманы; `transpose = true` и `aspect = 2` руками — проходят (верно).
- `MvpViz` + модель `mvp.ts` (`src/components/viz/webgl/`): угол куба → M (`T(tx)·Ry`) → V (`lookAt`) → P (`perspective`) → ÷ w → viewport; у каждой
  матрицы 16 элементов с номерами `Float32Array`, расписанные суммы `rowTerms`, проверка видимости `−w ≤ x, y, z ≤ w`; ползунки поворота, сдвига,
  eye.y/z, fov/near/far, размер холста, галочка «🐞 по строкам». Справа — куб в настоящем WebGL2 страницы с теми же uniform-матрицами, кольцо —
  расчёт, белая точка — видеокарта, `readPixels` в предсказанном пикселе. `mvp.test.ts`: числа примера и сверка с Chrome в 7 случаях (центр точки
  ±0.75 px и `gl_FragCoord.z` ±1/255; отсечение по far и за камерой; режим «по строкам»).
- Сверено в Chrome: пример урока (1,1,1) → clip (1,1,4,5) → NDC (0.2,0.2,0.8) → пиксели 118…121 × 58…61, `gl_FragCoord.z` 230/255;
  `DOMMatrix.toFloat32Array()` — по столбцам (перенос в 12–14); `uniformMatrix4fv(…, true, …)` в WebGL 2 — без ошибки, в WebGL 1 — INVALID_VALUE;
  GLSL `M * v` = (3,3,4,1), `v * M` = (1,0,0,3) для переноса (2,3,4); `uM[3]` — столбец переноса; умолчания: `depth: true`, `stencil: false`,
  `DEPTH_TEST` выключен, `DEPTH_FUNC` LESS, `DEPTH_CLEAR_VALUE` 1, `DEPTH_WRITEMASK` true, `DEPTH_RANGE` [0,1], `DEPTH_BITS` 24; `{ depth: false }` →
  `DEPTH_BITS` 0, `enable(DEPTH_TEST)` без ошибки; `depthMask(false)` + `clear(DEPTH)` не очищает (осталось 0.25, треугольник с глубиной 0.5 не
  прошёл); перспективно-правильная интерполяция: в середине пола u ≈ 0.20 (52/255) против 0.51 (129/255) при делении в шейдере; статичный куб без
  очистки глубины: `LESS` — чёрный со второго кадра, `LEQUAL` — остаётся.
- Three.js r187 по исходникам: `Matrix4.set` — аргументы по строкам (JSDoc), `elements` — обычный массив по столбцам; `WebGLRenderer`
  `modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, matrixWorld)` и `normalMatrix` на процессоре; чанк `project_vertex`; `WebGLUniforms`
  `uniformMatrix4fv(addr, false, …)`; `Material.depthFunc = LessEqualDepth`, `depthTest`/`depthWrite = true`; `renderer.clear()` ставит
  `depth.setMask(true)` перед `clear`; `autoClearDepth`; `makePerspective`/`makeOrthographic` с `coordinateSystem` (WebGL/WebGPU).
- В браузере: визуализация мышью (ползунок eye.z, выбор вершины 6 + eye.z 0.5 → «за камерой», «пример урока», галочка «по строкам» → w = −2.25,
  точка отсечена), `readPixels` совпадает; 375 px без переполнения.
- Не сверено (по памяти): что column-major в OpenGL — наследие нотации с векторами-столбцами (в тексте без истории IRIS GL); шаг float32 у 100 000 ≈ 0.008
  (2⁻⁷ = 0.0078 — верно по формату float32, но опыт с дрожанием не ставился); что в GLSL ES 3.00 нет `noperspective` (есть в настольном GLSL и в
  расширении `GL_NV_shader_noperspective_interpolation`); WebGPU: NDC z ∈ [0, 1], `depthCompare`, форматы `depth24plus`/`depth32float`;
  что `BoxGeometry` — 24 вершины и 36 индексов (при сегментах 1).

### 08 depth-blending — ✅ (Opus проверил 2026-11-24; 2026-11-19, по очереди Sonnet; пишет и проверяет урок сам)
Урок ~5 500 слов, 90 мин. Сделано по плану; отличия: добавлены раздел «Что видеокарта делает с каждым фрагментом» (Flow: шейдер → ножницы →
трафарет → глубина → смешивание → маски), формула глубины `f(d − n)/(d(f − n))` на таблице чисел и шаг буфера `Δd ≈ 2⁻²⁴·d²·(f − n)/(f·n)` (near, а не far),
раздел про уравнения и константный цвет, «Как это делает Three.js» (таблица полей материала → вызовы), кратко WebGPU. 6 задач: `glassOver` (J,
смешивание на числах), 🐞 `transparentOrderBug` (M, стекло рисуется раньше стены и столба), 🔧 `setBlendingTask` (S, `demo`: пять режимов +
кэш состояния как у `WebGLState`), 🐞 `polygonOffsetBug` (M, разметка в плоскости шоссе; тест не даёт обойти `ALWAYS` / выключением глубины),
`stencilOutline` (M, обводка `ALWAYS/REPLACE` + `NOTEQUAL`), 🐞 `alphaChannelBug` (M, альфа α² на прозрачном холсте; два пути решения — `blendFuncSeparate`
или предумноженный цвет); 4 квиза (`depthPrecisionQuiz`, `blendOrderQuiz`, `stencilCountQuiz`, `premultQuiz`), 5 песочниц (`blendPlay`, `zFightPlay`,
`transparentPlay`, `stencilPlay`, `alphaChannelPlay`), 5 вопросов «На собеседовании», ⚒ (early-Z, reversed-Z / `EXT_clip_control`, особые случаи
смешивания, OIT, трафарет в Three.js / drei). Общие константы файла: `HELPERS`, `QUADS` (`rect(x0, y0, x1, y1, z, [r, g, b, a])` — плоские
прямоугольники в clip space), `NEAR` (`near` и `nearRgb`, ±3). Мутации: 43 ручных мутанта в Chrome, выжил один эквивалентный (`стена → стекло → столб`:
непрозрачный столб, нарисованный после стекла, честно перекрывает его).
- **Сверено в Chrome (опытами `chromeWebglTests`):** умолчания — `BLEND` выкл., `blendFunc(ONE, ZERO)`, `FUNC_ADD`, `blendColor` (0,0,0,0), `STENCIL_BITS` 0
  (с `stencil: true` — 8, глубина 24; с `depth: false` — 8 и 0), `STENCIL_TEST` и `POLYGON_OFFSET_FILL` выкл., `stencilFunc` ALWAYS / 0, `stencilOp` KEEP×3,
  `polygonOffset` 0/0, `premultipliedAlpha` true; ошибки: `blendFunc(CONSTANT_COLOR, CONSTANT_ALPHA)` и `(CONSTANT_COLOR, ONE_MINUS_CONSTANT_ALPHA)` —
  INVALID_OPERATION, `blendFuncSeparate` с ними в разных половинах — ок; `blendFunc(FUNC_ADD, ONE)`, `blendEquation(SRC_ALPHA)`, `stencilFunc(ONE…)`,
  `stencilOp(ONE…)`, `depthFunc(ONE)` — INVALID_ENUM; `gl.REVERSE_SUBTRACT` = undefined (константа — `FUNC_REVERSE_SUBTRACT`), `blendEquation(undefined)` —
  INVALID_ENUM; `depthRange(1, 0)` — INVALID_OPERATION; `enable(STENCIL_TEST)` без буфера — без ошибки, тест всегда проходит; числа смешивания (красное
  α .5 над синим: normal (128,0,128,191), с separate (…,255), premultiplied (128,0,128,255), additive (128,0,255), `ONE,ONE` (255,192,255), multiply (102,51,255),
  screen (229,178,255), `FUNC_SUBTRACT` (0,25,0,0), `FUNC_REVERSE_SUBTRACT` (77,0,128,0), `MIN` (128,102,128), `MAX` (204,128,255), константная альфа .25
  (64,0,191), `ONE,ZERO` (255,0,0,128)); красное→зелёное (64,128,0), зелёное→красное (128,64,0); стекло раньше стены с записью глубины — стена пропала
  (128,0,0), стена→стекло (128,0,128); композитинг холста (`drawImage` на белое): буфер (128,0,0,128) при `premultipliedAlpha` true → (255,127,127), при false
  → (191,127,127); на прозрачном холсте `blendFunc(SRC_ALPHA, ONE_MINUS_SRC_ALPHA)` → буфер (128,0,0,64), с `blendFuncSeparate(…, ONE, ONE_MINUS_SRC_ALPHA)` → (128,0,0,128);
  `polygonOffset`: при равных z и `LESS` разметка проигрывает, `(−1,−1)` и `(0,−1)` чинят плоскую плоскость, `(−1,0)` — нет, на наклонной `(−1,−1)` и `(−1,0)` чинят
  полностью, `(0,−1)` частично; при `LEQUAL` равные проходят; столб ближе остаётся поверх, дальняя фигура (z на 0.3 глубже) остаётся скрытой; трафарет: маска
  (`ALWAYS/REPLACE` без цвета + `EQUAL 1`), обводка (`NOTEQUAL 1`), счётчик `INCR` (3 слоя → 3; 256 слоёв → 255 у `INCR`, 0 у `INCR_WRAP`), `dpfail` = REPLACE срабатывает там,
  где не прошла глубина, `(ref & mask)` сравнивается с `(буфер & mask)`, `stencilMask(0)` + `clear(STENCIL)` не очищает; `stencilFuncSeparate` / `stencilOpSeparate` /
  `stencilMaskSeparate` есть; расширения Chrome: `EXT_clip_control`, `EXT_depth_clamp`, `EXT_polygon_offset_clamp`, `OES_draw_buffers_indexed`,
  `WEBGL_blend_func_extended`, `EXT_float_blend` (в Chrome смешивание в `RGBA32F` работает и без `getExtension`); точность глубины: формула шага совпала с опытом
  (на 90 м при near 0.01 слои 1 см проигрывали, 5 см выигрывали; при near 0.1 проигрывали 0.5 и 2 мм, 1 см выигрывал; результат «шумит» на шаг-другой);
  аналитически `far` 100 → 1000 при near 0.1 на 50 м: 1.489 мм → 1.490 мм; плоская `zFightPlay`: в колонке «near 0.01» разметка почти пропала, при near 0.1 —
  полосы у горизонта, со смещением — целая.
- Three.js r187 по исходникам: `WebGLState.setBlending` (`NormalBlending`: `blendFuncSeparate(SRC_ALPHA, ONE_MINUS_SRC_ALPHA, ONE, ONE_MINUS_SRC_ALPHA)`, при
  `premultipliedAlpha` — `ONE, ONE_MINUS_SRC_ALPHA` ×2; `AdditiveBlending`; `MultiplyBlending` / `SubtractiveBlending` требуют premultiplied; кэш `currentBlending…`),
  `setMaterial` (`NormalBlending` + `transparent === false` → `NoBlending`; `depthFunc/Test/Mask`, `colorMask`, stencil только при `stencilWrite`, `setPolygonOffset`,
  `SAMPLE_ALPHA_TO_COVERAGE`), `Material` (`depthFunc = LessEqualDepth`, `depthWrite = true`, поля `stencil*`, `polygonOffset*`), `SpriteMaterial` (`transparent = true`, `depthWrite` не меняется),
  `WebGLRenderLists` (`painterSortStable`: groupOrder → renderOrder → material.id → z по возрастанию; `reversePainterSortStable`: … → `b.z − a.z`; `transparent` / `transmissive` /
  `opaque`), `WebGLRenderer.renderScene` (порядок: opaque → transmissive → transparent), `projectObject` (z = clip-z позиции объекта), `reversedDepthBuffer` + `clipControlEXT(LOWER_LEFT_EXT, ZERO_TO_ONE_EXT)`,
  `stencil = false` по умолчанию; drei `Mask` / `useMask` (`stencilWrite`, `stencilRef = id`, `REPLACE` / `Equal` / `NotEqual`).
- Запрос визуализаций — в «Запросах от Sonnet» (`BlendViz`, `DepthPrecisionViz`, не блокируют). Браузер не открывался (новых визуализаций нет); песочницы и задачи
  проверены тестом `content/webgl.test.ts` в Chrome.
- **Визуализация `BlendViz` (Opus, 2026-11-26)** — после таблицы режимов в «Множители: что можно выбрать», с абзацем-подводкой
  (вкладки забегают вперёд — уравнения, separate, холст, предумноженный). Сверху ползунки dst (с байтами, в которые превращается clearColor) и src,
  `enable(BLEND)`, S и D (все 15 констант), уравнение (все 5), `blendFuncSeparate` с множителями альфы, «шейдер умножает цвет на α», `blendColor`
  (появляется, когда выбран множитель `CONSTANT_*`); строка кода — те же вызовы. Таблица R, G, B, A: `src · S`, `dst · D` (множитель — в подсказке и
  строками S/D под таблицей), итог с обрезкой (красным, если вышел за 0…1), байт; для MIN / MAX и без BLEND — свой вид; `INVALID_OPERATION` при паре
  `CONSTANT_COLOR` + `CONSTANT_ALPHA` (действует ONE, ZERO). Справа настоящий WebGL2 240×120 на «странице» белой / тёмной, атрибут `premultipliedAlpha`
  true / false (холст пересоздаётся): слева только dst, справа src; байты `readPixels` против модели и итог на странице по формуле композитинга;
  предупреждение «цвет больше альфы». 15 вкладок — строки таблиц урока (normal, separate, замена, сложение, `ONE,ONE`, умножение, экран, SUBTRACT,
  REVERSE_SUBTRACT, MIN, blendColor, холст blendFunc / separate / предумноженный, без BLEND). Модель `blend.ts`, сверка `blend.test.ts` в Chrome:
  все 225 пар `blendFunc` на 4 наборах цветов (непрозрачный, полупрозрачный, прозрачный холст, «неровные» числа), `blendFuncSeparate` (запрет
  констант — только в паре цвета), 5 уравнений × 3 пары × предумноженный × BLEND вкл/выкл, вкладки, плюс числа урока — 24 теста, допуск 1; тест
  падает на испорченном `SRC_ALPHA_SATURATE`. **Новое сверено:** `SRC_ALPHA_SATURATE` = `min(src.A, 1 − dst.A)` для RGB и 1 для альфы, в WebGL2
  допустим и как D (без ошибки); на границе .5 видеокарта округляет не как `round(x·255)`: «экран» 0.9·255 = 229.5 → 229 (модель — 230), ни float32,
  ни float16 это точно не повторяют — в визуализации показано «на 1 отличается». Протянуто настоящей мышью один раз (вкладка, ползунок α, separate,
  тёмная страница, `premultipliedAlpha: false` — на тёмной спрайт темнее, как по формуле); все 15 вкладок совпадают с браузером. `DepthPrecisionViz` —
  отдельной задачей в OPUS-TASKS.
- **Визуализация `DepthPrecisionViz` (Opus, 2026-11-26)** — после «Опыт в Chrome…» в «Сколько это в миллиметрах», перед `depthPrecisionQuiz`,
  с абзацем-подводкой. Ползунки near / far / d / зазор (логарифмические, у зазора крайняя левая позиция — 0, «одна плоскость»); график
  `глубина(d)` с полосой «до 10·near» и строкой «до 10·near уходит 90% значений», ось d обычная / логарифмическая; шаг на d (точный — через обратную
  формулу `d(z) = fn / (f − z(f − n))`, и подстановка в приближённую), таблица near 1 / 0.1 / 0.01 / текущий × 10 м / 90 м / d; «линейка ступенек»
  буфера вокруг d (полоса = одно значение `round(глубина · (2²⁴ − 1))`) с отметками слоёв, значения буфера обоих слоёв и вывод «LESS пропустит / равны»;
  чек-бокс `polygonOffset(−1, −1)`; настоящий WebGL2 240×120: дальний синий, потом ближний оранжевый, `LESS`, победитель по цвету `readPixels`, строка
  «в этом браузере: … — совпадает». 6 вкладок (2 мм / 1 см при near 0.1, 1 см при near 0.01, near 1, far 1000, одна плоскость + смещение). Модель
  `depthprecision.ts`, сверка `depthprecision.test.ts` в Chrome (холст 8×8): сетка near 0.01/0.1/1 × far 100/1000 × d 2/10/50/90 × 25 зазоров от 0.01 мм
  до 10 см × смещение, одна плоскость, вкладки + числа урока — 8 тестов; падает, если смещение в модели не 1 шаг. **Новое сверено:** видеокарта считает
  вершину во float32, и у границы решение «шумит» до **2.1 шага** (в обе стороны: при разнице 0.01 шага ближний иногда выигрывал, при 1–2 шагах иногда
  проигрывал); `polygonOffset(−1, −1)` у слоёв с **разными** вершинами на крошечном зазоре иногда проигрывал (запас ровно 1 шаг съедает шум), у одной
  плоскости с теми же вершинами — выигрывает всегда; при разнице ≥ 2.5 шага модель совпала со всеми случаями. Поэтому в модели «граница» — меньше 2.5 шага
  (кроме зазора 0), там расхождение показывается как «граница: float32», а не ошибка. Протянуто настоящей мышью один раз (вкладки, зазор, polygonOffset,
  логарифмическая ось), ошибок в консоли нет.
- Не сверено (по памяти или документации без запуска): порядок «ножницы → трафарет → глубина → смешивание» — стыки трафарет/глубина/смешивание подтверждены опытом (`dpfail`, «стена за
  стеклом»), положение ножниц — только по спецификации ES 3.0; ранний тест глубины (early-Z) и когда он отключается (`discard`, `gl_FragDepth`); формула `polygonOffset` («factor · m + units · r»,
  определения m и r); что `polygonOffset` не действует на линии и точки (по имени `POLYGON_OFFSET_FILL`); `MIN` / `MAX` в WebGL 1 — расширение
  (`EXT_blend_minmax`); требование `EXT_float_blend` по спецификации; выигрыш reversed-Z и логарифмической глубины, назначение `EXT_polygon_offset_clamp`; описание OIT и что Three.js его
  не содержит (исходники не просматривались); поведение alpha-to-coverage («доля подточек»); WebGPU: поля `blend`, `depthStencil` (`depthBias`), `alphaMode` — по документации, не запускалось;
  формат буфера глубины холста в Chrome (отчёт `DEPTH_BITS` = 24, реальный формат неизвестен).

### 09 framebuffers — ✅ (Opus, 2026-11-20)
Урок ~5 800 слов, 90 мин. Разделы: куда пишет draw call (framebuffer по умолчанию, таблица вложений, пять вызовов), полнота (`checkFramebufferStatus`, таблица кодов
из Chrome), viewport отдельно от цели, две ловушки чтения (чёрная текстура из-за `MIN_FILTER`, переворот y), постобработка (полноэкранный треугольник
`gl_VertexID`, два прохода), петля обратной связи и ping-pong (`EffectComposer`), renderbuffer глубины и 🔧 своя цель, MSAA ⚒ (`renderbufferStorageMultisample`,
`READ_`/`DRAW_FRAMEBUFFER`, `blitFramebuffer`, числа края 128), `readPixels` (формат, цена, PBO + `fenceSync` ⚒, GPU picking), MRT и float-цели ⚒, таблица
Three.js, WebGPU, 5 вопросов «На собеседовании». Отличия от плана: задачи — `renderToTexture` (J), 🐞 `blackTargetBug` (M, `MIN_FILTER`), 🐞 `viewportBug`
(M, ловушка «первого кадра»), 🐞 `feedbackLoopBug` (M, шлейф ping-pong), `invertPass` (M), `pickByColor` (M, id в 24 бита, y мыши), 🔧 `createRenderTargetTask`
(S: depth renderbuffer, статус по имени, `resize` без лишних вызовов, `dispose`); 4 квиза (`fbStatusQuiz`, `viewportQuiz`, `readPixelsQuiz`, `msaaQuiz`);
6 песочниц (`rttPlay`, `postChainPlay`, `lifePlay`, `msaaPlay`, `readPixelsPlay` — замеры на отдельном `OffscreenCanvas`, `mrtPlay`). Общие константы
файла: `HELPERS`, `RECTS` (`rect(..., z)` со своим VAO), `POST` (`post(body)`, `drawFullscreen`, пустой VAO), `SCENE` (`drawScene`), `NEAR` (+ `WANT_*`) —
образец для 12–13. Мутации: 28 ручных мутантов в Chrome — все пойманы (в т. ч. `readPixels` всего экрана, показ `read` вместо `write`, resize без глубины,
`DEPTH_COMPONENT16`).
- `FramebufferViz` + модель `framebuffer.ts` (`src/components/viz/webgl/`): 5 сценариев по шагам («Рендер в текстуру», «Забытый viewport», «Петля обратной
  связи», «Ping-pong», «Неполный framebuffer»); карточки текстур A/B/C с настоящим содержимым и рамкой viewport, framebuffer со статусом, экран; метки
  `FRAMEBUFFER`, `TEXTURE0`, «записано / прочитана / петля»; под схемой — тот же код (`SETUP_CODE` + `callToCode`) в WebGL2 страницы и сверка экрана и
  ошибок. `framebuffer.test.ts`: каждый сценарий в Chrome — ошибки и статусы по шагам, экран и все текстуры попиксельно (6 тестов; мутанты модели пойманы).
- Среда: `HINTS` дополнены (петля обратной связи у `drawArrays`/`drawElements`, статусы в `INVALID_FRAMEBUFFER_OPERATION`, `framebufferTexture2D`,
  `framebufferRenderbuffer`, `renderbufferStorage*`, `readPixels`, `blitFramebuffer`, `drawBuffers`); журнал подписывает маску `blitFramebuffer` и массивы
  `drawBuffers` / `invalidateFramebuffer` именами констант.
- Сверено в Chrome (Apple M, 2026-11-20): статусы — пустой `MISSING_ATTACHMENT`; текстура без памяти, нулевой размер, `RGBA32F` без расширения, `LUMINANCE`,
  `RGB16F` — `INCOMPLETE_ATTACHMENT`; цвет 32×16 + глубина 64×64 и два цвета разных размеров — `INCOMPLETE_DIMENSIONS`; только глубина — COMPLETE; `RGB8`,
  после `EXT_color_buffer_float` `RGBA16F`/`RGBA32F`/`R11F_G11F_B10F` — COMPLETE; `clear`/`draw`/`readPixels` в неполный — `INVALID_FRAMEBUFFER_OPERATION`;
  `framebufferTexture2D` к `null` — `INVALID_OPERATION`, к `COLOR_ATTACHMENT9` — `INVALID_ENUM`; `MAX_COLOR_ATTACHMENTS` 8, `MAX_DRAW_BUFFERS` 8, `MAX_SAMPLES` 4,
  `MAX_RENDERBUFFER_SIZE` 16384; `MIN_FILTER` по умолчанию 9986, чтение неполной текстуры (0,0,0,255) без ошибки; петля — `INVALID_OPERATION` только когда
  программа читает юнит с текстурой цели (`clear`, программа без сэмплера, текстура в нечитаемом юните — без ошибки); рисование в mip 1 при `MAX_LEVEL` 0 —
  `INVALID_FRAMEBUFFER_OPERATION`; viewport после `bindFramebuffer` не меняется; `readPixels` — RGB / FLOAT для RGBA8 / Float32Array / малый массив —
  `INVALID_OPERATION`, `IMPLEMENTATION_COLOR_READ_FORMAT/TYPE` = RGBA/UNSIGNED_BYTE, за краем массив не трогается; MSAA 4 → край 128, без — 0/255; 8 выборок —
  `INVALID_OPERATION`; blit с масштабом, сдвигом из multisample, глубина `LINEAR`, на себя с перекрытием — `INVALID_OPERATION`; `readPixels` из multisample —
  `INVALID_OPERATION`; `texStorage2DMultisample` нет; MRT: без `drawBuffers` второй выход нулевой, `[ATT1, ATT0]` — `INVALID_OPERATION`, `[NONE, ATT1]` — можно,
  для экрана `[COLOR_ATTACHMENT0]` — `INVALID_OPERATION`, `[BACK]` — можно; float-цель читается `RGBA`/`FLOAT` как есть (3.5, −2, 0.25), RGBA8 → (255, 0, 64);
  удаление привязанного framebuffer → привязка `null`, удаление прикреплённой текстуры → `MISSING_ATTACHMENT`; `texImage2D` по `texStorage2D`-текстуре —
  `INVALID_OPERATION`; цена (отдельный контекст 1024², тяжёлый шейдер): `drawArrays` 0 мс, `readPixels` 1 px сразу — 6–8 мс, повторно 0,1–0,2, 4 МБ ≈ 2 мс; PBO:
  поток 0,1 мс, данные через 7,7 мс (7 опросов); текст консоли Chrome о петле — `GL_INVALID_OPERATION: glDrawArrays: Feedback loop formed between Framebuffer
  and active Texture.`
- Three.js r187 по исходникам: `RenderTarget` — `minFilter: LinearFilter`, `generateMipmaps: false`, `depthBuffer: true`, `flipY: false`, `count`, `textures`;
  `setSize` → `dispose` (пересоздание при следующем использовании); `setRenderTarget` ставит `renderTarget.viewport` или `_viewport · pixelRatio`;
  `checkFramebufferStatus` в `src/` не вызывается; MSAA — `renderbufferStorageMultisample` + `blitFramebuffer` + `invalidateFramebuffer`; `readRenderTargetPixelsAsync`
  — PBO + `fenceSync` + `probeAsync`; `EffectComposer` — `readBuffer`/`writeBuffer`/`swapBuffers`, цели `HalfFloatType`; drei `useFBO` — `setSize` в
  `useLayoutEffect`, `dispose` при размонтировании.
- В браузере: все шаги пяти сценариев — «✓ экран и ошибки = модель»; ряд карточек вынесен на всю ширину над кодом (в две колонки было тесно при 680 px);
  375 px без переполнения.
- Не сверено (по памяти): что спецификация WebGL2 требует `EXT_float_blend` для смешивания в `RGBA32F` (в Chrome ошибки не было и без него — вероятно,
  включается вместе с `EXT_color_buffer_float`); WebGPU (`resolveTarget`, `storeOp: 'discard'`, петля — ошибка валидации прохода); что `OutputPass` делает
  тонмаппинг и перевод в sRGB одновременно (по коду видны оба параметра, проход не запускался); блоки 2×2 фрагментов как причина выбора одного треугольника.

### 10 lighting — ✅ (Opus проверил 2026-11-24; 2026-11-19, по очереди Sonnet; пишет и проверяет урок сам)
Урок ~4 500 слов, 80 мин. Разделы: нормаль как атрибут (24 вершины куба, байты 576, значение незаданного атрибута), Ламберт в шейдере и пространство расчёта, `normalize` после
интерполяции (числа), шар из сетки, свет в вершинном и во фрагментном шейдере (Гуро / Фонг), матрица нормалей (вывод на числах, столбцы = векторные произведения / det, таблица по
преобразованиям, `uniformMatrix3fv`), несколько источников uniform-массивом, «Как это делает Three.js», 5 вопросов «На собеседовании», 3 ⚒-выноски (нормали без модели и `flatShading`,
`InstancedMesh` / карты нормалей / отрицательный масштаб). 6 задач: `cubeNormals` (J, нормаль в буфере: stride 24, offset 12), 🐞 `normalizeBug` (M, полоса с нормалями (±0.8, 0, 0.6): центр 255 против 153),
`lightedSphere` (M, `createSphere`: индексы, шов, нормаль = позиция), 🔧 `normalMatrixTask` (S, `demo`: два эллипсоида, верхний `mat3(model)`, нижний — матрица ученика; тесты: масштаб, сдвиг,
перпендикулярность на трёх моделях), 🐞 `stretchBug` (M, наклонный эллипсоид 1.6 × 1 × 1 с поворотом 0.5 рад: `transpose = true` ловится, `mat3(model)` ловится), `setLights` (M, uniform-массивы,
нормализация, счётчик, лишние источники); 3 квиза (`normalMatrixQuiz`, `gouraudQuiz`, `uniformArrayQuiz`), 4 песочницы (`normalsPlay`, `shadingPlay`, `stretchPlay`, `lightsPlay`).
Общие константы файла: `HELPERS`, `MAT4` (+ `scaling`, `rotationZ`, `ortho`), `NORMAL_MATRIX` (JS-решение), `SPHERE` (`createSphere`), `SPHERE_SHADERS`, `TLIB` (`tShade`, `closeTo`).
Мутации: 29 ручных мутантов в Chrome, выжил один эквивалентный (`normalMatrix` с тремя перевёрнутыми векторными произведениями: знак сокращается с `det`).
- **Сверено в Chrome (опытами `chromeWebglTests`):** текущее значение незаданного атрибута `(0, 0, 0, 1)`; `getUniformLocation('uLightDir')` и `'uLightDir[0]'` — адрес элемента 0,
  `'uLightDir[3]'` — `null`; `uniform3fv` на 9 чисел заполняет все три элемента (чтение `getUniform` по `uLightDir[0..2]`); массив короче — меняются только первые элементы;
  длиннее — лишнее молча игнорируется; длина не кратна 3 — `INVALID_VALUE`; `uniform1f` для `int` и `uniform4fv` для `vec3[]` — `INVALID_OPERATION`; `getActiveUniform`: `uLightDir[0]` size 3;
  массив структур: `'uLights'` — `null`, `'uLights[1].color'` — адрес; `uniformMatrix3fv(…, true, …)` в WebGL 2 — без ошибки, 16 чисел для `mat3` — `INVALID_VALUE`, `uniformMatrix4fv`
  для `mat3` — `INVALID_OPERATION`; `transpose(inverse(mat3(...)))` компилируется в GLSL ES 3.00; `MAX_FRAGMENT_UNIFORM_VECTORS` = 1024, `MAX_VERTEX_UNIFORM_VECTORS` = 1024 (этот Chrome);
  пиксели: куб (верх/перед/право) 211/141/95 по R; шар и эллипсоид совпали с аналитикой в пределах ±5 при сетке 32 × 64; песочницы рисуют освещённые фигуры (пробы пикселей на кадре 30).
- Three.js r187 по исходникам: `Matrix3.getNormalMatrix` = `setFromMatrix4(m).invert().transpose()`; `WebGLRenderer` считает `object.normalMatrix` из `modelViewMatrix` и передаёт
  `normalMatrix`; `defaultnormal_vertex` для `USE_INSTANCING` / `USE_BATCHING` делит на `dot(col, col)` (shear не поддерживается — комментарий в чанке); `normal_fragment_begin`:
  `normalize(vNormal)` и `flatShading` через `dFdx/dFdy(vViewPosition)`; `WebGLLights` — `direction.transformDirection(viewMatrix)`; `NUM_DIR_LIGHTS` — `#define` (`numDirLights` в ключе программы);
  `BoxGeometry()` — 24 вершины / 24 нормали / 36 индексов, `SphereGeometry(1, 8, 6)` — 63 вершины / 240 индексов (запуск в Node); `frontFaceCW` по знаку определителя `matrixWorld`.
- Запросов визуализаций нет (задач с песочницами хватает); браузер не открывался, песочницы и задачи проверены `content/webgl.test.ts` и пробами пикселей.
- Не сверено: минимум `MAX_FRAGMENT_UNIFORM_VECTORS` = 224 в WebGL 2 (по спецификации ES 3.0, по памяти); что `V` в перспективной камере считается так, как в тексте (обычная формула, не запускалась);
  требование выравнивания `vec3` в массивах uniform-буфера WGSL (16 байт на элемент — по документации, по памяти); «вершинный свет в тысячи раз реже» — оценка по числу вершин и пикселей, не замер;
  что «первая отрисовка с новым числом ламп тратит время на компиляцию» (механизм виден в исходниках, время не мерили); понятия «shading по Гуро / по Фонгу» (терминология, по общепринятому употреблению).

### 11 performance-debug — ✅ (Opus проверил 2026-11-24; 2026-11-19, по очереди Sonnet; пишет и проверяет урок сам)
Урок ~4 700 слов, 80 мин. Разделы: путь вызова `gl.*` (Flow) и таблица замеров цены, синхронные точки (Flow `getError`, таблица вызовов, `debugGl` через `Proxy`, Three.js: `checkShaderErrors`),
⚒ асинхронный `readPixels` (`PIXEL_PACK_BUFFER` + `fenceSync`), draw call и сортировка на числах (таблица 4 вариантов, `WebGLRenderLists`), кэш состояния (`WebGLState`, опасность «кэш врёт»),
обновление буфера (три способа, замер, диапазон как `updateRanges`), чек-лист «чёрный экран» и `WEBGL_debug_renderer_info`, ⚒ Spector.js, потеря контекста ⚒ (события, `preventDefault`, `init()`, Three.js), WebGPU кратко, 6 вопросов «На собеседовании».
6 задач: `rendererInfoTask` (J, `demo`), 🐞 `errorEveryFrame` (M: `getError` раз за кадр только в отладке), 🔧 `stateCacheTask` (S, `demo`: кэш программы / VAO / текстур по юнитам, `undefined` = «не знаю», `reset`),
`sortDrawListTask` (M, **env js**: непрозрачные по программе → текстуре → z, прозрачные по убыванию z), 🔧 `dynamicBufferTask` (S, `demo`: копия на JS + грязный диапазон + один `bufferSubData`),
🐞 `contextGuardTask` (M: `preventDefault`, остановка цикла, `init()` при возврате; тесты через `WEBGL_lose_context`); 3 квиза (`syncCostQuiz`, `sortOrderQuiz`, `bufferUpdateQuiz`);
3 песочницы (`costPlay`, `batchPlay` — **измеряют сами на отдельном `OffscreenCanvas`-контексте без журнала** (журнал после каждого вызова зовёт `getError`, это ≈ 33 мкс на любой вызов и портит замер; а `getError` в журнальном контексте отвечает из очереди журнала — 0 мкс),
`lossPlay` — потеря и возврат контекста по времени). Общие константы файла: `HELPERS`, `SQUARE_PROGRAM`, `NEAR`. Мутации: 48 ручных мутантов (Chrome и harness для js), выжили два эквивалентных (`set` в `Float32Array` сам бросает RangeError до изменения границ).
- **Сверено в Chrome (опытами на `new OffscreenCanvas(...).getContext('webgl2')`, M4 Pro, ANGLE/Metal):** мкс на вызов — `useProgram` 0,01, `enable/disable` 0,01, `bindTexture` 0,02, `drawArrays` (точка) 0,02–0,03,
  `getParameter(MAX_TEXTURE_SIZE)` 0,03, `getParameter(VIEWPORT)` 0,3, `getUniformLocation` 0,05, `getError` 25–36 (три прогона: 36, 35, 25), `drawArrays + readPixels 1×1` 225–245;
  буфер (с `gl.finish()` после загрузки): 4 КБ 0,3–1 мкс, 256 КБ ≈ 6, 4 МБ ≈ 110 мкс — `bufferSubData`, `bufferData` и orphaning равны (**ошибка первого опыта**: в нём в каждом кадре рисовалось 500 тыс. точек, и 0,8 мс были в основном отрисовкой — урок использует числа без отрисовки);
  2000 отрисовок с двумя программами и текстурами: вперемешку без кэша JS 0,42 / «до конца» 2,14 мс, с кэшем 0,40 / 1,28, отсортированы 0,10 / 0,42, отсортированы без кэша 0,10 / 0,44 (повтор `useProgram` в Chrome почти бесплатен — кэш без сортировки почти не помогает);
  потеря контекста: `loseContext()` синхронно даёт `isContextLost() = true`, событие `webglcontextlost` приходит позже (и на `OffscreenCanvas` страницы, и в воркере, и через холст-обёртку среды), при потере `getParameter(VIEWPORT)` → `null`, `isBuffer(старый)` → `false`,
  первый `getError` → 37442 (`CONTEXT_LOST_WEBGL`), потом 0, `getExtension` → `null`; `restoreContext()` без `preventDefault` в обработчике — события `webglcontextrestored` нет (`isContextLost` остаётся `true`), с ним — событие и `isContextLost() = false`;
  вернувшийся контекст: старые объекты мертвы, `isEnabled(BLEND)` false, `COLOR_CLEAR_VALUE` (0,0,0,0), `VIEWPORT` весь холст, `getExtension` снова работает; `WEBGL_debug_renderer_info`: `UNMASKED_RENDERER_WEBGL` = «ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)», `gl.RENDERER` = «WebKit WebGL», расширение есть и в воркере;
  асинхронный `readPixels` (`PIXEL_PACK_BUFFER` + `fenceSync` + `clientWaitSync(sync, 0, 0)` + `getBufferSubData`): вызов вернул `Promise` за 0,5 мс, пиксели (51, 102, 153, 255) пришли через ≈ 47 мс, ошибок нет; `Proxy`-обёртка `debugGl`: `enable(12345)` → `gl.enable → 0x500`.
- Three.js r187 по исходникам: `WebGLState.useProgram` (`currentProgram !== program`), `bindTexture` (кэш по слотам `currentBoundTextures`, `activeTexture` только при смене `currentTextureSlot`), `reset()`; `WebGLRenderLists` (`painterSortStable` / `reversePainterSortStable`, три списка); `WebGLInfo` (`render.calls/triangles/points/lines`, `memory.geometries/textures`, `autoReset`);
  `WebGLAttributes.updateBuffer` (`updateRanges`, сортировка и склейка, `bufferSubData`); `WebGLRenderer.onContextLost` (`preventDefault`) и `onContextRestore` (`initGLContext()` пересоздаёт `WebGLState`, `WebGLInfo`, `WebGLProperties` и др.); `debug.checkShaderErrors` (чтение логов и `LINK_STATUS` в `onFirstUse`, документация: в рабочей сборке можно выключить); `getError` только в отчёте о неудачной линковке (`WebGLProgram.js`).
- Запросов визуализаций нет (Flow, таблицы замеров и три песочницы с живыми числами). Браузер приложения не открывался; песочницы и задачи проверены `content/webgl.test.ts` в Chrome (costPlay ≈ 0,7 с, batchPlay ≈ 0,25 с).
- Не сверено: поведение `getError` и цена других вызовов в Firefox и Safari (в тексте «цифры про Chrome»); что в другом браузере или на мобильном драйвере повтор `useProgram` и `bufferData` ведут себя иначе (в тексте «мы не проверяли»); «orphaning» помогает на отдельных драйверах — описано по общей практике;
  лимит ~16 контекстов на страницу и «отбирают самый старый» (по памяти); `usage`-подсказка «браузер может учесть» (по спецификации, не запускалось); Spector.js — описан по документации, не запускался; WebGPU (`GPURenderBundle`, `device.lost`) — по документации; `createBuffer` при потерянном контексте в Chrome возвращает объект (спецификация допускает `null`) — в тексте не утверждается; скорость копирования ≈ 35–40 ГБ/с — оценка из замера 4 МБ ≈ 110 мкс.

### 12 mini-three-core — ✅ (Opus, 2026-11-20)
Урок ~5 300 слов, 90 мин. Разделы: архитектура «данные без gl / склады при рендерере» (ASCII-схема, таблица mini-three ↔ Three.js r187, `WebGLProperties` = `WeakMap`), граф сцены
(`T · R · S`, Эйлер `XYZ` = `Rx · Ry · Rz`, `parent · local` на числах: солнце 90° → планета (0, 0, −3), обратный порядок → (3, 0, 0); три уровня с масштабом → (12, 2, 0); порядок обхода,
флаги Three.js в `deep`), `Geometries` (ленивое создание, 15 вызовов на куб, общие номера атрибутов через `bindAttribLocation` против VAO на геометрия × программа в Three.js, «кэш врёт»),
`Programs` (ключ — тексты шейдеров, `byMaterial` + `byKey`, `usedTimes`, `getProgramCacheKey` r187, значение против наличия, `getActiveUniform` → `setUniform` по типу),
`Renderer.render` (Flow из пяти шагов, `z = −(view · world)[14]`, таблица «когда писать какой uniform», `holds`), визуализация, таблица схемы `WebGLRenderer` r187 по исходникам,
⚒ отсечение / инстансинг / `BatchedMesh`, 5 вопросов «На собеседовании».
- **Библиотека** — `src/components/viz/webgl/minithree.ts`: строки `MT_MAT4`, `MT_OBJECT3D`, `MT_CLASSES`, `MT_SHAPES` (`boxGeometry`, `litMaterial`, `normalMaterial`), `MT_COMPILE`,
  `MT_SET_UNIFORM`, `MT_GEOMETRIES`, `MT_PROGRAMS`, `MT_RENDERER`, целиком — `MINI_THREE`. Решения задач 🔧 — ровно эти куски (импорт в `.ex.ts`), визуализация выполняет тот же текст.
  **Образец для 13:** расширять те же строки (текстуры, прозрачный список, `setSize`, `dispose`), а не копировать; при правке `MT_RENDERER` проверить замену в `BUGGY_RENDERER` (`.ex.ts` бросает при импорте, если она не сработала).
- Задачи (все с `walkthrough`): 🔧 `object3dTask` (M, **env js**), 🔧 `geometriesTask` (M, `demo`), 🔧 `programsTask` (M, `demo`), 🔧 `rendererTask` (S, `demo`), 🐞 `uniformCacheBug` (M: камера и цвет
  только при смене программы — правый куб красный и камера «замерзает» при одной программе), `solarSystemTask` (J, 96×96: орбита-группа, луна — ребёнок планеты); 3 квиза
  (`worldOrderQuiz`, `programKeyQuiz`, `uniformLifetimeQuiz`), 2 песочницы (`miniThreePlay`, `sceneGraphPlay`). Мутации: 37 ручных мутантов (Chrome и harness) — все пойманы (два выживших
  в первом прогоне — «материал каждому объекту» и «VAO без кэша» — закрыты тестами «три меша с одним материалом» и `bindVertexArray` = 0 во втором кадре).
- `MiniThreeViz` (`src/components/viz/webgl/`): граф сцены с галочками `visible`, ползунок орбиты, настоящий WebGL2 страницы (журнал `recordGl` среды), таблица вызовов кадр 1 / кадр 2,
  журнал выбранного кадра по объектам (метки `onBeforeRender`), переключатели «сортировка», «кэш программ», «кэш привязок» — меняют готовую библиотеку строкой из `DEMO_PATCHES` (показана рядом).
  `minithree.test.ts`: числа пяти режимов в Chrome (всё включено: кадр 1 — 106 вызовов, кадр 2 — 23: 2 `useProgram`, 2 VAO, 12 `uniform*`, 5 draw; без сортировки — 25 и 4 `useProgram`;
  без кэша программ — 197 / 32, 5 программ, 18 `uniform*`; без кэша привязок — 29, 5 + 5; всё выключено — 201 / 35), картинка во всех режимах попиксельно одинаковая, невидимая `orbit` → 3 draw;
  `groupCalls` / `frameStats`; матрицы против Three.js r187 в Node (локальная, мировая, обратная, проекция — до 1e-6).
- Сверено: матрицы mini-three = Three.js r187 (`makeRotationFromEuler`, `updateMatrixWorld`, `invert`, `PerspectiveCamera`) — опыт в Node; вызовы и пиксели — в Chrome (цвета lit: передняя грань
  × 0.787, верхняя × 0.883); Three.js r187 по исходникам: `WebGLRenderer.render` / `projectObject` / `renderObjects` / `renderObject` / `renderBufferDirect` / `setProgram` (`needsProgramChange`,
  `refreshProgram`, `_currentCamera`, `_currentMaterialId` сбрасываются в конце `render`), `WebGLPrograms.getProgramCacheKey` / `acquireProgram` / `releaseProgram`, `WebGLBindingStates.getBindingState`
  (геометрия → программа → wireframe), `WebGLObjects.update` (раз за кадр), `WebGLAttributes.createBuffer`, `WebGLUniforms.setValueM4` (`arraysEqual` — кэш значений), `painterSortStable`
  (`material.id`, не программа), `WebGLProperties` (`WeakMap`), `Object3D` (`matrixAutoUpdate`, `matrixWorldNeedsUpdate`, `frustumCulled`, `getWorldPosition` → `updateWorldMatrix(true, false)`),
  `compile` / `compileAsync` есть.
- В браузере: все режимы и галочки — числа = тест, «✓ настоящий WebGL2, ошибок нет»; ползунок орбиты мышью меняет картинку; консоль без ошибок; ASCII-схема архитектуры сужена (вылезала до 1205 px);
  375 px без переполнения.
- Не сверено: время компиляции «от единиц до сотен миллисекунд» (по общей практике, не мерили); что `renderer.compile` убирает фриз при первом показе (по документации); польза сортировки по
  программе против `material.id` на реальных сценах (рассуждение, не замер); «2000 деревьев: `InstancedMesh` против `Mesh`» — по устройству, без замера.

### 13 mini-three-features — ✅ (Opus проверил 2026-11-24; 2026-11-24, по очереди Sonnet; пишет и проверяет урок сам)
Урок ~4 900 слов (с кодом), 90 мин. Разделы: «Что добавляем» (таблица класс ↔ задача ↔ Three.js, `MiniThreeViz` как напоминание о ядре); **текстуры** (данные и копия на GPU, 2 × 2 пикселя на байтах, `uv`,
**слоты общие для всех программ** — таблица «программа / контекст» и порядок A, B, A, где `holds` из 12 врёт, квиз `slotQuiz`, `version` / `needsUpdate`, фильтр по умолчанию → чёрная текстура,
Three.js `setTexture2D`); **прозрачные объекты** (формула читает `dst`, таблица двух порядков — (191, 128, 64) против (128, 191, 64), два порядка сортировки, `setTransparent`: `blendFuncSeparate`,
`depthMask(false)` и возврат, квиз, Three.js: `transparent` = список + смешивание, `depthWrite` по умолчанию `true`); **размер** ⚒ (две единицы, `pixelRatio`, таблица памяти 1920 × 1080 при 1 / 2 / 3,
`setSize`, `viewport` сам не меняется, буфер при смене размера очищается, `ResizeObserver` в ⚒); **dispose** (таблица ресурс → кто создаёт → чем освобождать, числа: куб 648 Б, модель 100 000 вершин
≈ 3 МиБ, текстура 1024² = 4 МиБ; почему не сборщик мусора; событие `dispose` и подписка; три особенности `release`; Three.js и R3F); «Всё вместе» (песочница); «Что Three.js делает поверх» ⚒;
5 вопросов «На собеседовании» (прозрачность, как освободить память, ресайз и retina, чёрная текстура, как найти утечку).
- **Библиотека** — `src/components/viz/webgl/minithree.ts`, новые экспорты: `MT_TEXTURE` (`Texture` + `onDispose` / `dispose` у `Geometry`, `Material`, `Texture`), `MT_SHAPES_13` (`texturedBoxGeometry`, `planeGeometry`,
  `checkerTexture`, `texturedMaterial`, `glassMaterial`), `MT_TEXTURES` (`Textures`), `MT_MANAGED` (`ManagedGeometries`, `ManagedPrograms` — наследники складов из 12), `MT_RENDERER_13` (`Renderer extends BaseRenderer`:
  `setPixelRatio` / `setSize` / `getSize`, `sortLists`, `setTransparent`, `renderList`, `render`), `MT_BASE_12` (ядро 12 с `class Renderer` → `class BaseRenderer`), `MINI_THREE_13` (всё вместе). Ядро 12 не менялось
  (`MT_RENDERER` и тест `minithree.test.ts` как были); `ManagedPrograms` выдаёт `id` по счётчику (`byKey.size + 1` после `release` дал бы двойников).
- Задачи (все с `walkthrough`, `demo` там, где пишут класс): 🔧 `texturesTask` (M, `Textures.bind`), 🔧 `transparentTask` (M, `sortLists` + `setTransparent`), 🔧 `sizeTask` (J, `setSize` / `setPixelRatio` / `getSize`),
  🔧 `disposeTask` (S, три `release`), 🐞 `leakBug` (M, старая геометрия не освобождается); 3 квиза (`slotQuiz`, `transparentOrderQuiz`, `disposeQuiz`), 2 песочницы (`featuresPlay`, `leakPlay`).
  Заготовки — та же библиотека с вырезанным методом (`stub` с регулярным выражением; при несовпадении `.ex.ts` бросает при импорте).
- Мутации (`mut.mts`, 44 мутанта по пяти задачам, Chrome): первый прогон — 5 выживших («слот: только `stale`» — эквивалентен, пока слот не меняет другая текстура; два порядка непрозрачных — мутация попала в `BaseRenderer`, а не
  в `Renderer`; `setPixelRatio` с обновлением стиля — совпадали значения; нет теста на `depthMask(false)`; альфа экрана) — добавлены тесты «`needsUpdate` у текстуры из неактивного слота», «стиль страницы не затирается»,
  «запись глубины выключена в прозрачном проходе», альфа пикселя = 255 → выжило 0. Ловушка при мутациях: `replace` берёт **первое** вхождение — в сборке оно может оказаться в `BaseRenderer`.
- Сверено в Chrome (опыты `exp1`–`exp4`): `viewport` при смене размера буфера не меняется (`[3, 4, 10, 12]` остаётся); смена `canvas.width` очищает буфер до `(0, 0, 0, 0)`; удаление привязанной текстуры и VAO
  сбрасывает привязку в `null`; удалённая текущая программа остаётся рабочей (`CURRENT_PROGRAM` тот же, `DELETE_STATUS` = `true`), после `useProgram(null)` `isProgram` = `false`; порядок стёкол на белой стене:
  (191, 128, 64) против (128, 191, 64); ближнее первым **с** записью глубины — (255, 128, 128), зелёное пропало; `blendFunc` вместо `blendFuncSeparate` роняет альфа экрана (159 вместо 255); счёт вызовов кадра
  (текстурированный ящик + 2 стекла: кадр 2 — 27 вызовов, ни одного `bindTexture` благодаря кэшу слотов).
- Three.js r187 по исходникам: `Texture.needsUpdate` (`version++`), `flipY = true`, `TextureLoader` (`needsUpdate = true` в `onLoad`), `WebGLTextures.setTexture2D` (`__version !== version` → `uploadTexture`, иначе
  `state.bindTexture`) и `deallocateTexture` (`Source`, `usedTimes`), `WebGLRenderLists.push` (три списка), `painterSortStable` (`groupOrder`, `renderOrder`, `material.id`, `materialVariant`, `z`) и
  `reversePainterSortStable` (`z` по убыванию), `WebGLRenderer.renderScene` (opaque → transmissive → transparent), `WebGLState.setMaterial` / `setBlending` (непредумноженное `NormalBlending` =
  `blendFuncSeparate(SRC_ALPHA, ONE_MINUS_SRC_ALPHA, ONE, ONE_MINUS_SRC_ALPHA)`), `Material` (`transparent = false`, `depthWrite = true`), `WebGLRenderer.setSize` / `setPixelRatio`, `WebGLGeometries.destroyGeometry`
  (`bindingStates.releaseStatesOfGeometry`, снятие подписки), `WebGLRenderer.onMaterialDispose` → `releaseMaterialProgramReferences`, `WebGLInfo.memory`; R3F: `removeChild` → `disposeOnIdle`, `dispose={null}`,
  комментарий к `disposeRenderer` (контекст остаётся до сборки мусора).
- **Визуализации (Opus, 2026-11-26):** `BlendOrderViz` (после таблицы «Два порядка сортировки»): стена и три стекла на настоящем WebGL2 той же библиотекой `MINI_THREE_13`
  (сцена `ORDER_SCENE`), цвет и α каждого стекла, порядок `scene.add` перетаскиванием (pointer-события — мышь и палец), `sortObjects` «по расстоянию / как добавили», флажок «стёкла пишут глубину»;
  щелчок по картинке выбирает пиксель, под ней расчёт по шагам (покрытие, проверка глубины, `src · α + dst · (1 − α)` по каналам). Модель `blendorder.ts`, сверка `blendorder.test.ts` в Chrome:
  6 порядков × `sortObjects` × запись глубины со случайными цветами, сетка пикселей с шагом 6 (кроме краёв стёкол), допуск 1. Стена в визуализации **без света** (ровно белая), поэтому числа таблицы урока
  (191, 128, 64) / (128, 191, 64) / (255, 128, 128) получаются точно; в задаче `transparentTask` стена освещена (201). Модель на границе .5 даёт 192 вместо 191 — показано «на 1 отличается».
  `GpuMemoryViz` (перед `leakBug`): куб и плоскость с текстурой 1024², кнопки «сменить геометрию» / «сменить текстуру», флажок «dispose() у старой», режим «автоматически»; счётчики складов и живых объектов
  по журналу `recordGl` (create* − delete*), байты по складам, столбики по шагам (без `dispose` растут, с ним ровно), не больше 23 шагов, «сначала» — `loseContext`. Модель `gpumemory.ts`, сверка
  `gpumemory.test.ts` в Chrome (три последовательности). Обе проверены в браузере настоящей мышью (перетаскивание, щелчки, автоматический режим).
- Не сверено: что пустой слот даёт чёрный (по спецификации «непривязанная или неполная текстура читается как (0, 0, 0, 1)», отдельным опытом не проверяли); `colorSpace` и «блёклые цвета» (по документации Three.js,
  не запускалось); колонка памяти GPU в диспетчере задач Chrome и Spector.js (по памяти / документации); «сборщик мусора освободит WebGL-объекты когда-нибудь и без гарантий» (по общему знанию, не по тексту
  спецификации); `matchMedia` для смены `devicePixelRatio` (по общей практике); `Source`-общая текстура в Three.js — по исходникам `deallocateTexture`, не запускалось; пересечённые прозрачные объекты и `alphaTest`
  в вопросах «На собеседовании» — по документации Three.js, без опыта.

### 14 webgl-webgpu — ✅ (Opus проверил 2026-11-24; 2026-11-24, по очереди Sonnet; пишет и проверяет урок сам)
Урок ~5 000 слов (с кодом и таблицами), 60 мин, целиком ⚒ (`<Callout type="work">` первой строкой). Разделы: тот же треугольник на WebGL (песочница `triangleGlPlay`: 10 вызовов настройки,
5 в кадре) и на WebGPU (код целиком, 7 + 7 вызовов; Flow пути кадра); словарь WebGPU (таблица «объект → аналог в WebGL»); конвейер заранее и его кэш (`Pipelines.caches` Three.js); группы привязок;
раскладка структуры в uniform-буфере (правило, 12 измеренных структур, `UniformsGroup.byteLength` Three.js), смещение 256 и 64 КиБ; командный буфер и `submit` (квиз), таблица сообщений Chrome,
области ошибок, чтение картинки строками по 256 байт, ось y и глубина 0..1; связь с mini-three и `WebGPURenderer`; таблица поддержки браузерами; «Что мы не проверяли»; 5 вопросов «На собеседовании».
- Задачи (все env js, с `walkthrough`; мутации — 36 мутантов, выжил один эквивалентный: `setInt32` / `setUint32` пишут те же биты): 🔧 `readbackTask` (J: `alignUp`, `readbackLayout`, `unpadRows`),
  🔧 `layoutTask` (M: `layoutStruct`), 🔧 `packTask` (M: `packUniforms` через `DataView`, матрицы по столбцам), 🐞 `sceneBug` (M: `vec3f` «вплотную»), 🔧 `pipelineCacheTask` (S: стабильный ключ и счётчики);
  3 квиза (`submitQuiz`, `layoutQuiz`, `chooseQuiz`), 1 песочница `webgl`. Мутации показали дыру: ключ `k + ':'` вместо `JSON.stringify(k)` не ловился — добавлен тест «имя ключа с двоеточием».
- Сверено в Chrome 157 (macOS, Apple Silicon, Metal; без окна, защищённая страница `https://example.test/` через `page.route`): треугольник (центр (255, 128, 0, 255), угол (0, 0, 128, 255), как на WebGL),
  `getPreferredCanvasFormat` = `bgra8unorm`, пределы по умолчанию (`maxUniformBufferBindingSize` 65536, `minUniformBufferOffsetAlignment` 256, `maxBindGroups` 4, `maxBufferSize` 256 МиБ), размеры более 30 структур
  (по минимальному `minBindingSize`, который принимает `createBindGroup`), тексты ошибок (usage, `writeBuffer`, нет конвейера, двойной `submit`, формат цели, смещение 64, `bytesPerRow` 260 / 400 / 256, размер буфера
  1424 / 1423, привязка 40 против 48), `writeBuffer` с 3 байтами бросает `OperationError` сразу, одна строка без `bytesPerRow` проходит, ошибка WGSL `1:50`, нулевая строка буфера — верхняя,
  в Chrome 157 есть `uniform_buffer_standard_layout` (массив `array<f32, 4>` = 16 байт).
- Three.js r187 по исходникам: `Pipelines.caches`, `WebGPUPipelineUtils.createRenderPipeline` / `createRenderPipelineAsync` / `createBundleEncoder`, `UniformsGroup.byteLength` (`GPU_CHUNK_BYTES = 16`, `boundary`),
  `writeBufferAligned`, `WebGPUBackend` (`createCommandEncoder`, `beginRenderPass`, `submit(device, encoder.finish())`); `Matrix4.makePerspective`: ближняя плоскость в −1 (WebGL) и 0 (WebGPU) — запуском.
- Поддержка браузерами — `@mdn/browser-compat-data` 8.1.10 (`api.GPU`): Chrome / Edge 113 (Linux Intel Gen12+ с 144), Chrome Android 121, Firefox 141 (Windows; Apple Silicon 145 / 147; нет Linux и Mac Intel), Safari 26.
- **Визуализация (Opus, 2026-11-26):** `UniformLayoutViz` (после таблицы измеренных структур): поля структуры (тип, ↑ ↓ ✕, «+ поле»), линейка ячеек по 4 байта (строка — 16), пропуски заштрихованы,
  расчёт по шагам, `Float32Array` по раскладке, минимальный размер привязки; «вплотную» — что шейдер прочитает из буфера без выравнивания (вкладка 🐞 sceneBug: `lightPos` = (5, 6, 7), 40 против 48 Б).
  Модель `uniformlayout.ts`, сверка `uniformlayout.test.ts` с **WebGPU** в Chrome (https://example.test/ через `page.route`): минимальный буфер, который принимает `createBindGroup`, = размер модели для
  таблицы урока, sceneBug и 30 случайных структур. Проверена в браузере мышью.
- Не сверено: холст-версия WebGPU (`getContext('webgpu')`, `configure` — запускалась запись в текстуру); `uncapturederror` (событие в опыте не пришло); прежнее правило «шаг массива в uniform кратен 16»
  (по спецификации по памяти); поддержка на устройствах (только по BCD); цифры других видеокарт (`limits`, формат холста).
