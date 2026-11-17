import { lab, playground, quiz } from '../../src/data/types';

// Урок-проект: задач с тестами нет (проект ученик делает у себя). Здесь — одна песочница (отладочная панель, которую стоит
// положить в любой свой проект), одна лаба (каркас проекта 1 на Vite) и два квиза про объём и «готово».

const DEBUG_PANEL = `
// Отладочная панель: F3 включает/выключает. Показывает частоту кадров, время кадра (график последних 120 кадров) и число объектов.
const frames = [];            // время последних кадров в мс
let panelOn = true;
let lastNow = performance.now();
let fpsShown = 0, fpsTimer = 0, fpsCount = 0;

addEventListener('keydown', (e) => { if (e.code === 'F3') panelOn = !panelOn; });

function pushFrame(realMs) {
  frames.push(realMs);
  if (frames.length > 120) frames.shift();
  fpsCount++;
  fpsTimer += realMs;
  if (fpsTimer >= 500) {                 // раз в полсекунды обновляем число, чтобы оно не мельтешило
    fpsShown = Math.round((fpsCount * 1000) / fpsTimer);
    fpsTimer = 0; fpsCount = 0;
  }
}

function drawPanel(objects) {
  if (!panelOn) return;
  const x = 8, y = 8, w = 132, h = 60;
  ctx.fillStyle = 'rgba(2, 6, 23, 0.8)';
  ctx.fillRect(x, y, w, h);
  ctx.font = '11px monospace'; ctx.textAlign = 'left'; ctx.fillStyle = '#e2e8f0';
  const worst = frames.reduce((m, f) => Math.max(m, f), 0);
  ctx.fillText(fpsShown + ' fps · худший ' + worst.toFixed(1) + ' мс', x + 6, y + 14);
  ctx.fillText('объектов: ' + objects, x + 6, y + 28);
  // график: одна полоска на кадр, высота = время кадра, красная линия — бюджет 16,7 мс
  const scale = 20 / 33.3;
  frames.forEach((f, i) => {
    ctx.fillStyle = f > 16.7 ? '#f87171' : '#4ade80';
    const bh = Math.min(20, f * scale);
    ctx.fillRect(x + 6 + i, y + h - 6 - bh, 1, bh);
  });
  ctx.fillStyle = '#facc15';
  ctx.fillRect(x + 6, y + h - 6 - 16.7 * scale, 120, 1);
}
`;

const DEBUG_SCENE = `
const balls = [];
for (let i = 0; i < 40; i++) {
  balls.push({ x: Math.random() * width, y: Math.random() * height, vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 160 });
}

runGame({
  update(dt) {
    for (const b of balls) {
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < 0 || b.x > width) b.vx = -b.vx;
      if (b.y < 0 || b.y > height) b.vy = -b.vy;
    }
    // в песочнице время виртуальное, поэтому «время кадра» берём из performance.now() между кадрами
    const now = performance.now();
    pushFrame(now - lastNow);
    lastNow = now;
  },
  draw() {
    ctx.fillStyle = '#10131a'; ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#60a5fa';
    for (const b of balls) { ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, Math.PI * 2); ctx.fill(); }
    drawPanel(balls.length);
  },
});
`;

export const debugPanelLab = playground({
  id: 'game-projects-debug-panel-lab',
  title: 'Отладочная панель: fps, график времени кадра, число объектов (F3 — спрятать)',
  env: 'game',
  code: `${DEBUG_PANEL}${DEBUG_SCENE}`,
  size: [480, 270],
});

