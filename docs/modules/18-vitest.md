# Модуль 18 — Vitest глубоко (`content/18-vitest/`)

Переделка этапа 5. **Общие требования** — [00-web.md](00-web.md), раздел «Что требуется от переделки». Программа —
[CURRICULUM.md](../CURRICULUM.md), раздел «18». Версию и API сверять с `package.json` и документацией Vitest.
Готовые визуализации: `EnvMatrix`, `CodeSteps`. Можно 🧪 лабу (запуск Vitest локально) — не больше одной на урок.

Статусы: ⬜ · 🟡 · ✅.

## 01-basics — describe, it, expect, жизненный цикл (J→M) ⬜

Добавить: две фазы (сбор, запуск) с порядком хуков — таблица для вложенных `describe`; матчеры: `toBe` против
`toEqual` против `toStrictEqual`, асимметричные (`expect.any`, `objectContaining`); `toThrow`; свои матчеры
(`expect.extend`). Новые: `hooksOrderPredict` (quiz, M), `customMatcher` (js, M). Вопросы: «`toBe` против
`toEqual`», «порядок `beforeEach` во вложенных блоках».

## 02-async-each — асинхронные тесты, each, concurrent (M) ⬜

Добавить: забытый `await`/`return` — тест зелёный при ошибке (по шагам); `expect.assertions`; `test.each` с
шаблонами; `concurrent` и изоляция. Новые: `rejectsTests` (js, M), `floatingPromiseBug` (js, M, 🐞).
Вопросы: «почему асинхронный тест проходит, хотя должен падать».

## 03-env-snapshots — окружения и снапшоты (M) ⬜

Добавить: node / jsdom / happy-dom / browser mode (EnvMatrix): что есть в каждом, скорость; снапшоты — когда
полезны (сериализаторы, ошибки), когда вредны (большие DOM). Новые: `envChoice` (quiz, M), `snapshotReviewBug`
(quiz, M, 🐞 — обновили снапшот, не глядя). Вопросы: «jsdom против браузерного режима», «снапшоты — за и против».

## 04-config-coverage — конфиг, покрытие, тесты типов (S) ⬜

Добавить: `vitest.config` по полям, setup-файлы, `projects` (workspace); v8 против istanbul — как считают
(инструментирование на примере); пороги в CI; `expectTypeOf`. Новые: `thresholdCheck` (js, M — проверка порогов
покрытия по отчёту), `projectsConfig` (quiz, S). Вопросы: «как настроить тесты в монорепозитории», «v8 против
istanbul».
