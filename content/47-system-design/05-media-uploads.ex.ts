import { exercise, quiz } from '../../src/data/types';

export const lazyQuiz = quiz({
  id: 'sd-media-lazy-quiz',
  level: 'J',
  question: 'В карусели 30 фотографий, одновременно видна одна. Как загружать изображения? (несколько ответов)',
  options: [
    { text: 'Первое видимое — сразу и с высоким приоритетом; соседние слайды — заранее; остальные — по мере приближения (`loading="lazy"` или IntersectionObserver)', correct: true, explain: 'Так первый экран быстрый, а перелистывание мгновенное: соседние слайды уже в кэше.' },
    { text: 'Задать каждому слайду размеры или `aspect-ratio`, чтобы незагруженное изображение не меняло высоту страницы', correct: true, explain: 'Иначе при загрузке контент «прыгает» (CLS — сдвиг макета, метрика Web Vitals).' },
    { text: 'Загрузить все 30 в полном размере при открытии страницы: так проще', explain: 'Это десятки мегабайт, соревнование с важными ресурсами и память под невидимое.' },
    { text: 'Для телефона и 4K-монитора использовать один и тот же большой файл', explain: 'Нужны разные размеры: `srcset`/`sizes` позволяют браузеру выбрать подходящий и не качать лишнее.' },
  ],
});

export const resumeQuiz = quiz({
  id: 'sd-upload-resume-quiz',
  level: 'M',
  question: 'Пользователь загружает видео на 4 ГБ и на 70% теряет соединение. Как сделать так, чтобы после восстановления сети не пришлось начинать заново?',
  options: [
    { text: 'Резать файл на части (`Blob.slice`) и загружать их отдельно; сервер запоминает полученные части, а клиент при возобновлении спрашивает, какие уже есть, и досылает остальные', correct: true, explain: 'Это возобновляемая (resumable) загрузка: tus, S3 multipart, Google Resumable Upload работают именно так.' },
    { text: 'Отправить файл одним запросом с большим таймаутом', explain: 'Один обрыв — и все 4 ГБ заново. Большой таймаут не лечит обрыв соединения.' },
    { text: 'Кодировать файл в base64 и отправлять JSON-ом', explain: 'Раздувает данные на треть и всё равно не позволяет продолжить с середины.' },
    { text: 'Сохранить файл в `localStorage` и отправить позже', explain: 'Лимит `localStorage` — единицы мегабайт; для больших файлов нужен IndexedDB, но это про хранение, а не про возобновление.' },
  ],
});

