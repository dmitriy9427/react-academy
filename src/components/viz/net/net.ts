// Модели сетевого водопада: из чего складывается время одного запроса (урок 00/01) и сколько стоит загрузить
// много мелких файлов по HTTP/1.1 и по HTTP/2 (урок 00/02). Время — в миллисекундах, RTT задаёт пользователь.

export type Proto = 'http' | 'tls12' | 'tls13' | 'tls13-0rtt' | 'h3' | 'h3-0rtt';

export interface ConnOptions {
  /** Время туда-обратно до сервера (и до DNS-резолвера — упрощение), мс */
  rtt: number;
  dnsCached: boolean;
  /** Соединение к этому хосту уже открыто (keep-alive): ни DNS, ни рукопожатий */
  reused: boolean;
  proto: Proto;
  /** Сколько сервер думает над ответом, мс */
  serverMs: number;
  /** Размер HTML, байт */
  size: number;
}

export type PhaseKind = 'queue' | 'dns' | 'tcp' | 'tls' | 'quic' | 'wait' | 'download';

export interface Phase {
  kind: PhaseKind;
  /** Подпись как во вкладке Timing в DevTools */
  label: string;
  start: number;
  end: number;
  /** Сколько кругов до сервера и обратно в этой фазе */
  rtts: number;
  note: string;
}

/** Начальное окно TCP: 10 сегментов по 1460 байт (RFC 6928) — столько сервер шлёт до первого подтверждения. */
export const INIT_WINDOW = 10 * 1460;

/**
 * Сколько кругов нужно, чтобы получить `size` байт на новом соединении: окно каждый круг удваивается
 * (медленный старт). После k кругов пришло INIT_WINDOW · (2^k − 1) байт.
 */
export function slowStartRounds(size: number): number {
  let rounds = 1;
  while (INIT_WINDOW * (2 ** rounds - 1) < size) rounds++;
  return rounds;
}

const HANDSHAKE: Record<Proto, { tcp: number; tls: number; quic: number }> = {
  http: { tcp: 1, tls: 0, quic: 0 },
  tls12: { tcp: 1, tls: 2, quic: 0 },
  tls13: { tcp: 1, tls: 1, quic: 0 },
  'tls13-0rtt': { tcp: 1, tls: 0, quic: 0 },
  h3: { tcp: 0, tls: 0, quic: 1 },
  'h3-0rtt': { tcp: 0, tls: 0, quic: 0 },
};

/** Фазы одного запроса HTML: DNS → соединение → TLS → ожидание первого байта → загрузка. */
export function connectionPhases(o: ConnOptions): { phases: Phase[]; ttfb: number; total: number; rtts: number } {
  const phases: Phase[] = [];
  let t = 0;
  const add = (kind: PhaseKind, label: string, rtts: number, extra: number, note: string) => {
    const end = t + rtts * o.rtt + extra;
    phases.push({ kind, label, start: t, end, rtts, note });
    t = end;
  };

  if (!o.reused && !o.dnsCached) {
    add('dns', 'DNS Lookup', 1, 0, 'Имя хоста превращается в IP-адрес: запрос к DNS-резолверу и ответ — один круг (если у резолвера ответ уже в кэше).');
  }
  if (!o.reused) {
    const h = HANDSHAKE[o.proto];
    if (h.tcp) add('tcp', 'Initial connection', h.tcp, 0, 'TCP-рукопожатие SYN → SYN-ACK → ACK. Данные можно слать сразу вместе с ACK, поэтому это один круг.');
    if (h.tls) {
      add('tls', 'SSL', h.tls, 0, o.proto === 'tls12'
        ? 'TLS 1.2: два круга — сначала договориться об алгоритмах и получить сертификат, потом обменяться ключами.'
        : 'TLS 1.3: клиент сразу присылает свою часть ключа, поэтому договорились за один круг.');
    }
    if (h.quic) add('quic', 'QUIC + TLS', h.quic, 0, 'HTTP/3: QUIC совмещает установку соединения и TLS 1.3 в одном круге.');
  }
  const zeroRtt = !o.reused && (o.proto === 'tls13-0rtt' || o.proto === 'h3-0rtt');
  add('wait', 'Waiting for server response', 1, o.serverMs, zeroRtt
    ? '0-RTT: запрос ушёл вместе с первым сообщением TLS, ключ взят из прошлого визита. Круг на запрос и ответ плюс работа сервера.'
    : 'Запрос дошёл до сервера (полкруга), сервер подумал, первый байт ответа вернулся (ещё полкруга). Это TTFB.');
  const ttfb = t;
  const extraRounds = o.reused ? 0 : slowStartRounds(o.size) - 1;
  add('download', 'Content Download', extraRounds, 0, extraRounds
    ? `Медленный старт TCP: первый круг привёз ${INIT_WINDOW} байт, дальше окно удваивается — ещё ${extraRounds} круг(а) за остальным.`
    : o.reused
      ? 'На открытом соединении окно уже разогнано: весь ответ приходит сразу (модель не учитывает ширину канала).'
      : `Ответ помещается в начальное окно (${INIT_WINDOW} байт) и приходит одним кругом вместе с первым байтом.`);
  const rtts = phases.reduce((sum, p) => sum + p.rtts, 0);
  return { phases, ttfb, total: t, rtts };
}

