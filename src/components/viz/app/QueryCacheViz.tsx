import { useEffect, useRef, useState } from 'react';

interface Entry {
  hasData: boolean;
  updatedAt: number;
  fetchingUntil: number | null;
  observers: number;
  inactiveSince: number | null;
}

const FETCH_MS = 1000;
const empty = (): Entry => ({ hasData: false, updatedAt: 0, fetchingUntil: null, observers: 0, inactiveSince: null });

/** Жизнь записи кэша TanStack Query: fresh → stale → inactive → удалена. Время идёт по-настоящему. */
export function QueryCacheViz() {
  const [staleTime, setStaleTime] = useState(3000);
  const [gcTime, setGcTime] = useState(5000);
  const [now, setNow] = useState(0);
  const [entry, setEntry] = useState<Entry | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const start = useRef(performance.now());

  useEffect(() => {
    const id = setInterval(() => setNow(performance.now() - start.current), 100);
    return () => clearInterval(id);
  }, []);

  const push = (line: string) => setLog((l) => [...l, `${(now / 1000).toFixed(1)}с  ${line}`].slice(-5));

  // завершение запроса и сборка мусора
  useEffect(() => {
    if (!entry) return;
    if (entry.fetchingUntil !== null && now >= entry.fetchingUntil) {
      setEntry({ ...entry, hasData: true, updatedAt: entry.fetchingUntil, fetchingUntil: null });
      push('ответ получен → данные свежие');
    } else if (entry.observers === 0 && entry.inactiveSince !== null && now - entry.inactiveSince >= gcTime) {
      setEntry(null);
      push(`gcTime истёк → запись удалена из кэша`);
    }
  });

  const isStale = (e: Entry) => !e.hasData || now - e.updatedAt >= staleTime;

  function fetchIfNeeded(e: Entry, reason: string): Entry {
    if (e.fetchingUntil !== null) {
      push(`${reason}: запрос уже идёт → дедупликация, новый не нужен`);
      return e;
    }
    if (!isStale(e)) {
      push(`${reason}: данные свежие → из кэша без запроса`);
      return e;
    }
    push(`${reason}: ${e.hasData ? 'данные устарели → показываем старые и обновляем в фоне' : 'данных нет → загрузка'}`);
    return { ...e, fetchingUntil: now + FETCH_MS };
  }

  function mount() {
    const e = entry ?? empty();
    setEntry(fetchIfNeeded({ ...e, observers: e.observers + 1, inactiveSince: null }, 'useQuery смонтирован'));
  }
  function unmount() {
    if (!entry || entry.observers === 0) return;
    const observers = entry.observers - 1;
    setEntry({ ...entry, observers, inactiveSince: observers === 0 ? now : null });
    push(observers === 0 ? 'последний наблюдатель ушёл → запись неактивна, пошёл gcTime' : 'наблюдателей стало меньше');
  }
  function focus() {
    if (!entry || entry.observers === 0) return push('фокус окна: активных запросов нет');
    setEntry(fetchIfNeeded(entry, 'фокус окна'));
  }
  function invalidate() {
    if (!entry) return;
    push('invalidateQueries → запись устарела');
    const e = { ...entry, updatedAt: -Infinity };
    setEntry(e.observers > 0 ? { ...e, fetchingUntil: e.fetchingUntil ?? now + FETCH_MS } : e);
  }

  let status = 'нет в кэше';
  let tone = 'none';
  if (entry) {
    if (entry.fetchingUntil !== null) [status, tone] = [entry.hasData ? 'fetching (фон)' : 'loading', 'fetch'];
    else if (entry.observers === 0) [status, tone] = ['inactive', 'inactive'];
    else if (isStale(entry)) [status, tone] = ['stale', 'stale'];
    else [status, tone] = ['fresh', 'fresh'];
  }
  const age = entry?.hasData ? now - entry.updatedAt : 0;
  const pct = (v: number, max: number) => `${Math.min(100, max === 0 ? 100 : (v / max) * 100)}%`;

  return (
    <figure className="viz query-cache">
      <figcaption className="viz-title">Запись кэша ['user', 1]: время идёт</figcaption>
      <div className="qc-sliders">
        <label>
          staleTime: <strong>{staleTime / 1000} с</strong>
          <input type="range" min={0} max={10000} step={1000} value={staleTime} onChange={(e) => setStaleTime(+e.target.value)} />
        </label>
        <label>
          gcTime: <strong>{gcTime / 1000} с</strong>
          <input type="range" min={1000} max={15000} step={1000} value={gcTime} onChange={(e) => setGcTime(+e.target.value)} />
        </label>
      </div>
      <div className={`qc-status qc-${tone}`}>
        <span className="qc-badge">{status}</span>
        <span className="muted small">наблюдателей: {entry?.observers ?? 0}</span>
      </div>
      <div className="qc-bars">
        <div className="qc-bar-label">возраст данных / staleTime</div>
        <div className="qc-track">
          <span className="qc-fill qc-fill-age" style={{ width: entry?.hasData ? pct(age, staleTime) : '0%' }} />
        </div>
        <div className="qc-bar-label">без наблюдателей / gcTime</div>
        <div className="qc-track">
          <span
            className="qc-fill qc-fill-gc"
            style={{ width: entry && entry.inactiveSince !== null ? pct(now - entry.inactiveSince, gcTime) : '0%' }}
          />
        </div>
      </div>
      <div className="viz-controls qc-actions">
        <button className="btn btn-primary" onClick={mount}>
          + компонент
        </button>
        <button className="btn" onClick={unmount} disabled={!entry || entry.observers === 0}>
          − компонент
        </button>
        <button className="btn" onClick={focus}>
          фокус окна
        </button>
        <button className="btn" onClick={invalidate} disabled={!entry}>
          invalidate
        </button>
      </div>
      <div className="cm-log" aria-live="polite">
        {log.length === 0 ? <span className="muted">Добавь компонент с useQuery.</span> : log.map((l, i) => <div key={i}>{l}</div>)}
      </div>
    </figure>
  );
}
