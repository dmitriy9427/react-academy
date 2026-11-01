# Следующая сессия — начинать отсюда

Первая невыполненная задача из [SONNET-TASKS.md](SONNET-TASKS.md).

## Задача

Модуль **47 Frontend System Design**. Плана модуля ещё нет: создать `docs/modules/47-frontend-system-design.md` по образцу
[modules/46-frontend-architecture.md](modules/46-frontend-architecture.md) (план каждого урока), программа —
`grep -n "^## 47\." docs/CURRICULUM.md` и несколько строк после. Папка уроков — `content/47-system-design/`. Начать с урока 01.

## Прочитать

1. [TEMPLATE.md](TEMPLATE.md); 2. раздел 47 в CURRICULUM.md; 3. образец стиля — `content/46-architecture/05-adr-fitness.ex.ts` и `.mdx`.

## Состояние

Модуль 46 закоммичен (без CLAUDE.md — правки пользователя). Рабочее дерево: только CLAUDE.md изменён.

## Проверка

```bash
npx vitest run content -t "47-system-design" --reporter=dot 2>&1 | tail -5
npm run typecheck 2>&1 | tail -5
```

MDX-компиляция: `@mdx-js/mdx` `compile` с `remark-gfm` и `remark-frontmatter` (скрипт `.mjs` в корне, затем удалить).
