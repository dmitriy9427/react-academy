import { exercise, quiz } from '../../src/data/types';

export const dnsOrder = quiz({
  id: 'dns-order',
  question: 'В каком порядке происходят шаги при первом заходе на `https://shop.example`?',
  options: [
    { text: 'TCP → DNS → TLS → HTTP', explain: 'Чтобы открыть TCP-соединение, нужен IP-адрес — его даёт DNS.' },
    { text: 'DNS → TCP → TLS → HTTP', correct: true, explain: 'Сначала узнаём IP, затем рукопожатие TCP, затем TLS поверх него и только потом HTTP-запрос.' },
    { text: 'DNS → TLS → TCP → HTTP', explain: 'TLS работает поверх уже установленного TCP-соединения (в HTTP/3 — поверх QUIC).' },
    { text: 'HTTP → DNS → TCP', explain: 'HTTP-запрос — последний шаг: его не во что отправить, пока нет соединения.' },
  ],
});

export const rttQuiz = quiz({
  id: 'rtt',
  question: 'Почему для мобильного интернета критичен именно **RTT** (время туда-обратно), а не ширина канала?',
  options: [
    {
      text: 'Каждое рукопожатие (TCP, TLS) — это полный круг до сервера и обратно, и они идут последовательно',
      correct: true,
      explain: 'DNS + TCP + TLS 1.2 — это 3–4 RTT ещё до первого байта HTML. При RTT 150 мс это больше полсекунды «пустого» ожидания.',
    },
    { text: 'Ширина канала на мобильных всегда больше, чем на проводе', explain: 'Нет, дело не в ширине: маленький HTML упирается в задержку, а не в пропускную способность.' },
    { text: 'RTT влияет только на видео', explain: 'RTT влияет на каждый новый запрос и каждое соединение.' },
  ],
});

export const parseQuery = exercise({
  id: 'parse-query',
  title: 'Разбери query-строку',
  level: 'J',
  starter: `
// Верни объект с параметрами из URL.
// Повторяющиеся ключи собирай в массив, значения декодируй.
function parseQuery(url) {
  // твой код
}
`,
  solution: `
function parseQuery(url) {
  const params = new URL(url).searchParams;
  const result = {};
  for (const [key, value] of params) {
    if (key in result) {
      result[key] = [].concat(result[key], value);
    } else {
      result[key] = value;
    }
  }
  return result;
}
`,
  tests: `
describe('parseQuery', () => {
  it('простые параметры', () => {
    expect(parseQuery('https://a.dev/search?q=react&page=2')).toEqual({ q: 'react', page: '2' });
  });
  it('без параметров — пустой объект', () => {
    expect(parseQuery('https://a.dev/')).toEqual({});
  });
  it('декодирует значения', () => {
    expect(parseQuery('https://a.dev/?name=%D0%94%D0%B8%D0%BC%D0%B0&q=a+b')).toEqual({ name: 'Дима', q: 'a b' });
  });
  it('повторяющиеся ключи → массив', () => {
    expect(parseQuery('https://a.dev/?tag=js&tag=css&tag=html')).toEqual({ tag: ['js', 'css', 'html'] });
  });
  it('игнорирует hash', () => {
    expect(parseQuery('https://a.dev/?a=1#section')).toEqual({ a: '1' });
  });
});
`,
  hints: [
    'Не парси руками: в JS есть встроенный класс `URL`, у него есть свойство `searchParams`.',
    '`URLSearchParams` итерируемый: `for (const [key, value] of params)`.',
    'Для повторов проверь, есть ли ключ в результате, и превращай значение в массив: `[].concat(old, value)`.',
  ],
});
