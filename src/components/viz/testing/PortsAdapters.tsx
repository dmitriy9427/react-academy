import { useState } from 'react';

const PORTS = [
  { port: 'OrderRepo', prod: 'PostgresOrderRepo', test: 'InMemoryOrderRepo (fake)', side: 'right' },
  { port: 'PaymentGateway', prod: 'StripeGateway', test: 'stub: { charge: () => ok }', side: 'right' },
  { port: 'Mailer', prod: 'SmtpMailer', test: 'spy: vi.fn()', side: 'right' },
  { port: 'Clock', prod: 'systemClock: () => Date.now()', test: 'fixedClock: () => 1_700_000_000_000', side: 'left' },
  { port: 'HTTP-вход', prod: 'Express-роут POST /orders', test: 'прямой вызов placeOrder(...)', side: 'left' },
];

/** Порты и адаптеры: ядро не знает, с чем работает — с продом или с тестом. */
export function PortsAdapters() {
  const [mode, setMode] = useState<'prod' | 'test'>('prod');
  const [hover, setHover] = useState<number | null>(null);
  const col = (side: string) =>
    PORTS.map((p, i) => ({ ...p, i })).filter((p) => p.side === side);

  const adapter = (p: (typeof PORTS)[number] & { i: number }) => (
    <div
      key={p.port}
      className={`pa-row ${hover === p.i ? 'active' : ''}`}
      onMouseEnter={() => setHover(p.i)}
      onMouseLeave={() => setHover(null)}
    >
      <span className={`pa-adapter ${mode}`}>{mode === 'prod' ? p.prod : p.test}</span>
      <span className="pa-link" aria-hidden>
        ⟷
      </span>
      <span className="pa-port">{p.port}</span>
    </div>
  );

  return (
    <figure className="viz ports-adapters">
      <figcaption className="viz-title">Порты и адаптеры (гексагональная архитектура)</figcaption>
      <div className="viz-controls">
        <button className={`chip ${mode === 'prod' ? 'active' : ''}`} onClick={() => setMode('prod')}>
          продакшен
        </button>
        <button className={`chip ${mode === 'test' ? 'active' : ''}`} onClick={() => setMode('test')}>
          тест
        </button>
      </div>
      <div className="pa-stage">
        <div className="pa-side">{col('left').map(adapter)}</div>
        <div className="pa-core">
          <strong>Ядро</strong>
          <code>placeOrder(order, deps)</code>
          <span className="small muted">бизнес-правила, без import сети, БД и Date</span>
        </div>
        <div className="pa-side pa-right">{col('right').map(adapter)}</div>
      </div>
      <div className="viz-note">
        Ядро зависит от <strong>портов</strong> — интерфейсов, которые оно само объявило. Снаружи к портам подключаются
        <strong> адаптеры</strong>: в проде — Postgres и Stripe, в тесте — fake и stub. Переключи режим: ядро не меняется ни на
        символ. Это и делает его тестируемым без единого <code>vi.mock</code>.
      </div>
    </figure>
  );
}
