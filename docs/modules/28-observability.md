# Модуль 28 — Наблюдаемость (`content/28-observability/`)

Документ для передачи между сессиями. Общие правила — [../PROGRESS.md](../PROGRESS.md), формат — [../TEMPLATE.md](../TEMPLATE.md). Программа —
`grep -n "^## 28\." docs/CURRICULUM.md` (4 урока). Среда задач — `js` (модели на строках, массивах и объектах: разбор стека, source maps, группировка
ошибок, Web Vitals, трейсинг, error budget). Новых визуализаций нет: `Flow`, `CodeSteps`, `Sequence`, таблицы. Лабы 🧪 — по одной на урок;
без аккаунтов в сервисах: расшифровку, измерения и трейсы делают локальные инструменты (esbuild, Node, `web-vitals`, OpenTelemetry в Node).

Статусы: ⬜ не начато · ✅ готово и проверено (`npx vitest run content -t "28-observability"`).

Сквозная нить: **наблюдаемость — способность понять по сигналам из продакшена, что у пользователей не так и почему.** Сигналов три: ошибки (01), измерения
скорости у реальных пользователей (02), журналы и трассы (03); четвёртый урок — как превратить сигналы в решения: алерты, бюджет ошибок, разбор инцидента (04).

Что уже объяснено и на что ссылаться: минификация и хешированные имена — [22/01](/learn/22-bundlers/01-why-bundling); source map в общих чертах — [22/05](/learn/22-bundlers/05-transpilers);
пайплайн, секреты CI — [27/02](/learn/27-cicd/02-pipeline), [27/06](/learn/27-cicd/06-environments-secrets); canary и откат — [27/05](/learn/27-cicd/05-release-strategies);
границы ошибок React — [09/04](/learn/09-patterns/04-errors-suspense); Web Vitals и профилирование — модуль 13 (`grep -n "Web Vitals" docs/modules/13-performance.md`); кэш и заголовки — [30/02](/learn/30-api/02-http-caching).

## 01-sentry-sourcemaps — Sentry: ошибки, source maps, breadcrumbs, релизы (M, ~90 мин) ✅
Путь ошибки (`window.onerror`, `unhandledrejection`, ErrorBoundary, DSN), стек Chrome и почему он нечитаем, формат source map v3 (`sources`, `names`, `mappings`, Base64-VLQ,
относительные числа, единицы строки и колонки), загрузка карт в CI до выкладки (Debug ID, `sourcemap: 'hidden'`, удаление карт), крошки/метки/пользователь/окружение/релиз, группировка
(отпечаток, ручной `fingerprint`, `{{ default }}`), сеансы и «без падений», `sampleRate`, `beforeSend`, приватность.

| Задача | Тип | Что проверяет |
|---|---|---|
| `parseStack` | js, J | разбор стека Chrome в кадры: безымянные, `async`, `new`, адрес с двоеточиями, пропуск заголовка |
| `decodeVlq` | js, M | Base64-VLQ: бит продолжения, знак, минус ноль, ошибки |
| 🔧 `createSourceMap` | js, S | разбор `mappings` (относительные числа, сброс колонки по `;`), `originalPositionFor`, записи из одного числа |
| `fingerprint` | js, M | отпечаток по нашим кадрам без номеров строк, нормализация сообщения, ручной массив |
| `crashFreeRate` | js, M | доля сеансов и пользователей без падений по версиям |
| 🔧 `createErrorClient` | js, S | крошки с лимитом, снимки, `sampleRate`, отсев повторов, `beforeSend` |
| 3 квиза | quiz | порядок загрузки карт; группировка по тексту; сеансы против пользователей |
| 🧪 лаба | lab | esbuild + `--enable-source-maps`: нечитаемый и расшифрованный стек, внутри карты — **прогнана** на Node 24.12 и esbuild 0.28.2 |

## 02-rum-web-vitals — RUM: Web Vitals с реальных пользователей (S) ✅
Лабораторные против полевых измерений, LCP/INP/CLS (определения и пороги — из web.dev, не по памяти), 75-й процентиль и почему не среднее, `web-vitals`, `PerformanceObserver`,
отправка через `sendBeacon`, сегментация (устройство, сеть), дашборд. Задачи-модели: `percentile`, `vitalsRating` (хорошо/надо улучшить/плохо), `aggregateVitals` (по сегментам), 🔧 `createVitalsCollector`.

## 03-logs-tracing — Логи на фронте и трейсинг (S) ✅
Структурные логи, уровни, что нельзя логировать; трейс, span, `traceparent` (формат — из спецификации W3C), как клик связывается с запросом на бэкенде, OpenTelemetry в двух словах.
Задачи-модели: `parseTraceparent`, `createLogger` (уровни, контекст, редактирование), 🔧 `createTracer` (span-ы, родитель-потомок, заголовок), `criticalPath`.

## 04-alerts-slo — Алерты, error budget, postmortem (S) ✅
SLI/SLO, бюджет ошибок и скорость его сжигания (burn rate), хорошие и плохие алерты (симптом, а не причина), дежурства, разбор инцидента без поиска виноватых. Задачи-модели:
`errorBudget`, `burnRate`, `alertDecision` (многоокенный), 🔧 `createAlertManager` (группировка, подавление повторов, эскалация). Модуль закрыт коммитом и строкой в OPUS-TASKS.

## Сверка фактов

- Sentry (docs.sentry.io, ноябрь 2026): `sampleRate` по умолчанию 1.0; `maxBreadcrumbs` по умолчанию 100; `beforeSend(event, hint) => Event | null`; Debug ID — основной способ связать карту с бандлом;
  Vite-плагин: `import { sentryVitePlugin } from '@sentry/bundler-plugins/vite'`, `build.sourcemap: 'hidden'`, `sourcemaps.filesToDeleteAfterUpload`, токен — `SENTRY_AUTH_TOKEN`, плагин ставят последним;
  статусы сеанса `healthy/errored/crashed/abnormal` и определения crash-free sessions/users — страница Release Health.
