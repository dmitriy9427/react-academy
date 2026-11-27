import { exercise, playground, quiz } from '../../src/data/types';

// Подставной «трек»: то, что отдал бы getByteFrequencyData при fftSize 2048 и частоте дискретизации 48000.
const FAKE = `
const RATE = 48000;
const spectrum = new Uint8Array(1024);
function fakeSpectrum(time) {
  const kick = Math.exp(-(time % 0.5) * 12);           // удар каждые полсекунды
  const note = [220, 330, 440, 660, 880, 660, 440, 330][Math.floor(time * 4) % 8];
  const hat = Math.exp(-((time + 0.25) % 0.5) * 25);   // «тарелка» между ударами
  for (let i = 0; i < spectrum.length; i++) {
    const hz = (i * RATE) / 2048;
    let v = 60 * Math.exp(-hz / 4000) + 12 * Math.sin(i * 12.9 + time * 30);
    v += 220 * kick * Math.exp(-(((hz - 70) / 60) ** 2));
    for (const k of [1, 2, 3]) v += (150 / k) * Math.exp(-(((hz - note * k) / 30) ** 2));
    if (hz > 6000) v += 110 * hat * Math.exp(-(((hz - 9000) / 3000) ** 2));
    spectrum[i] = Math.max(0, Math.min(255, v));
  }
  return spectrum;
}
`;

const BANDS = `
function octaveBands(data, sampleRate, startHz = 31.25, count = 10) {
  const binWidth = sampleRate / (data.length * 2);
  const bands = [];
  for (let k = 0; k < count; k++) {
    const low = startHz * 2 ** k;
    const high = low * 2;
    let sum = 0;
    let n = 0;
    for (let i = Math.ceil(low / binWidth); i < data.length && i * binWidth < high; i++) {
      sum += data[i];
      n++;
    }
    bands.push(n ? sum / n / 255 : 0);
  }
  return bands;
}
`;

const BARS = `
function createBars(count, { attack = 0.02, release = 0.25, hold = 0.5, fall = 0.8 } = {}) {
  const bars = Array.from({ length: count }, () => ({ value: 0, peak: 0, wait: 0 }));
  return {
    bars,
    update(targets, dt) {
      bars.forEach((bar, i) => {
        const target = targets[i] ?? 0;
        const tau = target > bar.value ? attack : release;
        bar.value += (target - bar.value) * (1 - Math.exp(-dt / tau));
        if (bar.value >= bar.peak) {
          bar.peak = bar.value;
          bar.wait = hold;
        } else if (bar.wait > 0) {
          bar.wait -= dt;
        } else {
          bar.peak = Math.max(bar.value, bar.peak - fall * dt);
        }
      });
    },
  };
}
`;

// ---------- Песочницы ----------

export const spectrumDemo = playground({
  id: 'cv-audio-spectrum',
  title: 'Спектр: все полосы подряд против октав',
  env: 'game',
  code: `
// Звука здесь нет: числа подставные, но того же вида, что даёт анализатор.
// L — 64 равных куска спектра ↔ 10 октав. Пробел — пауза.
${FAKE}
${BANDS}
let octaves = false;
let paused = false;
let time = 0;
addEventListener('keydown', (e) => {
  if (e.code === 'KeyL') octaves = !octaves;
  if (e.code === 'Space') paused = !paused;
});

runGame({
  update(dt) { if (!paused) time += dt; },
  draw() {
    const data = fakeSpectrum(time);
    let values;
    if (octaves) {
      values = octaveBands(data, RATE);
    } else {
      values = [];
      for (let b = 0; b < 64; b++) {
        let sum = 0;
        for (let i = b * 16; i < b * 16 + 16; i++) sum += data[i];
        values.push(sum / 16 / 255);
      }
    }
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    const w = width / values.length;
    ctx.fillStyle = '#38bdf8';
    values.forEach((v, i) => ctx.fillRect(i * w + 1, 235 - v * 195, w - 2, v * 195));
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '12px monospace';
    ctx.fillText(octaves ? '10 октав (L)' : '64 равных куска по 375 Гц (L)', 8, 16);
    if (octaves) ['31', '62', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'].forEach((t, i) => ctx.fillText(t, i * w + 12, 252));
    else { ctx.fillText('0 Гц', 4, 252); ctx.fillText('12 кГц', 220, 252); ctx.fillText('24 кГц', 428, 252); }
  },
});
`,
});