export const preloadExercise = exercise({
  id: 'sd-preload-indexes',
  title: 'Какие слайды держать загруженными',
  level: 'J',
  starter: `
// preloadIndexes(current, total, radius, loop) -> индексы слайдов, которые нужно держать загруженными:
// текущий и все в пределах radius по обе стороны. Результат — по возрастанию, без повторов.
//   loop === false — за краями ничего нет (индексы не выходят за 0..total-1);
//   loop === true  — карусель зациклена: после последнего идёт первый, перед первым — последний.
//   total === 0 -> [].
function preloadIndexes(current, total, radius, loop) {
  return [];
}
`,
  solution: `
function preloadIndexes(current, total, radius, loop) {
  const set = new Set();
  for (let d = -radius; d <= radius; d++) {
    const i = current + d;
    if (loop) set.add(((i % total) + total) % total);
    else if (i >= 0 && i < total) set.add(i);
  }
  return total === 0 ? [] : [...set].sort((a, b) => a - b);
}
`,
  tests: `
it('в середине: радиус в обе стороны', () => {
  expect(preloadIndexes(5, 10, 2, false)).toEqual([3, 4, 5, 6, 7]);
});

it('на краях без зацикливания границы обрезаются', () => {
  expect(preloadIndexes(0, 10, 1, false)).toEqual([0, 1]);
  expect(preloadIndexes(9, 10, 1, false)).toEqual([8, 9]);
});

it('с зацикливанием края соединены', () => {
  expect(preloadIndexes(0, 10, 1, true)).toEqual([0, 1, 9]);
  expect(preloadIndexes(9, 10, 1, true)).toEqual([0, 8, 9]);
});

it('радиус больше числа слайдов: каждый индекс один раз', () => {
  expect(preloadIndexes(1, 3, 5, true)).toEqual([0, 1, 2]);
  expect(preloadIndexes(1, 3, 5, false)).toEqual([0, 1, 2]);
});

it('радиус 0 — только текущий; пустая карусель — пустой список', () => {
  expect(preloadIndexes(4, 10, 0, false)).toEqual([4]);
  expect(preloadIndexes(0, 0, 2, true)).toEqual([]);
  expect(preloadIndexes(0, 0, 2, false)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Окно вокруг текущего', text: 'Пользователь листает по соседству, поэтому держим загруженным «окно»: текущий слайд и `radius` слайдов по бокам. Всё дальше — не грузим (или выгружаем, если памяти мало).' },
      { title: 'Зацикливание', text: 'В JS `%` может вернуть отрицательное число, поэтому индекс нормализуют формулой `((i % n) + n) % n`. С ней «-1» превращается в последний слайд.', code: `set.add(((i % total) + total) % total);` },
      { title: 'Дубли', text: 'Когда радиус велик, разные смещения дают один и тот же индекс. `Set` убирает повторы, а сортировка делает результат предсказуемым.' },
    ],
    mistakes: [
      'Использовать `i % total` без поправки: отрицательные индексы дают `undefined` слайд.',
      'Делить на `total === 0`: получится `NaN`; пустой случай обрабатывается отдельно.',
      'Грузить всё окно с одинаковым приоритетом: текущий слайд должен иметь приоритет выше соседних.',
    ],
  },
  hints: [
    'Пройдите смещениями от `-radius` до `radius`.',
    'При `loop` нормализуйте индекс по модулю, иначе отбросьте выходящие за границы.',
    '`Set` уберёт дубли, затем отсортируйте.',
  ],
});

export const abrExercise = exercise({
  id: 'sd-pick-level',
  title: 'Адаптивный битрейт: выбор качества',
  level: 'M',
  starter: `
// pickLevel(levels, bandwidth, current) -> индекс уровня качества, который нужно играть дальше.
//   levels — битрейты в кбит/с по возрастанию, например [400, 1200, 2500, 5000];
//   bandwidth — оценка пропускной способности канала (кбит/с); current — индекс текущего уровня.
// Правила (с запасом, чтобы не копить буферизацию, и с «гистерезисом», чтобы качество не мигало):
//   • «Влезающий» уровень — битрейт не больше bandwidth * 0.8. Если текущий уровень больше самого высокого
//     влезающего — сразу переходим на самый высокий влезающий (если ни один не влезает — на 0);
//   • иначе повышаем качество, только если уровень выше текущего умещается в bandwidth * 0.6;
//     берём самый высокий такой (если выше текущего нет — остаёмся на текущем).
function pickLevel(levels, bandwidth, current) {
  return current;
}
`,
  solution: `
function pickLevel(levels, bandwidth, current) {
  const highestWithin = (ratio) => {
    let best = 0;
    levels.forEach((bitrate, i) => {
      if (bitrate <= bandwidth * ratio) best = i;
    });
    return best;
  };
  const fits = highestWithin(0.8);
  if (current > fits) return fits;
  return Math.max(current, highestWithin(0.6));
}
`,
  tests: `
const levels = [400, 1200, 2500, 5000];

it('канал упал — быстро переходим на то, что влезает', () => {
  expect(pickLevel(levels, 1000, 3)).toBe(0);
  expect(pickLevel(levels, 2000, 3)).toBe(1);
  expect(pickLevel(levels, 3200, 3)).toBe(2);
});

it('если ничего не влезает — самый низкий уровень', () => {
  expect(pickLevel(levels, 100, 2)).toBe(0);
  expect(pickLevel(levels, 100, 0)).toBe(0);
});

it('канал хороший — поднимаемся до уровня, который влезает с запасом 0.6', () => {
  expect(pickLevel(levels, 5000, 0)).toBe(2);
  expect(pickLevel(levels, 9000, 0)).toBe(3);
});

it('гистерезис: между 0.6 и 0.8 остаёмся на месте', () => {
  expect(pickLevel(levels, 3300, 1)).toBe(1);
  expect(pickLevel(levels, 3300, 2)).toBe(2);
});

it('текущий уровень выше возможного по запасу, но влезает — не понижаем', () => {
  expect(pickLevel(levels, 3200, 2)).toBe(2);
  expect(pickLevel(levels, 3125, 2)).toBe(2);
});

it('повышение не перескакивает больше, чем позволяет запас', () => {
  expect(pickLevel(levels, 2200, 0)).toBe(1);
  expect(pickLevel(levels, 4200, 1)).toBe(2);
});
`,
  walkthrough: {
    steps: [
      { title: 'Как работает ABR', text: 'Видео режется на сегменты по 2–6 секунд, каждый есть в нескольких качествах (HLS, DASH). Плеер после каждого сегмента измеряет скорость скачивания и выбирает качество следующего. Пропускную способность оценивают сглаженно (скользящее среднее), иначе качество будет скакать от каждого всплеска.' },
      { title: 'Запас', text: 'Выбирать уровень, битрейт которого равен скорости канала, нельзя: любое колебание приведёт к паузе на буферизацию. Поэтому «влезающим» считается уровень до `0.8 × bandwidth`.', code: `if (bitrate <= bandwidth * ratio) best = i;` },
      { title: 'Гистерезис', text: 'Понижать качество нужно быстро (иначе пауза), а повышать — осторожно (иначе качество мигает на границе). Для этого пороги разные: вниз — при выходе за 0.8, вверх — только при запасе 0.6.' },
    ],
    mistakes: [
      'Один порог и для повышения, и для понижения: на границе качество переключается туда-обратно.',
      'Повышать качество по одному замеру: нужно сглаживание, одиночный всплеск скорости обманывает плеер.',
      'Забыть, что ни один уровень может не влезать — тогда играем самый низкий, а не падаем с `-1`.',
    ],
  },
  hints: [
    'Напишите вспомогательную функцию «самый высокий индекс с битрейтом не выше `bandwidth * ratio`», по умолчанию 0.',
    'Если `current` больше результата для 0.8 — вернуть этот результат.',
    'Иначе вернуть `Math.max(current, результат для 0.6)`.',
  ],
});

export const uploaderExercise = exercise({
  id: 'sd-create-uploader',
  title: '🔧 createUploader: чанки, параллельность, возобновление',
  level: 'S',
  starter: `
// Планировщик загрузки большого файла по частям (чанкам).
// createUploader({ size, chunkSize, concurrency, maxRetries, uploadChunk, alreadyUploaded })
//   -> { start(), progress() }
//   size — размер файла в байтах; chunkSize — размер части; чанков ceil(size / chunkSize), индексы с 0;
//   чанк i покрывает байты [i * chunkSize, min(size, (i + 1) * chunkSize)); последний может быть короче;
//   uploadChunk(index, { start, end }) -> Promise (reject — ошибка);
//   concurrency — сколько чанков в пути одновременно; maxRetries — сколько повторов после первой неудачи;
//   alreadyUploaded — индексы, которые сервер уже получил (возобновление): их не отправляем.
// start() -> Promise<{ status: 'done' | 'failed', uploaded: number[], failed: number[] }>
//   • чанки берутся по порядку индексов, в пути одновременно не больше concurrency;
//   • неудачный чанк повторяется сразу, всего не больше maxRetries повторов;
//   • если чанк так и не загрузился — новые чанки больше не запускаются, уже запущенные доигрываются;
//     status 'failed', failed — индексы окончательно упавших (по возрастанию);
//   • uploaded — все загруженные чанки, включая alreadyUploaded, по возрастанию;
//   • повторный start() возвращает тот же промис, не запуская ничего заново.
// progress() -> { chunks, total, bytes, ratio }: сколько чанков и байтов уже загружено (включая alreadyUploaded),
//   всего чанков, ratio — bytes / size (1, если size === 0).
function createUploader({ size, chunkSize, concurrency, maxRetries, uploadChunk, alreadyUploaded = [] }) {
  return {
    start: async () => ({ status: 'done', uploaded: [], failed: [] }),
    progress: () => ({ chunks: 0, total: 0, bytes: 0, ratio: 0 }),
  };
}
`,
  solution: `
function createUploader({ size, chunkSize, concurrency, maxRetries, uploadChunk, alreadyUploaded = [] }) {
  const total = Math.ceil(size / chunkSize);
  const done = new Set(alreadyUploaded.filter((i) => i >= 0 && i < total));
  const failed = new Set();
  const pending = [];
  for (let i = 0; i < total; i++) if (!done.has(i)) pending.push(i);

  const range = (i) => ({ start: i * chunkSize, end: Math.min(size, (i + 1) * chunkSize) });

  async function send(i) {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        await uploadChunk(i, range(i));
        return true;
      } catch {
        // повторяем
      }
    }
    return false;
  }

  async function worker() {
    while (failed.size === 0 && pending.length > 0) {
      const i = pending.shift();
      if (await send(i)) done.add(i);
      else failed.add(i);
    }
  }

  let running = null;

  return {
    start() {
      if (!running) {
        const workers = Array.from({ length: Math.min(concurrency, pending.length) }, worker);
        running = Promise.all(workers).then(() => ({
          status: failed.size === 0 ? 'done' : 'failed',
          uploaded: [...done].sort((a, b) => a - b),
          failed: [...failed].sort((a, b) => a - b),
        }));
      }
      return running;
    },
    progress() {
      let bytes = 0;
      for (const i of done) {
        const r = range(i);
        bytes += r.end - r.start;
      }
      return { chunks: done.size, total, bytes, ratio: size === 0 ? 1 : bytes / size };
    },
  };
}
`,
  tests: `
