# Следующая сессия — начинать отсюда

Подробности для первой задачи из [SONNET-TASKS.md](SONNET-TASKS.md). Обновляется в конце каждой сессии. Читать только этот файл и файлы из списка «Прочитать», остальное — по
необходимости.

## Задача

Урок **16/02 storybook-publish** — последний в модуле 16 и в этапе 4. План задач — в
[modules/16-design-system.md](modules/16-design-system.md), раздел «02-storybook-publish». Урок начинается с раздела
«О чём урок и зачем» (см. TEMPLATE.md). Визуализации ExportsResolver и ReleasePlan уже подключены — один раз открыть
урок в браузере и проверить, что они работают (без скриншотов, плюс ширина 375px).

## Прочитать

1. [TEMPLATE.md](TEMPLATE.md) — формат `.ex.ts` и `.mdx`.
2. [modules/16-design-system.md](modules/16-design-system.md) — план урока 02.
3. `src/components/viz/ds/ExportsResolver.tsx` и `ReleasePlan.tsx` — только модель данных в начале файла (до
   `export function`), чтобы задачи `resolveExports` и `bumpPlan` совпадали с визуализациями по смыслу.

## Состояние рабочего дерева

Модуль 15 закоммичен. Не закоммичено (войдёт в коммит модуля 16): `content/16-design-system/01-*`,
`src/components/viz/ds/`, `src/styles/viz-ds.css`, правки `src/main.tsx` и `src/components/mdx-components.tsx`, `docs/`.

## Проверка урока

```bash
npx vitest run content -t "16-design-system" --reporter=dot 2>&1 | tail -5
npm run typecheck 2>&1 | tail -5
```

Быстрая проверка компиляции MDX без сборки:

```bash
node --input-type=module -e "import {compile} from '@mdx-js/mdx'; import gfm from 'remark-gfm'; import fm from 'remark-frontmatter'; import fs from 'fs'; await compile(fs.readFileSync('content/16-design-system/02-storybook-publish.mdx','utf8'),{remarkPlugins:[gfm,fm]}); console.log('ok')"
```

Dev-сервер: `npx vite --port 5195 --strictPort` в фоне, урок — `http://localhost:5195/learn/16-design-system/02-storybook-publish`.

## После урока 02 — коммит модуля и этапа 4

`npm test`, `npm run typecheck`, `npx vite build`; `git add` файлы модуля 16 и `docs/`, сообщение по-русски
«Модуль 16: дизайн-система — …» с `Co-Authored-By`. Затем обновить статус этапа 4 в `docs/PROGRESS.md` (раздел «Этап 4»,
строка «Статус», список черновиков) — дальше этап 5 (модули 22–28): сначала `docs/modules/22-….md`.
