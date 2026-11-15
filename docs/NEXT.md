# Следующая сессия — начинать отсюда

Модуль 42 закончен: все 20 уроков ✅ (последний — 42/14 textures, Opus 2026-11-15: среда текстур + урок). Модули 40 и 42
готовы целиком, не закоммичены. Очередь Sonnet пуста: новых уроков нет; хвост этапа 5 и «Самодостаточность 22–53» —
только по команде пользователя. Блокирующих «Запросов от Sonnet» нет.

## Что дальше (решает пользователь)

- **Коммит модулей 40 и 42** (и остального незакоммиченного) — по решению пользователя: перед ним `npm test`,
  `npm run typecheck`, `npx vite build`.
- Лабы 26 (Docker) и 27 (CI/CD) в OPUS-TASKS ждут решений пользователя (установка Docker, создание репозиториев).
- Следующая задача очереди Opus — **43 Разработка игр**; по CLAUDE.md новые уроки 34–43 до оффера не писать — брать только
  по прямой команде.

## Находки (для будущих уроков three)

- **Не создавать в панели браузера много `WebGLRenderer` для проверок**: больше ~16 контекстов — Chrome гасит старые (в том числе песочницу), а после нескольких потерь блокирует WebGL во всём приложении до перезапуска. Проверочный рендерер — один, и в конце `renderer.dispose(); renderer.forceContextLoss()`. В панели `three` грузится так: `await import('/node_modules/three/build/three.module.js')`.
- `three/webgpu`, `three/tsl` и `three/addons` **не в `LAZY_MODULES`** (`src/engine/react-env.ts`): в песочнице и тестах их не подключить. В Node их можно запустить `node x.mjs` с абсолютным путём к `build/three.*.js`.
- Поведение шейдеров three сверять по `node_modules/three/src/renderers/shaders/ShaderChunk/*.glsl.js` и `src/renderers/webgl/*.js`.
- Холст в песочнице: `renderer.domElement.style.cssText = 'display:block;width:100%;height:100%'` + `setSize(w, h, false)`.
- Для скриптов правок документов с кириллицей: `python3` через heredoc с `# -*- coding: utf-8 -*-` и `io.open(..., encoding='utf-8')`; числа для текста урока — `npx tsx` скрипт в scratchpad, импортируя модель визуализации.
- Тесты в happy-dom без вёрстки и WebGL; в `.ex.ts` внутри обычных строк `'…'` кавычка `\'`; `env: 'js'` — без `export` в заготовке; задачи `env: 'react'` проверяет `content/react.test.ts`.

- Мутанты шейдерных задач: ошибка, которая проявляется только на отрицательных координатах (`uvec2(p)` вместо `uvec2(ivec2(floor(p)))`), выживает, если холст задачи целиком в положительной четверти, — центрировать сетку задачи. Замеры на GPU для текста (сколько разных значений, гистограмма) — тем же временным тестом: `render` большого размера и `throw new Error(JSON.stringify(...))`, ошибку теста писать в scratchpad.
- Панель браузера: клик по `ref` прокручивает страницу к элементу; скриншот сразу после клика может показать кадр до перерисовки — проверять состояние через `aria-selected`/текст, потом смотреть. Кадр скриншота 800×600 при окне 1024×768 — координаты для `hover` переводить множителем 0.78.
- Текстуры в песочнице (42/14): `textures` задачи **не** попадает в тесты — `render({ textures: … })` передавать явно
  (своя картинка — тем же объектом через `${JSON.stringify(...)}`). Сетка задачи с `fract`/скачками координат: шов от
  mipmap виден в тесте, только если скачок попадает **внутрь** квадрата 2×2 (на 100×100 при 3 копиях — да, на 96×96 —
  нет: границы на чётных столбцах). Выборку с NEAREST в тестах ставить там, где точки не попадают на границы texel.


## Состояние рабочего дерева

Не закоммичено: урок 42/14 (`14-textures.*`), среда текстур (`src/engine/glsl.ts`: `TEXTURE_UNIFORMS`, `textureImage`,
`uploadTexture`, `bindTextures`, `textureRequests`; `ShaderCanvas.tsx` — `textures`; `ShaderPlayground.tsx` —
`useTextureState`, `TextureControls`; `ShaderExercisePreview.tsx`, `Playground.tsx`, `src/data/types.ts` —
`TextureConfig`; CSS в `viz-shader.css`; тест среды в `glsl.test.ts`), уроки 42/10, 42/07, 42/03, проверка модулей 40 и
42, уроки волн 1–5, визуализации, тренажёр, правки docs, модули 34, 40, 42. Модули 02 и 03 после этапа 5 не целиком ✅ —
коммит модуля невозможен; коммит — по решению пользователя.

## Проверка

```bash
NO_COLOR=1 npx vitest run content/shader.test.ts content/content.test.ts content/react.test.ts -t "42-" --reporter=dot 2>&1 | tail -5
NO_COLOR=1 npx vitest run content/content.test.ts src/data src/components/viz/shader src/engine/glsl.test.ts --reporter=dot 2>&1 | tail -4
npm run typecheck 2>&1 | tail -5
```
