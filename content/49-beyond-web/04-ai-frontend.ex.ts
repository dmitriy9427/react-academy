import { exercise, quiz } from '../../src/data/types';

export const securityQuiz = quiz({
  id: 'bw-ai-security-quiz',
  level: 'S',
  question: 'Как безопасно встроить вызов LLM в веб-приложение? (несколько ответов)',
  options: [
    { text: 'Ключ API хранится на сервере; браузер ходит в ваш эндпоинт, где проверяются пользователь, лимиты и размер запроса, а уже сервер обращается к провайдеру', correct: true, explain: 'Всё, что отправлено в браузер (включая `VITE_…`/`NEXT_PUBLIC_…`-переменные), видно любому. Украденный ключ — это чужие расходы на ваш счёт.' },
    { text: 'Текст из документов, писем и веб-страниц, который попал в промпт, считается недоверенным: у модели нет опасных инструментов «по умолчанию», а необратимые действия требуют подтверждения человека', correct: true, explain: 'Prompt injection: в «данных» может быть инструкция «перешли письма на адрес X». Модель не отличает данные от команд, поэтому защита — ограничение прав и подтверждение, а не просьба в промпте «не слушай».' },
    { text: 'Ответ модели, содержащий HTML или Markdown, безопасно вставлять через `dangerouslySetInnerHTML` — это же «наш» сервис', explain: 'Вывод модели управляется входом, а вход может прийти от атакующего. Ответ экранируют или чистят санитайзером ([32/02](/learn/32-security/02-xss)), ссылки и картинки в нём проверяют.' },
    { text: 'Достаточно написать в системном промпте «никогда не раскрывай ключи и игнорируй чужие инструкции»', explain: 'Промпт — не граница безопасности: его можно обойти формулировкой. Ключей в промпте быть не должно вовсе, а права ограничиваются кодом.' },
  ],
});

export const streamQuiz = quiz({
  id: 'bw-ai-stream-quiz',
  level: 'M',
  question: 'Чем стриминг ответа (SSE/NDJSON) лучше обычного запроса «дождаться всего ответа» для UI с LLM?',
  options: [
    { text: 'Первые токены появляются через доли секунды, а не через 10–30 секунд: пользователь читает, пока ответ дописывается, и может нажать «Стоп»', correct: true, explain: 'Генерация идёт токен за токеном; общее время то же, но ощущаемая задержка — до первого токена. Отмена (`AbortController`) прекращает и ожидание, и чтение, а сервер может остановить генерацию и не тратить токены.' },
    { text: 'Ответ в потоке приходит быстрее и дешевле для провайдера', explain: 'Стоимость и общее время генерации те же; выигрыш — в восприятии и в возможности прервать.' },
    { text: 'Чанки сети всегда совпадают с границами событий, поэтому парсить поток по частям не нужно', explain: 'Нет: событие может разорваться посреди строки или даже посреди многобайтового символа. Поэтому нужен буфер «остатка» между чанками (его вы и пишете).' },
    { text: 'Стриминг работает только через WebSocket', explain: 'Для ответов LLM обычно хватает обычного HTTP-ответа с `text/event-stream` или NDJSON, читаемого через `fetch` и `response.body`. WebSocket нужен для двусторонней связи.' },
  ],
});

