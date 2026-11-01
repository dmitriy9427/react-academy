# Следующая сессия — начинать отсюда

Подробности для первой задачи из [SONNET-TASKS.md](SONNET-TASKS.md). Читать только этот файл и файлы из списка.

## Задача

Модуль **44 Алгоритмы и структуры данных**, урок **03-heap-lru** (куча, priority queue, LRU-кэш), затем 04-search-patterns.
План и таблицы задач — [modules/44-algorithms.md](modules/44-algorithms.md). Урок начинается с «О чём урок и зачем».

## Прочитать

1. [TEMPLATE.md](TEMPLATE.md); 2. [modules/44-algorithms.md](modules/44-algorithms.md);
3. образец стиля — `content/44-algorithms/02-trees-graphs.ex.ts` (первые ~60 строк) и начало `.mdx`.

## Состояние рабочего дерева

Модуль 16 закоммичен. Не закоммичено: `content/44-algorithms/` (уроки 01, 02), `docs/modules/44-algorithms.md`, правки docs.
Тесты на сложность — по счётчику операций (Proxy), не по времени.

## Проверка

```bash
npx vitest run content -t "44-algorithms" --reporter=dot 2>&1 | tail -5
npm run typecheck 2>&1 | tail -5
```

MDX-компиляция — команда `node --input-type=module -e "import {compile} from '@mdx-js/mdx'; ..."` (см. историю: gfm + frontmatter).

## После модуля 44

Коммит модуля (`npm test`, `npm run typecheck`, `npx vite build`), строка в «Запросах от Sonnet» про WALKTHROUGH_REQUIRED
(если нужно), затем модуль 45 «Проектирование кода» (сначала план `docs/modules/45-design.md`).
