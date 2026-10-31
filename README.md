# React Academy

Учебник-тренажёр: от устройства браузера и JavaScript до React, тестов, Docker, анимаций, Three.js, шейдеров и разработки игр.
Полная программа курса — в [docs/CURRICULUM.md](docs/CURRICULUM.md).

## Запуск

```bash
npm install
npm run dev        # dev-сервер
npm test           # движок песочницы + проверка всего контента
npm run typecheck
npm run build
```

## Как устроено

- `src/engine/` — песочница. Код выполняется в Web Worker (новый на каждый запуск, бесконечный цикл не повесит страницу).
  `harness.ts` — свой мини-Vitest: `describe/it/expect`, `vi.fn`, `vi.spyOn`, фейковые таймеры. Работает и в браузере, и в Node.
- `src/components/` — блоки уроков: `Exercise`, `Predict`, `Quiz`, `Playground`, `Callout`, `Cheatsheet`.
- `src/components/viz/` — интерактивные визуализации: `Flow`, `Sequence`, `MemoryGraph`, `ScopeChain`, `PrototypeChain`,
  `EventLoopViz`, `RenderPipeline`, `CacheTimeline`, `DebounceViz`, `PromiseStates`, `ThrashingViz`, `UrlAnatomy`.
- `src/data/curriculum.ts` — карта всех 54 модулей. Модуль открывается автоматически, как только в `content/` появляется его папка.
- `content/<NN-slug>/<NN-lesson>.mdx` — урок, рядом `<NN-lesson>.ex.ts` — его задачи.

## Как добавить урок

1. Создай `content/01-js/16-new-topic.mdx` с frontmatter:

   ```mdx
   ---
   title: Название
   summary: Одна фраза о чём урок.
   level: M        # J | M | S | S+
   minutes: 30
   ---

   import * as ex from './16-new-topic.ex'
   ```

2. Опиши задачи в `16-new-topic.ex.ts` через хелперы `exercise`, `predict`, `quiz`, `playground`, `eventLoop`
   из `src/data/types.ts` и вставь их в урок: `<Exercise data={ex.myTask}>описание</Exercise>`.
3. Запусти `npm test`. Тест контента проверит, что:
   - эталонное решение проходит все тесты, а заготовка — нет;
   - ожидаемый вывод в «предскажи вывод» совпадает с реальным выполнением;
   - у квизов есть правильный ответ, а все задачи из `.ex.ts` использованы в уроке.

Новая папка модуля должна совпадать со `slug` из `src/data/curriculum.ts` (например, `06-hooks`).
