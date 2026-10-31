import { useState } from 'react';

interface Case {
  symptom: string;
  cause: string;
  fix: string;
  code?: string;
}

const CASES: Case[] = [
  {
    symptom: 'ReferenceError: Cannot access … before initialization в фабрике vi.mock',
    cause: 'vi.mock поднимается выше всех import и const. Фабрика выполняется при первом импорте модуля — когда твоя переменная ещё в TDZ.',
    fix: 'Создавай значения через vi.hoisted или прямо внутри фабрики.',
    code: "const { mockGet } = vi.hoisted(() => ({ mockGet: vi.fn() }));\nvi.mock('./api', () => ({ get: mockGet }));",
  },
  {
    symptom: 'vi.mock не действует, вызывается настоящий модуль',
    cause: 'Путь в vi.mock не совпадает с тем, как модуль резолвится: другой алиас, лишнее расширение, мок в одном файле, а импорт идёт через barrel index.ts в другом.',
    fix: 'Путь в vi.mock — относительно ТЕСТОВОГО файла и указывает на тот же резолвленный модуль. Мокай модуль, который реально импортирует код (или barrel).',
  },
  {
    symptom: 'vi.spyOn(module, "fn") — TypeError: Cannot redefine property',
    cause: 'Пространство имён ES-модуля (import * as m) заморожено: экспорты — живые привязки только для чтения.',
    fix: 'Используй vi.mock с importOriginal для частичного мока или передавай зависимость параметром (DI).',
    code: "vi.mock('./math', async (importOriginal) => ({\n  ...(await importOriginal()),\n  random: () => 0.5,\n}));",
  },
  {
    symptom: 'Заменил функцию модуля, но другая функция ТОГО ЖЕ модуля всё равно зовёт оригинал',
    cause: 'Внутренние вызовы внутри модуля идут по локальной ссылке, а не через объект экспорта. Мок экспорта их не перехватывает.',
    fix: 'Разнеси функции по модулям или внедряй зависимость. Мокать «соседа по файлу» — признак, что граница проведена не там.',
  },
  {
    symptom: 'Мок из прошлого теста протекает в следующий',
    cause: 'Реализация и история вызовов живут между тестами, если их не сбрасывать.',
    fix: 'В конфиге: clearMocks / mockReset / restoreMocks: true, или afterEach(() => vi.restoreAllMocks()). Для MSW — server.resetHandlers().',
    code: '// vitest.config.ts\ntest: { restoreMocks: true, unstubGlobals: true }',
  },
  {
    symptom: 'toHaveBeenCalled падает, хотя код точно вызывает функцию',
    cause: 'Проверка выполнилась раньше асинхронного вызова: нет await, промис ещё в очереди микрозадач, или вызов — после таймера.',
    fix: 'await действие, используй findBy / waitFor / vi.waitFor или продвинь таймеры.',
  },
  {
    symptom: 'mockResolvedValue не работает: возвращается undefined',
    cause: 'Мок пересоздан (vi.fn() заново в beforeEach), а компонент держит старую ссылку; или после mockReset реализация сброшена.',
    fix: 'Настраивай поведение после сброса, в самом тесте. Не держи ссылку на мок, созданный до reset.',
  },
  {
    symptom: 'После vi.useFakeTimers() тест висит до таймаута',
    cause: 'Код ждёт setTimeout (sleep, debounce, retry), а время больше не идёт само. Или await промиса, который разрешится только после таймера.',
    fix: 'Двигай время: await vi.advanceTimersByTimeAsync(ms). В user-event: userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).',
    code: "const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });\nvi.useFakeTimers();",
  },
  {
    symptom: 'advanceTimersByTime прошёл, но then-цепочка после таймера не выполнилась',
    cause: 'Синхронная версия запускает колбэки таймеров, но не даёт отработать микрозадачам между ними.',
    fix: 'Используй Async-версии: advanceTimersByTimeAsync / runAllTimersAsync.',
  },
  {
    symptom: 'new Date() в тесте всегда разная, снапшоты мигают',
    cause: 'Время реальное.',
    fix: 'vi.useFakeTimers(); vi.setSystemTime(new Date("2026-01-01")). Или передавай now/clock параметром.',
  },
  {
    symptom: 'window.matchMedia is not a function (jsdom / happy-dom)',
    cause: 'Тестовые окружения не реализуют часть браузерных API: matchMedia, IntersectionObserver, ResizeObserver, canvas.',
    fix: 'Подмени в setup-файле: vi.stubGlobal или Object.defineProperty(window, "matchMedia", …), с управляемым состоянием.',
  },
  {
    symptom: 'Мок fetch работает в одном тесте, а в соседнем запрос уходит в реальную сеть',
    cause: 'global.fetch = vi.fn() без восстановления, или порядок: модуль сохранил fetch в переменную при импорте ДО подмены.',
    fix: 'Используй MSW на уровне сети или vi.stubGlobal + unstubAllGlobals. Не кэшируй fetch в константу модуля.',
  },
  {
    symptom: 'vi.mock default-экспорта: «default is not a function»',
    cause: 'Фабрика вернула { fn } вместо { default: fn }. Для ESM default — это обычное поле default.',
    fix: "vi.mock('./logger', () => ({ default: vi.fn() })). При __esModule-интеропе CJS — тоже через default.",
  },
  {
    symptom: 'Разным тестам нужны разные моки одного модуля',
    cause: 'vi.mock поднимается и действует на весь файл.',
    fix: 'Меняй поведение мока в тесте (vi.mocked(fn).mockReturnValue…), либо vi.doMock + vi.resetModules + динамический await import() внутри теста.',
    code: "vi.resetModules();\nvi.doMock('./flags', () => ({ beta: true }));\nconst { App } = await import('./App');",
  },
  {
    symptom: 'Тест зелёный, а в проде баг',
    cause: 'Мок не похож на реальность: другой формат ответа, нет ошибок, нет задержек. Тест проверяет мок, а не код.',
    fix: 'Мокай на границе (сеть — MSW), генерируй фикстуры из схемы/типов API, проверяй контракт (Pact) и держи немного e2e.',
  },
];

/** «Почему мок не работает»: симптом → причина → исправление. */
export function MockDebugger() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <figure className="viz mock-debugger">
      <figcaption className="viz-title">Почему мок не работает: 15 симптомов</figcaption>
      <ol className="md-list">
        {CASES.map((c, i) => (
          <li key={c.symptom} className={open === i ? 'open' : ''}>
            <button className="md-symptom" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}>
              <span className="md-n">{i + 1}</span>
              {c.symptom}
            </button>
            {open === i && (
              <div className="md-body">
                <div>
                  <strong>Причина.</strong> {c.cause}
                </div>
                <div>
                  <strong>Исправление.</strong> {c.fix}
                </div>
                {c.code && <pre>{c.code}</pre>}
              </div>
            )}
          </li>
        ))}
      </ol>
    </figure>
  );
}
