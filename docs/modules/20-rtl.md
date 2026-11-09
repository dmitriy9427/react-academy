# Модуль 20 — React Testing Library (`content/20-rtl/`)

Переделка этапа 5. **Общие требования** — [00-web.md](00-web.md), раздел «Что требуется от переделки». Программа —
[CURRICULUM.md](../CURRICULUM.md), раздел «20». Готовые визуализации: `QueryPriority`, `QueryMatrix`,
`EventSequence`.

Статусы: ⬜ · 🟡 · ✅.

## 01-queries ⬜
Добавить: философия (тестировать как пользователь), приоритет запросов (QueryPriority) и почему `getByRole` —
дерево доступности (отсылка 15/01); get/query/find (QueryMatrix); `within`, `screen`; `name` у роли. Новые:
`roleQueries` (react, J — переписать тест с `getByTestId` на роли), `queryByAbsentBug` (react, M, 🐞 — `getBy` для
проверки отсутствия). Вопросы: «почему `getByRole`», «get против query против find».

## 02-user-event-async ⬜
Добавить: `fireEvent` против `user-event` (EventSequence — какие события генерирует ввод), `userEvent.setup`;
`findBy`/`waitFor` — как они опрашивают; предупреждение `act(...)` — что означает и как правильно исправлять;
таймеры в компонентах. Новые: `actWarningFix` (react, M, 🐞), `typeaheadTests` (react, S, 🔧). Вопросы: «что
значит предупреждение `act`», «`fireEvent` против `user-event`».

## 03-advanced ⬜
Добавить: кастомный `render` с провайдерами, `renderHook`, модалки и порталы, формы, Suspense и ErrorBoundary,
таблицы и drag&drop (коротко). Новые: `formFlowTests` (react, M — заполнение, ошибки, отправка), `routerRender`
(react, M — рендер с роутером и начальным URL). Вопросы: «как тестировать компонент с провайдерами», «что тестировать
в форме».