- **Не сверено:** автоматический сбор крошек (клики, `fetch`, `console`, переходы) и поведение «решено в релизе / регрессия» в Sentry — в уроке про регрессии не говорится; отпечаток по умолчанию
  у Sentry устроен сложнее нашей модели (в уроке это названо учебной моделью по тем же принципам). Формат source map v3 и `createSourceMap` сверены с `source-map-js` 1.2.2 на 18 000 случайных запросов.

## Сделано

- **Проверка Opus (2026-11-11), модуль в `WALKTHROUGH_REQUIRED`:** урок 02 прочитан целиком глазами джуна (термины расшифрованы); выборочно `percentile` и `alertDecision` (правила 14,4/6/1 и окна сверены с SRE Workbook). Исправлено: пример с дробями в 02 был ложным (`0.7 * 10` в JS ровно 7) — заменён на `7 / 100 * 100` = 7.000000000000001 при n = 100, добавлен тест (p = 7 и 55 на 100 значениях), мутация `p / 100 * n` теперь падает. Шаг 4 лабы 28/02 прогнан в Chrome 152 (headless через playwright-core, example.com): работает, ожидаемый результат уточнён — накопленные записи приходят одной пачкой, строка «LCP кандидат» одна. Визуализации модуля — готовые компоненты (Flow, Sequence, CodeSteps, WebVitalsViz), в браузере не открывались.
- **01 sentry-sourcemaps ✅:** `parseStack` (J), `decodeVlq` (M), 🔧 `createSourceMap` (S), `fingerprint` (M), `crashFreeRate` (M), 🔧 `createErrorClient` (S) + 3 квиза + 🧪 лаба (5 шагов, прогнана целиком). Тесты (39 по модулю), мутации 88/91 (выжившие эквивалентны или закрыты тестом), MDX, typecheck зелёные. Отличия от плана: `parseStack`, `decodeVlq`, `crashFreeRate` добавлены к плановым; регрессии (resolved-in-release) в уроке нет — не сверено с документацией. Визуализации: Sequence, CodeSteps, Flow (в браузере не открывал).
- **02 rum-web-vitals ✅:** `percentile` (J), `vitalsRating` + `rateAll` (M), `aggregateVitals` (M), 🔧 `createVitalsCollector` (S: очередь с заменой по `id`, `sendBeacon`-отказ сохраняет очередь, выборка сеанса один раз, `maxBatch`) + 3 квиза + 🧪 лаба (4 шага; шаги 1–3 с локальным Node-сервером **прогнаны**, шаг 4 — `PerformanceObserver` в консоли, по MDN, не прогонялся). Тесты (35 задач-проверок по уроку, 68 по модулю), мутации 35/35, MDX, typecheck зелёные. Визуализации: Flow, CodeSteps, WebVitalsViz (из модуля 13; в браузере не открывал). Факты: пороги «хорошо» — web.dev/articles/vitals, пороги «плохо» и поля метрики — README web-vitals 6.2.3 (в статье web.dev они только на картинках). Отличия от плана: добавлены `rateAll`, выборка и `maxBatch` в коллекторе.
- **03 logs-tracing ✅:** `parseTraceparent` (J, по спецификации W3C Trace Context), `createLogger` (M: пороги, контекст, `child`, вычёркивание на любой глубине), 🔧 `createTracer` (S: span-ы, родитель-потомок, `inject`/`extract`, выборка по голове), `criticalPath` (M) + 3 квиза + 🧪 лаба (5 шагов: шаги 1–4 с двумя локальными Node-сервисами и шаг 5 с OpenTelemetry (`api` 1.9.1, `sdk-trace-base` 2) **прогнаны** на Node 24.12). Тесты (99 по модулю), мутации 73/77 по уроку (выжившие эквивалентны), MDX, typecheck зелёные. Визуализации: Flow, Sequence (в браузере не открывал). Отличия от плана: в `criticalPath` дети обрезаются по отрезку родителя; про `tracestate`/`baggage` — только врезка «для любопытных», не сверялось с документацией.
- **04 alerts-slo ✅:** `errorBudget` (J), `burnRate` (M), `alertDecision` (M, таблица правил 14,4 / 6 / 1 с окнами 1 ч+5 мин, 6 ч+30 мин, 3 дня+6 ч — Google SRE Workbook, табл. 5-8), 🔧 `createAlertManager` (S: группировка по меткам, отпечаток, `new/update/escalate/repeat/resolved`, `ack`) + 3 квиза + 🧪 лаба (4 шага: бюджет и симуляция инцидента **прогнаны** на Node 24.12; два вопроса). Тесты (31 по уроку, 130 по модулю), мутации без выживших после дополнения теста (выжил `slo > 0` в `burnRate` — добавлен тест), MDX, typecheck зелёные. Визуализации: Flow и текстовая схема (в браузере не открывал; скриншотов нет). Факты: Alertmanager (`group_by`, `group_wait` 30 с, `repeat_interval` 4 ч, подавление, тишина) — prometheus.io/docs/alerting. **Не сверено:** эскалация и дежурства в PagerDuty/Opsgenie описаны общим принципом без настроек этих сервисов; `createAlertManager` — учебная модель, не повторяет Alertmanager (эскалации там нет). Отличия от плана: в менеджер добавлены `resolved` и `update`; blameless-постмортем — раздел без задачи, ссылка на 51/03.
