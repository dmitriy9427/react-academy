# Следующая сессия — начинать отсюда

Первая невыполненная задача из [SONNET-TASKS.md](SONNET-TASKS.md).

## Задача

Модуль **29 Node.js** (Часть V, задачи-модели на JS). Сначала создать план `docs/modules/29-nodejs.md` по образцу
[modules/45-design.md](modules/45-design.md) (план разделов и таблица задач для каждого урока), затем урок 01.
Программа: `grep -n "^## 29\." docs/CURRICULUM.md` (строка ~369, читать только раздел 29).

## Прочитать

1. [TEMPLATE.md](TEMPLATE.md); 2. раздел 29 в CURRICULUM.md;
3. образец стиля — `content/45-design/02-patterns.ex.ts` (первые ~60 строк) и начало `02-patterns.mdx`.

Правила Node-тем: нет среды Node в песочнице — задачи только модели на JS (мини-Readable/Writable с backpressure,
EventEmitter, мини-резолвер CJS/ESM); event loop Node — через `Flow`/`CodeSteps`, не `Predict`.

## Состояние рабочего дерева

Модуль 45 закоммичен. `CLAUDE.md` содержит правки пользователя — не трогать.

## Проверка

```bash
npx vitest run content -t "29-nodejs" --reporter=dot 2>&1 | tail -5
npm run typecheck 2>&1 | tail -5
```

MDX-компиляция: `@mdx-js/mdx` `compile` с `remark-gfm` и `remark-frontmatter` (скрипт `.mjs` в корне проекта, затем удалить).
Коммит — когда готов весь модуль: `npm test`, `npm run typecheck`, `npx vite build`.
