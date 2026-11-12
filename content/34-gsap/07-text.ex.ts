import { exercise, playground, quiz } from '../../src/data/types';

export const ariaQuiz = quiz({
  id: 'gsap-text-aria-quiz',
  level: 'J',
  question: 'Вы сделали `new SplitText(h1, { type: "chars" })` для заголовка `<h1>Привет</h1>`. Что услышит человек, который пользуется программой экранного чтения (скринридером), и что ещё сделал SplitText?',
  code: `<h1>Привет</h1>
// после new SplitText(h1, { type: 'chars' }) внутри h1 лежат шесть элементов-обёрток: П, р, и, в, е, т`,
  options: [
    {
      text: 'Скринридер прочитает слово целиком: SplitText записал в `h1` атрибут `aria-label="Привет"`, а обёртки букв пометил `aria-hidden="true"`',
      correct: true,
      explain: 'Так работает режим `aria: "auto"` — он включён по умолчанию. Атрибут `aria-label` — это подпись для скринридера (он читает её вместо содержимого), `aria-hidden="true"` — «пропусти этот элемент». Поэтому шесть обёрток не превращаются в «П… р… и… в… е… т».',
    },
    {
      text: 'Скринридер прочитает шесть отдельных букв: «П», «р», «и», «в», «е», «т»',
      explain: 'Так было бы, если вы сами разрезали текст на `<span>`. SplitText знает об этой проблеме и по умолчанию (режим `aria: "auto"`) прячет обёртки от скринридера, а целую подпись кладёт в `aria-label` родителя.',
    },
    {
      text: 'Ничего не меняется: обёртки видны только в инструментах разработчика, а читается исходный текст',
      explain: 'Исходный текстовый узел удалён — вместо него в `h1` лежат обёртки. Читаемость сохраняется только благодаря `aria-label`, который SplitText добавил сам.',
    },
    {
      text: 'SplitText заменяет сам `h1` на `div` с буквами, поэтому заголовок перестаёт быть заголовком',
      explain: 'Элемент остаётся тем же (`h1` так и остаётся `h1`), заменяется только его содержимое. `revert()` вернёт исходное содержимое обратно.',
    },
  ],
});

export const linesQuiz = quiz({
  id: 'gsap-text-lines-quiz',
  level: 'M',
  question: 'Почему SplitText с `type: "lines"` нельзя «посчитать заранее» по строке текста, как `type: "words"`, и что из этого следует для кода?',
  options: [
    {
      text: 'Строки зависят от ширины блока и шрифта: один и тот же текст на телефоне и на мониторе делится на разное число строк, поэтому после ресайза и загрузки шрифта раскладку надо делать заново (`autoSplit: true`)',
      correct: true,
      explain: 'Слово — это кусок текста между пробелами, оно одинаково везде. Строку определяет браузер при вёрстке: он решает, где перенести. Узнать это можно только измерив положение слов на странице. Поэтому «строки» пересчитываются при смене ширины и при загрузке веб-шрифта (другие буквы — другая ширина).',
    },
    {
      text: 'Строки считаются по символу переноса `\\n` в тексте; если его нет, строка одна',
      explain: 'Переносы в вёрстке (`<br>`) SplitText учитывает, но основная масса строк возникает из-за автоматического переноса по ширине блока — символа в тексте для него нет.',
    },
    {
      text: 'Это ограничение движка: строки нельзя анимировать через `gsap.from`, только через CSS',
      explain: 'Строки — такие же элементы-обёртки, как слова. Анимируются они тем же `gsap.from`, например со сдвигом на `yPercent: 100` внутри маски.',
    },
    {
      text: 'Ничего особенного: раскладку строк достаточно сделать один раз при монтировании',
      explain: 'При повороте телефона или изменении окна число строк меняется, а старые обёртки остаются с прежним разбиением: строки «ломаются». Нужен пересчёт — `autoSplit: true` или вызов `split.split(...)`.',
    },
  ],
});

export const scrambleQuiz = quiz({
  id: 'gsap-text-scramble-quiz',
  level: 'M',
  question: 'Что покажет `scrambleText` на элементе с текстом `cat`, если целевой текст `elephant` и твин (с `ease: "none"`) прошёл ровно половину? Случайные буквы заменены на `#`.',
  code: `gsap.to(el, {
  duration: 1,
  ease: 'none',
  scrambleText: { text: 'elephant', chars: '#' },
});
// el.textContent === 'cat' до начала; через 0.5 с — ?`,
  options: [
    {
      text: 'elep###',
      correct: true,
      explain: 'Раскрыто `round(0.5 · 8) = 4` букв цели: «elep». Длина всей строки: `3 + (1 − (1 − 0.5)³) · (8 − 3) = 3 + 0.875 · 5 = 7.375`. Хвост из случайных букв: `trunc(7.375 − 4 + 0.5) = 3` символа. Итого «elep» + «###».',
    },
    {
      text: 'elep',
      explain: 'Раскрытая часть верна, но хвост из случайных букв не пропадает: пока твин не закончился, он дописывает «шум» до текущей длины.',
    },
    {
      text: 'elephant',
      explain: 'Целиком слово появится только в конце твина (при прогрессе 1). На середине раскрыта половина букв.',
    },
    {
      text: 'cat####',
      explain: 'Старые буквы не остаются: сразу после начала твина слева идёт уже новый текст, а справа — случайные символы.',
    },
  ],
});

