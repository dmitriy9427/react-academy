# Следующая сессия — начинать отсюда

## Задача 01/01 types [Sonnet]

Блокирующих запросов к Opus нет: модуль 00 проверен целиком и закоммичен.

Начни сессию на **Sonnet**: `работай по SONNET-TASKS`. Первая невыполненная задача — модуль 01 JavaScript, урок 01
`01-types` (файлы `content/01-js/01-types.mdx`, `01-types.ex.ts` уже есть — **переделка**, id задач и slug не менять).

Прочитать:
- [modules/01-js.md](modules/01-js.md): строки 1–25 (шапка и раздел `## 01-types`), общие требования —
  [modules/00-web.md](modules/00-web.md) строки 7–25;
- [TEMPLATE.md](TEMPLATE.md) — формат урока;
- старые `content/01-js/01-types.mdx` и `.ex.ts` (расширять, не выбрасывать);
- образец глубины и формата — `content/00-web/07-storage.mdx` (введение, таблицы на числах, «На собеседовании»,
  `.ex.ts` с `walkthrough`).

## Состояние рабочего дерева

Модуль 00 закоммичен. Не закоммичено: чужая работа по модулям 34 и 42, правки в 23/24/26, планы этапа 5
(`docs/modules/*.md`) — коммитятся вместе со своими модулями.

## Проверка

```bash
NO_COLOR=1 npx vitest run content -t "01-types" --reporter=dot 2>&1 | grep "FAIL\|Tests "
npm run typecheck 2>&1 | tail -5
```

Мутации: `cp docs/snippets/mutate.mts mutate.tmp.mts && OUT=<scratchpad>/mut.txt MODS='01' npx vite-node mutate.tmp.mts`,
затем удалить `mutate.tmp.mts`. В MDX вне обратных кавычек нельзя `{`, `}`, `<`.
