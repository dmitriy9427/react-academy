// Страница /backend: маршрут по Go и Python для фронтендера. Уроков в песочнице нет — песочница исполняет
// только JS/TS, поэтому здесь темы, проверенные источники и проект на каждый этап.
// modules — slug модулей курса, которые стоит пройти до или вместе с этапом.

export interface Resource {
  title: string;
  url: string;
  note?: string;
}

export interface BackendStage {
  title: string;
  weeks: string;
  goal: string;
  topics: string[];
  /** Чем отличается от того, что фронтендер уже знает по JS/Node. */
  fromJs?: string;
  resources: Resource[];
  project: string;
  done: string;
  modules?: string[];
}

export interface BackendTrack {
  id: 'go' | 'python';
  title: string;
  pitch: string;
  stages: BackendStage[];
  /** Что спрашивают на собеседованиях по языку. */
  interview: string[];
}

/** Общее для обоих языков — уже есть в курсе на JS, понятия переносятся один в один. */
export const BACKEND_BASE = ['29-nodejs', '30-api', '31-databases', '32-security', '26-docker'];

export const LANGUAGE_CHOICE: { question: string; go: string; python: string }[] = [
  {
    question: 'Где нужен',
    go: 'Бэкенд-сервисы, микросервисы, инфраструктура (Docker, Kubernetes, Terraform написаны на Go), высоконагруженные API.',
    python: 'Бэкенд на FastAPI и Django, автоматизация и скрипты, данные и ML, обвязка вокруг LLM, боты.',
  },
  {
    question: 'Язык',
    go: 'Маленький и строгий: статическая типизация, компилируется в один бинарник, мало «магии». Читается одинаково в любом проекте.',
    python: 'Динамическая типизация (подсказки типов — по желанию), очень выразительный, много способов сделать одно и то же.',
  },
  {
    question: 'Параллельность',
    go: 'Горутины и каналы встроены в язык, ядра процессора используются сразу.',
    python: 'asyncio для ввода-вывода (как async/await в JS); для вычислений на нескольких ядрах — процессы, мешает GIL.',
  },
  {
    question: 'Порог для фронтендера',
    go: 'Нужно привыкнуть к указателям, ошибкам-значениям и отсутствию исключений. Зато за месяц пишешь рабочий API.',
    python: 'Самый низкий: синтаксис простой, первый скрипт — в первый день. Сложности приходят позже: окружения, типы, асинхронность.',
  },
  {
    question: 'Работа',
    go: 'Много вакансий бэкенда в крупных продуктовых компаниях; язык часто учат уже на работе, но знание даёт фору.',
    python: 'Вакансий больше всего в целом, но бэкенд на Python — меньшая их часть; сильнее всего в данных и ML.',
  },
];

export const BACKEND_ADVICE =
  'Если цель — сменить фронтенд на бэкенд или стать фулстеком в продуктовой компании, начни с Go: он быстрее ' +
  'приводит к «настоящему» бэкенду и меньше прощает ошибки. Если хочется автоматизировать рутину, делать ботов и ' +
  'AI-обвязку — начни с Python. Второй язык после первого учится за 2–3 недели: понятия те же.';

