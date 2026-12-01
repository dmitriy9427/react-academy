# Модуль 26 — Docker для фронтенд-разработчика (`content/26-docker/`)

Документ для передачи между сессиями. Общие правила — в [../PROGRESS.md](../PROGRESS.md), формат —
[../TEMPLATE.md](../TEMPLATE.md). Программа — `grep -n "^## 26\." docs/CURRICULUM.md`. Среда задач — `js` (модели на строках, массивах
и объектах: разбор ссылки на образ и аргументов `docker run`, мини-Docker, парсер Dockerfile, подстановка переменных, кэш слоёв,
`.dockerignore`, генератор nginx-конфига). Новых визуализаций нет: `Flow`, `CodeSteps`, таблицы. Лаба 🧪 — по одной на урок.

**Важно: на машине автора нет `docker`, `nginx`, `hadolint`** (проверено `docker --version`). Поэтому лабы **не прогонялись** целиком: `check.sample`
в них — типичный вывод из документации Docker (формат стабилен годами), без выдуманных хешей и размеров; правила проверяют суть. Просьба прогнать лабы
на машине с Docker — в «Запросах от Sonnet» ([../OPUS-TASKS.md](../OPUS-TASKS.md)). Модели на JS проверены по документации и примерам из официальных образов.

Статусы: ⬜ не начато · ✅ готово и проверено (`npx vitest run content -t "26-docker"`).

Сквозная нить: **образ — это неизменяемый стек слоёв, контейнер — запущенный процесс поверх него с тонким слоем для записи; всё остальное
(Dockerfile, кэш, multi-stage, compose) — способ получить нужный стек слоёв быстро и воспроизводимо.** 01 — что это и как с этим работать из
терминала; 02 — как образ описывается (Dockerfile); 03 — как он собирается и почему порядок инструкций определяет скорость; 04 — multi-stage
для SPA; 05 — nginx для SPA; 06 — runtime-конфиг; 07 — compose и dev-окружение; 08 — размер, безопасность, CI, k8s (в одном-двух уроках).

Что уже объяснено в других модулях и на что ссылаться: переменные окружения процесса и `process.env` — [29/02](/learn/29-nodejs/02-modules-process);
сборщики и хешированные имена ассетов — [22/01](/learn/22-bundlers/01-why-bundling); HTTP-кэширование (`Cache-Control`, `immutable`) — [30/02](/learn/30-api/02-http-caching);
`npm ci`, lock-файл — [23/01](/learn/23-packages/01-package-managers); Git и хеши объектов (идея «адрес по содержимому») — [25/02](/learn/25-git/02-object-model).

## 01-containers-images — Контейнеры, образы, реестр, `docker run` (J, ~80 мин) ✅
Проблема: «у меня работает, а на сервере нет» (другая версия Node, другая ОС, забытая переменная). Контейнер против виртуальной машины (общее
ядро, процесс с изоляцией: namespaces и cgroups — на уровне «зачем», без внутренностей); образ (неизменяемый шаблон из слоёв), контейнер
(запущенный экземпляр), реестр (Docker Hub, GHCR); имя образа `реестр/репозиторий:тег@sha256:…` и почему `latest` — не версия; жизненный цикл
контейнера (created → running → exited → удалён); `docker run` (`-d`, `-p`, `--name`, `-e`, `-v`, `--rm`, `-it`), `ps`, `logs`, `exec`, `stop`, `rm`;
данные в контейнере исчезают вместе с ним (тома — кратко, подробно в 07).

| Задача | Тип | Что проверяет |
|---|---|---|
| `parseImageRef` | js, J | разбор `[реестр/]репозиторий[:тег][@дайджест]`: реестр по умолчанию `docker.io`, `library/` для официальных, тег по умолчанию `latest`, порт реестра (`localhost:5000/app`), дайджест |
| `parseRunArgs` | js, M | разбор строки `docker run …` в объект: флаги (`-d`, `--rm`, `-it`), `-p хост:контейнер`, `-e`, `-v`, `--name`, образ, команда после образа; `--name=web` и `--name web` |
| 🔧 `createMiniDocker` | js, S | мини-демон: `run` (имя, порты, конфликт имён и занятого порта), `ps` / `ps -a`, `stop`, `start`, `rm` (`-f`), `logs`, `exec`; переходы состояний и ошибки как у настоящего |
| 3 квиза | quiz | контейнер против ВМ; что произойдёт с данными после `rm`; что скачается по `nginx` |
| 🧪 лаба | lab | `docker run hello-world` → nginx на 8080 (`curl`) → `ps`, `logs`, `exec` → остановка и удаление → данные исчезли → `docker images` |

