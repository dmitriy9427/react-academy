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

**Правка (Opus, 2026-11-27):** `nativeForm` падал в Chrome — `validity.tooShort` браузер ставит только после правки
пользователем, не для значения из кода и не для `userEvent.type`. В решении — своя проверка длины (`isTooShort`), в
заготовке — предупреждение, в уроке после задачи — Callout `mistake` про `tooShort`/`tooLong` и `checkValidity()`.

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

---

# Практикумы на настоящих библиотеках (LIST.md, решение пользователя 2026-11-24)

Пожелание пользователя: «для каждого урока сложную форму, если нужно — разделить на компоненты, чтобы на примере
разобраться и научиться использовать все возможности каждой библиотеки». Уроки 01–03 остаются (устройство изнутри),
практикумы 04–08 идут после них. **Общие правила практикумов** (структура урока, «Задача из практики», разбор
слоями, таблицы опций, живой пример, задачи на настоящей библиотеке, объём 4 000–7 000 слов) — в
[10-state.md](10-state.md), раздел «Практикумы».

Статусы: ⬜ · 🟢 · ✅.

## 04-rhf-practice — React Hook Form: анкета сотрудника (S) ✅

Пример: анкета нового сотрудника на 4 секции (личные данные, контакты — массив телефонов, опыт работы — массив
мест с вложенными полями, документы), разбитая на компоненты `PersonalSection`, `PhonesField`, `JobsField`.
Разобрать: `useForm` — все опции (`defaultValues` в том числе асинхронные, `values`, `mode`/`reValidateMode`,
`resolver`, `criteriaMode`, `shouldFocusError`, `shouldUnregister`, `delayError` ⚒, `disabled`); `register` и его
опции (`required`, `min`/`max`, `minLength`, `pattern`, `validate` с несколькими правилами, `valueAsNumber`,
`valueAsDate`, `setValueAs`, `deps`, `onChange`); `handleSubmit` (успех и ошибка), `formState` (`errors`, `isDirty`,
`dirtyFields`, `touchedFields`, `isSubmitting`, `isSubmitSuccessful`, `isValid`, `submitCount`) и почему это Proxy с
подписками; `watch` против `useWatch` (на числах рендеров, FormRenders); `setValue` и его опции, `getValues`,
`trigger`, `reset` / `resetField`, `setError` / `clearErrors` (ошибки с сервера, `root.serverError`), `setFocus`,
`getFieldState`; `FormProvider` + `useFormContext` (разбивка на компоненты); `Controller` / `useController` для
стороннего селекта и даты; `useFieldArray` (`fields` и `key={field.id}`, `append`/`remove`/`move`/`insert`/`update`,
`rules`); `useFormState` для изолированной подписки; `zodResolver` из `@hookform/resolvers`; DevTools ⚒;
тестирование формы через Testing Library ⚒.
Задачи: `employeeForm` (M — секция с `register` и правилами), `phonesArray` (M — `useFieldArray`), `serverErrors` (M —
`setError` из ответа API), `controllerSelect` (M), `fieldKeyBug` (🐞 — `key={index}` в массиве, значения
перепутались), `fullEmployeeForm` (S, 🔧 — вся анкета с `FormProvider` и `zodResolver`).
Собеседование: «почему RHF быстрее контролируемых полей», «`watch` против `useWatch`», «как показать ошибки с
сервера», «как разбить большую форму на компоненты».

