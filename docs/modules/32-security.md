# Модуль 32 — Аутентификация и безопасность (`content/32-security/`)

Документ для передачи между сессиями. Программа — [CURRICULUM.md](../CURRICULUM.md), раздел «32». Среда задач — `js`:
подпись HMAC — через Web Crypto (`crypto.subtle` есть в воркере песочницы и в Node ≥ 20; на странице без HTTPS и не
с localhost он недоступен — об этом говорится в уроке), остальное — разбор строк и модели. Новых визуализаций нет:
`Flow`, `CodeSteps`, таблицы. Уроки начинаются с «О чём урок и зачем».

Статусы: ⬜ не начато · ✅ готово и проверено (`npx vitest run content -t "32-security"`).

## 01-sessions-jwt — Сессии, cookie и JWT (M, ~60 мин) ✅

Сессия против токена, из чего состоит JWT, подпись HS256, `alg: none` и подмена алгоритма, `exp`, флаги cookie
(`HttpOnly`, `Secure`, `SameSite`), где хранить токены. Задачи: `base64url` (J), 🔧 `signJwt/verifyJwt` (S, Web Crypto),
`parseSetCookie` (M), два квиза.

## 02-xss — XSS и санитизация (M, ~55 мин) ✅

Виды XSS, как React экранирует и где нет (`dangerouslySetInnerHTML`, `href="javascript:"`), экранирование по контексту,
санитайзер по белому списку. Задачи: `escapeHtml` (J), `safeUrl` (M), 🔧 `sanitize` (S), два квиза.

## 03-csrf-csp — CSRF, CSP, clickjacking, open redirect (S, ~60 мин) ✅

Почему cookie уязвимы к CSRF, SameSite и токены, double-submit, CSP (директивы, nonce), Trusted Types, SRI,
`frame-ancestors`, open redirect. Задачи: `parseCsp` (M), `cspAllows` (S), `safeRedirect` (M), 🔧 CSRF-токен с подписью (S).

## 04-oauth-pkce — OAuth 2.0, OIDC и PKCE (S, ~60 мин) ✅

Authorization Code, зачем PKCE, `state` и `nonce`, refresh-токены и ротация. Задачи: `codeChallenge` (M, S256),
сборка authorize-URL, 🔧 хранилище refresh-токенов с ротацией и обнаружением кражи.

## 05-authz-supply-chain — Авторизация, зависимости, секреты (S, ~55 мин) ✅

RBAC/ABAC, проверки на сервере, supply chain (lock-файлы, `npm audit`, SRI-хеши), секреты в бандле. Задачи: движок
политик, проверка integrity lock-файла, сканер секретов в бандле.

## Статус
- 01 ✅ (base64url J, parseSetCookie M, 🔧 JWT HS256 S + 2 квиза; Web Crypto в песочнице и тестах работает)
- 02 ✅ (escapeHtml J, safeUrl M, 🔧 sanitize S + 2 квиза)
- 03 ✅ (parseCsp M, 🔧 cspAllows/cspAllowsInline S, safeRedirect M, 🔧 CSRF-токен S + 2 квиза)
- 04 ✅ (pkce M, authorize-URL + callback M, 🔧 refresh-токены с ротацией S + 2 квиза)
- 05 ✅ (RBAC M, 🔧 ABAC S, SRI + аудит lock M, сканер секретов M + 2 квиза)
Отличия от плана: XSS и CSRF/CSP вынесены в отдельные уроки 02 и 03; OAuth/PKCE — 04; RBAC/supply chain/секреты — 05.
Визуализации не использовались.
