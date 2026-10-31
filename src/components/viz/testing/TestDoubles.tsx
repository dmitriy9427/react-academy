import { useState } from 'react';

type Kind = 'dummy' | 'stub' | 'spy' | 'mock' | 'fake';

interface Call {
  method: string;
  arg: string;
  ret: string;
}

const KINDS: Record<Kind, { title: string; what: string; checks: string; code: string }> = {
  dummy: {
    title: 'Dummy',
    what: 'Заглушка-пустышка: нужна только чтобы заполнить параметр. Её никогда не вызывают — в этом сценарии логгер не используется.',
    checks: 'Ничего. Если её вызовут — это сюрприз.',
    code: `const dummyLogger = {} as Logger;
new OrderService(paymentStub, mailer, dummyLogger);`,
  },
  stub: {
    title: 'Stub',
    what: 'Отдаёт заготовленные ответы на вызовы. Управляет входом SUT: «платёж прошёл», «платёж отклонён». Ничего не запоминает.',
    checks: 'Проверяем результат SUT (state verification), а не стаб.',
    code: `const payment = { charge: () => ({ ok: true, id: 'tx_1' }) };
expect(service.place(order).status).toBe('paid');`,
  },
  spy: {
    title: 'Spy',
    what: 'Стаб, который ещё и записывает вызовы. Проверка — после действия: «письмо отправили один раз, нужному адресату».',
    checks: 'Исходящие вызовы — после действия (vi.fn — это spy).',
    code: `const send = vi.fn();
service.place(order);
expect(send).toHaveBeenCalledWith('ann@x.io', expect.any(String));`,
  },
  mock: {
    title: 'Mock',
    what: 'Объект с заранее запрограммированными ожиданиями: он сам проверяет, что его вызвали правильно, и падает иначе. В строгом смысле (Мезарош) vi.fn — не mock, а spy; в обиходе «мок» — любой двойник.',
    checks: 'Ожидания задаются ДО действия, verify() — после.',
    code: `const mailer = strictMock<Mailer>();
mailer.expect('send').with('ann@x.io').times(1);
service.place(order);
mailer.verify(); // упадёт при лишнем или недостающем вызове`,
  },
  fake: {
    title: 'Fake',
    what: 'Рабочая облегчённая реализация: репозиторий в памяти вместо БД, фейковые часы. Ведёт себя как настоящая зависимость, поэтому тесты не знают, КАК SUT её вызывает.',
    checks: 'Состояние фейка после действия: заказ сохранён и читается обратно.',
    code: `const repo = new InMemoryOrderRepo();
service.place(order);
expect(repo.findById(order.id)?.status).toBe('paid');`,
  },
};

/** Пять тестовых двойников на одном примере: OrderService и его зависимости. */
export function TestDoubles() {
  const [kind, setKind] = useState<Kind>('spy');
  const [calls, setCalls] = useState<Call[]>([]);
  const [store, setStore] = useState<string[]>([]);
  const [verdict, setVerdict] = useState<string | null>(null);
  const k = KINDS[kind];

  const run = () => {
    const n = calls.length + 1;
    const id = `order_${n}`;
    const next: Call[] = [...calls, { method: 'payment.charge', arg: `${100 * n}₽`, ret: kind === 'dummy' ? '—' : `{ ok: true }` }];
    if (kind !== 'dummy') next.push({ method: 'mailer.send', arg: 'ann@x.io', ret: 'undefined' });
    setCalls(next);
    if (kind === 'fake') setStore((s) => [...s, `${id}: paid`]);
    if (kind === 'mock') {
      const sends = next.filter((c) => c.method === 'mailer.send').length;
      setVerdict(sends === 1 ? '✓ verify(): ожидали 1 вызов send — был 1' : `✗ verify(): ожидали 1 вызов send — было ${sends}`);
    }
  };
  const pick = (next: Kind) => {
    setKind(next);
    setCalls([]);
    setStore([]);
    setVerdict(null);
  };

  return (
    <figure className="viz test-doubles">
      <figcaption className="viz-title">Тестовые двойники: кем заменить зависимость</figcaption>
      <div className="viz-controls td-tabs">
        {(Object.keys(KINDS) as Kind[]).map((key) => (
          <button key={key} className={`chip ${kind === key ? 'active' : ''}`} onClick={() => pick(key)}>
            {KINDS[key].title}
          </button>
        ))}
      </div>
      <div className="td-stage">
        <div className="td-box td-test">
          <div className="td-label">Тест</div>
          <button className="btn btn-primary" onClick={run}>
            service.place(order)
          </button>
        </div>
        <div className="td-arrow">→</div>
        <div className="td-box td-sut">
          <div className="td-label">SUT</div>
          <code>OrderService</code>
        </div>
        <div className="td-arrow">→</div>
        <div className={`td-box td-double td-${kind}`}>
          <div className="td-label">Двойник: {k.title}</div>
          {kind === 'dummy' && <div className="muted small">не вызывается</div>}
          {kind === 'stub' && <div className="small">charge() → всегда <code>{'{ ok: true }'}</code></div>}
          {(kind === 'spy' || kind === 'mock') && (
            <ol className="td-calls">
              {calls.length === 0 && <li className="muted">вызовов нет</li>}
              {calls.map((c, i) => (
                <li key={i}>
                  <code>
                    {c.method}({c.arg})
                  </code>
                </li>
              ))}
            </ol>
          )}
          {kind === 'fake' && (
            <div className="td-store">
              <div className="muted small">Map в памяти:</div>
              {store.length === 0 ? <div className="muted small">пусто</div> : store.map((r) => <code key={r}>{r}</code>)}
            </div>
          )}
          {verdict && <div className={verdict.startsWith('✓') ? 'td-ok' : 'td-fail'}>{verdict}</div>}
        </div>
      </div>
      <pre className="td-code">{k.code}</pre>
      <div className="viz-note">
        <strong>{k.title}:</strong> {k.what} <span className="muted">Что проверяем: {k.checks}</span>
      </div>
    </figure>
  );
}