export interface MuxOptions {
  rtt: number;
  protocol: 'h1' | 'h2';
  files: number;
  /** Сколько качается один мелкий файл, мс (канал не узкое место) */
  downloadMs: number;
}

export interface MuxRow {
  label: string;
  /** Номер соединения, по которому идёт файл */
  conn: number;
  phases: Phase[];
}

/** Максимум соединений к одному хосту у браузера по HTTP/1.1 (Chrome, Firefox, Safari). */
export const H1_CONNECTIONS = 6;

/**
 * N мелких файлов с одного хоста. DNS в кэше, TLS 1.3: рукопожатие — 2 круга.
 * HTTP/1.1: до 6 соединений, на каждом файлы строго по очереди (запрос → ответ → следующий запрос).
 * HTTP/2: одно соединение, все запросы уходят сразу, ответы перемешиваются в одном потоке.
 */
export function muxTimeline(o: MuxOptions): { rows: MuxRow[]; total: number; connections: number } {
  const hs = 2 * o.rtt;
  const rows: MuxRow[] = [];
  const conns = o.protocol === 'h1' ? Math.min(H1_CONNECTIONS, o.files) : 1;
  for (let i = 0; i < o.files; i++) {
    const conn = o.protocol === 'h1' ? i % H1_CONNECTIONS : 0;
    const slot = o.protocol === 'h1' ? Math.floor(i / H1_CONNECTIONS) : 0;
    const phases: Phase[] = [];
    const firstOnConn = slot === 0 && (o.protocol === 'h1' || i === 0);
    if (firstOnConn) {
      phases.push({ kind: 'tcp', label: 'Initial connection', start: 0, end: o.rtt, rtts: 1, note: 'Новое соединение: TCP.' });
      phases.push({ kind: 'tls', label: 'SSL', start: o.rtt, end: hs, rtts: 1, note: 'TLS 1.3.' });
    }
    const start = o.protocol === 'h1' ? hs + slot * (o.rtt + o.downloadMs) : hs;
    if (!firstOnConn) {
      phases.push({ kind: 'queue', label: 'Stalled', start: 0, end: start, rtts: 0, note: o.protocol === 'h1'
        ? 'Все 6 соединений заняты: файл ждёт, пока освободится своё.'
        : 'Ждёт открытия единственного соединения.' });
    }
    phases.push({ kind: 'wait', label: 'Waiting for server response', start, end: start + o.rtt, rtts: 1, note: 'Запрос и первый байт ответа.' });
    phases.push({ kind: 'download', label: 'Content Download', start: start + o.rtt, end: start + o.rtt + o.downloadMs, rtts: 0, note: 'Тело файла.' });
    rows.push({ label: `file-${i + 1}.js`, conn, phases });
  }
  const total = Math.max(0, ...rows.map((r) => r.phases[r.phases.length - 1].end));
  return { rows, total, connections: conns };
}