**Статус (Sonnet, 2026-11-24):** 🟢 урок ~5 500 слов прозы, 90 мин. Версии: `react-hook-form` 7.92.0, `zod` 4.6.7, `@hookform/resolvers` 7.0.9.
Сделано по плану: все опции `useForm` (таблица), `register` и все правила, `handleSubmit` (CodeSteps), `formState` (Proxy на числах), `watch`/`useWatch`/`getValues`
(числа рендеров), `FormProvider` + `useFormState` (опыт A/B), `useFieldArray` (все методы, `rules`, `errors.x.root`), `Controller`/`useController`, методы управления,
ошибки сервера (`setError`, `root.serverError`), `zodResolver` (пути ошибок, `coerce`, `transform`), ⚒ тесты формы; живой пример с Inspector и счётчиками рендеров.
Задачи: `employeeForm`, `phonesArray`, `serverErrors`, `controllerSelect` (M), 🐞 `fieldKeyBug`, 🔧 `fullEmployeeForm` (S), два квиза (`watchQuiz`, `modeQuiz`),
песочница `employeeFormDemo`. Мутации: 49 штук; 6 выживших — эквивалентные (`key={i}` у зарегистрированных полей RHF сам переписывает значения; `append({})` вместо `{ number: '' }`;
`instanceof ApiError` при проверке статуса; порядок `reset`/`setSentId`); остальные пробелы тестов закрыты (граница 100 лет, 13 цифр, удаление средней/последней строки,
«root-ошибка не снимается правкой поля», устаревшее «Анкета отправлена»).
Отличия от плана: `delayError` ⚒ и тесты ⚒ — в `<Callout type="work">`; DevTools ⚒ не описаны; `fullEmployeeForm` получает схему готовой (zod — в 11/05).
**Не сверено (в тексте помечено):** опции `context`, `errors`, `resetOptions`, `shouldUseNativeValidation`, `progressive`, `formControl`, `validate` (форм-уровень), новые методы 7.92
(`getErrors`, `setValues`, `subscribe`, `isReady`), DevTools; поведение `setFocus` — по исходникам (внутри `setTimeout`), в happy-dom фокус не переехал даже с ожиданием.
Запросов визуализаций нет (в уроке `FormRenders` из 11/01 и `CodeSteps`).

## 05-zod-practice — zod: схемы анкеты, API и окружения (S) ✅

Пример: схема анкеты из 04 (общая для клиента и сервера), схема ответа API с проверкой, схема переменных окружения.
Разобрать (версия — актуальная, сверить по документации; если zod 4 — отметить отличия от 3 ⚒): примитивы и
форматы строк (email, url, uuid, даты), `coerce`; `object` (strict/loose ⚒), `partial`, `required`, `pick`,
`omit`, `extend`, `keyof`; `array`, `tuple`, `record`, `map`/`set` ⚒; `enum`, `literal`, `union`,
`discriminatedUnion`; `optional`, `nullable`, `nullish`, `default`, `catch`; `refine` и `superRefine` (путь ошибки,
несколько ошибок); `transform`, `pipe`, `preprocess`; `brand` ⚒; `parse` против `safeParse`, асинхронные проверки
`parseAsync`; ошибки: формат, `flatten`/`treeify` (что есть в версии), свои сообщения и локализация; `z.infer`,
`z.input` против `z.output`; рекурсивные схемы ⚒. Valibot — сравнение таблицей ⚒.
Задачи: `employeeSchema` (M), `passwordConfirm` (M — `refine` с путём), `apiResponse` (M — `discriminatedUnion`
успех/ошибка), `envSchema` (M — `coerce` и `default`), `transformBug` (🐞 — тип формы после `transform` не совпал с
вводом), `dateRange` (S, 🔧 — `superRefine` с несколькими ошибками).
Собеседование: «зачем валидировать ответ сервера», «`input` против `output`», «`refine` против `superRefine`».