export const typewriterBlendQuiz = quiz({
  id: 'gsap-text-blend-quiz',
  level: 'M',
  question: 'В элементе лежит текст `Загрузка...`. Вы запускаете `gsap.to(el, { text: "Привет!", duration: 1, ease: "none" })`. Что будет в элементе на половине твина?',
  options: [
    {
      text: 'Приветка...',
      correct: true,
      explain: 'Плагин сначала уравнивает длины: короткий текст («Привет!», 7 знаков) дополняется пустыми местами до длины длинного («Загрузка...», 11 знаков). Дальше прогресс умножается на 11: `round(0.5 · 11) = round(5.5) = 6`. Показаны первые 6 букв нового текста «Привет» и, начиная с седьмой, буквы старого: «ка...». Поэтому старый текст перед набором нужно очищать.',
    },
    {
      text: 'Прив',
      explain: 'Так было бы после `el.textContent = ""` перед созданием твина: тогда старых букв нет и показано только напечатанное. Без очистки плагин дописывает «хвост» старого текста.',
    },
    {
      text: 'Загрузка...',
      explain: 'Плагин меняет текст с самого начала твина, а не в конце: пока идёт анимация, видна смесь нового и старого.',
    },
    {
      text: 'Привет!',
      explain: 'Полностью новый текст — только в конце твина (прогресс 1).',
    },
  ],
});

