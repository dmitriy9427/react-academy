# Очередь задач для Opus

Сложное: движок песочницы, новые среды выполнения, новые визуализации, модули с графикой, проверка работы Sonnet.
Брать первую невыполненную задачу, но **сначала** разобрать «Запросы от Sonnet» — они блокируют её очередь.

## Запросы от Sonnet

(Sonnet записывает сюда: урок, что нужно — визуализация / правка движка / новая среда — и зачем. Opus делает,
отмечает `[x]` и пишет, где лежит результат.)

- [x] Модуль 44 готов: проверить и добавить в WALKTHROUGH_REQUIRED (уроки 01–04, все задачи с `walkthrough`).
- [x] Модуль 45 готов: проверить и добавить в WALKTHROUGH_REQUIRED (уроки 01–04, все exercise с `walkthrough`).
- [x] Модуль 29 готов: проверить и добавить в WALKTHROUGH_REQUIRED (уроки 01–05, все exercise с `walkthrough`).
- [x] Модуль 31 готов: проверить и добавить в WALKTHROUGH_REQUIRED (уроки 01–05, все exercise с `walkthrough`).
- [x] Модуль 46 готов: проверить и добавить в WALKTHROUGH_REQUIRED (уроки 01–05, все exercise с `walkthrough`).
- [x] Модуль 30 готов: проверить и добавить в WALKTHROUGH_REQUIRED (уроки 01–05, все exercise с `walkthrough`).
- [x] Модуль 32 готов: проверить и добавить в WALKTHROUGH_REQUIRED (уроки 01–05, все exercise с `walkthrough`).
- [x] Sequence: сообщение с `from === to` (самовызов) рисуется кривой зелёной фигурой вместо петли-стрелки; видно в 49/04 («проверки») и 49/03 (`dialog.showOpenDialog + fs.readFile`), также в 47/48. Нужна нормальная петля у линии актора.
- [x] Модуль 49 готов: проверить и добавить в WALKTHROUGH_REQUIRED (уроки 01–04, все exercise с `walkthrough`).
- [x] Модуль 47 готов: проверить и добавить в WALKTHROUGH_REQUIRED (уроки 01–06, все exercise с `walkthrough`).
- [x] Модуль 48 готов: проверить и добавить в WALKTHROUGH_REQUIRED (уроки 01–05, все exercise с `walkthrough`).
- [x] Модуль 50 готов (папки 50-levels, 51-senior-skills, 52-interviews, 53-learning; 6 уроков): проверить и добавить в WALKTHROUGH_REQUIRED (все exercise с `walkthrough`).
- [x] Модуль 33 готов (33-animation-basics, 6 уроков; 01, 04, 06 — Opus): проверить и добавить в WALKTHROUGH_REQUIRED (все exercise с `walkthrough`).
- [x] Модуль 37 готов (37-math, 8 уроков; 01, 05, 07 — Opus): проверить и добавить в WALKTHROUGH_REQUIRED (все exercise с `walkthrough`). Визуализации/песочницы модуля в браузере Sonnet не открывал — стоит пройтись (особенно baryDemo и noiseDemo в 37/08).
- [x] Модуль 22 готов (22-bundlers, 6 уроков): проверить и добавить в WALKTHROUGH_REQUIRED (все exercise с `walkthrough`). Лабы проверены на реальных esbuild 0.28, webpack 5.112, Vite 8.3.5.
- [x] Модуль 23 готов (23-packages, 4 урока): проверить и добавить в WALKTHROUGH_REQUIRED (все exercise с `walkthrough`).
- [x] Модуль 24 готов (24-quality, 4 урока): проверить и добавить в WALKTHROUGH_REQUIRED (все exercise с `walkthrough`). Лабы прогнаны на реальных ESLint 10.14, Prettier 3.9, jscodeshift 17.4, git 2.50.
- [x] Модуль 25 готов (25-git, 4 урока): проверить и добавить в WALKTHROUGH_REQUIRED (все exercise с `walkthrough`). Лабы прогнаны на git 2.50.1 и Node 24.12; модели сверены с настоящим git (merge-file, merge-base, hash-object, write-tree, commit-tree, rebase, rev-list, reflog, bisect, describe).
- [ ] Модуль 26 (Docker), уроки 01–08: проверка и `WALKTHROUGH_REQUIRED` — сделано (см. «Сделано»). **Осталось только прогнать лабы — ждёт решения пользователя об установке Docker.** При прогоне `cacheLab` проверить шаг с `big.bin` (переписан под BuildKit, не запускался). **Лабы не прогонялись** — на машине автора нет `docker`. Прогнать на машине с Docker 24+ все восемь лаб (`containersLab`, `dockerfileLab`, `cacheLab`: `content/26-docker/0N-*.ex.ts`), сверить `check.sample` с настоящим выводом (особенно: формат строк `#N время текст` в `docker build --progress=plain`, строка `transferring context`, число строк `CACHED` во второй сборке, вывод `docker history`) и поправить правила, если расходятся. Когда модуль 26 будет готов целиком — проверить и добавить в WALKTHROUGH_REQUIRED. Добавились лабы 04–06: `multiStageLab` (04-multi-stage), `nginxLab` (05-nginx-spa: `curl`, gzip, заголовки; проверить `Content-Encoding: gzip` для `text/javascript` на актуальном `nginx:alpine`), `runtimeLab` (06-runtime-config: `/docker-entrypoint.d/`, `envsubst`, текст ошибки `API_URL is required` в `sample`). Добавились лабы 07–08: `composeLab` (07-compose-dev: `docker compose up -d 2>&1`, строки `Container …-api-1 Healthy` / `…-web-1 Started`, формат `docker compose ps` с `(healthy)` в STATUS, `docker compose exec web wget` к `http://api:3000`, строки `Removed` в `down`; сверить на актуальном Compose v2, форматы строк прогресса могут отличаться) и `securityLab` (08-image-security-ci: `uid=0` / `uid=1000`, `docker history --no-trunc` печатает `ARG NPM_TOKEN=abc123` — сверить, как BuildKit показывает ARG). Модуль 26 готов целиком: проверить и добавить в WALKTHROUGH_REQUIRED (уроки 01–08, все exercise с `walkthrough`).
- [ ] Модуль 27 (CI/CD): лаба 01 `actionsLab` прогнана (2026-11-07, подробности в плане модуля). **Осталось:** лабы 02 и 03 создают свои репозитории `pipe-lab`, `preview-lab`: уточнить у пользователя, можно ли; удалить `ci-lab` с согласия пользователя (нужно `gh auth refresh -s delete_repo`); дописывать лабы новых уроков. Исходное описание: Прогнать шаги (workflow с матрицей Node 20/22, красный тест, секрет в логе) и сверить формат вывода `gh run list --json conclusion --jq`, `gh run view --json jobs --jq '.jobs[].name'`, `gh run view --log | grep "value:"`; после — поправить `sample`. Лаба урока 02 (`pipelineLab`: 4 jobs, артефакт `dist`, `concurrency`, два быстрых push → `success` и `cancelled`) тоже не прогонялась: сверить вывод `gh run view --json jobs --jq '.jobs[] | .name + " " + .conclusion'`, `gh run view --log | grep "build of run"`, `gh run list --limit 2 --json conclusion`. Лаба урока 03 (`previewLab`: workflow на `pull_request` с типами `opened`/`synchronize`/`reopened`/`closed`, `gh pr comment --edit-last --create-if-none`, проверка `gh pr view --json comments --jq '(.comments | length), .comments[-1].body'`, закрытие PR через `gh pr close 1`) тоже не прогонялась: сверить, что флаг `--create-if-none` есть в актуальном `gh`, что `.comments[-1]` работает в `--jq`, и формат вывода. Дописывать сюда лабы уроков 04–06. (Лаба урока 04 и лаба урока 05 `releaseLab` прогнаны на Node 24, нужен только он.)
- [x] Сделано: `src/components/viz/ci/`, вставлено в 27/01, 02, 03, 05; таблица GitHub Actions и GitLab CI в 27/01. Пожелание пользователя (2026-11-07): в модуле 27 показывать **картинки/скриншоты**, чтобы видеть, как выглядит CI (вкладка Actions со списком запусков и красным/зелёным значком, граф jobs с `needs`, страница превью-деплоя с комментарием в PR, панель canary). Нужна новая визуализация (например, `PipelineView` — имитация страницы запуска с jobs и статусами, управляемая данными) или набор SVG-иллюстраций; Sonnet их не делает. Заодно вопрос пользователя «GitHub Actions и GitLab CI идентичны?»: нет, идеи общие (пайплайн, jobs, кэш, артефакты, секреты), синтаксис разный (`.gitlab-ci.yml`, `stages`, `needs`, `rules`, `cache`/`artifacts`, runner'ы, встроенный реестр образов). Нужен либо урок-сравнение, либо таблица соответствий в 27/01 — решить при разборе.
- [ ] Модуль 27 готов (27-cicd, 6 уроков): проверить и добавить в WALKTHROUGH_REQUIRED (все exercise с `walkthrough`). Лаба 27/06 `leakLab` прогнана на git 2.50.1 (нужен только Git); лабы 27/01–03 всё ещё не прогонялись (см. строку выше), 27/04 и 27/05 прогнаны на Node 24.

- [ ] Модуль 28 готов (28-observability, 4 урока): проверить и добавить в WALKTHROUGH_REQUIRED (все exercise с `walkthrough`). Лабы прогнаны на Node 24.12, esbuild 0.28.2, OpenTelemetry (api 1.9.1); лаба 28/02 шаг 4 (PerformanceObserver в браузере) не прогонялась. Визуализации модуля в браузере Sonnet не открывал.

## Очередь

- [ ] **Иллюстрации во всех разделах (требование пользователя, 2026-11-07).** В каждом уроке ученик должен видеть, как это выглядит на самом деле: интерфейс инструмента, результат команды, схему механизма, а не только текст и код. Новые уроки — сразу с иллюстрациями; готовые — дорабатывать. Как делать:
      (1) сначала пройти модули и составить список «урок → что показать → есть ли визуализация», записать его сюда; начинать с модулей про инструменты, где без картинки хуже всего: 21 e2e, 22–25, 26 Docker, 28, затем 29–32, 46–49 и остальные;
      (2) новые визуализации и иллюстрации делает Opus, вставлять готовые могут и Sonnet, и Opus;
      (3) образец — `src/components/viz/ci/`: интерактивная имитация на данных из урока, с подписью, что это схема, а не снимок экрана. Настоящие скриншоты — только там, где есть что снять без внешних действий: снимать через `playwright-core` своё приложение, Storybook, DevTools и хранить в репозитории. Снимки чужих сервисов из аккаунта пользователя — только с его согласия;
      (4) проверять каждую настоящей мышью и глазами, числа брать из примеров урока, не менять логику задач.

- [ ] **Проверка модулей Sonnet** — после каждого готового модуля: выборочно 2–3 задачи (заготовка, тесты не
      проверяют реализацию, разбор понятен), глубина теории, введение, понятность джуну (прочитать хотя бы один урок
      целиком и выписать необъяснённые термины и аббревиатуры, в статье и в `.ex.ts`); добавить модуль в `WALKTHROUGH_REQUIRED`
      (`content/content.test.ts`). Найденные проблемы — исправить или вернуть Sonnet задачей в SONNET-TASKS.md.
- [x] **Формат «лаба» 🧪** для части IV (22–28) и частей 29: то, что не запускается в браузере (CLI, Docker, CI,
      Git). Новый тип контента и компонент: пошаговая лабораторная (команды, ожидаемый вывод, самопроверка через
      вопросы или проверку вставленного вывода). Типы — `src/data/types.ts`, тест контента, образец в TEMPLATE.md.
      После этого снять пометку в SONNET-TASKS.md.
- [ ] **33–36 Анимации:** GSAP и Motion в рантайме превью (`src/preview/runtime.tsx`), визуализации кривых
      easing, таймлайна, FLIP, Canvas 2D/SVG. Модули писать самому или: инфраструктура + план → уроки Sonnet.
      Модуль 33: план — [modules/33-animation-basics.md](modules/33-animation-basics.md); 01 ✅, 04 ✅, 06 ✅. Opus по 33
      закончил; 02, 03, 05 — в очереди Sonnet. Затем 34 GSAP, 35 Motion, 36 Canvas/SVG.
      **Модуль 34 (не закоммичено):** `gsap`, `@gsap/react`, `motion` подключены; план — [modules/34-gsap.md](modules/34-gsap.md); 34/01 ✅.
      34/02 ✅ (`TimelineViz`). Уроки 03, 04, 06–14 — в очереди Sonnet. **Следующий шаг Opus:** 34/05 с `ScrollTriggerViz`.
- [ ] **37–41 Математика, графика, WebGL, Three.js, R3F:** интерактивные визуализации векторов и матриц, среда с
      canvas/WebGL в iframe, three и @react-three/fiber в превью.
      Сделано: `three`, `@react-three/fiber`, `@react-three/drei` в превью (ленивая загрузка, `src/engine/react-env.ts`);
      визуализации `VectorViz`, `UnitCircle`, `MatrixViz`; план модуля 37 — [modules/37-math.md](modules/37-math.md);
      37/01 ✅, 37/05 ✅ (`SpacesViz`), 37/07 ✅ (`CurveViz`). Opus по 37 закончил; 37/02, 03, 04, 06, 08 — в очереди Sonnet. Затем планы 38–41: 38 — растеризатор на
      пиксельном буфере (задачи `js`, показ — canvas в `Playground`); 39 — WebGL: задачи на чистых функциях (буферы,
      матрицы, разбор лога компиляции), живой WebGL — в `Playground` (в happy-dom WebGL нет: если нужны проверяемые
      WebGL-задачи — среда с заглушкой `WebGL2RenderingContext` или проверка в браузере); 40 — Three.js: React-задачи
      на математике, `BufferGeometry`, `Object3D`, `Raycaster` (работают без WebGL); 41 — R3F: сцены в `Playground`,
      задачи — reconciler-модели на JS и логика `useFrame` с подставным временем.
- [ ] **42 Шейдерная песочница** (своя, WebGL2 + GLSL: редактор, uniforms, ошибки компиляции с номерами строк) и
      курс шейдеров.
- [ ] **43 Разработка игр** (игровой цикл, ввод, коллизии, ECS — на canvas-среде из 37–41).

## Сделано

(дата, задача, где результат)

- 2026-11-07 — лаба 27/01 на настоящем GitHub (см. план модуля 27); таблица GitHub Actions и GitLab CI сверена с документацией; версии действий в курсе обновлены по релизам и запуску; в `content/content.test.ts` новая проверка: YAML из статей и лаб разбирается парсером (`yaml` в devDependencies), она нашла 3 места.

- 2026-11-07 — падала страница 27/04: `{ status, body, … }` без обратных кавычек в MDX выполнялось как JS (`body is not defined`), а тесты это не видели. Исправлено; в `content/content.test.ts` новая проверка всех уроков: фигурные скобки в тексте только в обратных кавычках. `@mdx-js/mdx` добавлен в devDependencies.

- 2026-11-07 — 34/02 timeline: модель `src/components/viz/anim/timeline.ts` с тестом-сверкой с GSAP, визуализация `TimelineViz` (CSS в `viz-anim.css`, регистрация в `mdx-components.tsx`), урок `content/34-gsap/02-timeline.{mdx,ex.ts}` (5 задач, квиз, песочница). Проверено в headless Chrome. Подробности — в плане модуля. Не закоммичено (модуль не готов).

- 2026-11-07 — проверка модуля 26 (8 уроков): введения, ссылки, разборы на месте; тесты 255 зелёные; 26 в `WALKTHROUGH_REQUIRED`. Мутации 588/627, значимые дыры возвращены Sonnet. Читан целиком 03, выборочно начало 05: исправлено утверждение про передачу всего контекста (неверно для BuildKit; 02, 03) и шаг лабы `cacheLab`, где `big.bin` не передался бы и ученик не прошёл бы проверку; также «второй» Dockerfile. Лабы не прогонялись: нет Docker.

- 2026-11-07 — GSAP и Motion в превью, 34/01 tweens-ease: `gsap`, `@gsap/react`, `motion` в `LAZY_MODULES` (`src/engine/react-env.ts`, `withDefaultInterop` — иначе
  `import gsap from 'gsap'` давал весь модуль), `optimizeDeps`, тесты в `react-env.test.ts`; план `docs/modules/34-gsap.md` (14 уроков) с правилами проверки на настоящем GSAP;
  урок `content/34-gsap/01-tweens-ease.{mdx,ex.ts}` (6 задач, 2 квиза, песочница). 34 добавлен в `WALKTHROUGH_REQUIRED`. `npm test` 3361, typecheck, vite build — зелёные; песочница проверена в headless Chrome. Не закоммичено (модуль не готов). Предупреждение React про `act` в превью позже убрано: `react-env.ts` включает тестовую среду только в `runReactTests`.

- 2026-11-07 — проверка модулей 22–25, 33, 37, 50 (38 уроков, 163 exercise): у всех уроков введение по шаблону, битых ссылок нет, у всех
  exercise разбор ≥3 шагов, заготовки без решения; выборочно читана теория (33/02, 50/01, 25/04). `WALKTHROUGH_REQUIRED` →
  `/^\.\/(09|1[0-6]|2[2-59]|3[0-37]|4[4-9]|5[0-3])-/`. Новая проверка — мутации решений (`docs/snippets/mutate.mts`): 160 задач из 163
  (не проверены `eulerThree` — react-среда, `miniGit` и `codeMap` — мутанты роняют прогон). Добавлены тесты в 12 задачах (37/05, 37/06, 37/08, 33/03, 33/04, 33/06, 51/01,
  51/02, 53/01), остальное возвращено Sonnet задачей «Дыры в тестах». Баг движка: `toBeCloseTo` принимал `null` за 0 (`src/engine/expect.ts`,
  тест в `engine.test.ts`). В браузере: песочницы 37/01–08 и 33/01–06 без ошибок и переполнения, baryDemo и noiseDemo 37/08 сверены с ручным
  расчётом; интерактив остальных песочниц не проверялся. `npm test` 3312, typecheck, vite build — зелёные. Не закоммичено.

- 2026-11-01 — 37/07 curves: модель `src/components/viz/math/curves.ts` (+ `curves.test.ts`: де Кастельжо = Бернштейн,
  касательная, разбиение, Catmull-Rom Барри — Голдмана с alpha и выброс при α = 0, B-сплайн, таблица длин дуги),
  визуализация `CurveViz.tsx` (CSS `cv-*` в `viz-math.css`, регистрация в `mdx-components.tsx`) — режимы «де Кастельжо
  и разбиение», «сплайн через точки», «равномерное движение»; в браузере: B(0.35) совпадает с ручным расчётом, быстрые
  стрелки без устаревшего state, NaN нет, на 375 px без переполнения. Урок `content/37-math/07-curves.{mdx,ex.ts}`:
  deCasteljau M, splitBezier + flatten M, catmullRom M, 🔧 createPath S, 2 квиза, песочница pathRunner. `npm test` 2375,
  typecheck, vite build — зелёные. Не закоммичено (модуль 37 не готов).

- 2026-11-01 — 37/05 spaces-projection: модель `src/components/viz/math/spaces.ts` (+ `spaces.test.ts`: базис камеры,
  world ↔ view, перспектива/орто, NDC z, шаг глубины, луч из пикселя), визуализация `SpacesViz.tsx` (CSS в
  `viz-math.css`, регистрация в `mdx-components.tsx`) — режимы «цепочка пространств» и «глубина и точность»; в браузере:
  числа по цепочке совпадают с ручным расчётом, за камерой — «w ≤ 0» и полигон в NDC скрыт, target на камере — подсказка
  без NaN, на 375 px без переполнения; исправлен устаревший state при быстрых нажатиях стрелок. Урок
  `content/37-math/05-spaces-projection.{mdx,ex.ts}`: lookAt M, perspective M, projectToScreen M, 🔧 screenToRay S,
  2 квиза, песочница «каркас куба без WebGL». `npm test` 2343, typecheck, vite build — зелёные. Не закоммичено
  (модуль 37 не готов).

- 2026-11-01 — 33/06 springs-a11y: модель `src/components/viz/anim/spring.ts` (+ `spring.test.ts`: точное решение, явный и
  полунеявный Эйлер, время покоя, `linear()`), визуализация `SpringViz.tsx` (CSS в `viz-anim.css`, регистрация в
  `mdx-components.tsx`) — режимы «Параметры» и «Прерывание»; в браузере: явный Эйлер на 1/15 разносится, полунеявный нет,
  WAAPI принимает сгенерированный `linear()`, без NaN при c = 0, на 375 px без переполнения. Урок
  `content/33-animation-basics/06-springs-a11y.{mdx,ex.ts}`: motionPreference J, springStepEx M, settleTimeEx M,
  springToLinearEx M, 🔧 createSpring S, 3 квиза, песочница useSpring + reduced motion. `npm test` 2313, typecheck, vite
  build — зелёные. Не закоммичено (модуль 33 не готов).

- 2026-11-01 — 33/04 flip: визуализация `FlipViz` (`src/components/viz/anim/FlipViz.tsx`, CSS в `src/styles/viz-anim.css`,
  регистрация в `mdx-components.tsx`): список по шагам F/L/I/P с числами, авто-режим с прерыванием, добавление/удаление,
  режим «Масштаб» с контр-масштабом; в браузере: Invert совпадает с First до пикселя, повторный клик посреди полёта — без
  рывка, первый кадр карточки = старый размер, аватар с контр-масштабом 44×44, на 375 px без переполнения. Урок
  `content/33-animation-basics/04-flip.{mdx,ex.ts}`: invertDelta J, flipPlan M, counterScale M, 🔧 createFlip S, 2 квиза,
  песочница useFlip. `npm test` 2277, typecheck, vite build — зелёные. Не закоммичено (модуль 33 не готов).

- 2026-11-01 — 37–41, инфраструктура и 37/01 vectors: `three@0.187`, `@react-three/fiber@9.8`, `@react-three/drei@10.7` в
  зависимостях; в `src/engine/react-env.ts` — `LAZY_MODULES` и `loadLazyModules` (грузятся, только если код их
  импортирует; в сборке — отдельные чанки, основной бандл и preview не выросли), тесты в `react-env.test.ts`; в браузере
  R3F `<Canvas>` создаёт WebGL2-контекст в превью. Визуализации `src/components/viz/math/` (`Plane`, `VectorViz`,
  `UnitCircle`, `MatrixViz`, `math2d.ts` + тест), CSS `src/styles/viz-math.css`; в браузере проверены режимы, клавиатура,
  пресеты, отсутствие NaN. План `docs/modules/37-math.md` (8 уроков), урок `content/37-math/01-vectors.{mdx,ex.ts}`
  (vec3 J, inFieldOfView M, reflect M, pointInTriangle M, 🔧 shadeTriangle S, 2 квиза, песочница со сферой по Ламберту).
  37 добавлен в `WALKTHROUGH_REQUIRED`. `npm test` 2253, typecheck, vite build — зелёные. Не закоммичено (модуль не готов).

- 2026-11-01 — 33/01 transitions-easing: план модуля 33 (`docs/modules/33-animation-basics.md`), урок
  `content/33-animation-basics/01-transitions-easing.{mdx,ex.ts}` (tweenValue, steps, cubicBezier, keyframeAt,
  🔧 createTweener, 2 квиза, песочница transition/keyframes/@starting-style). Новая визуализация `EasingCurve`
  (`src/components/viz/anim/`, `src/styles/viz-anim.css`): ручки мышью и стрелками, пресеты, шкала времени, сравнение
  с настоящим CSS-переходом; `bezier.ts` + тест; в браузере CSSTransition на 50% = 1.0874 = наш расчёт. 33 добавлен в
  `WALKTHROUGH_REQUIRED`. `npm test` 2220, typecheck, vite build — зелёные. Не закоммичено (модуль не готов).

- 2026-11-01 — проверка модулей 30, 31, 32, 46, 47, 48, 49: у всех 35 уроков введение по шаблону («О чём урок и зачем»,
  «В этом уроке», «Нужно знать»), 1000–2600 слов, битых ссылок `/learn/…` нет; у всех 111 exercise есть разбор
  (≥3 шагов), заготовки без решения, тесты поведенческие (выборочно читал 31/02, 30/04 types, 48/01–02). Возвращать
  Sonnet нечего. `WALKTHROUGH_REQUIRED` → `/^\.\/(09|1[0-6]|29|3[0-2]|4[4-9])-/`.
- 2026-11-01 — Sequence, самовызов: `fill` из `.seq-req/.seq-res` перекрывал `fill="none"` у петли (`path.seq-line
  { fill: none }` в `src/styles/viz.css`); петля со скруглениями, самовызов по умолчанию `req`, у крайнего правого
  актора подпись слева (`src/components/viz/Sequence.tsx`). Чинит 9 диаграмм курса (01/11, 01/12, 04/05, 19/05,
  21/01, 21/04, 49/03, 49/04). `npm test` 2187, typecheck — зелёные.

- 2026-11-01 — проверка модулей 29, 44, 45: выборочно проверены задачи (заготовки без решения, поведенческие тесты, разборы
  есть у всех exercise); `WALKTHROUGH_REQUIRED` в `content/content.test.ts` расширен на `29|44|45`, `vitest run content` — 1487 тестов зелёные.
- 2026-11-01 — формат «лаба» 🧪: тип `LabDef` и хелпер `lab()` (`src/data/types.ts`), компонент `src/components/Lab.tsx`
  (шаги, файлы, команды с копированием, проверка вставленного вывода и вопросы; прогресс шагов в черновиках),
  проверка `src/engine/lab.ts` + `lab.test.ts`, проверки лаб в `content/content.test.ts`, образец в TEMPLATE.md,
  живая лаба `serverLab` в 29/05 (эталон снят с реального запуска). Попутно: модуль 29 не был виден в приложении
  (`29-node` в curriculum против папки `29-nodejs`) — исправлено, добавлен тест на совпадение папок и slug.
  `npm test` 1519, typecheck, vite build — зелёные.