**Статус (Sonnet, 2026-11-24):** 🟢 урок ~6 200 слов (с таблицами и кодом), 90 мин. Версии: `zod` 4.6.7, `@hookform/resolvers` 7.0.9.
Сделано по плану: `parse`/`safeParse`/`parseAsync`, примитивы и форматы (таблица, проверено запуском), `coerce` (квиз), объекты и построение схем, массивы/tuple/record (`map`/`set` ⚒), `enum`/`literal`/`union`/`discriminatedUnion`,
`optional`/`nullable`/`nullish`/`default`/`catch`, `refine`/`superRefine`/`check` (когда запускаются), `transform`/`pipe`/`preprocess`, `brand` ⚒, `input` против `output` (типы проверены компилятором), ошибки (`flattenError`/`treeifyError`/`prettifyError`/`formatError`), свои сообщения и локализация ⚒,
`z.infer`, рекурсия ⚒, JSON Schema и Standard Schema ⚒, Valibot и `zod/mini` таблицей ⚒; живая лаборатория схемы (`schemaLabDemo`).
Задачи (все `env: 'react'` — в `js` zod недоступен): `employeeSchemaTask`, `passwordConfirmTask`, `apiResponseTask`, `envSchemaTask` (M), 🐞 `transformBug` (повторный разбор результата схемы), 🔧 `dateRangeTask` (S); квизы `coerceQuiz`, `refineRunQuiz`, `inOutQuiz`.
Мутации: 53 штуки, выжил 1 эквивалентный (`else if` перед проверкой длины: при `to < from` длина отрицательна и 30 не превышает); 4 пробела тестов закрыты (граница 8 символов, дробный `id`, лишнее поле на верхнем уровне, пустой список по умолчанию).
Отличия от плана: `transformBug` — не про тип формы, а про повторный разбор выхода схемы (в `env: 'react'` типов нет, а ошибка частая и воспроизводится); `envSchema` дополнен `loadEnv`; `dateRange` — `makeTripSchema(today)` с параметром «сегодня».
**Находки (проверены запуском в Node 24):** `refine` запускается при неполной валидности поля (`too_small`) и пропускается только при `invalid_type`; `superRefine` запускается и при `invalid_format`; `Date.parse('2025-02-30')` не `NaN`, а 2 марта (проверять `z.iso.date()`);
`pick`/`omit` после `refine` бросают, `extend` с перезаписью — тоже (нужен `safeExtend`); `deepPartial` в 4.x нет; `z.email()` не принимает `a@b.c` и не-ASCII; `z.coerce.number()`: `''` и `null` → `0`, `undefined` → ошибка; `z.coerce.number().int()` на `'17.5'` — ошибка `.int`;
`default` у схемы с `transform` — значение выхода, срабатывает только на `undefined`; `flattenError` не заходит внутрь массивов; `useForm<z.input<S>, unknown, z.output<S>>` с `zodResolver` типизируется.
**Не сверено:** размеры бандла в таблице Valibot/`zod/mini` (помечены как «порядок, не замеры»); поведение `z.string().ip()` в zod 3 и `required_error` — по типам в `zod/v3`, не запуском; `@deprecated` для `error.format()` — по типам; локализация `z.locales.ru()` — только одно сообщение проверено.
Запросов визуализаций нет (использованы `CodeSteps`, `Playground` с настоящим zod; `SchemaPlayground` из 11/02 не вставлялся — у него мини-zod).

## 06-form-wizard-practice — многошаговая заявка: RHF + zod + черновик (S) ✅

Пример: заявка на кредит в 4 шага (данные → доход → документы → проверка и отправка), назад/вперёд, черновик,
восстановление после перезагрузки, предупреждение при уходе.
Разобрать: схема на шаг и общая схема (`pick`/`merge`); одна форма против формы на шаг (таблица плюсов и минусов);
`trigger(полейШага)` перед «Далее»; хранение шагов (URL `?step=`, отсылка 12); черновик: автосохранение с debounce,
`reset` из черновика, версия черновика; `beforeunload` и блокировка ухода в роутере; итоговая отправка и ошибки
сервера на нужном шаге; доступность: фокус на заголовке шага, прогресс для скринридера.
Задачи: `stepValidation` (M), `draftAutosave` (M), `serverErrorStep` (S — перейти на шаг с ошибкой),
`lostDataBug` (🐞 — `shouldUnregister: true` стёр значения прошлых шагов), `wizardFull` (S, 🔧).
Собеседование: «как сделать многошаговую форму», «где хранить черновик».