export const revealChars = exercise({
  id: 'gsap-text-reveal-chars',
  title: 'Появление по буквам',
  level: 'J',
  env: 'react',
  starter: `
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
gsap.registerPlugin(SplitText);

// revealChars(el) -> твин. Заголовок появляется по буквам слева направо:
//   у каждой буквы: y от 20 до 0 и autoAlpha от 0 до 1 (gsap.from), duration 0.4 с,
//   старты соседних букв разнесены на 0.05 с (stagger);
//   когда анимация закончилась, текст возвращается в исходный вид — без обёрток вокруг букв.
export function revealChars(el) {
  return gsap.set(el, {});
}
`,
  solution: `
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
gsap.registerPlugin(SplitText);

export function revealChars(el) {
  const split = new SplitText(el, { type: 'chars' });
  return gsap.from(split.chars, {
    y: 20,
    autoAlpha: 0,
    duration: 0.4,
    stagger: 0.05,
    onComplete: () => split.revert(),
  });
}
`,
  tests: `
gsap.defaults({ lazy: false });
const make = (text) => { const el = document.createElement('h1'); el.textContent = text; document.body.append(el); return el; };

it('каждая буква — отдельный элемент, и все они скрыты до старта', () => {
  const el = make('Hello');
  revealChars(el).pause();
  expect(el.children.length).toBe(5);
  for (const ch of el.children) {
    expect(ch.style.opacity).toBe('0');
    expect(gsap.getProperty(ch, 'y')).toBe(20);
  }
});

it('вся анимация: 0.4 с на букву и 0.05 с между стартами соседей — 0.6 с для пяти букв', () => {
  expect(revealChars(make('Hello')).pause().duration()).toBeCloseTo(0.6, 5);
});

it('буквы проявляются слева направо', () => {
  const el = make('Hello');
  revealChars(el).pause().progress(0.4);
  const opacity = [...el.children].map((ch) => Number(ch.style.opacity));
  expect(opacity[0]).toBeGreaterThan(opacity[2]);
  expect(opacity[2]).toBeGreaterThan(opacity[4]);
  expect(opacity[4]).toBeGreaterThan(0);
});

it('смайлик и пробел считаются правильно: «Hi 😀» — три буквы, а не пять', () => {
  const el = make('Hi ' + String.fromCodePoint(0x1f600));
  const tween = revealChars(el).pause();
  expect(el.children.length).toBe(3);
  expect(tween.duration()).toBeCloseTo(0.5, 5);
});

it('пока идёт анимация, скринридер видит весь текст целиком', () => {
  const el = make('Hello');
  revealChars(el).pause();
  expect(el.getAttribute('aria-label')).toBe('Hello');
});

it('в конце обёртки убраны: остаётся исходный текст без aria-label', () => {
  const el = make('Hello');
  revealChars(el).pause().progress(1);
  expect(el.innerHTML).toBe('Hello');
  expect(el.children.length).toBe(0);
  expect(el.hasAttribute('aria-label')).toBe(false);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем разрезать текст',
        text: 'GSAP анимирует элементы и числа, а у текстового узла нет ни `style`, ни `transform`. Чтобы двигать каждую букву отдельно, её нужно обернуть в свой элемент. Это и делает `new SplitText(el, { type: "chars" })`: он заменяет содержимое `el` на обёртки и кладёт их в массив `split.chars`.',
        code: 'const split = new SplitText(el, { type: "chars" });',
      },
      {
        title: 'Один твин на все буквы',
        text: '`gsap.from` принимает массив и раскладывает старты через `stagger`. Параметры из условия — `y: 20`, `autoAlpha: 0`, `duration: 0.4`, `stagger: 0.05`. Длительность всего твина: `0.4 + 0.05 · (5 − 1) = 0.6` с.',
        code: 'return gsap.from(split.chars, { y: 20, autoAlpha: 0, duration: 0.4, stagger: 0.05 });',
      },
      {
        title: 'Вернуть текст, когда всё закончилось',
        text: 'Обёртки нужны только пока буквы движутся. Потом они мешают: выделение мышью идёт по кускам, браузер не может свободно переносить текст и применять кернинг (подгонку расстояний между буквами). Поэтому в `onComplete` вызываем `split.revert()` — он возвращает исходный HTML элемента и убирает `aria-label`.',
        code: 'onComplete: () => split.revert()',
      },
    ],
    mistakes: [
      'Разрезать текст вручную: `el.innerHTML = text.split("").map(...)`. Смайлики и составные символы ломаются на куски, скринридер читает по буквам, а пробелы приходится обрабатывать самому.',
      'Забыть `revert()`: текст навсегда остаётся набором обёрток, и при последующей смене текста через `textContent` обёртки пропадают, а анимация продолжает ссылаться на удалённые узлы.',
      'Создать по твину на каждую букву в цикле с `delay: i * 0.05`: получится десятки независимых твинов, которые нельзя поставить на паузу или перемотать целиком.',
    ],
  },
  hints: [
    'Нужны два вызова: `new SplitText(el, { type: "chars" })` и `gsap.from(split.chars, ...)`.',
    'Паузы между буквами — параметр `stagger` (число — это пауза между соседями).',
    '`onComplete` — функция в параметрах твина; вызов `split.revert()` внутри неё возвращает исходный текст.',
  ],
});

export const typewriter = exercise({
  id: 'gsap-text-typewriter',
  title: 'Печатная машинка',
  level: 'J',
  env: 'react',
  starter: `
import gsap from 'gsap';
import { TextPlugin } from 'gsap/TextPlugin';
gsap.registerPlugin(TextPlugin);

// typewriter(el, message) -> твин. Текст набирается слева направо: 0.05 с на символ, равномерно.
// В элементе уже может лежать старый текст (например, «Загрузка...»):
// в каждый момент должны быть видны только уже напечатанные буквы нового сообщения.
export function typewriter(el, message) {
  return gsap.set(el, {});
}
`,
  solution: `
import gsap from 'gsap';
import { TextPlugin } from 'gsap/TextPlugin';
gsap.registerPlugin(TextPlugin);

export function typewriter(el, message) {
  el.textContent = '';
  return gsap.to(el, { duration: message.length * 0.05, ease: 'none', text: message });
}
`,
  tests: `
gsap.defaults({ lazy: false });
const make = (text) => { const el = document.createElement('p'); el.textContent = text; document.body.append(el); return el; };

it('старый текст убран сразу, до старта пусто', () => {
  const el = make('Загрузка...');
  typewriter(el, 'Привет!').pause();
  expect(el.textContent).toBe('');
});

it('длительность: 0.05 с на символ', () => {
  expect(typewriter(make('x'), 'Привет!').pause().duration()).toBeCloseTo(0.35, 5);
});

it('на 30 % времени напечатано две буквы из семи (0.3 · 7 = 2.1, округлено до 2), без остатка старого текста', () => {
  const el = make('Загрузка...');
  typewriter(el, 'Привет!').pause().progress(0.3);
  expect(el.textContent).toBe('Пр');
});

it('набор равномерный: ровно на середине — «Прив»', () => {
  const el = make('Загрузка...');
  typewriter(el, 'Привет!').pause().progress(0.5);
  expect(el.textContent).toBe('Прив');
});

it('в конце — всё сообщение', () => {
  const el = make('Загрузка...');
  typewriter(el, 'Привет!').pause().progress(1);
  expect(el.textContent).toBe('Привет!');
});

it('повторный вызов с другим текстом начинает с пустого элемента', () => {
  const el = make('');
  typewriter(el, 'Привет!').pause().progress(1);
  typewriter(el, 'Пока').pause().progress(0.5);
  expect(el.textContent).toBe('По');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что делает TextPlugin',
        text: 'Параметр `text` у твина — это плагин TextPlugin. Он превращает значение прогресса в строку: берёт первые `round(прогресс · длина)` букв нового текста и дописывает к ним оставшиеся буквы старого (длина — у более длинного из двух текстов). Поэтому `text: "hello"` поверх «abc» на 20 % даст «hbc», а не «h».',
        code: 'gsap.to(el, { text: message, duration: 1, ease: "none" });',
      },
      {
        title: 'Очистить старый текст до создания твина',
        text: 'Плагин запоминает старый текст при первом кадре твина. Если оставить «Загрузка...», на середине будет «Приветка...». Очистите элемент, и «хвоста» не будет.',
        code: "el.textContent = '';",
      },
      {
        title: 'Равномерно — это ease none',
        text: 'Стандартная кривая GSAP (`power1.out`) сначала печатает быстро, потом медленно. Для машинки нужна прямая линия: `ease: "none"`. Длительность — `message.length * 0.05`, тогда на каждый символ уходит 0.05 с.',
        code: "gsap.to(el, { duration: message.length * 0.05, ease: 'none', text: message });",
      },
    ],
    mistakes: [
      'Оставить старый текст: плагин дописывает его «хвост» после напечатанной части.',
      'Забыть `ease: "none"`: с кривой по умолчанию печать неравномерна, тест на середине не совпадёт.',
      'Задать фиксированную `duration: 2` для любых сообщений: короткая фраза печатается медленно, длинная — слишком быстро.',
    ],
  },
  hints: [
    'Параметр `text` в `gsap.to` работает через TextPlugin; он уже зарегистрирован в заготовке.',
    'Перед твином очистите элемент: `el.textContent = ""`.',
    'Длительность считается из длины сообщения: `message.length * 0.05`.',
  ],
});

