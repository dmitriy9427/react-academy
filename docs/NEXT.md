# Следующая сессия — начинать отсюда

**Очередь Sonnet пуста.** Модуль 43 (игры) готов целиком: 20 уроков ✅, проверка уроков Sonnet — раздел в конце
[modules/43-gamedev.md](modules/43-gamedev.md), закоммичен (2026-11-17, Opus).

Дальше — **решение пользователя**: какой модуль начинать. Кандидаты из очереди Opus ([OPUS-TASKS.md](OPUS-TASKS.md), «Очередь»):
35 Motion, 36 Canvas/SVG, планы 38 (растеризатор), 39 (WebGL), 41 (R3F); либо лабы 26 (Docker) и 27/02–03 — ждут ответа
пользователя про установку Docker и создание репозиториев. Новый модуль начинает Opus: среда (если нужна), план
`docs/modules/<NN-slug>.md`, урок-образец, затем задачи Sonnet в SONNET-TASKS.md. Не забыть сессию 3D-трека
([3D-TRACK.md](3D-TRACK.md)) — каждая пятая.

Находка этой сессии: **WebFetch и WebSearch работают напрямую** (запрещён был только запуск через субагента) — факты
сверять по документации, а не помечать «не сверено».

## Важное про среду `game` (подробно — в плане модуля)

- Код ученика — обычный JS с глобалами: `ctx`, `width`, `height`, `keys` (Set по `KeyboardEvent.code`), `mouse`,
  `addEventListener('keydown' | 'keyup' | 'mousedown' | 'mouseup' | 'mousemove' | 'blur', fn)`, `requestAnimationFrame`
  (виртуальное время), `performance.now`, `runGame({ update(dt), draw(alpha), step, maxFrame })`.
- Тесты задачи `env: 'game'`: те же глобалы, холст — самописец (`ctx.calls`, `ctx.callsOf('fillRect')`), помощники
  `advance(ms, frames)` / `advance([..])`, `press(code)`, `release(code)`, `pointer(type, x, y)`, `stats()`, `createRecorder(w, h)`.
  `demo` в тестах не выполняется.
- Тест контента прогоняет каждую игровую песочницу и `solution + demo` 180 кадров с нажатиями и рывком 300 мс — без ошибок и с
  рисованием. В headless нет `OffscreenCanvas` (в 43/18 для слоя сделан запасной вариант на `ctx`).
- Модуль 43 в `WALKTHROUGH_REQUIRED`: у каждой задачи — разбор.
- Мутации: скопировать `docs/snippets/mutate.mts` во временный файл в корне проекта и запустить
  `OUT=<scratchpad>/mut.txt MODS='43-gamedev/20' npx vite-node mutate.tmp.mts`; после — удалить `mutate.tmp.mts`. Выжившие `>=`/`<=` на
  границах часто эквивалентны. Задача с BFS-очередью может уронить скрипт по памяти (мутант с бесконечной очередью) — перезапуск
  с тем же `OUT` пропускает её. Для `env: 'react'` — прогон `NO_COLOR=1 npx vitest run content/react.test.ts -t "<slug>"`.
- MDX-проверка без запуска сайта: временный `.mjs` с `compile` из `@mdx-js/mdx` и плагинами `remark-frontmatter`, `remark-mdx-frontmatter`
  (см. историю этой сессии — 10 строк), потом удалить.
- Браузер — только если делаешь новую визуализацию.

## Находки

- Полный `npm test` иногда роняет React-тесты `52-interviews/05-live-coding-react` (тайминги под нагрузкой); по отдельности они
  проходят: `npx vitest run content/react.test.ts -t "52-interviews"`.
- Для скриптов правок документов с кириллицей: `python3` через heredoc с `# -*- coding: utf-8 -*-` и `io.open(..., encoding='utf-8')`;
  числа для текста урока — `node -e` / `npx tsx` скрипт.
- Раньше в этом файле лежали находки по three и шейдерам — они в плане модулей 40 и 42 и в истории git (коммит 46544f3).

## Состояние рабочего дерева

Последний коммит — модуль 43 (среда `game`, визуализации `src/components/viz/game/`, уроки 01–20, план). Рабочее дерево чистое.

## Проверка

```bash
NO_COLOR=1 npx vitest run content/content.test.ts -t "43-" --reporter=dot 2>&1 | tail -4
npm run typecheck 2>&1 | tail -5
```

## Находки

- Полный `npm test` иногда роняет React-тесты `52-interviews/05-live-coding-react` (тайминги под нагрузкой); по отдельности они
  проходят: `npx vitest run content/react.test.ts -t "52-interviews"`.
- Скрипты правок документов с кириллицей: `python3` через heredoc с `# -*- coding: utf-8 -*-` и `io.open(..., encoding='utf-8')`.
- Скрытая панель браузера: скриншоты пустые — игру можно пройти сценарием на `createGameRuntime` + `createRecorder` (надписи
  `fillText` по кадрам) через временный `.mts` и `npx vite-node`.