const tick = () => new Promise((r) => setTimeout(r, 0));
function mockUpload({ failures = {}, delay = true } = {}) {
  const log = [];
  const left = { ...failures };
  let inFlight = 0;
  let maxInFlight = 0;
  const upload = async (index, range) => {
    log.push({ index, range });
    inFlight++;
    maxInFlight = Math.max(maxInFlight, inFlight);
    if (delay) await tick();
    inFlight--;
    if (left[index] === Infinity || left[index] > 0) {
      if (left[index] !== Infinity) left[index]--;
      throw new Error('fail ' + index);
    }
  };
  return { upload, log, max: () => maxInFlight };
}

it('загружает все чанки, последний короче остальных', async () => {
  const m = mockUpload();
  const u = createUploader({ size: 105, chunkSize: 50, concurrency: 1, maxRetries: 0, uploadChunk: m.upload });
  const result = await u.start();
  expect(result).toEqual({ status: 'done', uploaded: [0, 1, 2], failed: [] });
  expect(m.log.map((l) => l.range)).toEqual([
    { start: 0, end: 50 },
    { start: 50, end: 100 },
    { start: 100, end: 105 },
  ]);
});

it('не превышает concurrency и использует его полностью', async () => {
  const m = mockUpload();
  const u = createUploader({ size: 1000, chunkSize: 100, concurrency: 3, maxRetries: 0, uploadChunk: m.upload });
  const result = await u.start();
  expect(result.status).toBe('done');
  expect(result.uploaded).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  expect(m.max()).toBe(3);
  expect(new Set(m.log.map((l) => l.index)).size).toBe(10);
});