export const revealLines = exercise({
  id: 'gsap-text-resplit-bug',
  title: 'Строки «моргают» при ресайзе',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
gsap.registerPlugin(SplitText);

// revealLines(el) -> экземпляр SplitText. Абзац появляется построчно: каждая строка выезжает снизу
// (yPercent от 100 до 0, autoAlpha от 0 до 1, 1 с). Строки зависят от ширины окна, поэтому
// SplitText следит за ресайзом и сам пересобирает строки (autoSplit).
//
// Баг: при повороте телефона или смене ширины окна анимация начинается заново, хотя уже почти доиграла:
// текст исчезает и выезжает ещё раз. Исправьте так, чтобы анимация продолжалась с того же места.
export function revealLines(el) {
  return new SplitText(el, {
    type: 'lines',
    autoSplit: true,
    onSplit(self) {
      gsap.from(self.lines, { yPercent: 100, autoAlpha: 0, duration: 1, stagger: 0.1 });
    },
  });
}
`,
  solution: `
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
gsap.registerPlugin(SplitText);

export function revealLines(el) {
  return new SplitText(el, {
    type: 'lines',
    autoSplit: true,
    onSplit(self) {
      return gsap.from(self.lines, { yPercent: 100, autoAlpha: 0, duration: 1, stagger: 0.1 });
    },
  });
}
`,
  tests: `
gsap.defaults({ lazy: false });
const make = () => {
  const el = document.createElement('p');
  el.textContent = 'Одна короткая строка текста для проверки';
  document.body.append(el);
  return el;
};
// Ширину блока в тестовой среде не измерить, поэтому «ресайз» — это тот самый вызов,
// которым SplitText перекладывает текст при смене ширины или загрузке шрифта
const resize = (split) => split.split(split.vars);

it('строки скрыты до старта и анимированы', () => {
  const split = revealLines(make());
  expect(split.lines.length).toBeGreaterThan(0);
  const tweens = gsap.getTweensOf(split.lines[0]);
  expect(tweens).toHaveLength(1);
  expect(split.lines[0].style.opacity).toBe('0');
  expect(gsap.getProperty(split.lines[0], 'yPercent')).toBe(100);
  expect(split.vars.autoSplit).toBe(true);
  expect(tweens[0].duration()).toBeCloseTo(1 + 0.1 * (split.lines.length - 1), 5);
});

it('после пересборки анимация продолжается с того же места, а не с нуля', () => {
  const split = revealLines(make());
  gsap.getTweensOf(split.lines[0])[0].pause().progress(0.5);
  resize(split);
  const tweens = gsap.getTweensOf(split.lines[0]);
  expect(tweens).toHaveLength(1);
  expect(tweens[0].progress()).toBeCloseTo(0.5, 5);
});

it('старая анимация не остаётся жить на выброшенных строках', () => {
  const split = revealLines(make());
  const oldLine = split.lines[0];
  gsap.getTweensOf(oldLine)[0].pause().progress(0.5);
  resize(split);
  expect(split.lines[0]).not.toBe(oldLine);
  expect(gsap.getTweensOf(oldLine)).toHaveLength(0);
});

it('после нескольких пересборок остаётся ровно одна анимация', () => {
  const split = revealLines(make());
  gsap.getTweensOf(split.lines[0])[0].pause().progress(0.25);
  resize(split);
  resize(split);
  resize(split);
  const tweens = gsap.getTweensOf(split.lines[0]);
  expect(tweens).toHaveLength(1);
  expect(tweens[0].progress()).toBeCloseTo(0.25, 5);
});

it('revert возвращает исходный текст', () => {
  const el = make();
  const original = el.innerHTML;
  const split = revealLines(el);
  resize(split);
  split.revert();
  expect(el.innerHTML).toBe(original);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что происходит при ресайзе',
        text: 'При смене ширины блока SplitText сам вызывает `split.split(...)`: сначала `revert()` (текст возвращается в исходный вид), затем новая раскладка. Обёртки-строки — новые, старые удалены. Колбэк `onSplit` вызывается заново, и вы создаёте анимацию для новых строк.',
      },
      {
        title: 'Почему анимация стартует заново',
        text: 'В заготовке `onSplit` создаёт твин, но ничего не возвращает. SplitText не знает об этом твине, поэтому не может ни откатить старый, ни перенести прогресс в новый. Новый твин начинается с нуля, а старый продолжает работать на удалённых строках.',
      },
      {
        title: 'Вернуть анимацию из onSplit',
        text: 'Если `onSplit` возвращает анимацию, SplitText запоминает её. При следующей пересборке он перед `revert()` читает её `totalTime()`, откатывает (`revert()`) и ставит новую анимацию на то же время (`totalTime(...)`). Изменение — одно слово `return`.',
        code: 'return gsap.from(self.lines, { yPercent: 100, autoAlpha: 0, duration: 1, stagger: 0.1 });',
      },
    ],
    mistakes: [
      'Хранить твин во внешней переменной и вручную убивать его при ресайзе: так легко забыть случай ресайза во время анимации. Возврат из `onSplit` делает это за вас.',
      'Использовать `autoSplit` без `onSplit` и создавать анимацию снаружи: после пересборки анимация указывает на удалённые строки, а новые остаются без анимации.',
      'Создавать новую `SplitText` в обработчике `resize`: каждый вызов добавляет слушатель, а старые экземпляры не очищены.',
    ],
  },
  hints: [
    'Колбэк `onSplit(self)` вызывается при каждой раскладке: и первой, и после ресайза.',
    'Если `onSplit` возвращает анимацию, SplitText сам переносит её прогресс в новую раскладку.',
    'В заготовке твин создан, но не возвращён из `onSplit`.',
  ],
});

