# Модуль 49 — За пределами веба (`content/49-beyond-web/`)

Документ для передачи между сессиями. Программа — [CURRICULUM.md](../CURRICULUM.md), раздел «49». Среда задач — `js`:
ни устройств, ни Electron, ни LLM в песочнице нет, поэтому ядро каждой темы моделируется чистой функцией или объектом с
подставными портами (мини-ICU, сопоставление платформенных файлов Metro и дифф дерева в команды хоста, IPC с белым списком каналов,
разбор потока токенов). Новых визуализаций нет: `Flow`, `CodeSteps`, `Sequence`, таблицы. Уроки начинаются с «О чём урок и зачем».

Статусы: ⬜ не начато · ✅ готово и проверено (`npx vitest run content -t "49-beyond-web"`).

## 01-i18n — Интернационализация (S, ~60 мин) ✅

i18n/l10n, ключи и ICU MessageFormat, плюрализация по CLDR (русские `one/few/many/other`), `Intl` (NumberFormat, DateTimeFormat,
RelativeTimeFormat, ListFormat, PluralRules, Collator), RTL и логические свойства CSS, выбор локали (`Accept-Language`, URL),
ленивая загрузка словарей, react-intl / i18next / Lingui. Задачи: `ruPlural` (J), `negotiateLocale` (M), 🔧 `createFormatter`
(мини-ICU: подстановки, plural, select) + 2 квиза.

## 02-react-native — React Native и Expo (S, ~60 мин) ✅

Что переносится из веба (React, хуки, состояние, логика), что нет (DOM, CSS, роутинг), хост-компоненты `View/Text/Image`,
Flexbox по умолчанию, новая архитектура (JSI, Fabric, TurboModules), Hermes, Metro и платформенные файлы, Expo (managed, EAS,
dev client), Expo Router, общий код с вебом. Задачи: `flattenStyle` (J), `resolveModule` (M), 🔧 `diffTree` (S) + 2 квиза.

## 03-desktop — Десктоп: Electron и Tauri (S, ~60 мин) ✅

Процессы Electron (main / renderer / preload), `contextBridge`, IPC и безопасность (contextIsolation, белый список каналов),
Tauri (Rust-ядро, системный WebView, команды, capabilities), сравнение размера/памяти/безопасности/единообразия, автообновление,
подпись, deep links. Задачи: `shouldUpdate` (J), `parseDeepLink` (M), 🔧 `createIpc` (S) + 2 квиза.

## 04-ai-frontend — AI во фронтенде (S, ~65 мин) ✅

Стриминг ответов LLM (SSE / NDJSON), разбор потока токенов, отмена, tool calls, генеративный UI, оценка и безопасность
(prompt injection, ключи только на сервере), AI в рабочем процессе разработчика. Задачи — разбор SSE-потока, сборка частичного
JSON, цикл вызова инструментов.

## Статус
- 01–04 ✅ (модуль готов и закоммичен)
Задачи: 01 — ruPlural (J), negotiateLocale (M), 🔧 createFormatter (S, мини-ICU); 02 — flattenStyle (J), resolveModule (M), 🔧 diffTree (S); 03 — shouldUpdate (J), parseDeepLink (M), 🔧 createIpc (S); по 2 квиза в каждом. Отличия от плана: без. Использованы Flow, CodeSteps, Sequence; в браузере не открывал.
04 — parseSseEvents (J), parsePartialJson (M), 🔧 runAgent (S: параллельные вызовы, maxSteps, AbortSignal, approve для опасных) + 2 квиза. Отличия от плана: без. Использованы Sequence, CodeSteps.