**Статус (Sonnet, 2026-11-24):** 🟢 урок ~5 700 слов, 90 мин. Версии: `react-hook-form` 7.92.0, `zod` 4.6.7, `@hookform/resolvers` 7.0.9.
Сделано по плану: выбор «одна форма / форма на шаг» (таблица), схема на шаг и общая через `...step.shape`, `fieldsOf`/`stepOf`, `trigger(поля шага)`, Enter (одна кнопка `type="submit"`), `key` шага, `shouldUnregister`,
черновик (версия, `try/catch`, debounce через `watch(callback)`, отмена при `reset` и уходе), ошибка сервера открывает самый ранний шаг, доступность (фокус на `<h2 tabIndex={-1}>`, `aria-current="step"`);
⚒: номер шага в адресе, `beforeunload`, черновик на сервере, мелочи a11y. Живой пример `wizardDemo` (черновик и число запросов справа).
Задачи (все `env: 'react'`): `stepValidation` (M), `draftAutosave` (M), `serverErrorStep` (S), 🐞 `lostDataBug` (M), 🔧 `wizardFull` (S); квиз `triggerQuiz`.
Мутации: 44 штуки, 38 убиты; выжили 6 — 3 мутации схемы из общей заготовки (не код ученика), `unsubscribe` без таймера (эквивалент: после размонтирования форму не изменить), `tabIndex={-1}` (happy-dom фокусирует и так), первая попытка с `aria-label` списка закрыта тестом `getByRole('list', { name })`.
Закрытые пробелы: `preventDefault` (`fireEvent.submit` вернул `false`), «Назад» с третьего шага, не-422 с `fieldErrors`, объект-не-`ApiError`, `reset` против ждущего таймера (`delay` 800 мс — иначе таймер успевал сработать до `reset`).
**Находки (проверено запуском):** `trigger(имена)` с общим `zodResolver` — в `errors` и в ответе только названные поля; **без `key` компонент шага переиспользует `<input>` — в «Имя и фамилия» после «Назад» оказалось `80000`**; Enter в форме без кнопки submit и с ≥ 2 полями ничего не отправляет
(поэтому «Далее» — `type="submit"`); `shouldUnregister: true` — после шага 2 в значениях только поля шага 2, «Отправить» даёт ошибки у всех четырёх полей; `watch(cb)`: у `reset` `name` и `type` — `undefined`, у `setValue` `name` есть, `type` нет, у ввода `type: 'change'`;
ошибка `setError` у поля не снимается набором текста до первой отправки (режим `onSubmit`), её снимает `trigger`; `.merge` у объекта zod 4 — `@deprecated` (по типам).
**Не сверено:** поведение `beforeunload` и `useBlocker` (React Router / TanStack Router) — по памяти, в тексте дано без деталей; рекомендация про хранение секретов в `localStorage`.
Отличия от плана: `pick`/`merge` заменены на `...step.shape` (`merge` устарел); номер шага в `useState` (адрес — ⚒-раздел без задачи); блокировка ухода в роутере — одной фразой с отсылкой в модуль 12. Запросов визуализаций нет (`Flow`, `Playground`).

## 07-form-actions-practice — формы на Actions React 19 (M→S) ✅

Пример: форма комментария и форма настроек профиля без библиотек: `<form action>`, `useActionState`,
`useFormStatus`, `useOptimistic`; затем та же форма с RHF (когда что).
Разобрать: action-функция и `FormData`; состояние ответа (ошибки полей, сообщение); pending у кнопки через
`useFormStatus` (почему только в дочернем компоненте); оптимистичный комментарий и откат; сброс формы после
успеха; progressive enhancement ⚒ (отсылка 11/03, 14); валидация zod на «сервере» (функция) и показ ошибок.
Задачи: `commentAction` (M), `submitButton` (M), `optimisticComment` (S, 🔧), `formStatusBug` (🐞 — `useFormStatus` в
том же компоненте, что и `<form>`).
Собеседование: «что такое Actions в React 19», «`useActionState` против RHF».