export const splitTextModel = exercise({
  id: 'gsap-text-split-model',
  title: '🔧 Мини-SplitText: слова и буквы',
  level: 'S',
  env: 'react',
  starter: `
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
gsap.registerPlugin(SplitText); // нужен тесту: он сверяет вашу модель с настоящим SplitText

// splitText(text) -> { label, words }
//   words — массив { text, chars }: слово и его «буквы» (chars — массив строк);
//   label — то, что SplitText положил бы в aria-label.
// Правила, как у настоящего SplitText (type: "words,chars"):
//   1. Слова разделяются любым количеством пробельных символов (пробел, перенос строки, табуляция);
//      пробелы по краям текста не создают пустых слов.
//   2. «Буква» — то, что человек видит как один символ: смайлик 😀, «é» из двух кодовых точек,
//      семья 👨‍👩‍👧 из пяти кодовых точек — по одной «букве». Подсказка: new Intl.Segmenter().segment(слово)
//      отдаёт такие «графемы» по одной (у каждого элемента есть поле segment).
//   3. label — исходный текст без пробелов по краям (внутри остаётся как есть).
export function splitText(text) {
  return { label: '', words: [] };
}
`,
  solution: `
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
gsap.registerPlugin(SplitText);

const segmenter = new Intl.Segmenter();

export function splitText(text) {
  const words = text
    .split(/\\s+/)
    .filter(Boolean)
    .map((word) => ({
      text: word,
      chars: Array.from(segmenter.segment(word), (part) => part.segment),
    }));
  return { label: text.trim(), words };
}
`,
  tests: `
const real = (text) => {
  const el = document.createElement('p');
  el.textContent = text;
  document.body.append(el);
  const split = new SplitText(el, { type: 'words,chars' });
  const result = {
    label: el.getAttribute('aria-label'),
    words: split.words.map((word) => ({
      text: word.textContent,
      chars: split.chars.filter((ch) => word.contains(ch)).map((ch) => ch.textContent),
    })),
  };
  split.revert();
  el.remove();
  return result;
};

it('простая фраза', () => {
  expect(splitText('Hello big world')).toEqual({
    label: 'Hello big world',
    words: [
      { text: 'Hello', chars: ['H', 'e', 'l', 'l', 'o'] },
      { text: 'big', chars: ['b', 'i', 'g'] },
      { text: 'world', chars: ['w', 'o', 'r', 'l', 'd'] },
    ],
  });
});

it('несколько пробелов подряд и пробелы по краям не создают пустых слов', () => {
  const result = splitText('  один   два  ');
  expect(result.words.map((w) => w.text)).toEqual(['один', 'два']);
  expect(result.label).toBe('один   два');
});

it('перенос строки и табуляция тоже разделяют слова', () => {
  const text = 'a' + String.fromCharCode(10) + 'b' + String.fromCharCode(9) + 'c';
  expect(splitText(text).words.map((w) => w.text)).toEqual(['a', 'b', 'c']);
});

it('смайлик — одна буква', () => {
  const smile = String.fromCodePoint(0x1f600);
  expect(splitText('a' + smile + 'b').words[0].chars).toEqual(['a', smile, 'b']);
});

it('«семья» из пяти кодовых точек — одна буква', () => {
  const family = String.fromCodePoint(0x1f468, 0x200d, 0x1f469, 0x200d, 0x1f467);
  expect(splitText(family + 'x').words[0].chars).toEqual([family, 'x']);
});

it('«é» из «e» и combining-акцента — одна буква', () => {
  const e = 'e' + String.fromCodePoint(0x301);
  expect(splitText('caf' + e).words[0].chars).toEqual(['c', 'a', 'f', e]);
});

it('пустая строка — слов нет', () => {
  expect(splitText('').words).toEqual([]);
  expect(splitText('   ').words).toEqual([]);
});

it('сверка с настоящим SplitText на 200 случайных строках', () => {
  const parts = [
    'a', 'b', 'Я', 'x',
    'e' + String.fromCodePoint(0x301),
    String.fromCodePoint(0x1f600),
    String.fromCodePoint(0x1f468, 0x200d, 0x1f469, 0x200d, 0x1f467),
    ' ', ' ', '  ',
    String.fromCharCode(10), String.fromCharCode(9),
  ];
  let seed = 12345;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  for (let n = 0; n < 200; n++) {
    const length = 1 + Math.floor(rnd() * 12);
    let text = '';
    for (let i = 0; i < length; i++) text += parts[Math.floor(rnd() * parts.length)];
    if (!text.trim()) continue;
    expect(splitText(text), JSON.stringify(text)).toEqual(real(text));
  }
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Как SplitText видит текст',
        text: 'Пара «слово — его буквы». Слово — кусок между пробелами. Буква — «графема»: то, что человек считает одним символом. В JavaScript строка `"😀".length` равна 2 (две «половинки» пары UTF-16), а `[..."👨‍👩‍👧"].length` равно 5. Настоящий SplitText использует `Intl.Segmenter`, встроенный в браузер инструмент, который режет строку по границам графем.',
      },
      {
        title: 'Слова',
        text: '`text.split(/\\s+/)` режет по любому числу пробельных символов (`\\s` — пробел, перенос строки, табуляция). У строки с пробелами по краям получатся пустые куски в начале и в конце, их убирает `.filter(Boolean)`.',
        code: 'text.split(/\\s+/).filter(Boolean)',
      },
      {
        title: 'Буквы',
        text: '`segmenter.segment(слово)` возвращает набор объектов, у каждого поле `segment` — текст одной графемы. `Array.from(набор, f)` собирает массив и сразу применяет функцию `f` к каждому элементу.',
        code: 'Array.from(segmenter.segment(word), (part) => part.segment)',
      },
      {
        title: 'Подпись для скринридера',
        text: 'SplitText кладёт в `aria-label` исходный текст без пробелов по краям: `text.trim()`. Внутренние пробелы остаются как есть.',
      },
    ],
    mistakes: [
      '`text.split(" ")` — на «a  b» (два пробела) даёт пустое «слово» посередине; на переносе строки не режет вообще.',
      '`[...word]` или `word.split("")` — разрезают смайлики и составные символы на куски: «семья» превращается в пять символов, «é» — в два.',
      'Забыть `trim()` для `label`: подпись получает лишние пробелы и перенос строки.',
    ],
  },
  hints: [
    'Слова: `text.split(/\\s+/)`, потом уберите пустые.',
    'Буквы слова: `Array.from(new Intl.Segmenter().segment(слово), (s) => s.segment)`.',
    '`label` — это `text.trim()`.',
  ],
});

export const scrambleModel = exercise({
  id: 'gsap-text-scramble-model',
  title: '🔧 Мини-ScrambleText: кадр по прогрессу',
  level: 'S',
  env: 'react',
  starter: `
import gsap from 'gsap';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
gsap.registerPlugin(ScrambleTextPlugin); // нужен тесту: он сверяет вашу модель с настоящим плагином

const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

// scrambleFrame(from, to, ratio, rand, chars) -> строка, которую показывает ScrambleText.
//   from — исходный текст, to — целевой, ratio — прогресс твина после easing (число от 0 до 1),
//   rand — функция без аргументов, как Math.random (число от 0 до 1, не включая 1),
//   chars — строка допустимых «случайных» букв.
// Расчёт (как у настоящего плагина, слева направо):
//   0. ratio ограничить отрезком [0, 1]. При ratio = 0 показывается from.
//   1. revealed = округлённое вверх от половины количество раскрытых букв: floor(ratio · to.length + 0.5);
//      это первые revealed букв строки to.
//   2. Полная длина кадра: position = from.length + (1 − (1 − ratio)³) · (to.length − from.length).
//   3. Хвост из случайных букв: его длина trunc(position − revealed + 0.5), но не меньше 0.
//      Каждая буква хвоста — chars[floor(rand() · chars.length)].
//   4. Кадр = раскрытая часть + хвост.
export function scrambleFrame(from, to, ratio, rand = Math.random, chars = UPPER) {
  return from;
}
`,
  solution: `
import gsap from 'gsap';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
gsap.registerPlugin(ScrambleTextPlugin);

const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function scrambleFrame(from, to, ratio, rand = Math.random, chars = UPPER) {
  const p = Math.min(1, Math.max(0, ratio));
  if (p === 0) return from;
  const revealed = Math.floor(p * to.length + 0.5);
  const position = from.length + (1 - (1 - p) ** 3) * (to.length - from.length);
  const tailLength = Math.max(0, Math.trunc(position - revealed + 0.5));
  let tail = '';
  for (let i = 0; i < tailLength; i++) tail += chars[Math.floor(rand() * chars.length)];
  return to.slice(0, revealed) + tail;
}
`,
  tests: `
const real = (from, to, p) => {
  const el = document.createElement('p');
  el.textContent = from;
  document.body.append(el);
  gsap.to(el, { duration: 1, ease: 'none', scrambleText: { text: to, chars: '#' } }).pause().progress(p);
  const shown = el.textContent;
  el.remove();
  return shown;
};
const hashes = (from, to, p) => scrambleFrame(from, to, p, () => 0, '#');

it('пример из урока: abcd → hello world', () => {
  expect(hashes('abcd', 'hello world', 0)).toBe('abcd');
  expect(hashes('abcd', 'hello world', 0.25)).toBe('hel#####');
  expect(hashes('abcd', 'hello world', 0.5)).toBe('hello ####');
  expect(hashes('abcd', 'hello world', 0.75)).toBe('hello wo###');
  expect(hashes('abcd', 'hello world', 1)).toBe('hello world');
});

it('цель короче исходного: hello world → hi', () => {
  expect(hashes('hello world', 'hi', 0.25)).toBe('h#####');
  expect(hashes('hello world', 'hi', 0.5)).toBe('h##');
  expect(hashes('hello world', 'hi', 1)).toBe('hi');
});

it('прогресс за границами зажимается', () => {
  expect(hashes('abcd', 'hello', -3)).toBe('abcd');
  expect(hashes('abcd', 'hello', 7)).toBe('hello');
});

it('случайные буквы берутся из chars по rand', () => {
  const sequence = [0, 0.5, 0.99, 0.34];
  let k = 0;
  const rand = () => sequence[k++ % sequence.length];
  // 'cat' → 'elephant' на половине: раскрыто «elep», хвост из трёх букв
  expect(scrambleFrame('cat', 'elephant', 0.5, rand, 'XYZ')).toBe('elepXYZ');
});

it('раскрытая часть не зависит от rand, а хвост состоит только из chars', () => {
  const frame = scrambleFrame('cat', 'elephant', 0.5, Math.random, '01');
  expect(frame.slice(0, 4)).toBe('elep');
  expect(frame.slice(4)).toMatch(/^[01]{3}$/);
});

it('по умолчанию — заглавные латинские буквы', () => {
  const frame = scrambleFrame('abc', 'hello', 0.2);
  expect(frame.slice(0, 1)).toBe('h');
  expect(frame.slice(1)).toMatch(/^[A-Z]+$/);
});

it('сверка с настоящим ScrambleText на 300 случайных парах и прогрессах', () => {
  const alphabet = 'abcdefgh ';
  let seed = 7;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const word = () => {
    let s = '';
    const n = 1 + Math.floor(rnd() * 12);
    for (let i = 0; i < n; i++) s += alphabet[Math.floor(rnd() * alphabet.length)];
    return s.replace(/ +/g, ' ').trim();
  };
  for (let n = 0; n < 300; n++) {
    const from = word();
    const to = word();
    if (!from || !to) continue;
    const p = n % 7 === 0 ? 0 : n % 11 === 0 ? 1 : rnd();
    expect(hashes(from, to, p), JSON.stringify([from, to, p])).toBe(real(from, to, p));
  }
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Идея: два числа',
        text: 'Кадр состоит из двух частей: раскрытой (уже настоящие буквы цели) и хвоста (случайные буквы). Нужно знать два числа: сколько букв раскрыто и какой длины весь кадр.',
      },
      {
        title: 'Раскрытая часть',
        text: 'Раскрыто `floor(ratio · to.length + 0.5)` букв. Прибавление `0.5` перед `floor` — округление «до ближайшего». Для `to = "hello world"` (11 букв) и `ratio = 0.25`: `0.25 · 11 = 2.75`, `+ 0.5 = 3.25`, `floor = 3` — раскрыто «hel».',
        code: 'const revealed = Math.floor(p * to.length + 0.5);',
      },
      {
        title: 'Длина кадра',
        text: 'Длина меняется от `from.length` к `to.length`, но не равномерно, а по кубу: `from.length + (1 − (1 − ratio)³) · (to.length − from.length)`. В начале длина растёт быстро (за первые 25 % времени проходит `1 − 0.75³ = 58 %` пути), в конце медленно. Для «abcd» → «hello world» при `0.25`: `4 + 0.578 · 7 = 8.05`.',
        code: 'const position = from.length + (1 - (1 - p) ** 3) * (to.length - from.length);',
      },
      {
        title: 'Хвост',
        text: 'Длина хвоста — `trunc(position − revealed + 0.5)`. В примере: `8.05 − 3 + 0.5 = 5.55`, `trunc = 5` — пять решёток. Если число отрицательное (цель короче, раскрыто больше, чем длина кадра), хвоста нет: `Math.max(0, ...)`. Каждый символ хвоста берётся из `chars` по `rand`.',
        code: 'chars[Math.floor(rand() * chars.length)]',
      },
    ],
    mistakes: [
      'Использовать `Math.round` вместо `floor(x + 0.5)` для отрицательных чисел и `Math.floor` вместо `trunc` для длины хвоста: на границах получится на одну букву больше или меньше.',
      'Считать длину линейно: `from.length + ratio · (to.length − from.length)`. Тест на «abcd → hello world» покажет разницу уже на 25 %.',
      'Вызывать `Math.random` напрямую, а не переданный `rand`: функцию нельзя будет проверить тестом.',
    ],
  },
  hints: [
    'Раскрыто `Math.floor(p * to.length + 0.5)` букв — это `to.slice(0, revealed)`.',
    'Длина кадра — `from.length + (1 - (1 - p) ** 3) * (to.length - from.length)`.',
    'Хвост: `Math.trunc(position - revealed + 0.5)` букв, если число положительное; каждая буква — `chars[Math.floor(rand() * chars.length)]`.',
  ],
});

