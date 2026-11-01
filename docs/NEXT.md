# Следующая сессия — начинать отсюда

Первая невыполненная задача из [SONNET-TASKS.md](SONNET-TASKS.md).

## Задача

Модуль **47 Frontend System Design**, урок **06-store-board-dashboard** (последний; план — [modules/47-frontend-system-design.md](modules/47-frontend-system-design.md)).
Папка — `content/47-system-design/`. Уроки 01–05 готовы. После урока: коммит модуля (npm test, typecheck, `npx vite build`) и
строка «модуль 47 готов: проверить и добавить в WALKTHROUGH_REQUIRED» в OPUS-TASKS.md.

## Прочитать

1. План модуля 47; 2. образец стиля — `content/47-system-design/05-media-uploads.ex.ts` и `.mdx` (таймеры и промисы подставные:
`fakeTimers`, отложенный `fetch`, `flush = () => new Promise(r => setTimeout(r, 0))`); 3. [TEMPLATE.md](TEMPLATE.md) — при необходимости.

## Состояние

Рабочее дерево: новые файлы `content/47-system-design/01–05`, `docs/modules/47-…`, правки docs; CLAUDE.md изменён пользователем.
Ссылки `/learn/…` в MDX проверять: `ls content/<модуль>/` (имена уроков не всегда совпадают с ожидаемыми).

## Проверка

```bash
npx vitest run content -t "47-system-design" --reporter=dot 2>&1 | tail -5
npm run typecheck 2>&1 | tail -5
```

MDX-компиляция: `@mdx-js/mdx` `compile` с `remark-gfm` и `remark-frontmatter` (скрипт `.mjs` в корне, затем удалить).
