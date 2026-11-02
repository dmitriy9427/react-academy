# Следующая сессия — начинать отсюда

Первая невыполненная задача из [SONNET-TASKS.md](SONNET-TASKS.md).

## Задача

Часть IV, модуль **22 Сборщики** (мини-бандлер: граф модулей, резолв, tree shaking — задачи-модели на JS).
Плана модуля ещё нет: создать `docs/modules/22-bundlers.md` по образцу [modules/16-design-system.md](modules/16-design-system.md) —
план разделов и таблица задач для **каждого** урока. Программа — `grep -n "^## 22\." docs/CURRICULUM.md` (с строки ~302),
читать только этот раздел. Формат «лаба» 🧪 — образец в [TEMPLATE.md](TEMPLATE.md) (строки 62–115); не больше одной-двух на урок.
Папка `content/22-bundlers/` должна совпасть со slug в `src/data/curriculum.ts` (проверить `grep -n "22" src/data/curriculum.ts`).
Одна сессия — один урок; новый модуль — сначала план.

## Состояние

Модуль 37 (математика) готов и закоммичен; 33 тоже. Сверка: `git status` должен быть чистым.
Ссылки `/learn/…` проверять по реальным именам: `ls content/<модуль>/`; на уроки 23–28 не ссылаться, пока их нет.
После 22 в очереди 23–28.

## Проверка

```bash
npx vitest run content -t "22-bundlers" --reporter=dot 2>&1 | tail -5
npm run typecheck 2>&1 | tail -5
```

MDX-компиляция: `@mdx-js/mdx` `compile` с `remark-gfm` и `remark-frontmatter` (скрипт `.mjs` в корне, затем удалить).

Перед отметкой урока — пункты «Самодостаточность» и «Проверка новичок с нуля» (SONNET-TASKS.md): образец — `content/37-math/04-matrices.mdx`
и `08-intersections-noise.mdx` (числа посчитаны целиком, таблицами).