export const splitDemo = playground({
  id: 'gsap-text-split-demo',
  env: 'react',
  title: 'Настоящий SplitText: буквы, слова, строки, маска и ресайз',
  code: `
import { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
gsap.registerPlugin(SplitText);

const TEXT = 'Анимация текста: каждую букву, слово или строку можно двигать отдельно, если обернуть её в свой элемент.';

export default function App() {
  const box = useRef(null);
  const para = useRef(null);
  const info = useRef(null);
  const [kind, setKind] = useState('lines');
  const [mask, setMask] = useState(true);
  const [width, setWidth] = useState(420);
  const [runs, setRuns] = useState(0);

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      SplitText.create(para.current, {
        type: 'lines,words,chars',
        mask: mask ? kind : undefined,
        autoSplit: true,
        onSplit(self) {
          info.current.textContent =
            'букв: ' + self.chars.length + ' · слов: ' + self.words.length + ' · строк: ' + self.lines.length;
          // Первый показ без анимации; дальше возвращаем твин, чтобы при ресайзе он продолжился
          if (runs === 0) return undefined;
          return gsap.from(self[kind], {
            yPercent: mask ? 110 : 0,
            y: mask ? 0 : 20,
            autoAlpha: mask ? 1 : 0,
            duration: 0.7,
            ease: 'power3.out',
            stagger: kind === 'chars' ? 0.015 : 0.08,
          });
        },
      });
    }, box);
    return () => ctx.revert();
  }, [kind, mask, runs]);

  const field = { marginRight: 12, marginBottom: 6, display: 'inline-block' };

  return (
    <div ref={box} style={{ fontFamily: 'system-ui', padding: 12 }}>
      <label style={field}>
        Двигаем:{' '}
        <select value={kind} onChange={(e) => { setKind(e.target.value); setRuns((n) => n + 1); }}>
          <option value="chars">буквы</option>
          <option value="words">слова</option>
          <option value="lines">строки</option>
        </select>
      </label>
      <label style={field}>
        <input type="checkbox" checked={mask} onChange={(e) => { setMask(e.target.checked); setRuns((n) => n + 1); }} /> маска
      </label>
      <label style={field}>
        Ширина: {width}px{' '}
        <input type="range" min="200" max="600" value={width} onChange={(e) => setWidth(Number(e.target.value))} />
      </label>
      <button onClick={() => setRuns((n) => n + 1)} style={{ marginBottom: 6 }}>Запустить</button>
      <p ref={para} style={{ width, fontSize: 22, lineHeight: 1.4, margin: '8px 0', padding: 8, border: '1px dashed #999' }}>{TEXT}</p>
      <div ref={info} style={{ fontSize: 13, color: '#555' }} />
    </div>
  );
}
`,
});

