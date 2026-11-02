# Модуль 50 — Карьера и рост (`content/50-levels/`, `content/51-senior-skills/`, `52-interviews`, `53-learning` (папки — по slug из `src/data/curriculum.ts`))

Объединяет темы 50–53 из [CURRICULUM.md](../CURRICULUM.md) (часть X). Среда задач — `js`: мягкие навыки моделируются расчётами
(оценка по матрице, PERT-оценка сроков, взвешенная матрица решений, учёт долга, разбор инцидентов, поиск по банку вопросов).
Новых визуализаций нет; интерактивный чек-лист самооценки — как модель данных в 🔧-задаче. Уроки начинаются с «О чём урок и зачем».

Статусы: ⬜ не начато · ✅ готово и проверено (`npx vitest run content -t "50-levels|51-senior"`).

## 01-levels-matrix — Матрица уровней (S, ~60 мин) ✅
Junior → Middle → Senior → Staff → Principal; измерения (техника, самостоятельность, масштаб влияния, коммуникация, ответственность),
как читать матрицу, типичные ловушки роста, самооценка и план развития. Задачи: `assessLevel` (J), `gapPlan` (M), 🔧 `createSelfAssessment` (S) + 2 квиза.

## 02-decisions-estimates — Решения и оценка сроков (S, ~65 мин) ✅
Технические решения (альтернативы, критерии, RFC/ADR), оценка сроков и рисков (PERT, конус неопределённости), декомпозиция больших задач.
Задачи: `pertEstimate` (J), `rollup` (M), 🔧 `decide` (взвешенная матрица с вето и проверкой устойчивости) + 2 квиза.

## 03-debt-review — Технический долг и код-ревью (S, ~60 мин) ✅
Долг: виды, измерение, «продажа» бизнесу, бюджет на долг; ревью как инструмент обучения. Задачи — расчёт приоритета долга, оценка ревью/размера PR, разбор комментариев.

## 04-mentoring-incidents — Менторство, документация, инциденты, влияние (S, ~65 мин) ✅
Онбординг, документация, дежурства, blameless postmortem, влияние без полномочий. Задачи — построение таймлайна и метрик инцидента, шаблон разбора.

## 05-interviews — Собеседования (S, ~65 мин) ✅
Банк вопросов, live coding, system design (ссылки на модуль 47), STAR, оффер. Задачи — поиск по банку вопросов, оценка ответа по рубрике.

## 06-learn-further — Как учиться дальше (S, ~55 мин) ✅
Чтение исходников и спецификаций, open source и первый PR, портфолио. Задачи — модели: поиск входной точки в графе вызовов, выбор «good first issue».

## Статус
- 01–06 ✅ (модуль готов)
Задачи: 01 — assessLevel (J), gapPlan (M), 🔧 createSelfAssessment (S); 02 — pertEstimate (J), rollup (M), 🔧 decide (S); по 2 квиза. Отличия от плана: без. Использованы Flow, CodeSteps; в браузере не открывал.
03 (51/02-debt-review) — debtScore (J), classifyComment (M), 🔧 createDebtLedger (S) + 2 квиза; Flow, CodeSteps.
04 (51/03-mentoring-incidents) — incidentTimes (J), buildTimeline (M), 🔧 createActionTracker (S) + 2 квиза; Flow, CodeSteps.

06 (53/01-learn-further) — parseGithubUrl (J), pickIssues (M), 🔧 createCodeMap (граф вызовов, BFS, S) + 2 квиза; Flow, CodeSteps.
05 (52/01-interviews) — rubricScore (J), searchQuestions (M), 🔧 createPrepTracker (Лейтнер, S) + 2 квиза; Flow, CodeSteps.

**Раскладка по папкам (по slug из `src/data/curriculum.ts`, иначе модуль не виден в меню):** `50-levels/01-levels-matrix` ✅ (бывш. 01) ·
`51-senior-skills/01-decisions-estimates` ✅ (бывш. 02), `02-debt-review` ✅ (бывш. 03), `03-mentoring-incidents` ✅ (бывш. 04) ·
`52-interviews/01-interviews` ✅ · `53-learning/01-learn-further` ✅.