it('возобновление: уже загруженные чанки не отправляются', async () => {
  const m = mockUpload();
  const u = createUploader({ size: 500, chunkSize: 100, concurrency: 2, maxRetries: 0, uploadChunk: m.upload, alreadyUploaded: [0, 1, 4] });
  expect(u.progress()).toEqual({ chunks: 3, total: 5, bytes: 300, ratio: 0.6 });
  const result = await u.start();
  expect(m.log.map((l) => l.index).sort()).toEqual([2, 3]);
  expect(result.uploaded).toEqual([0, 1, 2, 3, 4]);
});

it('повторы: чанк, упавший дважды, проходит при maxRetries 2', async () => {
  const m = mockUpload({ failures: { 2: 2 } });
  const u = createUploader({ size: 400, chunkSize: 100, concurrency: 2, maxRetries: 2, uploadChunk: m.upload });
  const result = await u.start();
  expect(result.status).toBe('done');
  expect(m.log.filter((l) => l.index === 2).length).toBe(3);
});

it('окончательная неудача: новые чанки не стартуют, возобновление доводит дело до конца', async () => {
  const m = mockUpload({ failures: { 1: Infinity } });
  const u = createUploader({ size: 500, chunkSize: 100, concurrency: 1, maxRetries: 1, uploadChunk: m.upload });
  const result = await u.start();
  expect(result).toEqual({ status: 'failed', uploaded: [0], failed: [1] });
  expect(m.log.map((l) => l.index)).toEqual([0, 1, 1]);
  expect(u.progress()).toEqual({ chunks: 1, total: 5, bytes: 100, ratio: 0.2 });

  const m2 = mockUpload();
  const resumed = createUploader({ size: 500, chunkSize: 100, concurrency: 2, maxRetries: 0, uploadChunk: m2.upload, alreadyUploaded: result.uploaded });
  const again = await resumed.start();
  expect(again).toEqual({ status: 'done', uploaded: [0, 1, 2, 3, 4], failed: [] });
  expect(m2.log.map((l) => l.index).sort()).toEqual([1, 2, 3, 4]);
});

