# Следующая сессия — начинать отсюда

**Модуль 41 R3F готов и закоммичен ✅** (Opus, 2026-11-18): все 14 уроков ✅, проверка уроков Sonnet — раздел «Проверка
уроков Sonnet» в конце [modules/41-r3f.md](modules/41-r3f.md).

**Очереди пусты.** Sonnet — открытых задач нет; Opus — остались только задачи, которые ждут решения пользователя:
- модуль 26 (Docker): прогнать лабы — нужна установка Docker;
- модуль 27 (CI/CD): лабы 02 и 03 создают репозитории `pipe-lab`, `preview-lab` на GitHub — нужно согласие;
- отложенное до конца этапа 5: «Иллюстрации во всех разделах» и «Проверка модулей Sonnet».

Следующую сессию выбирает пользователь: пробное собеседование («проведи собеседование по волне N» →
[MOCK-INTERVIEW.md](MOCK-INTERVIEW.md)), сессия 3D-трека («3D-трек: …» → [3D-TRACK.md](3D-TRACK.md)) или новый модуль по
его команде (тогда — сначала план `docs/modules/<NN-slug>.md`).

## Состояние рабочего дерева

Чисто после коммита модуля 41 (проверить `git status`).

## Проверка

```bash
NO_COLOR=1 npm test 2>&1 | grep -E "^ +(Tests|Test Files)|FAIL"
npm run typecheck 2>&1 | tail -5
npx vite build 2>&1 | tail -3
```

## Находки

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