export const BACKEND_TRACKS: BackendTrack[] = [
  {
    id: 'go',
    title: 'Go',
    pitch: 'Около 3 месяцев по 6–8 часов в неделю: от синтаксиса до сервиса в Docker с базой, логами и метриками.',
    stages: [
      {
        title: 'Язык и инструменты',
        weeks: '2–3 недели',
        goal: 'Читать и писать обычный код на Go, понимать, как устроены срезы, интерфейсы и ошибки.',
        topics: [
          'Типы, переменные, `:=`, нулевые значения вместо `undefined`',
          'Массивы и срезы: `len`, `cap`, что делает `append` с общим массивом',
          'Мапы, структуры, методы, указатели: когда `*T`, а когда `T`',
          'Интерфейсы реализуются неявно; пустой интерфейс `any`, приведение типов',
          'Ошибки — обычные значения: `if err != nil`, обёртки `%w`, `errors.Is` и `errors.As`',
          '`defer`, `panic`, `recover` — и почему `panic` не замена исключениям',
          'Пакеты и модули: `go mod init`, `go get`, видимость по заглавной букве',
          'Дженерики: функции с параметрами типов и ограничения',
          'Тесты: `go test`, табличные тесты, `t.Run`',
        ],
        fromJs:
          'Нет классов и наследования — только структуры и встраивание. Нет исключений: каждая функция, которая может ' +
          'упасть, возвращает ошибку вторым значением. Форматирование не обсуждается — `gofmt` делает его за всех.',
        resources: [
          { title: 'A Tour of Go', url: 'https://go.dev/tour/', note: 'официальный интерактивный тур — начать отсюда' },
          { title: 'Go by Example', url: 'https://gobyexample.com/', note: 'короткие примеры на каждую тему' },
          { title: 'Learn Go with Tests', url: 'https://quii.gitbook.io/learn-go-with-tests', note: 'язык через TDD' },
          { title: 'Effective Go', url: 'https://go.dev/doc/effective_go', note: 'как принято писать' },
        ],
        project: 'CLI-утилита `todo`: добавить, отметить, вывести список; хранение в JSON-файле; тесты на каждую команду.',
        done: 'Объяснишь, почему `append` иногда меняет чужой срез, и напишешь функцию, возвращающую обёрнутую ошибку.',
      },
      {
        title: 'Конкурентность',
        weeks: '2 недели',
        goal: 'Запускать работу параллельно и не получать гонок, утечек горутин и зависаний.',
        topics: [
          'Горутины: `go f()` и чем они дешевле потоков ОС',
          'Каналы: буферизованные и нет, закрытие, `range` по каналу, `select`',
          '`sync.WaitGroup`, `sync.Mutex`, `sync.Once`; мапы не безопасны для параллельной записи',
          '`context.Context`: отмена, таймауты, передача по цепочке вызовов',
          '`errgroup` — группа горутин с первой ошибкой и отменой остальных',
          'Шаблоны: пул воркеров, конвейер (pipeline), ограничение параллелизма',
          'Детектор гонок: `go test -race`',
        ],
        fromJs:
          'В JS один поток и event loop — гонки за память невозможны. В Go код действительно выполняется одновременно ' +
          'на нескольких ядрах, поэтому общие данные защищают мьютексом или передают через каналы.',
        resources: [
          { title: 'Go by Example: Goroutines и далее', url: 'https://gobyexample.com/goroutines' },
          { title: 'Go Concurrency Patterns: Pipelines', url: 'https://go.dev/blog/pipelines', note: 'блог Go' },
          { title: 'Go Concurrency Patterns: Context', url: 'https://go.dev/blog/context', note: 'блог Go' },
        ],
        project: 'Проверка ссылок: читает список URL, проверяет не больше N одновременно, общий таймаут через `context`, отчёт в конце.',
        done: 'Найдёшь утечку горутины в чужом коде и починишь гонку, которую показал `-race`.',
      },
      {
        title: 'HTTP API',
        weeks: '3 недели',
        goal: 'Сервис с REST API на стандартной библиотеке: маршруты, JSON, middleware, логи, корректное завершение.',
        topics: [
          '`net/http`: `Handler`, `HandlerFunc`, `ServeMux` с шаблонами вида `GET /tasks/{id}` (с Go 1.22)',
          'JSON: `encoding/json`, теги структур, проверка входных данных',
          'Middleware как `func(http.Handler) http.Handler`: логирование, восстановление после паники, CORS',
          'Структурные логи `log/slog`',
          'Конфигурация из переменных окружения',
          'Graceful shutdown: `http.Server.Shutdown` по сигналу',
          'Тесты обработчиков: `httptest.NewRecorder`, `httptest.NewServer`',
        ],
        fromJs:
          'Express и Fastify из модуля 29 устроены похоже: обработчик получает запрос и пишет ответ, middleware ' +
          'оборачивает обработчик. Каждый запрос в Go обслуживается своей горутиной.',
        resources: [
          { title: 'Документация net/http', url: 'https://pkg.go.dev/net/http' },
          { title: 'Routing Enhancements for Go 1.22', url: 'https://go.dev/blog/routing-enhancements' },
          { title: 'Structured Logging with slog', url: 'https://go.dev/blog/slog' },
        ],
        project: 'REST API канбан-доски (доски, колонки, карточки) в памяти, с тестами на `httptest` — бэкенд к проекту 3 со страницы «Практика».',
        done: 'API покрыт тестами, по Ctrl+C сервер дожидается текущих запросов, логи — JSON с id запроса.',
        modules: ['30-api'],
      },
      {
        title: 'Базы данных',
        weeks: '2–3 недели',
        goal: 'Хранить данные в PostgreSQL, писать миграции и транзакции, не плодить N+1.',
        topics: [
          '`database/sql` и драйвер `pgx`, пул соединений',
          '`sqlc`: пишешь SQL — получаешь типизированные функции Go',
          'Миграции: `goose` или `golang-migrate`',
          'Транзакции и уровни изоляции, `SELECT … FOR UPDATE`',
          'Redis для кэша и ограничения частоты запросов',
          'Интеграционные тесты с настоящей базой в Docker',
        ],
        resources: [
          { title: 'Tutorial: Accessing a relational database', url: 'https://go.dev/doc/tutorial/database-access' },
          { title: 'sqlc', url: 'https://docs.sqlc.dev/', note: 'генерация кода из SQL' },
          { title: 'pgx', url: 'https://github.com/jackc/pgx', note: 'драйвер PostgreSQL' },
        ],
        project: 'Канбан-API переезжает на PostgreSQL: миграции, `sqlc`, перенос карточки между колонками — в транзакции.',
        done: 'Запуск с нуля — `docker compose up` и миграции; тесты гоняются на настоящей базе.',
        modules: ['31-databases'],
      },
      {
        title: 'В продакшен',
        weeks: '2–3 недели',
        goal: 'Сервис, который не стыдно показать на собеседовании: авторизация, Docker, метрики, профилирование.',
        topics: [
          'Авторизация: хеш паролей `bcrypt`, сессии или JWT, проверка прав в middleware',
          'Docker: многоэтапная сборка, бинарник в минимальном образе',
          'Метрики Prometheus и трассировка OpenTelemetry',
          'Профилирование `pprof`: CPU и память',
          'gRPC и protobuf — часто встречаются в Go-компаниях',
          'Очереди (Kafka, RabbitMQ) — знать, зачем нужны; углубляться на работе',
        ],
        resources: [
          { title: 'Profiling Go Programs', url: 'https://go.dev/blog/pprof' },
          { title: 'gRPC: Quick start (Go)', url: 'https://grpc.io/docs/languages/go/quickstart/' },
          { title: 'OpenTelemetry Go', url: 'https://opentelemetry.io/docs/languages/go/' },
        ],
        project: 'Канбан-сервис с входом по паролю, образом Docker меньше 30 МБ, метриками и CI, который гоняет тесты с `-race`.',
        done: 'Сервис задеплоен, в README — схема, команды запуска и что показывает `pprof` под нагрузкой.',
        modules: ['32-security', '26-docker', '27-cicd', '28-observability'],
      },
    ],
    interview: [
      'Как устроен срез (указатель, `len`, `cap`) и когда `append` выделяет новый массив',
      'Почему мапа не безопасна для параллельной записи и чем это заканчивается',
      'Ловушка «nil-интерфейс не равен nil»: интерфейс с типом и нулевым указателем',
      'Порядок выполнения `defer` и что он видит из именованных результатов',
      'Что будет при чтении и записи в закрытый и в `nil`-канал',
      'Утечка горутин: пример и как найти',
      'Планировщик Go (модель G-M-P) и сборщик мусора — на уровне идей',
      '`context`: зачем передавать первым аргументом, как работает отмена',
    ],
  },
  {
    id: 'python',
    title: 'Python',
    pitch: 'Около 2,5 месяца по 6–8 часов в неделю: от синтаксиса до API на FastAPI с базой, тестами и Docker.',
    stages: [
      {
        title: 'Язык и окружение',
        weeks: '2 недели',
        goal: 'Писать понятный Python и настраивать проект так, чтобы он запускался у всех одинаково.',
        topics: [
          'Типы, списки, словари, множества, кортежи; изменяемые и неизменяемые',
          'Генераторы списков и словарей (comprehensions), срезы',
          'Функции: `*args`, `**kwargs`, ловушка изменяемого значения по умолчанию',
          'Классы, `@dataclass`, «магические» методы (`__repr__`, `__eq__`)',
          'Исключения, `with` и менеджеры контекста',
          'Итераторы, генераторы (`yield`), декораторы',
          'Подсказки типов и проверка `mypy` или `pyright`',
          'Проект и зависимости: `uv` (окружение, пакеты, запуск), линтер и форматтер `ruff`',
          'Тесты `pytest`: фикстуры, `parametrize`',
        ],
        fromJs:
          'Блоки задаются отступами. Нет `undefined` — есть `None`. Аргументы по умолчанию вычисляются один раз при ' +
          'объявлении функции, поэтому `def f(items=[])` — классическая ошибка. Типы не проверяются при запуске, только ' +
          'отдельным инструментом, как `tsc`.',
        resources: [
          { title: 'The Python Tutorial', url: 'https://docs.python.org/3/tutorial/', note: 'официальный учебник' },
          { title: 'uv', url: 'https://docs.astral.sh/uv/', note: 'менеджер проектов и пакетов' },
          { title: 'Ruff', url: 'https://docs.astral.sh/ruff/' },
          { title: 'pytest: Get Started', url: 'https://docs.pytest.org/en/stable/getting-started.html' },
        ],
        project: 'Скрипт отчёта: читает CSV с расходами, группирует по категориям и месяцам, печатает таблицу; тесты на `pytest`.',
        done: 'Объяснишь, что такое генератор и декоратор, и настроишь проект с `uv`, `ruff` и тестами с нуля.',
      },
      {
        title: 'Асинхронность и параллельность',
        weeks: '1–2 недели',
        goal: 'Понимать, когда хватит `asyncio`, а когда нужны потоки или процессы.',
        topics: [
          '`async`/`await`, `asyncio.run`, `asyncio.gather`, `asyncio.TaskGroup`',
          'Асинхронный HTTP-клиент `httpx`',
          'GIL: почему потоки не ускоряют вычисления, и `multiprocessing`/`concurrent.futures`',
          'Ограничение параллелизма: `asyncio.Semaphore`',
        ],
        fromJs:
          'Модель как в JS: один поток и цикл событий, но цикл не запущен сам — его стартует `asyncio.run`. ' +
          'Обычная синхронная функция внутри `async`-кода блокирует весь цикл.',
        resources: [
          { title: 'asyncio — документация', url: 'https://docs.python.org/3/library/asyncio.html' },
          { title: 'HTTPX: Async Support', url: 'https://www.python-httpx.org/async/' },
        ],
        project: 'Тот же «проверяльщик ссылок», что в треке Go, — удобно сравнить два языка на одной задаче.',
        done: 'Расскажешь, почему `time.sleep` внутри `async def` — ошибка, и что делать с CPU-задачей.',
      },
      {
        title: 'Веб-API на FastAPI',
        weeks: '3 недели',
        goal: 'API с валидацией, документацией OpenAPI, зависимостями и авторизацией.',
        topics: [
          'Маршруты, параметры пути и запроса, коды ответа',
          'Модели Pydantic: проверка входных данных и форма ответа',
          'Зависимости `Depends`: сессия БД, текущий пользователь',
          'Автоматическая документация на `/docs`',
          'Авторизация: OAuth2 password flow и JWT',
          'Тесты через `TestClient`',
          'Django и Django REST Framework — когда нужна админка и «всё из коробки»',
        ],
        fromJs:
          'Pydantic играет роль Zod из курса: описал модель — получил проверку и типы. Схема OpenAPI строится сама, ' +
          'как в уроке про tRPC и OpenAPI.',
        resources: [
          { title: 'FastAPI: Tutorial — User Guide', url: 'https://fastapi.tiangolo.com/tutorial/' },
          { title: 'Pydantic', url: 'https://docs.pydantic.dev/latest/' },
          { title: 'Django: Getting started', url: 'https://docs.djangoproject.com/en/stable/intro/' },
        ],
        project: 'API трекера расходов: категории, траты, отчёт за месяц; вход по паролю; тесты на каждый маршрут.',
        done: 'Фронтенд из проекта 6 со страницы «Практика» работает с этим API по сгенерированным типам.',
        modules: ['30-api'],
      },
      {
        title: 'Базы данных',
        weeks: '2 недели',
        goal: 'SQLAlchemy 2.0 с PostgreSQL, миграции, без N+1.',
        topics: [
          'SQLAlchemy 2.0: модели, `select()`, сессии, асинхронный движок',
          'Связи и жадная загрузка (`selectinload`) против N+1',
          'Миграции Alembic',
          'Транзакции; Redis для кэша',
          'Тесты с отдельной базой в Docker',
        ],
        resources: [
          { title: 'SQLAlchemy Unified Tutorial', url: 'https://docs.sqlalchemy.org/en/20/tutorial/' },
          { title: 'Alembic Tutorial', url: 'https://alembic.sqlalchemy.org/en/latest/tutorial.html' },
        ],
        project: 'Трекер расходов переезжает на PostgreSQL с миграциями; отчёт за месяц — одним запросом с `GROUP BY`.',
        done: 'Покажешь в логе SQL, что список трат с категориями грузится двумя запросами, а не N+1.',
        modules: ['31-databases'],
      },
      {
        title: 'Продакшен и направления',
        weeks: '2 недели',
        goal: 'Задеплоить сервис и выбрать, куда углубляться: бэкенд, данные или AI.',
        topics: [
          'Docker-образ, запуск через `uvicorn` с несколькими воркерами',
          'Фоновые задачи: Celery или очереди на Redis',
          'Логи и метрики',
          'AI: SDK провайдеров LLM, потоковые ответы, вызов инструментов',
          'Данные: pandas, Jupyter',
          'Боты: `aiogram` для Telegram',
        ],
        resources: [
          { title: 'FastAPI in Containers — Docker', url: 'https://fastapi.tiangolo.com/deployment/docker/' },
          { title: 'Celery: First steps', url: 'https://docs.celeryq.dev/en/stable/getting-started/first-steps-with-celery.html' },
        ],
        project: 'AI-помощник по заметкам (проект 8 на странице «Практика»): FastAPI отдаёт потоковый ответ модели, фронтенд — на React.',
        done: 'Сервис в Docker задеплоен, в README — как запустить и что он умеет.',
        modules: ['26-docker', '27-cicd', '28-observability', '49-beyond-web'],
      },
    ],
    interview: [
      'Изменяемые и неизменяемые типы; почему ключ словаря должен быть хешируемым',
      'Как устроен словарь (хеш-таблица) и сложность операций',
      '`is` против `==`; копирование: `copy` и `deepcopy`',
      'Генераторы и итераторы: чем `yield` отличается от `return`',
      'Декораторы: написать свой, с аргументами',
      'GIL: что ограничивает и как обходят',
      '`asyncio`: цикл событий, задачи, что блокирует цикл',
      'Порядок поиска методов (MRO) при множественном наследовании',
    ],
  },
];
