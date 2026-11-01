# Следующая сессия — начинать отсюда

Обновляется в конце каждой сессии. Читать только этот файл и файлы из списка «Прочитать», остальное — по
необходимости.

## Задача

Модуль **15-a11y** (новый). Сначала — `docs/modules/15-a11y.md` с планом задач каждого урока (по образцу
`docs/modules/14-ssr.md`): 01-semantics-aria (дерево доступности, accessible name, роли/состояния ARIA),
02-focus-live (roving tabindex, focus trap, live regions, контраст). Затем урок **15/01 semantics-aria**:
`content/15-a11y/01-semantics-aria.ex.ts` (задачи с `walkthrough`) и `.mdx`.

Визуализации уже есть черновиками в `src/components/viz/a11y/` (A11yTree, RovingTabindex, ContrastChecker,
LiveRegionViz, `accname.ts` — алгоритм accessible name, пригодится как образец решения 🔧-задачи). Их нужно
подключить: регистрация в `src/components/mdx-components.tsx` (рядом с `NextCacheLayers`, строки ~49 и ~115), CSS —
создать `src/styles/viz-a11y.css` (префиксы классов посмотреть в компонентах) и импортировать в `src/main.tsx` рядом с
`viz-ssr.css`. Перед использованием — проверить, что компоненты компилируются (`npm run typecheck`).

## Прочитать

1. [TEMPLATE.md](TEMPLATE.md) — формат `.ex.ts` и `.mdx`.
2. [modules/14-ssr.md](modules/14-ssr.md) — образец документа модуля.
3. `src/components/viz/a11y/A11yTree.tsx` и `accname.ts` — что уже умеет визуализация.

## Состояние рабочего дерева

Модуль 14 закоммичен. Не закоммичены черновики 15/16: `src/components/viz/a11y/`, `src/components/viz/ds/`,
`src/styles/viz-ds.css` (не подключены). В коммит модуля 15 включать только a11y-файлы; ds — для модуля 16.

## Проверка урока

```bash
npx vitest run content -t "15-a11y" --reporter=dot 2>&1 | tail -15
npm run typecheck 2>&1 | tail -5
```

Быстрая проверка компиляции MDX без сборки:

```bash
node --input-type=module -e "import {compile} from '@mdx-js/mdx'; import gfm from 'remark-gfm'; import fm from 'remark-frontmatter'; import fs from 'fs'; await compile(fs.readFileSync('content/15-a11y/01-semantics-aria.mdx','utf8'),{remarkPlugins:[gfm,fm]}); console.log('ok')"
```

Dev-сервер: `preview_start` с именем `vite`, урок — `http://localhost:5195/learn/15-a11y/01-semantics-aria`;
проверка через `read_console_messages` и JS (рендер MDX асинхронный — подождать ~1.5 с), без скриншотов. Если панель
браузера скрыта, ширина окна 0 — для проверки вёрстки `resize_window` mobile.

## Коммит модуля (после урока 02)

`npm test`, `npm run typecheck`, `npx vite build`; `git add` только файлы модуля 15, сообщение по-русски
«Модуль 15: доступность — …» с `Co-Authored-By`.
