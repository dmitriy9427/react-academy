import { useState } from 'react';
import { connectionPhases, muxTimeline, type Phase, type Proto } from './net';

const PROTOS: { value: Proto; label: string }[] = [
  { value: 'http', label: 'http:// без TLS' },
  { value: 'tls12', label: 'HTTPS, TLS 1.2' },
  { value: 'tls13', label: 'HTTPS, TLS 1.3' },
  { value: 'tls13-0rtt', label: 'TLS 1.3, 0-RTT (повторный визит)' },
  { value: 'h3', label: 'HTTP/3 (QUIC)' },
  { value: 'h3-0rtt', label: 'HTTP/3, 0-RTT' },
];

const PRESETS = [
  { label: 'оптика, свой город', rtt: 10 },
  { label: 'Wi-Fi, другая страна', rtt: 60 },
  { label: '4G', rtt: 100 },
  { label: '3G / слабый сигнал', rtt: 300 },
];

const SIZES = [
  { label: '10 КБ', value: 10_000 },
  { label: '50 КБ', value: 50_000 },
  { label: '200 КБ', value: 200_000 },
];

const RU: Record<Phase['kind'], string> = {
  queue: 'ждёт соединения',
  dns: 'DNS',
  tcp: 'TCP',
  tls: 'TLS',
  quic: 'QUIC',
  wait: 'ожидание ответа',
  download: 'загрузка',
};

/** Круглая верхняя граница шкалы: 100, 200, 500, 1000, 2000… */
function niceCeil(ms: number) {
  for (const step of [100, 200, 250, 500, 1000, 1500, 2000, 2500, 3000, 4000, 5000]) if (ms <= step) return step;
  return Math.ceil(ms / 1000) * 1000;
}

const fmt = (ms: number) => `${Math.round(ms)} мс`;

function Axis({ scale }: { scale: number }) {
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * scale);
  return (
    <div className="nw-row nw-axis" aria-hidden>
      <span />
      <span className="nw-track nw-ticks">
        {ticks.map((t, i) => (
          <span key={i} className="nw-tick" style={{ left: `${(t / scale) * 100}%` }}>
            {Math.round(t)}
          </span>
        ))}
      </span>
      <span className="nw-ms">мс</span>
    </div>
  );
}

/**
 * Сетевой водопад как во вкладке Network в DevTools.
 * mode="connection" — фазы одного запроса (урок 00/01); mode="multiplex" — много файлов по HTTP/1.1 и HTTP/2 (00/02).
 */
export function NetWaterfall({ mode = 'connection', title }: { mode?: 'connection' | 'multiplex'; title?: string }) {
  return mode === 'connection' ? <Connection title={title} /> : <Multiplex title={title} />;
}