**Статус (Sonnet, 2026-11-24):** 🟢 урок ~5 900 слов (с кодом), 90 мин. Версии: `react` и `react-dom` 19.3.1, `zod` 4.6.7.
Сделано по плану: «как было до Actions» (таблица «было → стало»), `FormData` (таблица правил: строки, `null`, снятая галочка, `getAll`, кнопка), action `postComment(prev, formData)` с zod,
`useActionState` (тройка, `Flow`, сброс формы после action, очередь), `useFormStatus` (таблица полей, почему только в дочернем компоненте, выбор против `isPending`), `useOptimistic` (откат бесплатный, `startTransition` после `await`),
живой пример `commentsDemo`, сравнение с RHF (код и таблица); ⚒: несколько кнопок (`intent` против `formAction`), `requestFormReset`, форма без JS, тест action как функции.
Задачи (все `env: 'react'`): `commentAction` (M), `submitButton` (M), 🐞 `formStatusBug` (M), 🔧 `optimisticComment` (S); квиз `resetQuiz`.
Мутации: 32 штуки, все убиты; первый прогон оставил 6 выживших — пробелы тестов (сервер сам обрезает пробелы → тело запроса смотрим подменой `api.comments.create`; «мигающий дубль» ловит `MutationObserver` за страницей; автор записи из ответа; временная запись при ошибке проверки; соседние комментарии во время отправки).
**Находки (проверено запуском в happy-dom + исходники `react-dom` 19.3.1):** после action форма сбрасывается **и при возвращённой ошибке** (поле без `defaultValue` пустеет), управляемое поле не сбрасывается; брошенное исключение уходит в Error Boundary; второй клик встаёт в очередь (старт 1, конец 1, старт 2, конец 2, `prev` — ответ первого);
`useFormStatus` в компоненте с `<form>` — всегда `pending: false`, в потомке: `{ pending: true, data: FormData, method: 'get', action }`, в покое `data: null`; у кнопки со своим `formAction` её `name`/`value` в `FormData` **не попадают** (в исходниках `submitter = null`);
`setComments` после `await` без `startTransition` даёт кадр с двумя одинаковыми записями; предупреждения «optimistic state update occurred outside a transition or action» и «requestFormReset was called outside…» — тексты из исходников; `useActionState(action, initial, permalink)`. В тестах после программного сброса поля `user.type` продолжает с «забытым» значением — перед вводом `user.clear`.
**Не сверено:** серверные Actions и работа формы без JS (`permalink`, `'use server'`) — по документации и исходникам, запуском не проверяли (клиентская песочница); предупреждение `useOptimistic` вне перехода в happy-dom не перехвачено (текст — из исходников).
Отличия от плана: `useFormStatus` — две задачи (`submitButton` — написать с нуля, `formStatusBug` — найти баг); сравнение с RHF — кодом и таблицей без запуска (RHF уже разобран в 11/04). Запросов визуализаций нет (`Flow`, `Playground`).

## 08-form-recipes — приёмы форм из практики (S) ✅

Набор частых задач на работе, каждая — короткий пример на RHF + zod:
- зависимые поля (страна → регион → город с загрузкой, сброс зависимых при смене);
- условные поля (тип клиента: физлицо / юрлицо — `discriminatedUnion` + `shouldUnregister`);
- динамическая форма по конфигурации с сервера (поля из JSON, схема строится кодом);
- загрузка файлов: превью, проверка размера и типа, прогресс, отмена;
- маски ввода (телефон, карта, дата) — своя маска на `onChange` и `Controller`, библиотеки ⚒;
- асинхронная проверка «логин занят» с debounce и отменой;
- форма редактирования: загрузка данных, `reset`, отправка только изменённых полей (`dirtyFields`);
- TanStack Form — коротко, когда выбирают ⚒.
Задачи: `dependentSelects` (M), `dynamicForm` (S, 🔧), `fileUpload` (M), `phoneMask` (M), `dirtyPatch` (M),
`staleRegionBug` (🐞 — регион остался от другой страны).
Собеседование: «как сделать маску», «как отправить только изменённые поля», «как построить форму по конфигу».

