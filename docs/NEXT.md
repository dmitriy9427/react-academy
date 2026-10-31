# Следующая сессия — начинать отсюда

Обновляется в конце каждой сессии. Читать только этот файл и файлы из списка «Прочитать», остальное — по
необходимости.

## Задача

Модуль **14-ssr**, первая сессия: создать `docs/modules/14-ssr.md` (по образцу `13-performance.md`: план задач каждого
урока + статус) и сделать урок **14/01 modes-hydration**.

Уроки модуля (из PROGRESS.md): 01-modes-hydration (CSR/SSR/SSG/streaming, гидрация и рассинхрон), 02-rsc-flight
(разбор RSC payload по строкам), 03-next-caching-actions (слои кэша Next.js, безопасность Server Actions).
Визуализации (запланированы, кода нет): RenderModes (CSR/SSR/SSG/streaming на ленте), FlightPayload, NextCacheLayers —
папка `src/components/viz/ssr/`, стили `src/styles/viz-ssr.css`, регистрация в `src/main.tsx` и
`src/components/mdx-components.tsx` (там уже есть блок perf — по его образцу).

Для 14/01 есть непроверенный черновик задач `content/14-ssr/01-modes-hydration.ex.ts` (479 строк): `renderToString`
(стр. 3), `findMismatch` (192), `mismatchQuiz` (385), `fixQuiz` (431), `streamingQuiz` (460). Проверить тестами,
убедиться, что у exercise есть `walkthrough` (обязателен) — дописать, не переписывать. MDX нет — написать; для
RenderModes нужна новая визуализация (проверка в браузере без скриншотов).

## Прочитать

1. [TEMPLATE.md](TEMPLATE.md) — формат `.ex.ts` и `.mdx`.
2. [modules/13-performance.md](modules/13-performance.md) — строки 1–20 как образец документа модуля.
3. `content/14-ssr/01-modes-hydration.ex.ts` — только `starter`-контракты и наличие `walkthrough`
   (`grep -n "walkthrough\|starter" ...`), целиком не читать.
4. `src/components/viz/perf/LongTaskViz.tsx` строки 1–40 — образец стиля визуализации (если нужна структура).

## Состояние рабочего дерева

Модуль 13 закоммичен. Не закоммичены черновики 14/15/16: `content/14-ssr/`, `src/components/viz/a11y/`,
`src/components/viz/ds/`, `src/styles/viz-ds.css` (последние три пока не подключены). Коммит — когда готов весь
модуль 14 (включать только его файлы).

## Проверка урока

```bash
npx vitest run content -t "14-ssr" --reporter=dot 2>&1 | tail -15
npm run typecheck 2>&1 | tail -5
```

Быстрая проверка компиляции MDX без сборки:

```bash
node --input-type=module -e "import {compile} from '@mdx-js/mdx'; import gfm from 'remark-gfm'; import fm from 'remark-frontmatter'; import fs from 'fs'; await compile(fs.readFileSync('content/14-ssr/01-modes-hydration.mdx','utf8'),{remarkPlugins:[gfm,fm]}); console.log('ok')"
```

Dev-сервер: `npx vite --port 5195`, уроки — `http://localhost:5195/learn/14-ssr/<урок>`; проверка через
`read_console_messages` и JS, без скриншотов.
