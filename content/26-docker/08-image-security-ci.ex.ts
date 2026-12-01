import { exercise, lab, quiz } from '../../src/data/types';
import { PARSE_DOCKERFILE_CODE } from './docker-helpers';

// Модели урока. Код решений — в String.raw-константах (внутри нельзя обратные кавычки и «доллар-фигурная скобка»: в этом файле знак доллара без фигурной скобки).

// ---------------------------------------------------------------------------
// 1. branchSlug (J)
// ---------------------------------------------------------------------------

const BRANCH_SLUG_CODE = String.raw`
function branchSlug(name) {
  const s = String(name)
    .toLowerCase()
    .replace(/[^a-z0-9_.-]+/g, '-')
    .replace(/^[.-]+/, '')
    .slice(0, 128)
    .replace(/[.-]+$/, '');
  return s === '' ? 'unnamed' : s;
}
`;

export const branchSlugExercise = exercise({
  id: 'ci-branch-slug',
  title: 'branchSlug: имя ветки как тег образа',
  level: 'J',
  starter: String.raw`
// Тег образа — не любая строка: допустимы латинские буквы, цифры, «_», «.», «-»; тег не может начинаться с «.» или «-» и длиннее 128 символов.
// А имена веток бывают «feature/Login Page». branchSlug(name) -> безопасный тег:
//   1) всё в нижний регистр;
//   2) каждая непрерывная цепочка символов, не входящих в [a-z0-9_.-], заменяется ОДНИМ знаком «-»;
//   3) убрать «.» и «-» в начале;
//   4) обрезать до 128 символов;
//   5) убрать «.» и «-» в конце;
//   6) если получилась пустая строка — вернуть "unnamed".
function branchSlug(name) {
  return null;
}
`,
  solution: BRANCH_SLUG_CODE,
  tests: String.raw`
it('обычные имена остаются', () => {
  expect(branchSlug('main')).toBe('main');
  expect(branchSlug('fix_bug-1.2')).toBe('fix_bug-1.2');
});

it('регистр, слэш и пробелы', () => {
  expect(branchSlug('feature/Login Page')).toBe('feature-login-page');
  expect(branchSlug('JIRA-123/Add Feature')).toBe('jira-123-add-feature');
});

it('цепочка недопустимых символов — один дефис', () => {
  expect(branchSlug('Hotfix//x')).toBe('hotfix-x');
  expect(branchSlug('a / b')).toBe('a-b');
});

it('начало: точки и дефисы убираются', () => {
  expect(branchSlug('--x')).toBe('x');
  expect(branchSlug('.hidden')).toBe('hidden');
  expect(branchSlug('/feature')).toBe('feature');
});

it('конец: точки и дефисы убираются', () => {
  expect(branchSlug('trailing--')).toBe('trailing');
  expect(branchSlug('release/')).toBe('release');
});

it('символы вне ASCII заменяются', () => {
  expect(branchSlug('feat/ÜBER')).toBe('feat-ber');
  expect(branchSlug('ünï')).toBe('n');
});

it('пусто — unnamed', () => {
  expect(branchSlug('')).toBe('unnamed');
  expect(branchSlug('///')).toBe('unnamed');
});

it('длина: обрезка до 128, затем чистка конца', () => {
  expect(branchSlug('a'.repeat(200))).toBe('a'.repeat(128));
  expect(branchSlug('a'.repeat(127) + '/b')).toBe('a'.repeat(127));
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Образы в CI помечают именем ветки, чтобы можно было запустить сборку из «feature/login». Но в теге нельзя слэш и пробел, поэтому имя нужно превратить в допустимое.' },
      { title: 'Заменить недопустимое', text: 'Сначала нижний регистр, потом регулярка `/[^a-z0-9_.-]+/g` (плюс в конце — «цепочка подряд») заменяет каждую цепочку недопустимых символов одним `-`.', code: ".toLowerCase().replace(/[^a-z0-9_.-]+/g, '-')" },
      { title: 'Края', text: 'Тег не может начинаться с `.` и `-`: убираем их в начале. Обрезаем до 128 символов и после обрезки снова чистим конец (там мог остаться `-`).' },
      { title: 'Пустой результат', text: 'Имя из одних спецсимволов даст пустую строку, а пустой тег недопустим: возвращаем `unnamed`.' },
    ],
    mistakes: [
      'Чистить конец до обрезки по длине: после обрезки на конце может оказаться дефис.',
      'Заменять каждый недопустимый символ отдельным дефисом: `a//b` станет `a--b`.',
    ],
  },
  hints: ['Цепочка методов строки: `toLowerCase`, `replace`, `slice`.', 'Знак `+` в регулярке означает «один или больше подряд».'],
});

// ---------------------------------------------------------------------------
// 2. imageTags (M)
// ---------------------------------------------------------------------------

const IMAGE_TAGS_CODE = String.raw`
function imageTags({ repo, sha, ref }) {
  if (!/^[0-9a-f]{7,40}$/i.test(sha)) throw new Error('bad sha: ' + sha);
  const base = repo.toLowerCase();
  const tags = ['sha-' + sha.slice(0, 7).toLowerCase()];
  let m;
  if ((m = /^refs\/heads\/(.+)$/.exec(ref))) {
    tags.push(branchSlug(m[1]));
  } else if ((m = /^refs\/pull\/(\d+)\//.exec(ref))) {
    tags.push('pr-' + m[1]);
  } else if ((m = /^refs\/tags\/(.+)$/.exec(ref))) {
    const v = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(m[1]);
    if (!v) {
      tags.push(branchSlug(m[1]));
    } else {
      const [, major, minor, patch, pre] = v;
      tags.push(major + '.' + minor + '.' + patch + (pre ? '-' + pre : ''));
      if (!pre) {
        tags.push(major + '.' + minor);
        if (major !== '0') tags.push(major);
        tags.push('latest');
      }
    }
  } else {
    throw new Error('unsupported ref: ' + ref);
  }
  return tags.map((t) => base + ':' + t);
}
`;