export const liveDemo = playground({
  id: 'cv-audio-live',
  env: 'react',
  title: 'Настоящий анализатор: генератор тона → спектр и волна',
  code: `
import { useEffect, useRef, useState } from 'react';

// Нажми «Звук» (браузер разрешает звук только после действия пользователя).
// Генератор тона подключён к анализатору, анализатор — к динамикам. Убавь громкость в системе, если громко.
export default function App() {
  const canvasRef = useRef(null);
  const audio = useRef(null);
  const [on, setOn] = useState(false);
  const [freq, setFreq] = useState(440);
  const [type, setType] = useState('sine');
  const [smooth, setSmooth] = useState(0.8);
  const [peak, setPeak] = useState('');

  function start() {
    const context = new AudioContext();
    const osc = context.createOscillator();
    const gain = context.createGain();
    const analyser = context.createAnalyser();
    gain.gain.value = 0.05;
    analyser.fftSize = 2048;
    osc.connect(gain).connect(analyser).connect(context.destination);
    osc.start();
    context.resume();
    audio.current = { context, osc, analyser };
    setOn(true);
  }
  function stop() {
    audio.current?.context.close();
    audio.current = null;
    setOn(false);
  }
  useEffect(() => () => audio.current?.context.close(), []);

  useEffect(() => {
    if (!on) return;
    const { osc, analyser } = audio.current;
    osc.type = type;
    osc.frequency.value = freq;
    analyser.smoothingTimeConstant = smooth;
  }, [on, type, freq, smooth]);

  useEffect(() => {
    if (!on) return;
    const { context, analyser } = audio.current;
    const g = canvasRef.current.getContext('2d');
    const bins = new Uint8Array(analyser.frequencyBinCount);
    const wave = new Float32Array(analyser.fftSize);
    let id = 0;
    let frame = 0;
    const draw = () => {
      analyser.getByteFrequencyData(bins);
      analyser.getFloatTimeDomainData(wave);
      g.fillStyle = '#10131a';
      g.fillRect(0, 0, 480, 240);
      g.fillStyle = '#38bdf8';
      let best = 0;
      for (let i = 0; i < 240; i++) {           // первые 240 полос: от 0 до ~5,6 кГц
        g.fillRect(i * 2, 140 - bins[i] / 2, 2, bins[i] / 2);
      }
      for (let i = 1; i < bins.length; i++) if (bins[i] > bins[best]) best = i;
      g.strokeStyle = '#f97316';
      g.beginPath();
      for (let i = 0; i < 480; i++) g.lineTo(i, 190 - wave[i * 2] * 600); // волна крупно
      g.stroke();
      if (frame++ % 15 === 0) {
        setPeak('самая высокая полоса ' + best + ' ≈ ' + Math.round(best * context.sampleRate / analyser.fftSize) + ' Гц');
      }
      id = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(id);
  }, [on]);

  return (
    <div style={{ fontFamily: 'system-ui', padding: 12 }}>
      <button onClick={on ? stop : start}>{on ? 'Стоп' : 'Звук'}</button>{' '}
      <select value={type} onChange={(e) => setType(e.target.value)}>
        <option value="sine">синус</option>
        <option value="square">меандр</option>
        <option value="sawtooth">пила</option>
        <option value="triangle">треугольник</option>
      </select>
      <div>
        <label>частота {freq} Гц <input type="range" min="50" max="2000" value={freq} onChange={(e) => setFreq(Number(e.target.value))} /></label>
      </div>
      <div>
        <label>сглаживание {smooth} <input type="range" min="0" max="0.95" step="0.05" value={smooth} onChange={(e) => setSmooth(Number(e.target.value))} /></label>
      </div>
      <canvas ref={canvasRef} width="480" height="240" style={{ maxWidth: '100%', background: '#10131a' }} />
      <p>{on ? peak : 'звук выключен'}</p>
    </div>
  );
}
`,
});

// ---------- Квизы ----------

export const binQuiz = quiz({
  id: 'cv-audio-bin-quiz',
  level: 'J',
  question: 'fftSize = 1024, частота дискретизации 48000. Какая ширина одной полосы и сколько полос отдаст getByteFrequencyData?',
  options: [
    { text: '46,875 Гц; 512 полос', correct: true, explain: '48000 / 1024 = 46,875; полос вдвое меньше размера окна — 512, они покрывают 0 … 24 кГц.' },
    { text: '46,875 Гц; 1024 полосы', explain: 'Полос — `frequencyBinCount`, это половина fftSize.' },
    { text: '93,75 Гц; 512 полос', explain: 'Ширина — частота дискретизации, делённая на fftSize, а не на число полос.' },
    { text: '24 Гц; 1024 полосы', explain: 'Обе величины перепутаны.' },
  ],
});

export const saturateQuiz = quiz({
  id: 'cv-audio-saturate-quiz',
  level: 'M',
  question: 'На громком треке половина столбиков упирается в максимум и не шевелится. Что происходит и что менять?',
  code: `analyser.getByteFrequencyData(data); // много значений 255`,
  options: [
    { text: 'Всё громче −30 дБ обрезается до 255: подними analyser.maxDecibels, например до −10', correct: true, explain: 'Байты — это отрезок от minDecibels до maxDecibels, растянутый на 0…255. По умолчанию −100 … −30.' },
    { text: 'Или читать getFloatFrequencyData и самому переводить децибелы в высоту', correct: true, explain: 'Дробные децибелы не обрезаются.' },
    { text: 'Увеличить smoothingTimeConstant', explain: 'Сглаживание замедляет изменения, но не раздвигает отрезок.' },
    { text: 'Использовать Uint16Array', explain: 'Метод принимает только массив байтов; диапазон задают децибелы.' },
  ],
});