function Connection({ title }: { title?: string }) {
  const [rtt, setRtt] = useState(100);
  const [proto, setProto] = useState<Proto>('tls13');
  const [dnsCached, setDnsCached] = useState(false);
  const [reused, setReused] = useState(false);
  const [serverMs, setServerMs] = useState(50);
  const [size, setSize] = useState(10_000);
  const [active, setActive] = useState<Phase['kind'] | null>(null);

  const opts = { rtt, proto, dnsCached, reused, serverMs, size };
  const r = connectionPhases(opts);
  // Шкала — по самому медленному варианту с тем же RTT: при переключениях полосы заметно укорачиваются
  const worst = connectionPhases({ ...opts, proto: 'tls12', dnsCached: false, reused: false });
  const scale = niceCeil(worst.total);
  const pct = (ms: number) => `${(ms / scale) * 100}%`;
  const note = r.phases.find((p) => p.kind === active)?.note ?? 'Наведи на строку или нажми на неё — появится пояснение.';

  return (
    <figure className="viz net-waterfall">
      <figcaption className="viz-title">{title ?? 'Из чего складывается время запроса'}</figcaption>

      <div className="nw-controls">
        <div className="nw-presets" role="group" aria-label="Тип сети">
          {PRESETS.map((p) => (
            <button key={p.rtt} type="button" className={`chip ${p.rtt === rtt ? 'active' : ''}`} onClick={() => setRtt(p.rtt)}>
              {p.label} · {p.rtt} мс
            </button>
          ))}
        </div>
        <label className="nw-field">
          <span>RTT: {rtt} мс</span>
          <input type="range" min={5} max={400} step={5} value={rtt} onChange={(e) => setRtt(Number(e.target.value))} />
        </label>
        <label className="nw-field">
          <span>Сервер думает: {serverMs} мс</span>
          <input type="range" min={0} max={300} step={10} value={serverMs} onChange={(e) => setServerMs(Number(e.target.value))} />
        </label>
        <label className="nw-field">
          <span>Протокол</span>
          <select value={proto} onChange={(e) => setProto(e.target.value as Proto)}>
            {PROTOS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <label className="nw-field">
          <span>Размер HTML</span>
          <select value={size} onChange={(e) => setSize(Number(e.target.value))}>
            {SIZES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label className="nw-check">
          <input type="checkbox" checked={dnsCached} disabled={reused} onChange={(e) => setDnsCached(e.target.checked)} /> DNS уже в кэше
        </label>
        <label className="nw-check">
          <input type="checkbox" checked={reused} onChange={(e) => setReused(e.target.checked)} /> соединение уже открыто (keep-alive)
        </label>
      </div>

      <div className="nw-rows" onMouseLeave={() => setActive(null)}>
        {r.phases.map((p) => (
          <button
            key={p.kind}
            type="button"
            className={`nw-row nw-phase ${active === p.kind ? 'active' : ''}`}
            onMouseEnter={() => setActive(p.kind)}
            onFocus={() => setActive(p.kind)}
            onClick={() => setActive(p.kind)}
          >
            <span className="nw-label">
              <b>{RU[p.kind]}</b>
              <small>{p.label}</small>
            </span>
            <span className="nw-track">
              <span className={`nw-bar nw-${p.kind}`} style={{ left: pct(p.start), width: pct(Math.max(p.end - p.start, scale / 200)) }} />
            </span>
            <span className="nw-ms">
              {fmt(p.end - p.start)}
              <small>{p.rtts ? `${p.rtts} RTT` : '—'}</small>
            </span>
          </button>
        ))}
        <Axis scale={scale} />
      </div>

      <div className="nw-summary">
        <span>
          Первый байт (TTFB): <b>{fmt(r.ttfb)}</b>
        </span>
        <span>
          Весь HTML: <b>{fmt(r.total)}</b>
        </span>
        <span>
          Кругов до сервера: <b>{r.rtts}</b>
        </span>
      </div>
      <p className="viz-note">{note}</p>
    </figure>
  );
}

function Multiplex({ title }: { title?: string }) {
  const [rtt, setRtt] = useState(100);
  const [files, setFiles] = useState(12);
  const [protocol, setProtocol] = useState<'h1' | 'h2'>('h1');
  const downloadMs = 10;
  const r = muxTimeline({ rtt, files, protocol, downloadMs });
  const h1 = muxTimeline({ rtt, files, protocol: 'h1', downloadMs });
  const h2 = muxTimeline({ rtt, files, protocol: 'h2', downloadMs });
  const scale = niceCeil(Math.max(h1.total, h2.total));
  const pct = (ms: number) => `${(ms / scale) * 100}%`;

  return (
    <figure className="viz net-waterfall">
      <figcaption className="viz-title">{title ?? `${files} мелких файлов с одного сервера`}</figcaption>
      <div className="nw-controls">
        <div className="nw-presets" role="group" aria-label="Протокол">
          {(['h1', 'h2'] as const).map((p) => (
            <button key={p} type="button" className={`chip ${p === protocol ? 'active' : ''}`} onClick={() => setProtocol(p)}>
              {p === 'h1' ? 'HTTP/1.1 — до 6 соединений' : 'HTTP/2 — одно соединение'}
            </button>
          ))}
        </div>
        <label className="nw-field">
          <span>RTT: {rtt} мс</span>
          <input type="range" min={10} max={400} step={10} value={rtt} onChange={(e) => setRtt(Number(e.target.value))} />
        </label>
        <label className="nw-field">
          <span>Файлов: {files}</span>
          <input type="range" min={1} max={30} step={1} value={files} onChange={(e) => setFiles(Number(e.target.value))} />
        </label>
      </div>
      <div className="nw-rows nw-mux">
        {r.rows.map((row) => (
          <div key={row.label} className="nw-row">
            <span className="nw-label">
              <b>{row.label}</b>
              <small>соединение {row.conn + 1}</small>
            </span>
            <span className="nw-track">
              {row.phases.map((p) => (
                <span key={p.kind} title={`${RU[p.kind]}: ${fmt(p.end - p.start)}`} className={`nw-bar nw-${p.kind}`} style={{ left: pct(p.start), width: pct(Math.max(p.end - p.start, scale / 200)) }} />
              ))}
            </span>
            <span className="nw-ms">{fmt(row.phases[row.phases.length - 1].end)}</span>
          </div>
        ))}
        <Axis scale={scale} />
      </div>
      <div className="nw-legend" aria-hidden>
        {(['queue', 'tcp', 'tls', 'wait', 'download'] as const).map((k) => (
          <span key={k}>
            <i className={`nw-${k}`} /> {RU[k]}
          </span>
        ))}
      </div>
      <div className="nw-summary">
        <span>
          HTTP/1.1: <b>{fmt(h1.total)}</b>
        </span>
        <span>
          HTTP/2: <b>{fmt(h2.total)}</b>
        </span>
        <span>
          Соединений сейчас: <b>{r.connections}</b>
        </span>
      </div>
      <p className="viz-note">
        Мелкие файлы, канал не узкое место. HTTP/1.1: на соединении следующий запрос уходит только после ответа на
        предыдущий, поэтому файлы идут заходами по 6. HTTP/2: все запросы уходят сразу по одному соединению.
      </p>
    </figure>
  );
}