## 02-dockerfile — Dockerfile: инструкции и команда запуска (M, ~90 мин) ✅
`FROM`, `WORKDIR`, `COPY` (и почему не `ADD`), `RUN`, `ENV`, `ARG`, `EXPOSE`, `USER`, `CMD` против `ENTRYPOINT` (exec- и shell-форма: PID 1, сигналы,
`docker stop` и 10 секунд), `docker build -t … .`, контекст сборки. Парсер: продолжение строк `\`, комментарии, регистр. Итоговая команда запуска
(`ENTRYPOINT` + `CMD` + аргументы `docker run`). Подстановка `$VAR`/`${VAR:-по умолчанию}` в `ENV`/`ARG` и разница `ARG` (только сборка) против `ENV` (и в контейнере).

| Задача | Тип | Что проверяет |
|---|---|---|
| `parseDockerfile` | js, M | список инструкций `{ name, args, line }`: продолжение `\` (комментарии внутри), `#` в середине, CRLF, регистр; ошибки неизвестной инструкции и пустых аргументов |
| `effectiveCommand` | js, M | что реально запустится: `ENTRYPOINT`+`CMD`, переопределение аргументами `docker run`, exec- и shell-форма (`/bin/sh -c`) |
| `containerEnv` | js, M | окружение контейнера: `ENV` (пары, кавычки, старая форма), `ARG` (только сборка, `--build-arg`, по умолчанию), ENV сильнее ARG, «снимок» значений одной инструкции, `-e` поверх |
| `expandVars` | js, M | `$X`, `${X}`, `${X:-default}`, `${X:+alt}`, экранирование `\$`, `ARG` и `ENV` вперемешку |
| 🔧 `lintDockerfile` | js, S | правила: тег `latest` или без тега, `ADD` вместо `COPY`, нет `USER`, `RUN apt-get update` отдельно от `install`, `cd` в `RUN`, shell-форма `CMD`; сообщения по строкам |
| 3 квиза | quiz | `CMD` или `ENTRYPOINT`; `ARG` в рантайме; сигналы в shell-форме |
| 🧪 лаба | lab | свой образ с Node-сервером: сборка, запуск, `-e`/`--build-arg`, переопределение `CMD`, `docker history` |

## 03-layers-cache — Слои, кэш и `.dockerignore` (M, ~90 мин) ✅
Каждая инструкция — слой; слой кэшируется по инструкции и по содержимому скопированных файлов (для `COPY`); изменился слой — пересобираются он и все
ниже. Классическая оптимизация (`package.json` и `npm ci` раньше исходников); контекст сборки и `.dockerignore` (шаблоны: `node_modules`, `**/*.log`,
`!исключение`, порядок правил); `RUN` в одну строку или в несколько; размер слоёв и «удаление в следующем слое не уменьшает образ».

| Задача | Тип | Что проверяет |
|---|---|---|
| `isIgnored` | js, M | шаблоны `.dockerignore`: `*`, `**`, `?`, `!` (последнее правило побеждает), привязка к корню контекста, папка-предок, спецсимволы regex |
| `copiedFiles` | js, M | какие файлы контекста берёт `COPY` (`.`, файл, папка, шаблон, флаги, `--from`, JSON-форма) |
| `rebuiltLayers` | js, M | какие инструкции выполнятся заново после правки: первый затронутый `COPY`/`ADD` и всё ниже (кроме `FROM`) |
| 🔧 `createBuildCache` | js, S | мини-BuildKit: ключ слоя = хеш(предыдущий ключ + материал); `cached`/`built`, `.dockerignore`, `--no-cache`, `--build-arg`, возврат к прежнему содержимому |
| `imageSize` | js, J | размер образа на диске и видимый размер; удаление (в том числе папки) в верхнем слое места не освобождает |
| 3 квиза | quiz | порядок `COPY`; `.dockerignore` и `node_modules`; почему образ не уменьшился |
| 🧪 лаба | lab | имитация зависимостей (`sleep`): сборка, повтор из кэша, правка исходника, правка зависимостей, большой контекст и `.dockerignore` (по строке `transferring context`) — **не прогонялась** |

## 04-multi-stage — Multi-stage build для SPA (M) ✅
Стадия сборки (`node`) → стадия раздачи (`nginx`); `COPY --from`; именованные стадии, `--target`; что остаётся в итоговом образе; размер до/после.
Задачи-модели: парсер стадий (`stages(dockerfile)`), `finalFiles` (что попадёт в итоговый образ), 🔧 `planBuild` (граф стадий, пропуск ненужных).

**Сделано:** `resolveFrom` (J: `--from` — стадия по имени/номеру или образ), `stages` (M), `finalFiles` (M: модель файловой системы стадий, `COPY` файл/папка/шаблон/`--from`), 🔧 `planBuild` (S: цель, `needed`/`skipped`, волны параллельности) + 3 квиза + 🧪 лаба (4 шага, **не прогонялась**). Отличие от плана: добавлена J-задача `resolveFrom`; общий код (`resolveFrom`, `resolvePath`) — константы в `.ex.ts`.