export const reactAudioQuiz = quiz({
  id: 'cv-audio-react-quiz',
  level: 'S',
  question: 'Компонент плеера в эффекте подключает анализатор к тегу audio. В режиме разработки React с StrictMode появляется InvalidStateError. Почему?',
  code: `useEffect(() => {
  const context = new AudioContext();
  const source = context.createMediaElementSource(audioRef.current);
  source.connect(context.destination);
  return () => context.close();
}, []);`,
  options: [
    { text: 'StrictMode запускает эффект дважды, а источник для одного элемента можно создать только один раз — даже в другом контексте', correct: true, explain: 'Контекст и источник создают один раз (вне эффекта или с запоминанием по элементу), а не пересоздают.' },
    { text: 'AudioContext нельзя создавать внутри эффекта', explain: 'Можно, хотя до действия пользователя он может быть приостановлен.' },
    { text: 'close() запрещён, пока играет звук', explain: 'close() разрешён в любой момент.' },
    { text: 'Не хватает вызова source.start()', explain: 'У источника из тега audio нет start: играет сам тег.' },
  ],
});

// ---------- Задачи ----------

export const binFrequencyTask = exercise({
  id: 'cv-audio-bin-frequency',
  title: 'Номер полосы ↔ частота',
  level: 'J',
  env: 'game',
  starter: `
// binFrequency(index, sampleRate, fftSize) → частота в герцах, на которой стоит полоса с этим номером.
//
// frequencyBin(hz, sampleRate, fftSize) → номер БЛИЖАЙШЕЙ полосы для частоты hz.
//   Полос fftSize / 2, номера 0 … fftSize / 2 − 1. Всё, что за краями, прижимается к краю.
function binFrequency(index, sampleRate, fftSize) {
  return 0;
}

function frequencyBin(hz, sampleRate, fftSize) {
  return 0;
}
`,
  solution: `
function binFrequency(index, sampleRate, fftSize) {
  return (index * sampleRate) / fftSize;
}

function frequencyBin(hz, sampleRate, fftSize) {
  const index = Math.round((hz * fftSize) / sampleRate);
  return Math.min(fftSize / 2 - 1, Math.max(0, index));
}
`,
  demo: `
${FAKE}
let hz = 440;
addEventListener('mousemove', (e) => { hz = Math.round((e.x / width) * 2000); });
let time = 0;
runGame({
  update(dt) { time += dt; },
  draw() {
    const data = fakeSpectrum(time);
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    const chosen = frequencyBin(hz, RATE, 2048);
    for (let i = 0; i < 96; i++) {
      ctx.fillStyle = i === chosen ? '#f97316' : '#38bdf8';
      ctx.fillRect(i * 5, 240 - data[i] * 0.7, 4, data[i] * 0.7 + 2);
    }
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px monospace';
    ctx.fillText(hz + ' Гц → полоса ' + chosen + ' (стоит на ' + binFrequency(chosen, RATE, 2048).toFixed(1) + ' Гц). Веди мышью', 8, 18);
  },
});
`,
  tests: `
it('частота полосы: i · sampleRate / fftSize', () => {
  expect(binFrequency(0, 48000, 2048)).toBe(0);
  expect(binFrequency(1, 48000, 2048)).toBe(23.4375);
  expect(binFrequency(20, 48000, 2048)).toBe(468.75);
  expect(binFrequency(100, 44100, 1024)).toBeCloseTo(4306.640625, 6);
});
it('ближайшая полоса: 440 Гц → 19', () => {
  expect(frequencyBin(440, 48000, 2048)).toBe(19);
});
it('округление в обе стороны', () => {
  expect(frequencyBin(100, 48000, 1024)).toBe(2);
  expect(frequencyBin(60, 48000, 1024)).toBe(1);
});
it('точные частоты возвращают свой номер', () => {
  for (const i of [0, 1, 7, 255, 511]) expect(frequencyBin(binFrequency(i, 44100, 1024), 44100, 1024)).toBe(i);
});
it('края прижимаются', () => {
  expect(frequencyBin(-50, 48000, 2048)).toBe(0);
  expect(frequencyBin(24000, 48000, 2048)).toBe(1023);
  expect(frequencyBin(99999, 48000, 64)).toBe(31);
});
`,
  walkthrough: {
    steps: [
      { title: 'Ширина полосы', text: 'Шаг между соседними полосами — `sampleRate / fftSize`. При 48000 и 2048 это 23,4375 Гц.', code: `return (index * sampleRate) / fftSize;` },
      { title: 'Обратная формула', text: 'Частоту делим на ширину полосы и округляем к ближайшему целому: 440 / 23,4375 = 18,77 → 19.', code: `const index = Math.round((hz * fftSize) / sampleRate);` },
      { title: 'Края', text: 'Последняя полоса имеет номер `fftSize / 2 − 1`: нумерация с нуля.', code: `return Math.min(fftSize / 2 - 1, Math.max(0, index));` },
    ],
    mistakes: [
      'Делить на `fftSize / 2` вместо `fftSize`: все частоты выйдут вдвое больше.',
      '`Math.floor` вместо `Math.round`: 440 Гц попадут в полосу 18.',
      'Разрешить номер `fftSize / 2`: в массиве такого элемента нет, получится `undefined`.',
    ],
  },
  hints: ['Ширина полосы — `sampleRate / fftSize`.', 'Обратное преобразование: деление на ширину, `Math.round`, зажим.'],
});