export const imageTagsExercise = exercise({
  id: 'ci-image-tags',
  title: 'imageTags: какими тегами пометить образ',
  level: 'M',
  starter: String.raw`
// CI собирает образ по событию Git и помечает его несколькими тегами. imageTags({ repo, sha, ref }) -> массив полных имён "repo:тег" в таком порядке:
//   • ВСЕГДА первым: "sha-" + первые 7 символов sha (в нижнем регистре) — неизменяемый тег, по нему можно вернуться к точной сборке;
//   • ref вида refs/heads/ИМЯ (ветка) → branchSlug(ИМЯ);
//   • ref вида refs/pull/НОМЕР/… (запрос на слияние) → "pr-" + НОМЕР;
//   • ref вида refs/tags/ТЕГ: если ТЕГ — версия вида [v]МАЖОР.МИНОР.ПАТЧ[-предрелиз][+сборка] (предрелиз: буквы, цифры, «.», «-»; часть «+сборка» отбросить), то теги:
//       "МАЖОР.МИНОР.ПАТЧ" (с "-предрелиз", если он есть, без «v»), и ТОЛЬКО для версии без предрелиза ещё "МАЖОР.МИНОР", "МАЖОР" (если МАЖОР не "0") и "latest";
//     если ТЕГ не версия — branchSlug(ТЕГ);
//   • repo привести к нижнему регистру (имена образов не бывают с заглавными).
// Ошибки: sha не из 7–40 шестнадцатеричных цифр → new Error('bad sha: ' + sha); другой ref → new Error('unsupported ref: ' + ref).
// Готова: branchSlug.
${BRANCH_SLUG_CODE}
function imageTags({ repo, sha, ref }) {
  return null;
}
`,
  solution: BRANCH_SLUG_CODE + IMAGE_TAGS_CODE,
  tests: String.raw`
const SHA = 'ABCDEF1234567890abcdef1234567890abcdef12';

it('релиз: sha, полная версия, минор, мажор и latest; repo в нижнем регистре', () => {
  expect(imageTags({ repo: 'ghcr.io/Acme/Web', sha: SHA, ref: 'refs/tags/v1.2.3' })).toEqual([
    'ghcr.io/acme/web:sha-abcdef1',
    'ghcr.io/acme/web:1.2.3',
    'ghcr.io/acme/web:1.2',
    'ghcr.io/acme/web:1',
    'ghcr.io/acme/web:latest',
  ]);
});

it('версия без v', () => {
  expect(imageTags({ repo: 'a/b', sha: SHA, ref: 'refs/tags/3.0.1' }).slice(1)).toEqual(['a/b:3.0.1', 'a/b:3.0', 'a/b:3', 'a/b:latest']);
});

it('мажор 0 — без тега "0"', () => {
  expect(imageTags({ repo: 'a/b', sha: SHA, ref: 'refs/tags/v0.4.1' })).toEqual(['a/b:sha-abcdef1', 'a/b:0.4.1', 'a/b:0.4', 'a/b:latest']);
});

it('предрелиз: только полная версия, без latest', () => {
  expect(imageTags({ repo: 'a/b', sha: SHA, ref: 'refs/tags/v2.0.0-rc.1' })).toEqual(['a/b:sha-abcdef1', 'a/b:2.0.0-rc.1']);
});

it('метаданные сборки отбрасываются', () => {
  expect(imageTags({ repo: 'a/b', sha: SHA, ref: 'refs/tags/v1.2.3+build5' })[1]).toBe('a/b:1.2.3');
});

it('тег Git, не являющийся версией', () => {
  expect(imageTags({ repo: 'a/b', sha: SHA, ref: 'refs/tags/Release 2' })).toEqual(['a/b:sha-abcdef1', 'a/b:release-2']);
  expect(imageTags({ repo: 'a/b', sha: SHA, ref: 'refs/tags/v1.2' })[1]).toBe('a/b:v1.2');
});

it('ветки', () => {
  expect(imageTags({ repo: 'a/b', sha: SHA, ref: 'refs/heads/main' })).toEqual(['a/b:sha-abcdef1', 'a/b:main']);
  expect(imageTags({ repo: 'a/b', sha: SHA, ref: 'refs/heads/feature/Login Page' })).toEqual(['a/b:sha-abcdef1', 'a/b:feature-login-page']);
});

it('запрос на слияние', () => {
  expect(imageTags({ repo: 'a/b', sha: SHA, ref: 'refs/pull/12/merge' })).toEqual(['a/b:sha-abcdef1', 'a/b:pr-12']);
});

it('sha: короткий допустим, 7 символов в нижнем регистре', () => {
  expect(imageTags({ repo: 'a/b', sha: 'ABCDEF1', ref: 'refs/heads/x' })[0]).toBe('a/b:sha-abcdef1');
});

it('ошибки', () => {
  expect(() => imageTags({ repo: 'a/b', sha: 'abc', ref: 'refs/heads/x' })).toThrow('bad sha: abc');
  expect(() => imageTags({ repo: 'a/b', sha: 'zzzzzzz', ref: 'refs/heads/x' })).toThrow('bad sha: zzzzzzz');
  expect(() => imageTags({ repo: 'a/b', sha: SHA, ref: 'main' })).toThrow('unsupported ref: main');
  expect(() => imageTags({ repo: 'a/b', sha: SHA, ref: 'refs/remotes/origin/x' })).toThrow('unsupported ref: refs/remotes/origin/x');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем несколько тегов', text: 'Один образ получает несколько имён: неизменяемое (`sha-…` — по нему всегда можно вернуться к точной сборке), удобные (ветка, версия) и «плавающие» (`1.2` всегда указывает на самый новый патч, `latest` — на последний стабильный релиз).' },
      { title: 'Определяем событие', text: 'Из `ref` видно, что произошло: `refs/heads/…` — коммит в ветку, `refs/tags/…` — выпущена версия, `refs/pull/…` — запрос на слияние. Для каждого свой набор тегов.' },
      { title: 'Версия', text: 'Версия `МАЖОР.МИНОР.ПАТЧ` порождает три тега разной «грубости». Предрелиз (`-rc.1`) не должен двигать `latest` и «плавающие» теги: он ещё не стабилен. Мажор `0` — «версия не стабильна» по соглашению semver, тег `0` не создаём.', code: "const v = /^v?(\\d+)\\.(\\d+)\\.(\\d+)(?:-([0-9A-Za-z.-]+))?/.exec(tag);" },
      { title: 'Собираем имена', text: 'Приставляем `repo:` ко всем тегам. Проверку `sha` делаем первой: без неё образ нельзя связать с коммитом.' },
    ],
    mistakes: [
      'Ставить `latest` на предрелиз: пользователи, которые берут `latest`, получат нестабильную сборку.',
      'Забыть привести `repo` к нижнему регистру: реестр отклонит имя с заглавными буквами.',
    ],
  },
  hints: ['Разберите `ref` тремя регулярками по префиксам.', 'Для версии сделайте регулярку с группами: мажор, минор, патч, предрелиз.'],
});

// ---------------------------------------------------------------------------
// 3. auditDockerfile (M)
// ---------------------------------------------------------------------------

const AUDIT_CODE = String.raw`
const AUDIT_RULES = ['unpinned-base', 'root-user', 'secret-in-env', 'curl-pipe-shell', 'add-remote', 'npm-install'];

function auditDockerfile(text) {
  const items = parseDockerfile(text);
  const found = [];
  const add = (line, rule, message) => found.push({ line, rule, message });
  const aliases = new Set();

  for (const it of items) {
    if (it.name === 'FROM') {
      const tokens = it.args.split(/\s+/).filter((t) => !t.startsWith('--'));
      const image = tokens[0];
      const asIndex = tokens.findIndex((t, i) => i > 0 && t.toUpperCase() === 'AS');
      const colon = image.indexOf(':', image.lastIndexOf('/') + 1);
      const tag = colon === -1 ? '' : image.slice(colon + 1);
      const fixed = image === 'scratch' || aliases.has(image.toLowerCase()) || image.startsWith('$') || image.includes('@sha256:');
      if (!fixed && (tag === '' || tag === 'latest')) add(it.line, 'unpinned-base', 'Базовый образ без точного тега: сборка завтра может дать другой результат.');
      if (asIndex !== -1 && tokens[asIndex + 1]) aliases.add(tokens[asIndex + 1].toLowerCase());
    }
    if (it.name === 'ARG' || it.name === 'ENV') {
      const tokens = it.args.split(/\s+/);
      const names = tokens[0].includes('=') ? tokens.filter((t) => t.includes('=')).map((t) => t.slice(0, t.indexOf('='))) : [tokens[0]];
      if (names.some((n) => /(PASSWORD|PASSWD|SECRET|TOKEN|PRIVATE|API_?KEY|CREDENTIAL)/i.test(n))) add(it.line, 'secret-in-env', 'Секрет в ARG или ENV остаётся в образе: используйте RUN --mount=type=secret.');
    }
    if (it.name === 'RUN') {
      if (/\b(?:curl|wget)\b[^|;&\n]*\|\s*(?:sudo\s+)?(?:sh|bash)\b/.test(it.args)) add(it.line, 'curl-pipe-shell', 'Скачанный скрипт выполняется вслепую.');
      if (/\bnpm\s+(?:install|i)(?=\s|$|[;&|])/.test(it.args) && !/(?:\s-g(?=\s|$)|--global\b)/.test(it.args)) add(it.line, 'npm-install', 'Для сборки используйте npm ci: версии строго из lock-файла.');
    }
    if (it.name === 'ADD' && it.args.split(/\s+/).some((t) => /^https?:\/\//.test(t))) add(it.line, 'add-remote', 'ADD с адресом: нет проверки содержимого; скачайте и проверьте контрольную сумму.');
  }

  const froms = items.filter((i) => i.name === 'FROM');
  if (froms.length > 0) {
    const last = froms[froms.length - 1];
    const users = items.filter((i) => i.line >= last.line && i.name === 'USER');
    if (users.length === 0) {
      add(last.line, 'root-user', 'В итоговой стадии нет USER: процесс работает от root.');
    } else {
      const u = users[users.length - 1];
      const who = u.args.split(/[:\s]/)[0];
      if (who === 'root' || who === '0') add(u.line, 'root-user', 'Итоговый USER — root.');
    }
  }
  found.sort((a, b) => a.line - b.line || AUDIT_RULES.indexOf(a.rule) - AUDIT_RULES.indexOf(b.rule));
  return found;
}
`;

const AUDIT_CONTRACT = [
  '// auditDockerfile(text) -> [{ line, rule, message }]: найденные проблемы безопасности и воспроизводимости; по возрастанию line, а на одной строке — в порядке списка правил:',
  '//   unpinned-base, root-user, secret-in-env, curl-pipe-shell, add-remote, npm-install. message — любая непустая строка. Каждое правило не больше одного раза на инструкцию. line — как в parseDockerfile.',
  '// Правила:',
  '//   unpinned-base — FROM (без флагов «--…») с образом без тега или с тегом latest. Не считается проблемой: scratch; образ из прежней стадии (FROM build, где раньше было AS build — имена стадий',
  '//     без учёта регистра); образ, начинающийся с «$» (подставляется переменная); образ с «@sha256:» (закреплён дайджестом). Порт реестра — не тег: localhost:5000/app — без тега.',
  '//   root-user — смотрим ТОЛЬКО итоговую стадию (с последнего FROM до конца). Нет USER → проблема на строке этого FROM. Есть USER — смотрим последний: его пользователь (до «:» или пробела)',
  '//     равен root или 0 → проблема на строке этого USER. Если FROM в файле нет, правило не применяется.',
  '//   secret-in-env — ARG или ENV, у которых имя содержит PASSWORD, PASSWD, SECRET, TOKEN, PRIVATE, APIKEY, API_KEY или CREDENTIAL (без учёта регистра). Имена: если первый элемент args содержит «=»,',
  '//     это все элементы с «=», имя — до «=»; иначе имя — первый элемент (ARG TOKEN, ENV KEY значение). Значение не смотрим.',
  '//   curl-pipe-shell — RUN, где вывод curl или wget передан по конвейеру («|») в sh или bash (можно через sudo): curl … | sh, wget -O- … | sudo bash. «curl … | tar» — не проблема.',
  '//   add-remote — ADD, у которого есть аргумент, начинающийся с http:// или https://.',
  '//   npm-install — RUN со словом «npm install» или «npm i» (отдельным словом: «npm init», «npm install-test» не считать), если в этом же RUN нет флага -g или --global.',
  '// Ошибки разбора parseDockerfile пробрасываются как есть. Готова: parseDockerfile.',
].join('\n');

export const auditDockerfileExercise = exercise({
  id: 'ci-audit-dockerfile',
  title: 'auditDockerfile: проверка Dockerfile на типичные дыры',
  level: 'M',
  starter: `
${AUDIT_CONTRACT}
${PARSE_DOCKERFILE_CODE}
function auditDockerfile(text) {
  return null;
}
`,
  solution: PARSE_DOCKERFILE_CODE + AUDIT_CODE,
  tests: String.raw`
const L = (...ls) => ls.join('\n');
const rules = (t) => auditDockerfile(t).map((f) => f.rule + '@' + f.line);

it('аккуратный Dockerfile — замечаний нет', () => {
  const t = L('FROM node:22-alpine', 'WORKDIR /app', 'COPY --chown=node:node . .', 'RUN npm ci --omit=dev', 'USER node', 'CMD ["node","server.js"]');
  expect(auditDockerfile(t)).toEqual([]);
});

it('все правила; на одной строке — в порядке списка; формат записи', () => {
  const t = L('FROM node', 'ARG NPM_TOKEN=abc', 'ADD https://x.com/a.tgz /tmp/', 'RUN curl -fsSL https://get.x.sh | sh', 'RUN npm install');
  expect(rules(t)).toEqual(['unpinned-base@1', 'root-user@1', 'secret-in-env@2', 'add-remote@3', 'curl-pipe-shell@4', 'npm-install@5']);
  for (const f of auditDockerfile(t)) {
    expect(typeof f.message).toBe('string');
    expect(f.message.length).toBeGreaterThan(0);
  }
});

it('порядок на одной строке задан списком правил, а не позицией в тексте', () => {
  expect(rules(L('FROM node:22', 'USER app', 'RUN npm install && curl -fsSL https://x.sh | sh'))).toEqual(['curl-pipe-shell@3', 'npm-install@3']);
  expect(rules(L('FROM node', 'USER root'))).toEqual(['unpinned-base@1', 'root-user@2']);
});

it('образ с портом реестра: двоеточие порта — не тег', () => {
  expect(rules(L('FROM localhost:5000/app', 'USER app'))).toEqual(['unpinned-base@1']);
  expect(rules(L('FROM localhost:5000/a', 'USER app'))).toEqual(['unpinned-base@1']);
  expect(rules(L('FROM registry.local:5000/team/app:1.2', 'USER app'))).toEqual([]);
  expect(rules(L('FROM registry.local:5000/team/app:latest', 'USER app'))).toEqual(['unpinned-base@1']);
  expect(rules(L('FROM localhost:5000/a:1', 'USER app'))).toEqual([]);
});

it('несколько стадий: USER в сборочной стадии не считается, имя стадии — не образ', () => {
  const t = L('FROM node:22 AS build', 'USER app', 'RUN npm ci', 'FROM nginx:1.27-alpine', 'COPY --from=build /app/dist /usr/share/nginx/html');
  expect(rules(t)).toEqual(['root-user@4']);
});

it('имя стадии без учёта регистра', () => {
  expect(rules(L('FROM node:22 AS Build', 'FROM build', 'USER app'))).toEqual([]);
});

it('закрепление базового образа', () => {
  const ok = (img) => rules(L('FROM ' + img, 'USER app'));
  expect(ok('node:latest')).toEqual(['unpinned-base@1']);
  expect(ok('node')).toEqual(['unpinned-base@1']);
  expect(ok('node:22')).toEqual([]);
  expect(ok('localhost:5000/app')).toEqual(['unpinned-base@1']);
  expect(ok('localhost:5000/app:2')).toEqual([]);
  expect(ok('scratch')).toEqual([]);
  expect(ok('node@sha256:abc')).toEqual([]);
  expect(ok('node:22@sha256:abc')).toEqual([]);
  expect(ok('--platform=linux/amd64 node')).toEqual(['unpinned-base@1']);
  expect(ok('--platform=linux/amd64 node:22 AS x')).toEqual([]);
  expect(ok('$BASE')).toEqual([]);
});

it('итоговый пользователь', () => {
  const r = (...u) => rules(L('FROM node:22', ...u));
  expect(r('USER root')).toEqual(['root-user@2']);
  expect(r('USER 0:0')).toEqual(['root-user@2']);
  expect(r('USER root:root')).toEqual(['root-user@2']);
  expect(r('USER root', 'USER app')).toEqual([]);
  expect(r('USER app', 'RUN x', 'USER root')).toEqual(['root-user@4']);
  expect(r('USER $UID')).toEqual([]);
  expect(r('USER 1000')).toEqual([]);
  expect(r('USER rootless')).toEqual([]);
});

it('нет FROM — правило root-user не применяется', () => {
  expect(rules('RUN npm install')).toEqual(['npm-install@1']);
});

it('секреты в ARG и ENV', () => {
  const r = (line) => rules(L('FROM node:22', 'USER app', line));
  expect(r('ENV DB_PASSWORD=x')).toEqual(['secret-in-env@3']);
  expect(r('ENV A=1 API_KEY=2')).toEqual(['secret-in-env@3']);
  expect(r('ENV API_KEY secret')).toEqual(['secret-in-env@3']);
  expect(r('ARG TOKEN')).toEqual(['secret-in-env@3']);
  expect(r('ENV MY_PRIVATE_KEY=x')).toEqual(['secret-in-env@3']);
  expect(r('ENV apikey=x')).toEqual(['secret-in-env@3']);
  expect(r('ARG BUILD_ID')).toEqual([]);
  expect(r('ENV NAME=password')).toEqual([]);
  expect(r('ENV KEYBOARD=us')).toEqual([]);
});

it('одна запись на инструкцию, даже если секретов два', () => {
  expect(rules(L('FROM node:22', 'USER app', 'ENV SECRET_A=1 SECRET_B=2'))).toEqual(['secret-in-env@3']);
});

it('curl | sh', () => {
  const r = (cmd) => rules(L('FROM node:22', 'USER app', 'RUN ' + cmd));
  expect(r('curl -fsSL https://x | bash')).toEqual(['curl-pipe-shell@3']);
  expect(r('wget -O- https://x | sudo sh')).toEqual(['curl-pipe-shell@3']);
  expect(r('curl -s https://x | sh -s -- -y')).toEqual(['curl-pipe-shell@3']);
  expect(r('curl -o /tmp/f https://x && sh /tmp/f')).toEqual([]);
  expect(r('curl https://x | tar xz')).toEqual([]);
});

it('npm install', () => {
  const r = (cmd) => rules(L('FROM node:22', 'USER app', 'RUN ' + cmd));
  expect(r('npm install')).toEqual(['npm-install@3']);
  expect(r('npm i')).toEqual(['npm-install@3']);
  expect(r('apt-get update && npm install --omit=dev')).toEqual(['npm-install@3']);
  expect(r('npm install -g pnpm')).toEqual([]);
  expect(r('npm install --global pnpm')).toEqual([]);
  expect(r('npm ci')).toEqual([]);
  expect(r('npm init -y')).toEqual([]);
  expect(r('npm install-test')).toEqual([]);
});

it('ADD с адресом', () => {
  const r = (line) => rules(L('FROM node:22', 'USER app', line));
  expect(r('ADD https://x/a.tgz /a')).toEqual(['add-remote@3']);
  expect(r('ADD --chown=a:a http://x/f /f')).toEqual(['add-remote@3']);
  expect(r('ADD app.tar.gz /app')).toEqual([]);
});

it('на одной строке два правила RUN — в порядке списка; секретный mount не задевается', () => {
  expect(rules(L('FROM node:22', 'USER app', 'RUN curl https://x | sh && npm install'))).toEqual(['curl-pipe-shell@3', 'npm-install@3']);
  expect(rules(L('FROM node:22', 'USER app', 'RUN --mount=type=secret,id=npm_token npm ci'))).toEqual([]);
});

it('номер строки — первой строки инструкции с продолжением', () => {
  const t = L('FROM node:22', 'USER app', 'RUN echo hi && \\', '  curl https://x | sh');
  expect(rules(t)).toEqual(['curl-pipe-shell@3']);
});

it('ошибки разбора пробрасываются', () => {
  expect(() => auditDockerfile('FOO bar')).toThrow('unknown instruction');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем проверять', text: 'Многие проблемы безопасности видны в самом Dockerfile: образ без закреплённой версии, секрет в `ARG`, работа от `root`, слепое выполнение скачанного скрипта. Такую проверку (в духе настоящих линтеров вроде hadolint) запускают в CI до сборки.' },
      { title: 'Идём по инструкциям', text: 'Готовый `parseDockerfile` даёт список `{ name, args, line }`. Для каждой инструкции применяем свои правила: `FROM`, `ARG`/`ENV`, `RUN`, `ADD`.' },
      { title: 'Правила по `FROM`', text: 'Образ считается закреплённым, если у него есть тег (кроме `latest`), либо это `scratch`, либо стадия из этого же файла, либо дайджест. Порт реестра в имени — не тег: тег ищем только после последнего `/`.', code: "const colon = image.indexOf(':', image.lastIndexOf('/') + 1);" },
      { title: 'Правило про `USER`', text: 'Только итоговая стадия попадает в продакшен, поэтому смотрим инструкции после последнего `FROM`. Нет `USER` — процесс от `root`.' },
      { title: 'Порядок', text: 'Собранные находки сортируем по строке, а на одной строке — по порядку правил, чтобы вывод не зависел от порядка проверок.' },
    ],
    mistakes: [
      'Проверять `USER` во всём файле: `USER app` в сборочной стадии не защищает итоговый образ.',
      'Считать `localhost:5000/app` образом с тегом `5000/app`.',
      'Называть проблемой `npm install -g`: глобальная установка инструмента — другое дело, чем зависимости приложения.',
    ],
  },
  hints: ['Сначала один проход по инструкциям, потом отдельная проверка итоговой стадии.', 'Для тега: ищите `:` только после последнего `/` в имени образа.', 'Список правил в нужном порядке пригодится и для сортировки.'],
});

// ---------------------------------------------------------------------------
// 4. rolloutPlan (S)
// ---------------------------------------------------------------------------

const ROLLOUT_CODE = String.raw`
function rolloutPlan(replicas, options = {}) {
  const { maxSurge = 1, maxUnavailable = 0, newPodsReady = true } = options;
  const isInt = (n) => Number.isInteger(n);
  if (!isInt(replicas) || replicas < 1) throw new Error('replicas must be a positive integer');
  if (!isInt(maxSurge) || maxSurge < 0 || !isInt(maxUnavailable) || maxUnavailable < 0) throw new Error('maxSurge and maxUnavailable must be non-negative integers');
  if (maxSurge === 0 && maxUnavailable === 0) throw new Error('maxSurge and maxUnavailable cannot both be 0');
  const minAvailable = Math.max(0, replicas - maxUnavailable);
  let old = replicas;
  let ready = 0;
  let starting = 0;
  const rounds = [];
  for (let guard = 0; guard < 1000; guard++) {
    const add = Math.max(0, Math.min(replicas - ready - starting, replicas + maxSurge - old - ready - starting));
    starting += add;
    const kill = Math.max(0, Math.min(old, old + ready - minAvailable));
    old -= kill;
    const done = old === 0 && starting === 0 && ready === replicas;
    if (!done && add === 0 && kill === 0 && (starting === 0 || !newPodsReady)) return { status: 'stalled', rounds };
    rounds.push({ old, ready, starting });
    if (done) return { status: 'complete', rounds };
    if (newPodsReady) {
      ready += starting;
      starting = 0;
    }
  }
  return { status: 'stalled', rounds };
}
`;

const ROLLOUT_CONTRACT = [
  '// rolloutPlan(replicas, options) — модель плавного обновления Deployment в Kubernetes. Pod (под) — один запущенный экземпляр приложения. Было replicas старых подов, надо заменить их новыми.',
  '// options: { maxSurge = 1, maxUnavailable = 0, newPodsReady = true }:',
  '//   maxSurge — сколько подов можно держать СВЕРХ replicas (всего подов ≤ replicas + maxSurge);',
  '//   maxUnavailable — на сколько подов может стать меньше готовых, чем replicas (готовых подов ≥ max(0, replicas − maxUnavailable));',
  '//   newPodsReady — становятся ли новые поды готовыми (false — новый образ с ошибкой, под никогда не пройдёт проверку готовности).',
  '// Состояние: old (готовые старые), ready (готовые новые), starting (новые, ещё не готовые; в «доступные» не входят). Сначала old = replicas, ready = 0, starting = 0.',
  '// Один раунд, по порядку:',
  '//   а) создать: add = max(0, min(replicas − ready − starting, replicas + maxSurge − old − ready − starting)); starting += add;',
  '//   б) убрать старые: kill = max(0, min(old, old + ready − minAvailable)), где minAvailable = max(0, replicas − maxUnavailable); old -= kill;',
  '//   в) готово, если old = 0, starting = 0 и ready = replicas. Если НЕ готово, и add = 0, и kill = 0, и (starting = 0 или newPodsReady = false) — движения нет:',
  '//      вернуть { status: "stalled", rounds } БЕЗ записи этого раунда;',
  '//   г) записать снимок { old, ready, starting } в rounds; если готово — вернуть { status: "complete", rounds };',
  '//   д) если newPodsReady: ready += starting; starting = 0 (новые поды стали готовыми к следующему раунду).',
  '// Ошибки: replicas — не целое число ≥ 1 → Error("replicas must be a positive integer"); maxSurge или maxUnavailable — не целое ≥ 0 → Error("maxSurge and maxUnavailable must be non-negative integers");',
  '//   оба равны 0 → Error("maxSurge and maxUnavailable cannot both be 0") (в Kubernetes такое тоже запрещено: обновление не могло бы сдвинуться).',
].join('\n');

export const rolloutPlanExercise = exercise({
  id: 'ci-rollout-plan',
  title: '🔧 rolloutPlan: плавное обновление в Kubernetes',
  level: 'S',
  starter: `
${ROLLOUT_CONTRACT}
function rolloutPlan(replicas, options = {}) {
  return null;
}
`,
  solution: ROLLOUT_CODE,
  tests: String.raw`
const S = (...r) => r.map(([old, ready, starting]) => ({ old, ready, starting }));

it('по умолчанию: surge 1, unavailable 0 (3 пода)', () => {
  const plan = rolloutPlan(3);
  expect(plan.status).toBe('complete');
  expect(plan.rounds).toEqual(S([3, 0, 1], [2, 1, 0], [2, 1, 1], [1, 2, 0], [1, 2, 1], [0, 3, 0]));
  expect(rolloutPlan(3, { maxSurge: 1, maxUnavailable: 0 })).toEqual(plan);
});

it('один под', () => {
  expect(rolloutPlan(1)).toEqual({ status: 'complete', rounds: S([1, 0, 1], [0, 1, 0]) });
});

it('без запаса (surge 0): сначала убираем старый, потом запускаем новый', () => {
  expect(rolloutPlan(1, { maxSurge: 0, maxUnavailable: 1 })).toEqual({ status: 'complete', rounds: S([0, 0, 0], [0, 0, 1], [0, 1, 0]) });
  expect(rolloutPlan(4, { maxSurge: 0, maxUnavailable: 1 }).rounds).toEqual(S([3, 0, 0], [3, 0, 1], [2, 1, 0], [2, 1, 1], [1, 2, 0], [1, 2, 1], [0, 3, 0], [0, 3, 1], [0, 4, 0]));
});

it('новые поды не готовы: обновление застревает, старые продолжают работать', () => {
  const plan = rolloutPlan(3, { newPodsReady: false });
  expect(plan).toEqual({ status: 'stalled', rounds: S([3, 0, 1]) });
  expect(rolloutPlan(4, { maxSurge: 0, maxUnavailable: 1, newPodsReady: false })).toEqual({ status: 'stalled', rounds: S([3, 0, 0], [3, 0, 1]) });
});

it('свойства: обновление завершается, лимиты соблюдены на каждом шаге', () => {
  for (let r = 1; r <= 6; r++) {
    for (let s = 0; s <= 3; s++) {
      for (let u = 0; u <= 3; u++) {
        if (s === 0 && u === 0) continue;
        const plan = rolloutPlan(r, { maxSurge: s, maxUnavailable: u });
        const tag = 'r' + r + ' s' + s + ' u' + u;
        expect(plan.status, tag).toBe('complete');
        expect(plan.rounds.length, tag).toBeLessThan(100);
        for (const x of plan.rounds) {
          expect(x.old + x.ready + x.starting, tag).toBeLessThanOrEqual(r + s);
          expect(x.old + x.ready, tag).toBeGreaterThanOrEqual(Math.max(0, r - u));
          expect(x.ready, tag).toBeLessThanOrEqual(r);
        }
        expect(plan.rounds[plan.rounds.length - 1], tag).toEqual({ old: 0, ready: r, starting: 0 });
      }
    }
  }
});

it('свойства при неготовых новых подах: застревает, готовых новых нет, доступность не нарушена', () => {
  for (let r = 1; r <= 6; r++) {
    for (let s = 0; s <= 3; s++) {
      for (let u = 0; u <= 3; u++) {
        if (s === 0 && u === 0) continue;
        const plan = rolloutPlan(r, { maxSurge: s, maxUnavailable: u, newPodsReady: false });
        const tag = 'r' + r + ' s' + s + ' u' + u;
        expect(plan.status, tag).toBe('stalled');
        expect(plan.rounds.length, tag).toBeGreaterThanOrEqual(1);
        for (const x of plan.rounds) {
          expect(x.ready, tag).toBe(0);
          expect(x.old, tag).toBeGreaterThanOrEqual(Math.max(0, r - u));
        }
      }
    }
  }
});

it('если нельзя ни добавить, ни убрать — ошибка конфигурации', () => {
  expect(() => rolloutPlan(3, { maxSurge: 0, maxUnavailable: 0 })).toThrow('maxSurge and maxUnavailable cannot both be 0');
});

it('проверка параметров', () => {
  expect(() => rolloutPlan(0)).toThrow('replicas must be a positive integer');
  expect(() => rolloutPlan(1.5)).toThrow('replicas must be a positive integer');
  expect(() => rolloutPlan(3, { maxSurge: -1 })).toThrow('non-negative integers');
  expect(() => rolloutPlan(3, { maxUnavailable: 0.5 })).toThrow('non-negative integers');
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое rolling update', text: 'Kubernetes обновляет приложение без остановки: запускает несколько новых подов (экземпляров приложения), и только когда они готовы принимать запросы, убирает старые. Скорость и запас задают `maxSurge` (сколько подов можно держать сверх нужного числа) и `maxUnavailable` (сколько подов может быть недоступно).' },
      { title: 'Состояние: три числа', text: 'Следим за `old` (готовые старые), `ready` (готовые новые) и `starting` (новые, которые запускаются и ещё не принимают запросы — «доступными» они не считаются).' },
      { title: 'Создать, убрать, ждать', text: 'В каждом раунде: создаём новые поды, пока не упёрлись в потолок `replicas + maxSurge`; убираем старые, пока готовых подов остаётся не меньше `replicas − maxUnavailable`; затем запускающиеся поды становятся готовыми.', code: "const add = Math.max(0, Math.min(replicas - ready - starting, replicas + maxSurge - old - ready - starting));" },
      { title: 'Конец и застревание', text: 'Всё готово, когда старых нет, все новые готовы. Если новые поды никогда не становятся готовыми (ошибка в новом образе), движение прекращается: обновление «застряло», но старые поды остаются и продолжают работать — ради этого механизм и придуман.' },
    ],
    mistakes: [
      'Считать запускающиеся поды доступными: тогда старые поды будут убраны раньше времени.',
      'Не записывать «застрявший» раунд: цикл зациклится, пока не сработает защита.',
      'Проверять завершённость только после попытки застревания: последний раунд может не менять ничего, но быть итоговым.',
    ],
  },
  hints: [
    'Держите три числа `old`, `ready`, `starting`: этого достаточно.',
    'Сначала раунд «создать → убрать → записать», потом отдельно «запускающиеся стали готовыми».',
    'Проверьте себя вручную на 3 подах с настройками по умолчанию: шесть раундов.',
  ],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const latestQuiz = quiz({
  id: 'image-latest-quiz',
  level: 'M',
  question: 'В манифесте Kubernetes Deployment стоит `image: acme/web:latest`. Команда выкладывает новую версию, пересобирая и отправляя образ под тем же тегом `latest`, а затем запускает `kubectl apply -f deploy.yaml`. Что не так?',
  options: [
    { text: 'Манифест не изменился, поэтому Kubernetes ничего не обновит; а если поды перезапустятся сами, никто не скажет, какая версия сейчас работает, и вернуть прежнюю нельзя: старый образ под этим тегом уже перезаписан. Нужен уникальный тег (версия или `sha-…`), который меняется в манифесте.', correct: true, explain: 'Обновление запускается изменением манифеста. Тег latest — «плавающий указатель», а не версия. Уникальные теги дают воспроизводимость и откат (`kubectl rollout undo` вернёт предыдущий манифест с прежним тегом).' },
    { text: 'Ничего: Kubernetes сам заметит новый образ и обновит поды.', explain: 'Kubernetes следит за манифестом, а не за реестром образов.' },
    { text: 'Тег `latest` запрещён реестрами.', explain: 'Он допустим, просто плохо подходит для выкладки.' },
    { text: 'Проблема только в имени `acme`: нужен собственный реестр.', explain: 'Имя реестра не влияет на проблему с плавающим тегом.' },
  ],
});

export const buildSecretQuiz = quiz({
  id: 'image-build-secret-quiz',
  level: 'M',
  question: 'Для `npm ci` нужен токен приватного реестра, который не должен остаться в образе. Какой способ передать его безопасен?',
  options: [
    { text: '`RUN --mount=type=secret,id=npm_token …` и `docker build --secret id=npm_token,src=./token.txt .`: секрет доступен только во время этой команды и не записывается ни в слои, ни в историю образа.', correct: true, explain: 'Секретный mount BuildKit живёт только на время одной команды RUN и не попадает в слой.' },
    { text: '`ARG NPM_TOKEN` и `--build-arg`: аргумент сборки не попадает в итоговый образ.', explain: 'Значение ARG видно в `docker history` и в метаданных образа.' },
    { text: '`ENV NPM_TOKEN=…` в Dockerfile: переменная окружения защищена.', explain: 'ENV остаётся в образе и в каждом контейнере; любой, кто имеет образ, прочитает значение.' },
    { text: '`COPY .npmrc .` с токеном, а после `npm ci` — `RUN rm .npmrc`.', explain: 'Файл остался в слое с COPY: удаление в следующем слое места не освобождает и содержимое не стирает (как мы видели в уроке 03).' },
  ],
});

export const nonRootQuiz = quiz({
  id: 'image-non-root-quiz',
  level: 'M',
  question: 'Для безопасности в Dockerfile образа на `nginx:alpine` добавили `USER nginx`. Контейнер сразу падает с ошибкой `bind() to 0.0.0.0:80 failed (13: Permission denied)`. Почему и что делать?',
  options: [
    { text: 'Непривилегированный пользователь не может слушать порты ниже 1024. Нужно настроить nginx на порт выше 1024 (например, 8080: `listen 8080;`), поправить публикацию портов (`-p 80:8080`) и права на каталоги, куда nginx пишет; либо взять готовый образ `nginx-unprivileged`.', correct: true, explain: 'Порты ниже 1024 привилегированные. Это цена безопасности: если процесс будет взломан, у него не будет прав root внутри контейнера.' },
    { text: 'Пользователя `nginx` не существует, нужно создать его командой `adduser`.', explain: 'В образе `nginx` этот пользователь есть; ошибка именно про права на порт.' },
    { text: 'Нужно вернуть `USER root`: nginx иначе работать не может.', explain: 'Может: достаточно непривилегированного порта. Возвращение root отменяет защиту.' },
    { text: 'Нужно запускать контейнер с `--privileged`.', explain: 'Это самый опасный вариант: контейнер получает почти все права хоста.' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба
// ---------------------------------------------------------------------------

export const securityLab = lab({
  id: 'image-security-lab',
  samplesFromDocs: true,
  title: 'Плохой и хороший образ',
  level: 'M',
  goal: 'Собрать два образа одного приложения: плохой (`node:22`, работает от root, секрет в `ARG`) и хороший (`node:22-alpine`, пользователь `node`). Увидеть, от какого пользователя запускается процесс, найти «секрет» в истории образа и сравнить размеры.',
  requires: ['Docker 24+'],
  steps: [
    {
      title: 'Два Dockerfile',
      text: 'Приложение — одна строка: оно печатает номер пользователя, от имени которого работает. В плохом Dockerfile — полный образ Debian, значение в `ARG` (имитация токена) и нет `USER`. В хорошем — alpine, файл принадлежит пользователю `node` (в образах Node он уже создан), `USER node`. Ключ `-q` выводит только идентификатор образа.',
      commands: `
mkdir seclab && cd seclab
cat > app.js <<'EOF'
console.log('hello, uid=' + process.getuid());
EOF
cat > Dockerfile.bad <<'EOF'
FROM node:22
ARG NPM_TOKEN=abc123
WORKDIR /app
COPY app.js .
CMD ["node", "app.js"]
EOF
cat > Dockerfile.good <<'EOF'
FROM node:22-alpine
WORKDIR /app
COPY --chown=node:node app.js .
USER node
CMD ["node", "app.js"]
EOF
docker build -q -f Dockerfile.bad -t app-bad .
docker build -q -f Dockerfile.good -t app-good .
`,
      expected: 'Две строки вида sha256:… — идентификаторы собранных образов.',
    },
    {
      title: 'От кого работает процесс',
      text: 'Запускаем оба образа. Число после `uid=` — номер пользователя: 0 — это root (всемогущий), другие номера — обычные пользователи.',
      commands: `
docker run --rm app-bad
docker run --rm app-good
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод двух запусков:',
        rules: [
          { re: 'uid=0\\b', fail: 'У плохого образа должно быть uid=0 (root): в нём нет USER.' },
          { re: 'uid=1000\\b', fail: 'У хорошего образа ожидается uid=1000 (пользователь node). Проверь строку USER node в Dockerfile.good.' },
        ],
        sample: `hello, uid=0
hello, uid=1000`,
      },
      hints: ['Если сборка падает на `--chown=node:node`, проверь, что базовый образ — `node:22-alpine` (пользователь `node` есть в официальных образах Node).'],
    },
    {
      title: 'Секрет в истории',
      text: '`docker history` показывает команды, которыми собран образ. Значение `ARG` из Dockerfile видно любому, у кого есть образ. Ищем его: `--no-trunc` не обрезает длинные строки.',
      commands: `
docker history --no-trunc app-bad | grep NPM_TOKEN
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод:',
        rules: [{ re: 'NPM_TOKEN=abc123', fail: 'Строки с NPM_TOKEN=abc123 нет. Проверь, что собран app-bad из Dockerfile.bad (там ARG NPM_TOKEN=abc123).' }],
        sample: `<missing>   5 seconds ago   ARG NPM_TOKEN=abc123   0B   buildkit.dockerfile.v0`,
      },
    },
    {
      title: 'Размер',
      text: 'Сравните размеры образов.',
      commands: `
docker image ls app-bad
docker image ls app-good
`,
      check: {
        type: 'question',
        question: 'Какой образ получился заметно меньше и почему?',
        options: [
          { text: '`app-good`: его базовый образ — минимальный дистрибутив alpine, а `node:22` включает полноценный Debian с множеством пакетов, которые приложению не нужны.', correct: true, explain: 'Размер базового образа — основная часть размера итогового. Чем меньше в образе лишнего, тем меньше скачивать и тем меньше поверхность атаки.' },
          { text: '`app-bad`: в нём меньше инструкций.', explain: 'Число инструкций почти не влияет: это одна строка кода. Вес даёт база.' },
          { text: 'Они одинаковые: приложение одно и то же.', explain: 'Приложение занимает пару байт; размер определяют базовые образы.' },
        ],
      },
    },
  ],
  cleanup: `docker rmi app-bad app-good; cd .. && rm -rf seclab`,
});