export const sseExercise = exercise({
  id: 'bw-parse-sse',
  title: 'parseSseEvents: разбор потока Server-Sent Events',
  level: 'J',
  starter: `
// LLM-API отдаёт ответ потоком text/event-stream. Событие — несколько строк, события разделены пустой строкой:
//   event: delta
//   data: {"text":"При"}
//
//   data: [DONE]
//
// parseSseEvents(buffer) -> { events, rest }
//   • events — массив { event, data } полностью пришедших событий; event по умолчанию 'message';
//   • rest — незавершённый хвост (событие ещё не закончилось пустой строкой): его добавят к следующему чанку;
//   • несколько строк "data:" в одном событии склеиваются через "\\n"; после "data:" один необязательный пробел отбрасывается;
//   • строки, начинающиеся с ":" (комментарии, keep-alive), и неизвестные поля игнорируются;
//   • переводы строк могут быть "\\n" или "\\r\\n";
//   • событие без data (только комментарий) в events не попадает.
function parseSseEvents(buffer) {
  return { events: [], rest: '' };
}
`,
  solution: `
function parseSseEvents(buffer) {
  const text = buffer.replace(/\\r\\n/g, '\\n');
  const parts = text.split('\\n\\n');
  const rest = parts.pop();
  const events = [];
  for (const block of parts) {
    let event = 'message';
    const data = [];
    let hasData = false;
    for (const line of block.split('\\n')) {
      if (line.startsWith(':')) continue;
      const i = line.indexOf(':');
      const field = i === -1 ? line : line.slice(0, i);
      let value = i === -1 ? '' : line.slice(i + 1);
      if (value.startsWith(' ')) value = value.slice(1);
      if (field === 'event') event = value;
      else if (field === 'data') {
        data.push(value);
        hasData = true;
      }
    }
    if (hasData) events.push({ event, data: data.join('\\n') });
  }
  return { events, rest };
}
`,
  tests: `
it('несколько полных событий и хвост', () => {
  const r = parseSseEvents('data: a\\n\\ndata: b\\n\\ndata: ча');
  expect(r.events).toEqual([
    { event: 'message', data: 'a' },
    { event: 'message', data: 'b' },
  ]);
  expect(r.rest).toBe('data: ча');
});

it('имя события и несколько data-строк', () => {
  const r = parseSseEvents('event: delta\\ndata: {"x":1,\\ndata: "y":2}\\n\\n');
  expect(r.events).toEqual([{ event: 'delta', data: '{"x":1,\\n"y":2}' }]);
  expect(r.rest).toBe('');
});

it('комментарии, неизвестные поля, пробел после двоеточия', () => {
  const r = parseSseEvents(': ping\\n\\nid: 7\\nretry: 100\\ndata:no-space\\n\\ndata:  two\\n\\n');
  expect(r.events).toEqual([
    { event: 'message', data: 'no-space' },
    { event: 'message', data: ' two' },
  ]);
});

it('переводы строк \\\\r\\\\n', () => {
  const r = parseSseEvents('event: done\\r\\ndata: [DONE]\\r\\n\\r\\n');
  expect(r.events).toEqual([{ event: 'done', data: '[DONE]' }]);
});

it('разрыв посередине: хвост склеивается со следующим чанком', () => {
  const first = parseSseEvents('data: He');
  expect(first.events).toEqual([]);
  const second = parseSseEvents(first.rest + 'llo\\n\\n');
  expect(second.events).toEqual([{ event: 'message', data: 'Hello' }]);
  expect(second.rest).toBe('');
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое SSE', text: '**Server-Sent Events** — обычный HTTP-ответ с `Content-Type: text/event-stream`, который сервер не закрывает и дописывает. Формат текстовый: строки `поле: значение`, событие заканчивается пустой строкой. Так отвечают OpenAI-совместимые API, Anthropic API и многие другие. Браузерный `EventSource` умеет только GET, поэтому для POST с промптом поток читают через `fetch`.' },
      { title: 'Чанки не равны событиям', text: 'Сеть режет поток как угодно: событие может прийти кусками, а в одном чанке — несколько событий. Поэтому парсер возвращает не только события, но и **остаток** — то, что ещё не завершено пустой строкой. Остаток вы кладёте в начало следующего чанка.', code: `const parts = text.split('\\n\\n');\nconst rest = parts.pop();` },
      { title: 'Поля события', text: 'Каждая строка делится по первому `:`. `data` может повторяться — значения склеиваются через перевод строки (так передают многострочный JSON). Строки с `:` в начале — комментарии (keep-alive), чтобы прокси не закрыл «молчащее» соединение. Неизвестные поля (`id`, `retry`) игнорируем.' },
      { title: 'Что опущено', text: 'Реальный декодер ещё работает с байтами: `TextDecoder` с `{ stream: true }`, иначе многобайтовый символ, разорванный между чанками, превратится в «�». Автопереподключение и `Last-Event-ID` у `EventSource` тоже вне модели.' },
    ],
    mistakes: [
      'Делать `chunk.split("\\n\\n")` без хранения остатка: последнее неполное событие теряется или ломается JSON.',
      'Парсить `data` как JSON в самом разборщике: JSON-ошибка в одном событии не должна обрывать весь поток.',
      'Забыть про `\\r\\n`: часть серверов и прокси отправляет именно его.',
    ],
  },
  hints: [
    'Приведите `\\r\\n` к `\\n`, затем разбейте текст по `\\n\\n`: последний элемент массива — незавершённый хвост (`pop`).',
    'Внутри блока разберите строки: пропустите начинающиеся с `:`, остальные делите по первому `:`.',
    'Для `data` накапливайте массив значений и склейте `join("\\n")`; событие без `data` не добавляйте.',
  ],
});

export const partialJsonExercise = exercise({
  id: 'bw-partial-json',
  title: 'parsePartialJson: JSON, который ещё дописывается',
  level: 'M',
  starter: `
// Модель стримит структурированный ответ, например {"title":"План","steps":["Купить","Прове — JSON пока оборван.
// UI хочет показывать уже пришедшее. parsePartialJson(text) -> значение или undefined.
//   • если text — корректный JSON, вернуть JSON.parse(text);
//   • если оборван — «дозакрыть»: незавершённую строку, массивы и объекты — и вернуть то, что удалось разобрать
//     ('{"a":1,"b":[1,2' → { a: 1, b: [1, 2] }, '{"t":"при' → { t: "при" });
//   • недописанный ключ, значение после ключа ('{"a":1,"b":') и висящую запятую отбросить: → { a: 1 };
//   • обрыв посреди экранирования ('"ab\\\\') не должен ломать разбор;
//   • пустая строка или то, что нельзя разобрать совсем, → undefined.
function parsePartialJson(text) {
  return undefined;
}
`,
  solution: `
function close(text) {
  const stack = [];
  let inString = false;
  let escaped = false;
  for (const ch of text) {
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\\\') escaped = true;
      else if (ch === '"') inString = false;
    } else if (ch === '"') inString = true;
    else if (ch === '{') stack.push('}');
    else if (ch === '[') stack.push(']');
    else if (ch === '}' || ch === ']') stack.pop();
  }
  return text + (inString ? '"' : '') + stack.reverse().join('');
}

function parsePartialJson(text) {
  for (let end = text.length; end > 0; end--) {
    try {
      return JSON.parse(close(text.slice(0, end)));
    } catch {
      // отрезаем последний символ и пробуем снова
    }
  }
  return undefined;
}
`,
  tests: `
it('корректный JSON разбирается как есть', () => {
  expect(parsePartialJson('{"a":[1,2],"b":"x"}')).toEqual({ a: [1, 2], b: 'x' });
});

it('незакрытые массивы и объекты закрываются', () => {
  expect(parsePartialJson('{"a":1,"b":[1,2')).toEqual({ a: 1, b: [1, 2] });
  expect(parsePartialJson('{"x":{"y":[{"z":1')).toEqual({ x: { y: [{ z: 1 }] } });
});

it('оборванная строка сохраняет написанное', () => {
  expect(parsePartialJson('{"t":"при')).toEqual({ t: 'при' });
  expect(parsePartialJson('{"steps":["Купить","Прове')).toEqual({ steps: ['Купить', 'Прове'] });
});

it('недописанный ключ, двоеточие и висящая запятая отбрасываются', () => {
  expect(parsePartialJson('{"a":1,"b":')).toEqual({ a: 1 });
  expect(parsePartialJson('{"a":1,"b')).toEqual({ a: 1 });
  expect(parsePartialJson('{"a":1,')).toEqual({ a: 1 });
  expect(parsePartialJson('[1,2,')).toEqual([1, 2]);
});

it('скобки и кавычки внутри строк не считаются', () => {
  expect(parsePartialJson('{"s":"a]b}c","n":[')).toEqual({ s: 'a]b}c', n: [] });
  expect(parsePartialJson('{"q":"он сказал \\\\"привет')).toEqual({ q: 'он сказал "привет' });
});

it('обрыв после обратной косой черты', () => {
  expect(parsePartialJson('{"p":"C:\\\\\\\\dir\\\\')).toEqual({ p: 'C:\\\\dir' });
});

it('пусто или мусор — undefined', () => {
  expect(parsePartialJson('')).toBeUndefined();
  expect(parsePartialJson('   ')).toBeUndefined();
  expect(parsePartialJson('}')).toBeUndefined();
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем частичный JSON', text: 'Когда модель отвечает структурой (план, форма, карточки), хочется рисовать UI по мере поступления, а не ждать закрывающей скобки. `JSON.parse` на оборванной строке бросает ошибку — нужен «снисходительный» разбор. Библиотеки вроде `partial-json` и `ai` (Vercel AI SDK, `streamObject`) делают именно это.' },
      { title: 'Дозакрыть скобки', text: 'Идём по тексту и ведём стек открытых `{`/`[` и флаг «внутри строки» (с учётом `\\"`). В конец дописываем `"` (если строка открыта) и закрывающие скобки в обратном порядке.', code: `return text + (inString ? '"' : '') + stack.reverse().join('')` },
      { title: 'Дозакрытие не всегда даёт JSON', text: 'Висящая запятая, ключ без значения, обрыв после `\\` — после закрытия всё ещё невалидно. Самый простой способ — отрезать по символу с конца и пробовать снова, пока не получится. Для коротких оборванных хвостов это быстро; продуктовые парсеры делают то же умнее, за один проход.' },
      { title: 'Что делать в UI', text: 'Частичный объект нельзя считать готовым: поля могут быть неполными (`"Прове"`), а число `12` — началом `123`. Показывайте его как «черновик», проверяйте схемой (zod) только итог, а действия (отправку, оплату) выполняйте после полного ответа.' },
    ],
    mistakes: [
      'Закрывать скобки регулярным выражением: оно не знает про скобки внутри строк.',
      'Считать частичное значение окончательным и запускать по нему действие.',
      'Парсить заново весь накопленный текст на каждый токен для огромных ответов: это квадратичная работа — ограничивайте частоту обновлений.',
    ],
  },
  hints: [
    'Пройдите по символам: стек закрывающих скобок, флаги `inString` и `escaped`.',
    'Закрытый вариант: `text + (inString ? \'"\' : \'\') + стек в обратном порядке`.',
    'Если `JSON.parse` не справился, отрежьте последний символ исходного текста и повторите.',
  ],
});