export const bandsTask = exercise({
  id: 'cv-audio-octaves',
  title: 'Октавные полосы',
  level: 'M',
  env: 'game',
  starter: `
// octaveBands(data, sampleRate, startHz = 31.25, count = 10) → массив из count чисел от 0 до 1.
//   data — результат getByteFrequencyData: байты 0…255, длина = fftSize / 2.
//   Ширина одной полосы данных: sampleRate / fftSize.
//   Октава k (k с нуля) — частоты от startHz · 2^k ВКЛЮЧИТЕЛЬНО до вдвое большей, НЕ включая её.
//   Значение октавы — среднее байтов полос, чья частота (i · ширина) попала в октаву, делённое на 255.
//   В октаву не попала ни одна полоса (она выше или уже данных) — 0.
function octaveBands(data, sampleRate, startHz = 31.25, count = 10) {
  return [];
}
`,
  solution: BANDS,
  demo: `
${FAKE}
let time = 0;
runGame({
  update(dt) { time += dt; },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    const bands = octaveBands(fakeSpectrum(time), RATE);
    bands.forEach((v, i) => {
      ctx.fillStyle = 'hsl(' + (i * 28 + 190) + ', 80%, 60%)';
      ctx.fillRect(i * 48 + 4, 240 - v * 200, 40, v * 200 + 2);
    });
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px monospace';
    ctx.fillText('октавы от 31 Гц', 8, 18);
  },
});
`,
  tests: `
// fftSize 16 → 8 значений; при sampleRate 1600 ширина полосы 100 Гц: частоты 0, 100 … 700
const tData = [255, 51, 102, 204, 0, 255, 0, 255];
const tR = (list) => list.map((v) => +v.toFixed(4));

it('границы: нижняя входит, верхняя нет', () => {
  // октавы 100–200, 200–400, 400–800
  expect(tR(octaveBands(tData, 1600, 100, 3))).toEqual([0.2, 0.6, 0.5]);
});
it('в октаву вдвое выше — вдвое больше полос', () => {
  const seen = new Uint8Array(512).fill(0);
  seen[8] = 255; // 750 Гц при sampleRate 96000 и fftSize 1024
  const bands = octaveBands(seen, 96000, 750, 3);
  expect(tR(bands)).toEqual([0.125, 0, 0]);
});
it('результат делится на 255 и усредняется', () => {
  expect(octaveBands(new Uint8Array(1024).fill(255), 48000).every((v) => v === 1)).toBe(true);
});
it('по умолчанию 10 октав от 31,25 Гц', () => {
  const d = new Uint8Array(1024);
  d[2] = 255; // 46,875 Гц — единственная полоса первой октавы (31,25…62,5)
  const bands = octaveBands(d, 48000);
  expect(bands.length).toBe(10);
  expect(bands[0]).toBe(1);
  expect(bands.slice(1).every((v) => v === 0)).toBe(true);
});
it('пустая октава (уже ширины полосы) — 0, а не NaN', () => {
  // ширина 100 Гц, октава 10–20 Гц пуста
  expect(octaveBands(tData, 1600, 10, 1)).toEqual([0]);
});
it('октавы выше данных — 0', () => {
  expect(tR(octaveBands(tData, 1600, 400, 3))).toEqual([0.5, 0, 0]);
});
it('дробная граница берёт только полосы внутри', () => {
  // 150–300: только 200 Гц
  expect(tR(octaveBands(tData, 1600, 150, 1))).toEqual([0.4]);
});
it('данные не меняются; обычный массив тоже подходит', () => {
  const copy = tData.slice();
  octaveBands(copy, 1600, 100, 3);
  expect(copy).toEqual(tData);
});
`,
  walkthrough: {
    steps: [
      { title: 'Ширина полосы', text: 'Длина данных — половина `fftSize`, поэтому ширина равна `sampleRate / (data.length * 2)`.', code: `const binWidth = sampleRate / (data.length * 2);` },
      { title: 'Границы октавы', text: 'Каждая следующая начинается там, где кончилась прошлая, и вдвое шире: 31–62, 62–125, 125–250…', code: `const low = startHz * 2 ** k;
const high = low * 2;` },
      { title: 'Только свои полосы', text: 'Первая полоса не ниже границы — `ceil(low / ширина)`. Идём, пока частота меньше верхней и номер внутри массива.', code: `for (let i = Math.ceil(low / binWidth); i < data.length && i * binWidth < high; i++) {` },
      { title: 'Среднее и пустота', text: 'Берут среднее, а не сумму: иначе верхние октавы с сотнями полос всегда выше нижних. Пустую октаву проверяем явно — `0 / 0` даёт `NaN`.', code: `bands.push(n ? sum / n / 255 : 0);` },
    ],
    mistakes: [
      'Сумма вместо среднего: высокие октавы получают преимущество только из-за числа полос.',
      'Включать верхнюю границу: полоса на стыке считается дважды.',
      'Не проверить конец массива: `data[i]` за краем — `undefined`, сумма станет `NaN`.',
      'Цикл по всем полосам для каждой октавы — работает, но в 10 раз больше лишней работы в каждом кадре.',
    ],
  },
  hints: ['Сначала посчитай ширину полосы через `data.length`.', 'Цикл начинай с `Math.ceil(low / ширина)`.'],
});