it('при сбое доигрываются уже запущенные чанки, новые не запускаются', async () => {
  const m = mockUpload({ failures: { 0: Infinity } });
  const u = createUploader({ size: 600, chunkSize: 100, concurrency: 2, maxRetries: 0, uploadChunk: m.upload });
  const result = await u.start();
  expect(result.status).toBe('failed');
  expect(result.failed).toEqual([0]);
  expect(result.uploaded).toEqual([1]);
  expect(m.log.map((l) => l.index).sort()).toEqual([0, 1]);
});

it('повторный start() не запускает загрузку заново', async () => {
  const m = mockUpload();
  const u = createUploader({ size: 300, chunkSize: 100, concurrency: 2, maxRetries: 0, uploadChunk: m.upload });
  const p1 = u.start();
  const p2 = u.start();
  await Promise.all([p1, p2]);
  expect(m.log.length).toBe(3);
  expect(u.progress()).toEqual({ chunks: 3, total: 3, bytes: 300, ratio: 1 });
});

it('пустой файл: сразу готово', async () => {
  const m = mockUpload();
  const u = createUploader({ size: 0, chunkSize: 100, concurrency: 3, maxRetries: 0, uploadChunk: m.upload });
  expect(await u.start()).toEqual({ status: 'done', uploaded: [], failed: [] });
  expect(u.progress().ratio).toBe(1);
  expect(m.log.length).toBe(0);
});
`,
  walkthrough: {
    steps: [
      { title: 'Очередь и рабочие', text: 'Все неотправленные индексы лежат в массиве `pending`. Запускаем `concurrency` одинаковых «рабочих»; каждый в цикле берёт следующий индекс, загружает его и берёт следующий. Так параллельность ограничена автоматически, без счётчиков и ручного управления.', code: `async function worker() {\n  while (failed.size === 0 && pending.length > 0) {\n    const i = pending.shift();\n    if (await send(i)) done.add(i); else failed.add(i);\n  }\n}` },
      { title: 'Повторы внутри чанка', text: 'Неудача одного чанка не должна перезапускать файл: повторяем только его, до `maxRetries` раз. Чанки независимы, поэтому повтор безопасен и идемпотентен — серверу всё равно, сколько раз пришёл чанк с номером `i` (он просто перезапишет часть).' },
      { title: 'Остановка при окончательной неудаче', text: 'Условие `failed.size === 0` в цикле не даёт рабочим брать новые чанки; те, что уже в пути, доигрываются и попадают в `uploaded`. Результат содержит всё, что удалось, — этим списком пользуются при возобновлении.' },
      { title: 'Возобновление', text: 'Клиент спрашивает сервер, какие части он получил (список номеров или `offset`), и передаёт их в `alreadyUploaded`. Такой же принцип у протокола tus и S3 multipart upload: часть = номер + содержимое, сборка — на сервере после последнего чанка.' },
    ],
    mistakes: [
      'Запускать `Promise.all` по всем чанкам сразу: тысячи одновременных запросов, браузер упирается в лимит соединений, а при сбое поздно останавливаться.',
      'Повторять весь файл при ошибке одного чанка: смысл чанкования теряется.',
      'Считать размер последнего чанка равным `chunkSize`: прогресс уйдёт за 100%.',
      'Не ограничить параллельность: на слабом канале несколько больших запросов мешают друг другу и дают больше таймаутов, чем 2–4 параллельных.',
    ],
  },
  hints: [
    'Подготовьте `pending` — индексы, которых нет в `alreadyUploaded`.',
    'Запустите `Math.min(concurrency, pending.length)` функций-рабочих; каждая в цикле берёт `pending.shift()`.',
    'Повторы — цикл `for (attempt = 0; attempt <= maxRetries; attempt++)` с `try/catch` вокруг `uploadChunk`.',
    'Результат собирайте после `Promise.all(workers)`; `start()` кэшируйте в переменной.',
  ],
});