**Статус (Sonnet, 2026-11-24):** 🟢 урок ~5 600 слов (с кодом), 100 мин. Версии: `react-hook-form` 7.92, `zod` 4.6.7, `@tanstack/react-form` 1.33.5 (`npm view`).
Сделано: 7 приёмов (зависимые списки, условные поля, форма по конфигу, файл, маска, проверка логина с debounce и отменой, редактирование «только изменённое»), живой пример `recipesDemo`, ⚒ TanStack Form, сравнение, 12 частых ошибок, 6 вопросов собеседования.
Задачи (все `env: 'react'`): `dependentSelects` (M), 🐞 `staleRegionBug` (M), 🔧 `dynamicForm` (S), `fileUpload` (M), `phoneMask` (M), `dirtyPatch` (M); квизы `raceQuiz`, `keyQuiz`.
Мутации: 40 штук, 4 выживших — все эквивалентные (сброс города у региона/страны не виден, пока у города `required` читает DOM; зависимость эффекта `error` выводится из `file`; защита «пустой patch» недостижима при кнопке с `isDirty`); один пробел тестов закрыт (граница `min` ровно 3).
**Находки (запуском):** `required` у `select` читает **DOM**, поэтому при чужом регионе ловит пустое значение случайно; без `required` в `onSubmit` уходит `region: 'msk'` со страной `kz` (баг-задача сделана с необязательным полем); `shouldUnregister: true` без `key` у условных `input` в том же месте ничего не убирает (узел переиспользуется), с `key` — убирает; `userEvent` по умолчанию отсеивает файлы по `accept` (`applyAccept: false`); в happy-dom есть `File`, `URL.createObjectURL`, `XMLHttpRequest`; `resetField` убирает пометку `dirty` только у поля, `reset(значения)` — у всей формы; `formState.dirtyFields` читать при рендере; `z.number()` отклоняет `NaN`, `z.coerce.number()` на `''` даёт 0.
**Не сверено:** прогресс загрузки через `xhr.upload.onprogress` и отмена `xhr.abort()` (по памяти, помечено в тексте), пример TanStack Form (из быстрого старта документации, не запускали), возврат курсора через `selectionStart` в маске (описан, не запускали), «`fetch` не умеет прогресс отправки».
Отличия от плана: проверка логина — раздел и песочница без отдельной задачи (вместо неё квиз `raceQuiz`); TanStack Form — только ⚒-врезка. Запросов визуализаций нет.

**Проверка практикумов Opus (2026-11-25):** уроки 04–08 — тесты проходят. Сверено: `error.format()` в zod 4.6 помечен
`@deprecated` (в пользу `z.treeifyError`), `z.flattenError`/`z.treeifyError` есть; `z.config(z.locales.ru())`
переводит сообщения `min` и `invalid_type`. Исправлено: в 11/08 `dependentSelects` под нагрузкой полного `npm test`
падал по таймауту — ожидания опций и ошибки «Выберите город», а также `tReady` в задаче сохранения подняты с 500 до
1500 мс (запрос внутри `findBy` идёт с задержкой 300 мс, запаса не хватало).

**Проверка модуля Opus (2026-12-01, «Проверка модулей Sonnet»):** тесты модуля 190 проходят, 11 уже в
`WALKTHROUGH_REQUIRED`. Выборочно задачи 🐞 `staleRegionBug` (08) и 🐞 `formStatusBug` (07) прогнаны на **заготовках**:
обе падают ровно на своём баге (в 08 уходит `{ country: 'kz', region: 'msk' }`, в 07 кнопка не показывает «Подписываем…»),
остальные тесты проходят — заготовки честные. Практикум 07 прочитан целиком глазами новичка; со сверкой по установленному
`react-dom` 19.3.1 подтверждены версия, тексты предупреждений `useOptimistic` и `requestFormReset`, и что кнопка со своим
`formAction` не попадает в `FormData` (`submitter = null` в обработчике action). Ошибок не найдено, правок нет.
Песочницы в браузере не открывались (CLAUDE.md). Практикумы Sonnet 04–08 — ✅.
