# Следующая сессия — начинать отсюда

Обновляется в конце каждой сессии. Читать только этот файл и файлы из списка «Прочитать», остальное — по
необходимости.

## Задача

Модуль **16-design-system** (последний в этапе 4), урок **16/01 tokens-variants**. Модуль новый, поэтому сначала:

1. Создать `docs/modules/16-design-system.md` по образцу `docs/modules/15-a11y.md`: план разделов и таблица задач
   для обоих уроков (каждая задача с `walkthrough`).
   - 01-tokens-variants: токены (примитивные → семантические → компонентные), CSS-переменные и темы (светлая/тёмная,
     `prefers-color-scheme`, `color-scheme`, `light-dark()`), 🔧 свой `cva` (варианты, compoundVariants,
     defaultVariants), типы вариантов (`VariantProps`), `cn`/слияние классов, polymorphic `as`/`asChild`.
   - 02-storybook-publish: Storybook (CSF, args, play-функции, a11y-аддон), сборка библиотеки (`exports`, ESM/CJS,
     `sideEffects`, peerDependencies), changesets и semver, codemods при breaking changes.
2. Написать урок 01: `content/16-design-system/01-tokens-variants.ex.ts` + `.mdx`.

Визуализации-черновики уже есть, но **не подключены**: `src/components/viz/ds/` (TokenPlayground — для урока 01;
ExportsResolver, ReleasePlan — для урока 02), стили `src/styles/viz-ds.css`. Подключить: импорт CSS в `src/main.tsx`,
компоненты в `src/components/mdx-components.tsx` (по образцу блока a11y). Это новые для курса визуализации — один раз
открыть урок в браузере и проверить, что TokenPlayground работает (без скриншотов).

## Прочитать

1. [TEMPLATE.md](TEMPLATE.md) — формат `.ex.ts` и `.mdx`.
2. [modules/15-a11y.md](modules/15-a11y.md) — образец документа модуля.
3. `src/components/viz/ds/TokenPlayground.tsx` — только строки 1–40 и 142–170 (модель данных и пропсы), чтобы
   понять, что показывает визуализация.

## Состояние рабочего дерева

Модуль 15 закоммичен. Не закоммичены только черновики модуля 16 (`src/components/viz/ds/`, `src/styles/viz-ds.css`)
— войдут в коммит модуля 16.

## Проверка урока

```bash
npx vitest run content -t "16-design-system" --reporter=dot 2>&1 | tail -5
npm run typecheck 2>&1 | tail -5
```

Быстрая проверка компиляции MDX без сборки:

```bash
node --input-type=module -e "import {compile} from '@mdx-js/mdx'; import gfm from 'remark-gfm'; import fm from 'remark-frontmatter'; import fs from 'fs'; await compile(fs.readFileSync('content/16-design-system/01-tokens-variants.mdx','utf8'),{remarkPlugins:[gfm,fm]}); console.log('ok')"
```

## После модуля 16

Коммит модуля (`npm test`, `npm run typecheck`, `npx vite build`), затем обновить статус этапа 4 в `docs/PROGRESS.md`
(раздел «Этап 4», строка «Статус» и список черновиков) — дальше этап 5 (модули 22–28).