export const scrambleDemo = playground({
  id: 'gsap-text-scramble-demo',
  env: 'react',
  title: 'ScrambleText и TextPlugin вживую',
  code: `
import { useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
import { TextPlugin } from 'gsap/TextPlugin';
gsap.registerPlugin(ScrambleTextPlugin, TextPlugin);

const PHRASES = ['Привет, мир', 'GSAP умеет текст', 'Три слова вместо тридцати'];
const SETS = { upperCase: 'заглавные', lowerCase: 'строчные', '01': 'нули и единицы', '█▓▒░': 'блоки' };

export default function App() {
  const out = useRef(null);
  const [set, setSet] = useState('upperCase');
  const [delay, setDelay] = useState(0.3);
  const [n, setN] = useState(0);

  const scramble = () => {
    const text = PHRASES[n % PHRASES.length];
    setN(n + 1);
    gsap.killTweensOf(out.current);
    gsap.to(out.current, {
      duration: 1.6,
      ease: 'none',
      scrambleText: { text, chars: set, revealDelay: delay, speed: 0.6 },
    });
  };

  const type = () => {
    const text = PHRASES[n % PHRASES.length];
    setN(n + 1);
    gsap.killTweensOf(out.current);
    out.current.textContent = '';
    gsap.to(out.current, { duration: text.length * 0.05, ease: 'none', text });
  };

  return (
    <div style={{ fontFamily: 'system-ui', padding: 12 }}>
      <div style={{ marginBottom: 8 }}>
        <label style={{ marginRight: 12 }}>
          Символы:{' '}
          <select value={set} onChange={(e) => setSet(e.target.value)}>
            {Object.entries(SETS).map(([value, name]) => (
              <option key={value} value={value}>{name}</option>
            ))}
          </select>
        </label>
        <label>
          Пауза перед раскрытием: {delay.toFixed(1)} с{' '}
          <input type="range" min="0" max="1" step="0.1" value={delay} onChange={(e) => setDelay(Number(e.target.value))} />
        </label>
      </div>
      <button onClick={scramble} style={{ marginRight: 8 }}>ScrambleText</button>
      <button onClick={type}>TextPlugin: печатная машинка</button>
      <p ref={out} style={{ fontSize: 28, fontFamily: 'ui-monospace, monospace', minHeight: 40, margin: '12px 0' }}>Нажмите кнопку</p>
    </div>
  );
}
`,
});
