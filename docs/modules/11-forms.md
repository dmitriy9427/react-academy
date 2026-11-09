# Модуль 11 — Формы (`content/11-forms/`)

Переделка этапа 5. **Общие требования** — [00-web.md](00-web.md), раздел «Что требуется от переделки». Программа —
[CURRICULUM.md](../CURRICULUM.md), раздел «11». Готовые визуализации: `FormRenders`, `SchemaPlayground`,
`ActionTimeline`, `CodeSteps`.

Статусы: ⬜ · 🟡 · ✅.

## 01-native-rhf — нативные формы и React Hook Form (M) ⬜

Добавить: что умеет браузер (`required`, `pattern`, `type`, Constraint Validation API, `:user-invalid`); цена
контролируемых полей (FormRenders — число рендеров на числах); RHF изнутри: `register` через ref, подписки
(`watch`, `formState` как Proxy), `Controller` для сторонних полей, `useFieldArray`; режимы валидации.
Есть: `nativeForm`, `miniRegister`, `rhfQuiz`.
Новые: `customValidity` (react, M — свои сообщения через `setCustomValidity`), `fieldArray` (react, S, 🔧 — мини-
`useFieldArray` с ключами), `watchRerenderBug` (react, M, 🐞 — `watch()` на всю форму).
Собеседование: «почему RHF быстрее контролируемых форм», «как валидировать формы», «`Controller` — зачем».

## 02-schemas — схемы и zod изнутри (S) ⬜

Добавить: «parse, don't validate»; zod изнутри (схема как объект с `_parse`, композиция, `refine`, `transform`);
`z.infer`; общая схема клиент/сервер; сообщения об ошибках и путь поля; Valibot — почему меньше бандл.
Есть: `miniZod`, `inferType`, `schemaQuiz`.
Новые: `refineConfirm` (js, M — подтверждение пароля), `flattenErrors` (js, M — ошибки по путям для формы),
`miniUnion` (js, S, 🔧 — `union` и `discriminatedUnion`).
Собеседование: «зачем схемы валидации», «как один источник типов и валидации».

## 03-actions-a11y — Actions, многошаговые формы, доступность (S) ⬜

Добавить: форма как действие (`action`, `useActionState`, progressive enhancement — работает без JS);
ActionTimeline; ошибки сервера в полях; многошаговые формы: состояние шагов, черновики, автосохранение (debounce),
dirty-state и предупреждение при уходе; асинхронная валидация с отменой; доступность: `label`,
`aria-describedby`, `aria-invalid`, фокус на первой ошибке, живой регион для итога (отсылка 15/02).
Есть: `subscribeForm`, `wizard`, `statusQuiz`.
Новые: `focusFirstError` (react, M), `asyncUsername` (react, S, 🔧 — проверка имени с debounce и отменой),
`autosaveDraft` (react, S), `labelBug` (react, J, 🐞 — поле без связанной подписи).
Собеседование: «как сделать доступную форму», «как сделать многошаговую форму с черновиком», «что такое
progressive enhancement».
