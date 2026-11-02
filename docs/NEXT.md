# Следующая сессия — начинать отсюда

Первая невыполненная задача из [SONNET-TASKS.md](SONNET-TASKS.md).

## Задача

Модуль **37-math**, уроки **02 trig-polar**, **03 interpolation**, **04 matrices**, **06 rotations**, **08 intersections-noise**
(01, 05, 07 готовы — Opus). План — [modules/37-math.md](modules/37-math.md); образец стиля — готовый
`content/37-math/01-*.{mdx,ex.ts}`. Одна сессия — один урок (по умолчанию 02). Визуализации: `VectorViz`,
`UnitCircle`, `MatrixViz`, `SpacesViz`, `CurveViz`, `EasingCurve`, `Flow`, `CodeSteps`, `Playground` (`env: 'react'`).

Когда готовы все пять — модуль 37 готов: статус в плане, строка «Модуль 37 готов: проверить» в «Запросах от Sonnet»
(OPUS-TASKS.md), коммит модуля (`content/37-math/`, `docs/modules/37-math.md`).

## Состояние

Модуль 33 (анимации) готов и закоммичен. **Не закоммичено намеренно:** `content/37-math/`, `docs/modules/37-math.md`.
Ссылки `/learn/…` проверять по реальным именам: `ls content/<модуль>/`; на уроки 22–28 не ссылаться.
После 37 в очереди часть IV (22–28).

## Проверка

```bash
npx vitest run content -t "37-math" --reporter=dot 2>&1 | tail -5
npm run typecheck 2>&1 | tail -5
```

MDX-компиляция: `@mdx-js/mdx` `compile` с `remark-gfm` и `remark-frontmatter` (скрипт `.mjs` в корне, затем удалить).
Важно: новая папка модуля должна совпадать со slug в src/data/curriculum.ts, иначе её не видно в меню.
