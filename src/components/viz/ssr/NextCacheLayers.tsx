import { useEffect, useState } from "react";

type Status = "hit" | "miss" | "stale" | "skip" | "purge" | "set" | "call";

const LAYERS = [
  {
    id: "router",
    name: "Router Cache",
    where: "браузер",
    life: "сессия вкладки",
  },
  {
    id: "route",
    name: "Full Route Cache",
    where: "сервер",
    life: "до ревалидации / деплоя",
  },
  {
    id: "memo",
    name: "Request Memoization",
    where: "сервер",
    life: "один рендер",
  },
  { id: "data", name: "Data Cache", where: "сервер", life: "до ревалидации" },
  { id: "source", name: "БД / API", where: "источник", life: "—" },
] as const;

const LABEL: Record<Status, string> = {
  hit: "попадание",
  miss: "промах",
  stale: "устарело",
  skip: "не участвует",
  purge: "сброшен",
  set: "записан",
  call: "запрос",
};

type Scenario = {
  id: string;
  label: string;
  steps: [Status, string][];
  summary: string;
};

/** Для каждого сценария — состояние слоёв сверху вниз (в порядке LAYERS). */
const SCENARIOS: Scenario[] = [
  {
    id: "build",
    label: "next build",
    summary:
      "Статичная страница отрендерена при сборке: в базу сходили один раз, дальше все пользователи получают готовый HTML.",
    steps: [
      ["skip", "Браузера при сборке нет."],
      [
        "set",
        "Маршрут без cookies()/headers() рендерится заранее: HTML и RSC payload кладутся в кэш.",
      ],
      [
        "hit",
        "Шапка, сайдбар и страница просят getPosts(): первый вызов идёт дальше, два других получают тот же промис.",
      ],
      [
        "set",
        "fetch с tags: ['posts'] — промах, результат сохраняется с тегом.",
      ],
      ["call", "Один запрос в БД на всю сборку этой страницы."],
    ],
  },
  {
    id: "visit",
    label: "первый заход",
    summary:
      "Сервер не рендерит ничего: ответ — готовый HTML из Full Route Cache. Это быстро, как раздача статики.",
    steps: [
      [
        "miss",
        "Страница открыта впервые: в памяти вкладки ничего нет, браузер идёт на сервер.",
      ],
      ["hit", "HTML и RSC payload есть с момента сборки — отдаём сразу."],
      ["skip", "Рендера нет — нечего мемоизировать."],
      ["skip", "Данные не нужны, HTML уже готов."],
      ["skip", "База не трогается."],
    ],
  },
  {
    id: "back",
    label: "назад в браузере",
    summary:
      "Запроса на сервер нет вообще: RSC payload сегмента лежит в памяти вкладки.",
    steps: [
      [
        "hit",
        "Сегмент уже посещён: «назад» показывает его мгновенно, без сети.",
      ],
      ["skip", "Сервер не получает запрос."],
      ["skip", "—"],
      ["skip", "—"],
      ["skip", "—"],
    ],
  },
  {
    id: "isr",
    label: "прошло revalidate",
    summary:
      "Stale-while-revalidate: этот пользователь получает старое, фоновая перегенерация обновит кэш для следующих.",
    steps: [
      ["miss", "Новый пользователь, его вкладка пуста."],
      [
        "stale",
        "Срок revalidate: 60 истёк. Старый HTML отдаётся сразу, а в фоне запускается новый рендер.",
      ],
      ["hit", "Фоновый рендер: дубли getPosts() схлопываются в один вызов."],
      [
        "stale",
        "Запись тоже устарела — фоновый рендер идёт за свежими данными.",
      ],
      [
        "call",
        "Один запрос в БД, после него обновляются Data Cache и Full Route Cache.",
      ],
    ],
  },
  {
    id: "action",
    label: "action → revalidateTag",
    summary:
      "Один тег сбросил данные, готовые страницы с ними и клиентский кэш автора. Следующий запрос рендерит заново.",
    steps: [
      [
        "purge",
        "Ответ action несёт новый RSC payload текущей страницы, Router Cache вызвавшего пользователя сбрасывается.",
      ],
      [
        "purge",
        "Маршруты, построенные на данных с тегом posts, помечены недействительными.",
      ],
      ["skip", "Мемоизация живёт один рендер, сбрасывать нечего."],
      [
        "purge",
        "Все записи с тегом posts недействительны. Записи с другими тегами не тронуты.",
      ],
      ["call", "Мутация в БД; при следующем рендере — свежее чтение."],
    ],
  },
  {
    id: "dynamic",
    label: "страница читает cookies()",
    summary:
      "Динамический маршрут рендерится на каждый запрос, но данные всё ещё могут прийти из Data Cache.",
    steps: [
      [
        "miss",
        "staleTime для динамических страниц — 0: при переходе payload запрашивается заново.",
      ],
      [
        "skip",
        "HTML зависит от cookie — заранее его не построить, кэша маршрута нет.",
      ],
      ["hit", "Рендер идёт на каждый запрос, дубли внутри него схлопываются."],
      [
        "hit",
        "fetch с revalidate кэшируется независимо от того, что маршрут динамический.",
      ],
      ["skip", "База не трогается, данные из Data Cache."],
    ],
  },
  {
    id: "nostore",
    label: "fetch no-store",
    summary:
      "Каждый запрос — рендер и поход в базу. Спасает только мемоизация внутри одного рендера.",
    steps: [
      ["miss", "Динамическая страница: свежий payload при каждом переходе."],
      ["skip", "no-store делает маршрут динамическим."],
      [
        "hit",
        "Мемоизация работает и для no-store: три вызова в рендере — один запрос.",
      ],
      ["skip", "no-store — мимо кэша: не читать и не писать."],
      ["call", "Запрос в БД на каждый запрос пользователя."],
    ],
  },
];