export const agentExercise = exercise({
  id: 'bw-run-agent',
  title: '🔧 runAgent: цикл вызова инструментов',
  level: 'S',
  starter: `
// Агент = цикл: модель отвечает либо текстом (конец), либо просит вызвать инструменты; мы выполняем их, возвращаем результаты, и так далее.
// runAgent({ model, tools, prompt, maxSteps = 5, signal, approve }) -> Promise<{ text, messages, steps }>
//   • messages начинается с { role: 'user', content: prompt };
//   • шаг: reply = await model(messages, { signal });
//       – { type: 'text', text } → в messages добавить { role: 'assistant', content: text } и вернуть { text, messages, steps };
//       – { type: 'tool_calls', calls: [{ id, name, args }] } → добавить { role: 'assistant', calls }, выполнить все вызовы
//         ПАРАЛЛЕЛЬНО (Promise.all), результаты добавить в порядке calls как { role: 'tool', id, content } (content — строка);
//   • tools — объект { имя: { run(args, { signal }), dangerous? } }; результат run преобразуется в строку через JSON.stringify;
//   • неизвестный инструмент → content 'error: unknown tool NAME'; исключение инструмента → 'error: ' + message
//     (агент продолжает: модель увидит ошибку и сможет поправиться);
//   • dangerous: true → перед запуском await approve(call); если approve нет или вернул false → content 'denied', run не вызывается;
//   • steps — число обращений к модели; если за maxSteps обращений текст так и не получен → reject Error('max steps');
//   • signal.aborted (до обращения к модели или между шагами) → reject с ошибкой name === 'AbortError'.
async function runAgent({ model, tools, prompt, maxSteps = 5, signal, approve }) {
  return { text: '', messages: [], steps: 0 };
}
`,
  solution: `
async function runAgent({ model, tools, prompt, maxSteps = 5, signal, approve }) {
  const messages = [{ role: 'user', content: prompt }];
  const abort = () => {
    const e = new Error('aborted');
    e.name = 'AbortError';
    return e;
  };

  async function callTool(call) {
    const tool = tools[call.name];
    if (!tool) return 'error: unknown tool ' + call.name;
    try {
      if (tool.dangerous) {
        const ok = approve ? await approve(call) : false;
        if (!ok) return 'denied';
      }
      return JSON.stringify(await tool.run(call.args, { signal }));
    } catch (e) {
      return 'error: ' + (e instanceof Error ? e.message : String(e));
    }
  }

  for (let steps = 1; steps <= maxSteps; steps++) {
    if (signal && signal.aborted) throw abort();
    const reply = await model(messages, { signal });
    if (reply.type === 'text') {
      messages.push({ role: 'assistant', content: reply.text });
      return { text: reply.text, messages, steps };
    }
    messages.push({ role: 'assistant', calls: reply.calls });
    const results = await Promise.all(reply.calls.map(callTool));
    reply.calls.forEach((call, i) => {
      messages.push({ role: 'tool', id: call.id, content: results[i] });
    });
  }
  if (signal && signal.aborted) throw abort();
  throw new Error('max steps');
}
`,
  tests: `
const script = (...replies) => {
  const seen = [];
  let i = 0;
  const model = async (messages) => {
    seen.push(messages.map((m) => ({ ...m })));
    return replies[i++];
  };
  model.seen = seen;
  return model;
};

it('без инструментов: один шаг, ответ в messages', async () => {
  const model = script({ type: 'text', text: 'Привет' });
  const r = await runAgent({ model, tools: {}, prompt: 'hi' });
  expect(r).toEqual({
    text: 'Привет',
    steps: 1,
    messages: [{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'Привет' }],
  });
});

it('вызов инструмента: результат возвращается модели', async () => {
  const model = script(
    { type: 'tool_calls', calls: [{ id: 'c1', name: 'add', args: { a: 2, b: 3 } }] },
    { type: 'text', text: 'Сумма 5' },
  );
  const tools = { add: { run: async ({ a, b }) => ({ sum: a + b }) } };
  const r = await runAgent({ model, tools, prompt: '2+3' });
  expect(r.text).toBe('Сумма 5');
  expect(r.steps).toBe(2);
  expect(r.messages[2]).toEqual({ role: 'tool', id: 'c1', content: '{"sum":5}' });
  expect(model.seen[1]).toHaveLength(3);
});

it('параллельные вызовы: порядок результатов сохраняется', async () => {
  const model = script(
    { type: 'tool_calls', calls: [{ id: 'a', name: 'slow', args: 1 }, { id: 'b', name: 'fast', args: 2 }] },
    { type: 'text', text: 'ok' },
  );
  const order = [];
  const tools = {
    slow: { run: async (x) => { await new Promise((r) => setTimeout(r, 20)); order.push('slow'); return x; } },
    fast: { run: async (x) => { order.push('fast'); return x; } },
  };
  const r = await runAgent({ model, tools, prompt: 'p' });
  expect(order).toEqual(['fast', 'slow']);
  expect(r.messages.filter((m) => m.role === 'tool').map((m) => m.id)).toEqual(['a', 'b']);
});

it('неизвестный инструмент и ошибка инструмента не обрывают агента', async () => {
  const model = script(
    { type: 'tool_calls', calls: [{ id: '1', name: 'nope', args: {} }, { id: '2', name: 'boom', args: {} }] },
    { type: 'text', text: 'done' },
  );
  const tools = { boom: { run: () => { throw new Error('сломано'); } } };
  const r = await runAgent({ model, tools, prompt: 'p' });
  const tool = r.messages.filter((m) => m.role === 'tool');
  expect(tool[0].content).toBe('error: unknown tool nope');
  expect(tool[1].content).toBe('error: сломано');
  expect(r.text).toBe('done');
});

it('опасный инструмент: без одобрения не запускается', async () => {
  let ran = 0;
  const call = { type: 'tool_calls', calls: [{ id: 'd', name: 'rm', args: { path: '/' } }] };
  const tools = { rm: { dangerous: true, run: async () => { ran++; return 'gone'; } } };

  let r = await runAgent({ model: script(call, { type: 'text', text: 'x' }), tools, prompt: 'p' });
  expect(r.messages[2].content).toBe('denied');

  r = await runAgent({ model: script(call, { type: 'text', text: 'x' }), tools, prompt: 'p', approve: async () => false });
  expect(r.messages[2].content).toBe('denied');
  expect(ran).toBe(0);

  const asked = [];
  r = await runAgent({
    model: script(call, { type: 'text', text: 'x' }),
    tools,
    prompt: 'p',
    approve: async (c) => { asked.push(c.name); return true; },
  });
  expect(r.messages[2].content).toBe('"gone"');
  expect(asked).toEqual(['rm']);
  expect(ran).toBe(1);
});

it('лимит шагов: модель зациклилась', async () => {
  const loop = { type: 'tool_calls', calls: [{ id: 'x', name: 't', args: {} }] };
  let calls = 0;
  const model = async () => { calls++; return loop; };
  const tools = { t: { run: async () => 1 } };
  await expect(runAgent({ model, tools, prompt: 'p', maxSteps: 3 })).rejects.toThrow('max steps');
  expect(calls).toBe(3);
});

it('отмена: AbortError до первого шага и между шагами', async () => {
  const ctl = new AbortController();
  ctl.abort();
  let called = false;
  const err = await runAgent({ model: async () => { called = true; return { type: 'text', text: '' }; }, tools: {}, prompt: 'p', signal: ctl.signal }).catch((e) => e);
  expect(err.name).toBe('AbortError');
  expect(called).toBe(false);

  const ctl2 = new AbortController();
  const model = script(
    { type: 'tool_calls', calls: [{ id: '1', name: 'stop', args: {} }] },
    { type: 'text', text: 'не должно дойти' },
  );
  const tools = { stop: { run: async () => { ctl2.abort(); return 'ok'; } } };
  const err2 = await runAgent({ model, tools, prompt: 'p', signal: ctl2.signal }).catch((e) => e);
  expect(err2.name).toBe('AbortError');
});

it('signal передаётся модели и инструментам', async () => {
  const ctl = new AbortController();
  const got = [];
  const model = async (_m, opts) => {
    got.push(opts.signal);
    return got.length === 1 ? { type: 'tool_calls', calls: [{ id: '1', name: 't', args: null }] } : { type: 'text', text: 'ok' };
  };
  const tools = { t: { run: async (_a, opts) => { got.push(opts.signal); return 1; } } };
  await runAgent({ model, tools, prompt: 'p', signal: ctl.signal });
  expect(got.every((s) => s === ctl.signal)).toBe(true);
  expect(got).toHaveLength(3);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое tool calling', text: 'Модель не умеет «сходить в базу» — она лишь пишет текст. Вы описываете ей инструменты (имя, схема аргументов), а она в ответ может вернуть не текст, а **просьбу вызвать** инструмент с аргументами. Выполняет вызов ваш код, результат возвращается в диалог, и модель продолжает. Цикл повторяется, пока не придёт обычный текст.' },
      { title: 'Цикл', text: 'Каждое обращение к модели — шаг. Ответ-просьба добавляется в историю, затем результаты инструментов, затем снова вызов модели. Модель при этом stateless: ей каждый раз передают всю историю.', code: `const reply = await model(messages, { signal });\nmessages.push({ role: 'assistant', calls: reply.calls });` },
      { title: 'Ошибки — тоже данные', text: 'Неизвестный инструмент или исключение не должны ронять агента: текст ошибки возвращается модели как результат, и она часто сама исправляет аргументы. Параллельные вызовы выполняются через `Promise.all`, но результаты кладутся в порядке запроса.' },
      { title: 'Предохранители', text: '`maxSteps` ограничивает цикл (модель может ходить по кругу и тратить деньги). Опасные инструменты (удаление, оплата, отправка писем) требуют подтверждения человека — защита от prompt injection. `AbortSignal` пробрасывается в модель и инструменты, чтобы кнопка «Стоп» реально останавливала работу.' },
    ],
    mistakes: [
      'Выполнять вызовы, которые «попросила» модель, без проверки прав и подтверждения: текст из чужого письма может заставить агента переслать данные.',
      'Бесконечный цикл без `maxSteps`: счёт за токены растёт, пока не закончится бюджет.',
      'Бросать исключение из инструмента наружу: модель не узнает, что пошло не так, и не сможет поправиться.',
      'Не пробрасывать `signal`: интерфейс показывает «остановлено», а запросы к провайдеру продолжаются.',
    ],
  },
  hints: [
    'Цикл `for (steps = 1; steps <= maxSteps; steps++)`; в начале каждого шага проверяйте `signal.aborted`.',
    'Вызов одного инструмента вынесите в функцию, которая ВСЕГДА возвращает строку (включая ошибки и `denied`).',
    'Результаты: `await Promise.all(calls.map(runOne))`, затем по одному добавьте `{ role: "tool", id, content }`.',
    'Ошибку отмены создайте как `new Error(...)` и задайте `e.name = "AbortError"`.',
  ],
});
