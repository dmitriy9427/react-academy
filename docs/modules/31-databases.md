# Модуль 31 — Базы данных (`content/31-databases/`)

Документ для передачи между сессиями. Программа — [CURRICULUM.md](../CURRICULUM.md), раздел «31». В песочнице нет СУБД,
поэтому задачи — **модели на JS** (среда `js`): мини-SQL по массивам, соединения и группировка, индексы (B-дерево как
модель), транзакции, кэш и rate limiting как в Redis. Новых визуализаций нет: `Flow`, `CodeSteps`, таблицы. Практика
с настоящим Postgres — 🧪 лаба (по желанию, не больше одной на урок). Уроки начинаются с «О чём урок и зачем».

Статусы: ⬜ не начато · ✅ готово и проверено (`npx vitest run content -t "31-databases"`).

## 01-sql-select — SQL: выборка, NULL, сортировка (M, ~55 мин) ✅

Реляционная модель, `SELECT/WHERE/ORDER BY/LIMIT`, порядок выполнения запроса, трёхзначная логика и `NULL`.
Задачи: `whereRows` (J), `orderRows` (M), 🔧 `runSql` (S, разбор и выполнение мини-SQL), два квиза.

## 02-joins-group — JOIN и GROUP BY (M, ~55 мин) ✅

Виды соединений, hash join, агрегаты, `GROUP BY` и `HAVING`. Задачи: `innerJoin` (M), `leftJoin` (M), 🔧 `groupBy` (S), два квиза.

## 03-indexes — Индексы и EXPLAIN (S, ~60 мин) ✅

Полный просмотр против индекса, B-дерево как модель, составные индексы и порядок колонок, чтение EXPLAIN, нормализация,
N+1. Задачи: модель индекса (поиск, диапазон), выбор плана, 🔧 мини-B-дерево или отсортированный индекс.

## 04-transactions-orm — Транзакции, миграции, ORM (S, ~60 мин) ✅

ACID, уровни изоляции и аномалии, блокировки против MVCC, миграции без простоя, Prisma/Drizzle. Задачи: мини-транзакции
(журнал отката), проверка аномалий, 🔧 раннер миграций.

## 05-redis — Redis: кэш, сессии, rate limiting (M, ~55 мин) ✅

Структуры данных, TTL, паттерны cache-aside, rate limiter (fixed window, sliding window, token bucket), сессии.
Задачи: мини-Redis с TTL на виртуальном времени, 🔧 rate limiter.

## Статус
- 01 ✅ (whereRows J, orderRows M, 🔧 runSql S + 2 квиза)
- 02 ✅ (innerJoin M, leftJoin M, 🔧 groupBy S + 2 квиза)
- 03 ✅ (🔧 createIndex S, selectivity J, choosePlan M, parsePlan M + 2 квиза)
- 04 ✅ (🔧 createStore S, mvccRead M, 🔧 migrator S + 2 квиза; блокировки — только теория)
- 05 ✅ (🔧 createRedis S, leaderboard J, cacheAside M, 🔧 rateLimiter S + 2 квиза)
Отличия от плана: в 03 вместо мини-B-дерева — отсортированный массив с бинарным поиском (честная модель); в 04 проверка аномалий заменена моделью видимости MVCC. Визуализации не использовались.
