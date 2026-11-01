# Следующая сессия — начинать отсюда

Первая невыполненная задача из [SONNET-TASKS.md](SONNET-TASKS.md).

## Задача

Модуль **32 Аутентификация и безопасность** — плана модуля ещё нет: сначала создать `docs/modules/32-security.md`
(образец — [modules/31-databases.md](modules/31-databases.md)) с планом задач каждого урока. Темы по очереди задач:
сессии vs JWT (разбор и проверка подписи HMAC через Web Crypto), CSRF, XSS-санитайзер, CSP-парсер, OAuth/PKCE
(генерация challenge). Программа — `sed -n '389,430p' docs/CURRICULUM.md` (только раздел 32).

## Прочитать

1. [TEMPLATE.md](TEMPLATE.md); 2. раздел 32 из CURRICULUM.md (команда выше);
3. образец стиля — `content/31-databases/05-redis.ex.ts` (виртуальное время, async-тесты) и начало `.mdx`.

## Состояние

Модули 29–30 закоммичены, модуль 31 готов и закоммичен. `CLAUDE.md` содержит правки пользователя — не коммитить.
В конце модуля 32 добавить строку про WALKTHROUGH_REQUIRED в «Запросы от Sonnet» (OPUS-TASKS.md).
Web Crypto (`crypto.subtle`) в песочнице `js` — проверить доступность заготовкой-пробой; если недоступен, записать
запрос в OPUS-TASKS.md и использовать модель подписи на чистом JS.

## Проверка

```bash
npx vitest run content -t "32-" --reporter=dot 2>&1 | tail -5
npm run typecheck 2>&1 | tail -5
```

MDX-компиляция: `@mdx-js/mdx` `compile` с `remark-gfm` и `remark-frontmatter` (скрипт `.mjs` в корне, затем удалить).