export const beatTask = exercise({
  id: 'cv-audio-beat',
  title: 'Детектор ударов',
  level: 'M',
  env: 'game',
  starter: `
// createBeatDetector({ history = 43, threshold = 1.4, minLevel = 0.1, cooldown = 0.25 } = {}) → объект
//   update(level, time) → true, если в этот кадр случился удар.
//     level — энергия басов от 0 до 1, time — время в секундах.
//   Удар, когда выполнено всё сразу:
//     • в памяти уже есть хотя бы одно прошлое значение;
//     • level > средней по памяти · threshold  (текущее значение в среднее ещё не входит);
//     • level >= minLevel;
//     • с прошлого удара прошло не меньше cooldown секунд.
//   После проверки (с ударом или без) level кладётся в память; в ней не больше history последних значений.
function createBeatDetector({ history = 43, threshold = 1.4, minLevel = 0.1, cooldown = 0.25 } = {}) {
  return {
    update(level, time) {
      return level > threshold;
    },
  };
}
`,
  solution: `
function createBeatDetector({ history = 43, threshold = 1.4, minLevel = 0.1, cooldown = 0.25 } = {}) {
  const past = [];
  let last = -Infinity;
  return {
    update(level, time) {
      let beat = false;
      if (past.length > 0) {
        const average = past.reduce((sum, v) => sum + v, 0) / past.length;
        beat = level > average * threshold && level >= minLevel && time - last >= cooldown;
      }
      if (beat) last = time;
      past.push(level);
      if (past.length > history) past.shift();
      return beat;
    },
  };
}
`,
  demo: `
${FAKE}
${BANDS}
const detector = createBeatDetector();
let time = 0;
let flash = 0;
const levels = [];
runGame({
  update(dt) {
    time += dt;
    const bass = octaveBands(fakeSpectrum(time), RATE)[1];
    levels.push(bass);
    if (levels.length > 160) levels.shift();
    if (detector.update(bass, time)) flash = 1;
    flash *= Math.exp(-8 * dt);
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(240, 90, 30 + flash * 45, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.beginPath();
    levels.forEach((v, i) => ctx.lineTo(i * 3, 260 - v * 90));
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px monospace';
    ctx.fillText('линия — энергия басов, круг — удары', 8, 18);
  },
});
`,
  tests: `
const tFeed = (d, levels, step = 1) => levels.map((v, i) => d.update(v, i * step));

it('первое значение не удар — сравнивать не с чем', () => {
  expect(createBeatDetector().update(1, 0)).toBe(false);
});
it('всплеск над средним — удар', () => {
  expect(tFeed(createBeatDetector(), [0.2, 0.2, 0.5, 0.2])).toEqual([false, false, true, false]);
});
it('ровно порог — ещё не удар', () => {
  expect(tFeed(createBeatDetector({ threshold: 1.5 }), [0.25, 0.25, 0.375])[2]).toBe(false);
});
it('сам удар тоже попадает в память', () => {
  const d = createBeatDetector({ history: 1, cooldown: 0 });
  expect(tFeed(d, [0.2, 0.5, 0.6])).toEqual([false, true, false]);
});
it('ровный громкий звук ударов не даёт', () => {
  expect(tFeed(createBeatDetector(), Array(20).fill(0.9)).includes(true)).toBe(false);
});
it('текущее значение не входит в среднее', () => {
  // среднее по [0.2] = 0.2; вместе с текущим было бы 0.35, и 0.5 не прошло бы порог 2
  expect(tFeed(createBeatDetector({ threshold: 2 }), [0.2, 0.5])).toEqual([false, true]);
});
it('тихий всплеск ниже minLevel не считается, ровно minLevel — считается', () => {
  expect(tFeed(createBeatDetector({ minLevel: 0.1 }), [0.01, 0.09])[1]).toBe(false);
  expect(tFeed(createBeatDetector({ minLevel: 0.1 }), [0.01, 0.1])[1]).toBe(true);
});
it('пауза после удара', () => {
  const d = createBeatDetector({ cooldown: 0.5 });
  d.update(0.1, 0);
  expect(d.update(0.5, 1)).toBe(true);
  expect(d.update(1, 1.25)).toBe(false);
  expect(d.update(1, 1.5)).toBe(true);
});
it('пауза отсчитывается от удара, а не от прошлой проверки', () => {
  const d = createBeatDetector({ cooldown: 0.5, threshold: 1.05, history: 1 });
  d.update(0.1, 0);
  const got = [d.update(0.2, 0.25), d.update(0.3, 0.5), d.update(0.4, 0.75)];
  expect(got).toEqual([true, false, true]);
});
it('помнит только history последних значений', () => {
  // после трёх тихих громкое прошлое забыто
  const d = createBeatDetector({ history: 3, cooldown: 0 });
  expect(tFeed(d, [1, 1, 0.2, 0.2, 0.2, 0.5])[5]).toBe(true);
});
it('значение без удара тоже попадает в память', () => {
  const d = createBeatDetector({ history: 2, cooldown: 0 });
  expect(tFeed(d, [0.5, 0.5, 0.1, 0.1, 0.2])[4]).toBe(true);
});
it('два детектора независимы; настройки по умолчанию: порог 1.4, пауза 0.25', () => {
  const a = createBeatDetector(), b = createBeatDetector();
  a.update(0.2, 0);
  expect(b.update(0.9, 0)).toBe(false);
  expect(a.update(0.27, 1)).toBe(false);
  const c = createBeatDetector();
  c.update(0.2, 0);
  expect(c.update(0.29, 1)).toBe(true);
  expect(c.update(0.9, 1.2)).toBe(false);
  expect(c.update(0.9, 1.25)).toBe(true);
});
it('память по умолчанию — 43 значения', () => {
  const d = createBeatDetector({ cooldown: 0 });
  d.update(1, 0);
  for (let i = 1; i <= 42; i++) d.update(0.1, i);
  // среднее по 43: (1 + 42 · 0.1) / 43 ≈ 0.121, порог ≈ 0.169
  expect(d.update(0.15, 43)).toBe(false);
  // теперь единица вытеснена
  expect(d.update(0.16, 44)).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Память и прошлый удар', text: '`-Infinity` вместо времени прошлого удара: первое сравнение паузы всегда пройдёт.', code: `const past = [];
let last = -Infinity;` },
      { title: 'Сравнение с недавним средним', text: 'Абсолютный порог не годится: тихая и громкая записи различаются в разы. Удар — это всплеск **относительно того, что было только что**.', code: `const average = past.reduce((sum, v) => sum + v, 0) / past.length;` },
      { title: 'Три фильтра', text: 'Порог отсекает ровный звук, `minLevel` — шорохи в тишине (там любое значение «в разы выше среднего»), пауза — повторные срабатывания на хвосте одного удара.', code: `beat = level > average * threshold && level >= minLevel && time - last >= cooldown;` },
      { title: 'Память после проверки', text: 'Текущее значение добавляется в конце — иначе всплеск поднял бы среднее, с которым его сравнивают.', code: `past.push(level);
if (past.length > history) past.shift();` },
    ],
    mistakes: [
      'Добавить значение в память до сравнения: порог поднимается самим ударом.',
      'Обновлять `last` на каждом кадре: пауза никогда не закончится, пока идут вызовы.',
      'Не ограничить память: среднее по всей песне перестаёт реагировать на тихие куплеты, а массив растёт.',
      'Первый вызов без проверки длины: среднее пустого массива — `NaN`.',
    ],
  },
  hints: ['Храни массив прошлых уровней и время последнего удара.', 'Сначала сравни со средним, потом добавь текущее значение.'],
});

export const meterBug = exercise({
  id: 'cv-audio-meter-bug',
  title: 'Индикатор громкости, который не знает тишины',
  level: 'M',
  kind: 'bug',
  env: 'game',
  starter: `
// createMeter(analyser) → функция level(): громкость сейчас от 0 до 1 —
// среднеквадратичное значение (RMS) отсчётов волны, где отсчёт лежит от −1 до 1.
// analyser.getByteTimeDomainData(array) записывает волну байтами: 128 — ноль, 0 и 255 — края.
// Всего свежих отсчётов analyser.fftSize.
//
// Жалобы: в тишине индикатор показывает половину шкалы; щелчки во второй половине окна он
// не замечает; а профайлер ругается на выделение памяти в каждом кадре. Исправь всё.
function createMeter(analyser) {
  return function level() {
    const data = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (const byte of data) {
      const sample = byte / 255;
      sum += sample * sample;
    }
    return Math.sqrt(sum / data.length);
  };
}
`,
  solution: `
function createMeter(analyser) {
  const data = new Uint8Array(analyser.fftSize);
  return function level() {
    analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (const byte of data) {
      const sample = (byte - 128) / 128;
      sum += sample * sample;
    }
    return Math.sqrt(sum / data.length);
  };
}
`,
  demo: `
const analyser = {
  fftSize: 1024,
  frequencyBinCount: 512,
  volume: 0,
  getByteTimeDomainData(array) {
    for (let i = 0; i < array.length; i++) array[i] = 128 + Math.round(Math.sin(i * 0.15) * this.volume * 127);
  },
};
const level = createMeter(analyser);
let time = 0;
let value = 0;
runGame({
  update(dt) {
    time += dt;
    analyser.volume = (time % 4) < 2 ? 0 : (time % 4 - 2) / 2;
    value = level();
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#334155';
    ctx.fillRect(40, 100, 400, 40);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(40, 100, 400 * value, 40);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px monospace';
    ctx.fillText('сигнал ' + analyser.volume.toFixed(2) + '   индикатор ' + value.toFixed(2), 40, 80);
  },
});
`,
  tests: `
const tFake = (samples) => {
  const fake = {
    fftSize: samples.length,
    frequencyBinCount: samples.length / 2,
    seen: new Set(),
    getByteTimeDomainData(array) {
      this.seen.add(array);
      for (let i = 0; i < Math.min(array.length, samples.length); i++) array[i] = samples[i];
    },
  };
  return fake;
};

it('тишина — ноль', () => {
  expect(createMeter(tFake(Array(64).fill(128)))()).toBe(0);
});
it('полный размах — около единицы', () => {
  const v = createMeter(tFake(Array.from({ length: 64 }, (_, i) => (i % 2 ? 255 : 0))))();
  expect(v).toBeCloseTo(0.996, 2);
});
it('половина размаха — 0,5', () => {
  expect(createMeter(tFake(Array.from({ length: 64 }, (_, i) => (i % 2 ? 192 : 64))))()).toBeCloseTo(0.5, 6);
});
it('это среднеквадратичное, а не среднее модулей', () => {
  // четверть отсчётов с размахом 1, остальные тишина: sqrt(1/4) = 0,5
  expect(createMeter(tFake(Array.from({ length: 64 }, (_, i) => (i % 4 ? 128 : 0))))()).toBeCloseTo(0.5, 6);
});
it('щелчок во второй половине окна виден', () => {
  const samples = Array(64).fill(128);
  samples[60] = 0;
  expect(createMeter(tFake(samples))()).toBeCloseTo(0.125, 6);
});
it('массив создаётся один раз и длиной fftSize', () => {
  const fake = tFake(Array(64).fill(128));
  const level = createMeter(fake);
  level();
  level();
  level();
  expect(fake.seen.size).toBe(1);
  expect([...fake.seen][0].length).toBe(64);
});
it('каждый вызов читает свежие данные', () => {
  const samples = Array(64).fill(128);
  const level = createMeter(tFake(samples));
  expect(level()).toBe(0);
  samples.fill(0);
  expect(level()).toBe(1);
});
`,
  walkthrough: {
    steps: [
      { title: 'Где ноль', text: 'Байты волны не знают знака: тишина — это 128. Деление на 255 превращает тишину в 0,502.', code: `const sample = (byte - 128) / 128;` },
      { title: 'Длина массива', text: '`frequencyBinCount` — число полос спектра, половина окна. Волне нужен массив длиной `fftSize`, иначе вторая половина отсчётов отбрасывается.', code: `const data = new Uint8Array(analyser.fftSize);` },
      { title: 'Память один раз', text: 'Массив переносим из `level` в `createMeter`: метод анализатора перезаписывает его при каждом вызове.' },
    ],
    mistakes: [
      'Вычесть из результата 0,5: в тишине станет почти ноль, но шкала останется неверной.',
      'Взять среднее самих отсчётов без квадрата: положительные и отрицательные половины волны взаимно уничтожатся.',
      'Использовать здесь `getByteFrequencyData`: это другой смысл чисел — громкости по частотам в децибелах.',
    ],
  },
  hints: ['Что отдаёт метод в полной тишине?', 'Посмотри, какой длины массив и сколько отсчётов у анализатора.'],
});

export const barsTask = exercise({
  id: 'cv-audio-bars',
  title: '🔧 Столбики эквалайзера: атака, спад и пики',
  level: 'S',
  env: 'game',
  starter: `
// createBars(count, { attack = 0.02, release = 0.25, hold = 0.5, fall = 0.8 } = {}) → объект
//   bars — массив из count объектов { value, peak, wait }, сначала все нули.
//   update(targets, dt) — прошло dt секунд, targets — новые уровни (0…1); нет значения для столбика — 0.
//     Для каждого столбика:
//     1) value приближается к цели: value += (цель − value) · (1 − exp(−dt / tau)),
//        где tau = attack, если цель выше value, иначе release;
//     2) метка пика:
//        value >= peak      → peak = value, wait = hold;
//        иначе, если wait > 0 → wait −= dt (peak стоит);
//        иначе              → peak падает на fall · dt, но не ниже value.
function createBars(count, { attack = 0.02, release = 0.25, hold = 0.5, fall = 0.8 } = {}) {
  return {
    bars: [],
    update(targets, dt) {},
  };
}
`,
  solution: BARS,
  demo: `
${FAKE}
${BANDS}
const meter = createBars(10);
let time = 0;
runGame({
  update(dt) {
    time += dt;
    meter.update(octaveBands(fakeSpectrum(time), RATE), dt);
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    meter.bars.forEach((bar, i) => {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(i * 48 + 4, 250 - bar.value * 220, 40, bar.value * 220);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(i * 48 + 4, 248 - bar.peak * 220, 40, 3);
    });
  },
});
`,
  tests: `
const tK = (dt, tau) => 1 - Math.exp(-dt / tau);

it('сначала нули, столбики — разные объекты', () => {
  const m = createBars(3);
  expect(m.bars).toEqual([{ value: 0, peak: 0, wait: 0 }, { value: 0, peak: 0, wait: 0 }, { value: 0, peak: 0, wait: 0 }]);
  expect(m.bars[0]).not.toBe(m.bars[1]);
});
it('вверх — по времени атаки', () => {
  const m = createBars(1, { attack: 0.1, release: 1 });
  m.update([1], 0.05);
  expect(m.bars[0].value).toBeCloseTo(tK(0.05, 0.1), 9);
});
it('вниз — по времени спада', () => {
  const m = createBars(1, { attack: 0.001, release: 0.5 });
  m.update([1], 1);
  m.update([0], 0.25);
  expect(m.bars[0].value).toBeCloseTo(1 - tK(0.25, 0.5), 9);
});
it('два шага по 0,05 дают то же, что один по 0,1', () => {
  const a = createBars(1), b = createBars(1);
  a.update([0.8], 0.05);
  a.update([0.8], 0.05);
  b.update([0.8], 0.1);
  expect(a.bars[0].value).toBeCloseTo(b.bars[0].value, 9);
});
it('значения по умолчанию: атака 0.02, спад 0.25', () => {
  const m = createBars(1);
  m.update([1], 0.02);
  const up = tK(0.02, 0.02);
  expect(m.bars[0].value).toBeCloseTo(up, 9);
  m.update([0], 0.25);
  expect(m.bars[0].value).toBeCloseTo(up * Math.exp(-1), 9);
});
it('пик поднимается вместе со столбиком и ждёт', () => {
  const m = createBars(1, { attack: 0.001, release: 0.001, hold: 0.5, fall: 1 });
  m.update([0.8], 0.1);
  const top = m.bars[0].peak;
  expect(top).toBeCloseTo(0.8, 6);
  expect(m.bars[0].wait).toBe(0.5);
  for (let i = 0; i < 2; i++) m.update([0], 0.25);
  expect(m.bars[0].peak).toBe(top);
  m.update([0], 0.25);
  expect(m.bars[0].peak).toBeCloseTo(top - 0.25, 6);
});
it('значения по умолчанию: пауза 0,5 с, падение 0,8 в секунду', () => {
  const m = createBars(1);
  m.update([1], 1);
  const top = m.bars[0].peak;
  m.update([0], 0.25);
  m.update([0], 0.25);
  m.update([0], 0.125);
  expect(m.bars[0].peak).toBeCloseTo(top - 0.1, 6);
});
it('пик не проваливается ниже столбика', () => {
  const m = createBars(1, { attack: 0.001, release: 100, hold: 0, fall: 100 });
  m.update([1], 1);
  m.update([0], 0.1);
  expect(m.bars[0].peak).toBe(m.bars[0].value);
});
it('новый максимум снова взводит паузу', () => {
  const m = createBars(1, { attack: 0.001, release: 0.001 });
  m.update([0.5], 0.1);
  m.update([0], 0.25);
  m.update([0.9], 0.1);
  expect(m.bars[0].wait).toBe(0.5);
  expect(m.bars[0].peak).toBeCloseTo(0.9, 6);
});
it('столбики независимы, недостающая цель — ноль', () => {
  const m = createBars(3, { attack: 0.001 });
  m.update([0.2, 0.9], 1);
  expect(m.bars.map((b) => +b.value.toFixed(4))).toEqual([0.2, 0.9, 0]);
});
it('массив и объекты не пересоздаются', () => {
  const m = createBars(2);
  const list = m.bars, first = m.bars[0];
  m.update([1, 1], 0.1);
  expect(m.bars).toBe(list);
  expect(m.bars[0]).toBe(first);
});
`,
  walkthrough: {
    steps: [
      { title: 'Столбики', text: '`Array.from` с функцией создаёт отдельный объект на каждый. `Array(count).fill({…})` дал бы один объект на всех.', code: `const bars = Array.from({ length: count }, () => ({ value: 0, peak: 0, wait: 0 }));` },
      { title: 'Две скорости', text: 'Вверх столбик прыгает быстро, чтобы удар был виден сразу, вниз сползает медленно, чтобы глаз успел его прочитать.', code: `const tau = target > bar.value ? attack : release;` },
      { title: 'Независимо от частоты кадров', text: 'Множитель `1 − exp(−dt / tau)` — какую долю пути пройти за `dt`. За время `tau` проходится около 63 % расстояния при любом числе кадров.', code: `bar.value += (target - bar.value) * (1 - Math.exp(-dt / tau));` },
      { title: 'Три состояния пика', text: 'Подняли, ждём, падаем. Порядок веток соответствует контракту; `Math.max` не даёт метке уйти под столбик.', code: `if (bar.value >= bar.peak) { … }
else if (bar.wait > 0) bar.wait -= dt;
else bar.peak = Math.max(bar.value, bar.peak - fall * dt);` },
    ],
    mistakes: [
      '`value += (target − value) * 0.3` — скорость зависит от частоты экрана.',
      '`Array(count).fill({ … })`: все столбики — один объект.',
      '`targets[i]` без `?? 0`: `undefined` превратит значение в `NaN` навсегда.',
      'Не ограничить падение пика: метка уезжает ниже столбика и в минус.',
    ],
  },
  hints: ['Выбери `tau` сравнением цели и текущего значения.', 'Пик — три ветки: поднять, ждать, ронять.'],
});