## 05-nginx-spa — nginx для SPA (M) ✅
`try_files … /index.html`, gzip/brotli, `Cache-Control: immutable` для хешированных ассетов и `no-cache` для `index.html`, проксирование `/api`, healthcheck.
Задачи-модели: `genNginxConf(options)`, `matchLocation(conf, path)` (приоритет location), 🔧 мини-роутер nginx `serve(conf, request)`.

**Сделано:** `tryFiles` (J), `matchLocation` (M), `parseNginxConf` (M: токенизатор и блоки), 🔧 `serve` (S: внутренние переходы, `proxy_pass` с путём и без, заголовки `add_header`: не наследуются при своих и только для успешных кодов без `always`) + 3 квиза + 🧪 лаба (5 шагов, **не прогонялась**). Отличие от плана: вместо `genNginxConf` — `parseNginxConf` + `tryFiles` (разбор конфига полезнее генератора).

## 06-runtime-config — Env в SPA: build-time против runtime (S) ✅
Почему `VITE_*` вшивается при сборке; `config.js`, подставляемый в `docker-entrypoint.sh` (`envsubst`); образ один — окружений много.
Задачи-модели: `buildTimeEnv`, `renderConfigJs`, 🔧 `entrypoint(env, template)`.

**Сделано:** `exposedEnv` (J), `inlineEnv` (M: замена `import.meta.env.*` при сборке), `envsubst` (M, с фильтром `only`), `renderConfigJs` (M: разрешённые ключи, секретные имена, пропущенные), 🔧 `entrypoint` (S: defaults → required → шаблоны → команда) + 3 квиза + 🧪 лаба (5 шагов, **не прогонялась**). Отличие от плана: `buildTimeEnv` разделена на `exposedEnv` и `inlineEnv`.

## 07-compose-dev — Docker Compose и dev-окружение (M) ✅
Сервисы, сети, тома, `depends_on` + `healthcheck`, hot reload через bind-mount, `node_modules` в анонимном томе, file watching на macOS.
Задачи-модели: `parseCompose`, `startOrder` (топологический порядок с healthcheck), 🔧 `createCompose`.

**Сделано:** `volumeKind` (J: named / bind / anonymous), `parseCompose` (M: подмножество YAML — вложенность, списки, кавычки, комментарии, ошибки отступов), `startOrder` (M: волны запуска, `service_healthy`, цикл), 🔧 `createCompose` (S: `up` с сетями, томами, ожиданием здоровья, занятым портом; `ps`, `down [-v]`, `reachable` по общей сети) + 3 квиза + 🧪 лаба (6 шагов, **не прогонялась**). Отличие от плана: добавлена J-задача `volumeKind`; `dependsOn` — готовый помощник в заготовках. Теория: файл compose, основы YAML, сети и DNS по имени, тома и ловушка `node_modules`, polling на macOS, `depends_on` против готовности.

## 08-image-security-ci — Размер, безопасность, CI, Kubernetes (S) ✅
alpine/slim/distroless, `npm ci --omit=dev`, non-root, `--secret`, закреплённые версии, теги по коммиту, `buildx`, Pod/Deployment/Service одним взглядом.
Задачи-модели: `imageTags`, `auditDockerfile`, `rolloutPlan`.

**Сделано:** `branchSlug` (J), `imageTags` (M: sha, ветка, PR, semver с `latest`, предрелиз, мажор 0), `auditDockerfile` (M: шесть правил, `USER` — только итоговая стадия), 🔧 `rolloutPlan` (S: раунды Rolling Update, `maxSurge`/`maxUnavailable`, застревание при неготовых новых подах; свойства проверены перебором параметров) + 3 квиза + 🧪 лаба (4 шага, **не прогонялась**). Отличие от плана: добавлена J-задача `branchSlug`; CI-раздел — пример GitHub Actions с `buildx` и кэшем (текстом, без задачи).

**Иллюстрации (2026-12-01):** в теории уроков 01–08 стоит запись прогона лабы `TerminalReplay`. `DockerLayersViz`
(`src/components/viz/docker/`, Opus): 02 — режим `basic` (строка → слой, размер, когда работает) и `CmdEntrypointViz`
(восемь строк таблицы сочетаний + свои поля, процесс номер 1); 03 — режим `cache` (удачный/неудачный порядок, правка
`src/index.js`, `package.json`, `README.md`, возврат файлов, `--no-cache`, журнал `--progress=plain`); 04 — `multistage`
(одна стадия 1,21 ГБ против двух 53 МБ, `--target build`); 08 — `history` (`ARG NPM_TOKEN`, секрет файлом + `rm`, хороший
образ). Размеры и время условные, подпись «по документации».
