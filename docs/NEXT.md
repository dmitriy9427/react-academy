# Следующая сессия — начинать отсюда

Первая невыполненная задача из [SONNET-TASKS.md](SONNET-TASKS.md).

## Задача

Модуль **33-animation-basics**, урок **02-performance** (затем 03-waapi и 05-view-transitions-scroll — по одному за
сессию, если пользователь не просит больше). План — [modules/33-animation-basics.md](modules/33-animation-basics.md)
(раздел «02-performance», строки ~23–32; про визуализации — строки ~60–75). Образец стиля — готовый
`content/33-animation-basics/01-transitions-easing.{mdx,ex.ts}`; для 02 про rAF и delta-time ссылаться на
`06-springs-a11y`. Визуализации: `RenderPipeline`, `ThrashingViz`, `LongTaskViz`, `FlipViz`, `EasingCurve`, `Flow`,
`CodeSteps`, `Playground` (`env: 'react'`).

Когда готовы 02, 03, 05 — модуль 33 закрывает Sonnet: статус в плане, строка «Модуль 33 готов: проверить» в «Запросах
от Sonnet» (OPUS-TASKS.md), коммит модуля.

## Состояние

Модуль 50 (карьера) готов и закоммичен вместе с инфраструктурой Opus (графика, анимации, математика). **Не
закоммичено намеренно:** `content/33-animation-basics/`, `docs/modules/33-animation-basics.md`, `content/37-math/`,
`docs/modules/37-math.md` — модули 33 и 37 не готовы. Ссылки `/learn/…` проверять по реальным именам:
`ls content/<модуль>/`; на уроки 22–28 не ссылаться.
Следующие в очереди после 33: модуль 37 (математика), затем часть IV (22–28).

## Проверка

```bash
npx vitest run content -t "33-animation" --reporter=dot 2>&1 | tail -5
npm run typecheck 2>&1 | tail -5
```

MDX-компиляция: `@mdx-js/mdx` `compile` с `remark-gfm` и `remark-frontmatter` (скрипт `.mjs` в корне, затем удалить).
Важно: новая папка модуля должна совпадать со slug в src/data/curriculum.ts, иначе её не видно в меню.