export const scaffoldLab = lab({
  id: 'game-projects-scaffold-lab',
  title: 'Каркас проекта 1: Vite + TypeScript, сборка и размер',
  level: 'J',
  goal: 'У вас на диске — рабочий каркас игры на Vite с TypeScript: запускается, собирается в папку `dist` и вы знаете, сколько она весит. С этого каркаса начинается проект 1.',
  requires: ['Node.js 20.19+ или 22.12+ (так требует Vite 8)', 'npm', 'Терминал'],
  steps: [
    {
      title: 'Создай проект',
      text: 'Команда создаёт папку `my-game` с шаблоном «чистый TypeScript без фреймворка» (для игры на холсте React не нужен). Если шаблон спросит про вопросы мастера, выбери TypeScript и «без фреймворка». Названия шаблонов могут отличаться в новой версии Vite — смотри подсказки мастера.',
      commands: `
npm create vite@latest my-game -- --template vanilla-ts
cd my-game
npm install
`,
      expected: 'В папке `my-game` есть `index.html`, `src/main.ts`, `package.json`, папка `node_modules`.',
      hints: ['Если `npm create` просит подтвердить установку пакета `create-vite` — согласись (`y`).'],
    },
    {
      title: 'Замени `src/main.ts` на пустой цикл',
      text: 'Тебе нужен холст и цикл с фиксированным шагом из [43/01](/learn/43-gamedev/01-game-loop). Пока достаточно холста и `requestAnimationFrame`, остальное придёт на этапах проекта.',
      file: {
        path: 'src/main.ts',
        code: `const canvas = document.createElement('canvas');
canvas.width = 640;
canvas.height = 360;
document.body.append(canvas);
const ctx = canvas.getContext('2d')!;

const STEP = 1 / 60;
let acc = 0;
let last = performance.now();

function update(dt: number) {
  // здесь будет игра
}

function draw() {
  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function frame(now: number) {
  acc += Math.min((now - last) / 1000, 0.25); // не больше четверти секунды за кадр: защита от «спирали смерти»
  last = now;
  while (acc >= STEP) { update(STEP); acc -= STEP; }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);`,
      },
    },
    {
      title: 'Собери и посмотри размер',
      text: '`npm run build` проверит типы и соберёт сайт в папку `dist`. Строки со словом `kB` — размеры файлов; последняя строка говорит, за сколько собралось.',
      commands: `
npm run build
`,
      expected: 'В выводе: `dist/index.html`, файл `.js` и строка «built in».',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `npm run build`:',
        rules: [
          { re: 'dist/index\\.html', fail: 'Не вижу `dist/index.html` в выводе: сборка не дошла до конца или команда другая.' },
          { re: 'built in', fail: 'Нет строки «built in …»: сборка не завершилась.' },
        ],
        reject: [{ re: 'error TS\\d+|error during build', fail: 'Сборка упала. Прочитай первую ошибку: чаще всего это опечатка в `main.ts`.' }],
        sample: `> my-game@0.0.0 build
> tsc && vite build

vite v8.3.8 building client environment for production...
✓ 9 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                  0.45 kB │ gzip: 0.29 kB
dist/assets/vite-BF8QNONU.svg    8.70 kB │ gzip: 1.60 kB
dist/assets/hero-CLDdwZDr.png   13.05 kB
dist/assets/index-CsUDhMuy.css   4.10 kB │ gzip: 1.46 kB
dist/assets/index-wktXvZw9.js    4.49 kB │ gzip: 2.02 kB

✓ built in 305ms`,
      },
      hints: ['Если пишет `Cannot find module`, значит, не выполнен `npm install` внутри папки `my-game`.'],
    },
    {
      title: 'Бюджет размера',
      text: 'Игра для браузера грузится по сети, поэтому у проекта есть **бюджет размера**: сколько можно скачать до первого кадра. Для игры на холсте без больших картинок разумная цель — до 300 КБ в сжатом виде (gzip) на код и до нескольких мегабайт на ресурсы.',
      check: {
        type: 'question',
        question: 'Какую цифру из вывода сборки сравнивают с бюджетом размера?',
        options: [
          { text: 'Размер gzip (после сжатия): столько реально передаётся по сети.', correct: true, explain: 'Сервер отдаёт файлы сжатыми, поэтому важен размер после gzip (или brotli), а не на диске.' },
          { text: 'Время сборки («built in»).', explain: 'Это скорость вашей сборки, игрока она не касается.' },
          { text: 'Число модулей («modules transformed»).', explain: 'Число модулей влияет на сборку, а не на то, сколько скачает игрок.' },
        ],
      },
    },
  ],
  cleanup: 'cd .. && rm -rf my-game',
});

export const doneQuiz = quiz({
  id: 'game-projects-done-quiz',
  level: 'M',
  question: 'Вы делаете проект 1 уже три недели. Игра почти готова: герой бегает, враги есть, но нет экрана проигрыша, а на телефоне «плывёт» управление. Что правильнее всего сделать?',
  options: [
    { text: 'Сначала экран проигрыша и управление на телефоне, а новые враги отложить: проект «готов», когда его можно пройти от начала до конца на любом экране.', correct: true, explain: 'Законченный маленький проект ценнее незаконченного большого: проходится от меню до проигрыша и работает там, где его откроют.' },
    { text: 'Добавить ещё три вида врагов: так игра выглядит богаче.', explain: 'Это «ползучее расширение»: функций больше, а проект всё ещё нельзя пройти до конца.' },
    { text: 'Переписать цикл на другой движок, раз управление «плывёт».', explain: 'Причина «плавания» обычно в `dt` или в обработке касаний, а не в цикле; переписывать из-за этого нет смысла.' },
    { text: 'Оставить как есть и показать на собеседовании только скриншоты.', explain: 'Интервьюер хочет открыть и сыграть. Ссылка на работающую игру убеждает больше скриншотов.' },
  ],
});

export const scopeQuiz = quiz({
  id: 'game-projects-scope-quiz',
  level: 'M',
  question: 'Какое из этих требований к проекту 2 (3D на React Three Fiber и rapier) лишнее для первого прохода?',
  options: [
    { text: 'Свой шейдер воды, шейдер травы и постобработка — всё сразу.', correct: true, explain: 'Один хорошо сделанный шейдер ценнее трёх сырых. Первый проход: сцена, физика, один свой шейдер, ссылка на работающую страницу.' },
    { text: 'Физика через `<Physics>` и `<RigidBody>`: шарик катится по уровню.', explain: 'Это ядро проекта, без него это просто сцена.' },
    { text: 'Управление героем с клавиатуры и камера, следующая за ним.', explain: 'Нужно, чтобы в проект можно было играть.' },
    { text: 'Публикация на хостинге со ссылкой в резюме.', explain: 'Обязательно: без ссылки проект никто не откроет.' },
  ],
});