export function NextCacheLayers() {
  const [scenarioId, setScenarioId] = useState(SCENARIOS[0].id);
  const [step, setStep] = useState<number>(LAYERS.length);
  const [playing, setPlaying] = useState(false);
  const scenario = SCENARIOS.find((s) => s.id === scenarioId)!;

  useEffect(() => {
    if (!playing) return;
    if (step >= LAYERS.length) {
      setPlaying(false);
      return;
    }
    const id = setTimeout(() => setStep((s) => s + 1), 900);
    return () => clearTimeout(id);
  }, [playing, step]);

  const choose = (id: string) => {
    setScenarioId(id);
    setStep(1);
    setPlaying(true);
  };

  const go = (n: number) => {
    setPlaying(false);
    setStep(n);
  };

  const current = step > 0 ? scenario.steps[step - 1] : null;

  return (
    <figure className="viz nc">
      <figcaption className="viz-title">
        Слои кэша Next.js: где остановится запрос
      </figcaption>
      <div className="nc-scenarios" role="tablist" aria-label="сценарии">
        {SCENARIOS.map((s) => (
          <button
            key={s.id}
            role="tab"
            aria-selected={s.id === scenarioId}
            className={`nc-scenario ${s.id === scenarioId ? "active" : ""}`}
            onClick={() => choose(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>
      <div className="viz-controls nc-controls">
        <button
          className="btn"
          disabled={step === 0}
          onClick={() => go(step - 1)}
        >
          ◀
        </button>
        <span className="nc-count">
          слой <b>{step}</b> из {LAYERS.length}
        </span>
        <button
          className="btn"
          disabled={step === LAYERS.length}
          onClick={() => go(step + 1)}
        >
          ▶
        </button>
        <button className="btn" onClick={() => (setStep(0), setPlaying(true))}>
          ▶ Проиграть
        </button>
      </div>

      <ol className="nc-layers">
        {LAYERS.map((l, i) => {
          const [status, text] = scenario.steps[i];
          const shown = i < step;
          return (
            <li key={l.id}>
              <button
                className={`nc-layer ${shown ? status : "future"} ${i === step - 1 ? "current" : ""}`}
                onClick={() => go(i + 1)}
              >
                <div className="nc-head">
                  <span className="nc-name">{l.name}</span>
                  <span className="nc-where">
                    {l.where} · {l.life}
                  </span>
                  {shown && (
                    <span className={`nc-badge ${status}`}>
                      {LABEL[status]}
                    </span>
                  )}
                </div>
                {shown && status !== "skip" && (
                  <div className="nc-text">{text}</div>
                )}
              </button>
            </li>
          );
        })}
      </ol>
      <div className="viz-note">
        {step === LAYERS.length
          ? scenario.summary
          : current
            ? current[1]
            : "Запрос начинается сверху. Жми ▶, чтобы пройти по слоям."}
      </div>
    </figure>
  );
}
