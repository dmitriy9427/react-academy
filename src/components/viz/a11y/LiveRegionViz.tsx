import { useEffect, useRef, useState } from 'react';

type Politeness = 'polite' | 'assertive';

/**
 * Живой регион и «скринридер-наблюдатель». Наблюдатель — настоящий MutationObserver: он объявляет изменения только
 * внутри регионов, которые уже были в DOM до изменения, как делают NVDA, JAWS и VoiceOver.
 */
export function LiveRegionViz() {
  const [preMounted, setPreMounted] = useState(false);
  const [resetTrick, setResetTrick] = useState(false);
  const [politeness, setPoliteness] = useState<Politeness>('polite');
  const [msg, setMsg] = useState('');
  const [log, setLog] = useState<{ text: string; tone: 'ok' | 'bad' | 'muted' }[]>([]);
  const stage = useRef<HTMLDivElement>(null);
  const known = useRef(new WeakSet<Element>());
  const mutated = useRef(false);
  const timers = useRef<number[]>([]);

  const push = (text: string, tone: 'ok' | 'bad' | 'muted') => setLog((l) => [...l, { text, tone }].slice(-6));

  // Запоминаем регионы, которые есть в DOM сейчас; новые регионы «скринридер» не слушает.
  const snapshot = () => {
    stage.current?.querySelectorAll('[aria-live]').forEach((el) => known.current.add(el));
  };

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    snapshot();
    const mo = new MutationObserver((records) => {
      mutated.current = true;
      const announced = new Set<Element>();
      for (const r of records) {
        const target = r.target instanceof Element ? r.target : r.target.parentElement;
        const region = target?.closest('[aria-live]');
        if (region && region !== el && el.contains(region)) {
          if (announced.has(region)) continue;
          announced.add(region);
          const text = region.textContent?.trim() ?? '';
          if (!known.current.has(region)) {
            push('Регион появился в DOM вместе с текстом — скринридер ещё не подписан на него. Чаще всего: тишина.', 'bad');
          } else if (text) {
            const level = region.getAttribute('aria-live');
            push(`🔊 ${level === 'assertive' ? 'сразу, перебивая' : 'в паузе'}: «${text}»`, 'ok');
          } else {
            push('регион очищен — пустую строку не читают', 'muted');
          }
        }
        r.addedNodes.forEach((n) => {
          if (n instanceof Element && n.matches('[aria-live]') && !announced.has(n)) {
            announced.add(n);
            push('Регион вставлен в DOM вместе с текстом — скринридер ещё не подписан на него. Чаще всего: тишина.', 'bad');
          }
        });
      }
      snapshot();
    });
    mo.observe(el, { childList: true, subtree: true, characterData: true });
    const pending = timers.current;
    return () => {
      mo.disconnect();
      pending.forEach(clearTimeout);
    };
  }, []);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  function save() {
    mutated.current = false;
    if (resetTrick && msg) {
      setMsg('');
      later(() => setMsg('Сохранено'), 100);
    } else {
      setMsg('Сохранено');
    }
    later(() => {
      if (!mutated.current) push('setMsg("Сохранено") — то же значение, React не трогает DOM. Мутаций нет — тишина.', 'bad');
    }, 160);
  }

  const role = politeness === 'polite' ? 'status' : 'alert';
  const regionProps = { role, 'aria-live': politeness, 'aria-atomic': true, className: 'lrv-region' } as const;

  return (
    <figure className="viz lrv">
      <figcaption className="viz-title">Живые регионы: что услышит скринридер</figcaption>
      <div className="lrv-controls">
        <label className="cm-check">
          <input
            type="checkbox"
            checked={preMounted}
            onChange={(e) => {
              setPreMounted(e.target.checked);
              setMsg('');
            }}
          />{' '}
          регион в DOM заранее
        </label>
        <label className="cm-check">
          <input type="checkbox" checked={resetTrick} onChange={(e) => setResetTrick(e.target.checked)} /> повтор: очистить и
          записать через 100 мс
        </label>
        <fieldset className="lrv-radios">
          <legend className="ma-h">aria-live</legend>
          {(['polite', 'assertive'] as const).map((p) => (
            <label key={p} className="cm-check">
              <input type="radio" name="lrv-politeness" checked={politeness === p} onChange={() => (setPoliteness(p), setMsg(''))} />{' '}
              <code>{p}</code> ({p === 'polite' ? 'role="status"' : 'role="alert"'})
            </label>
          ))}
        </fieldset>
      </div>
      <div className="viz-controls">
        <button type="button" className="btn btn-primary" onClick={save}>
          Сохранить
        </button>
        <button type="button" className="btn" onClick={() => setMsg('')}>
          Убрать сообщение
        </button>
        <button type="button" className="btn" onClick={() => setLog([])}>
          Очистить журнал
        </button>
      </div>
      <div className="lrv-grid">
        <div className="lrv-col">
          <div className="ma-h">DOM</div>
          <pre className="sm-pre">
            {preMounted
              ? `<div role="${role}" aria-live="${politeness}">\n  ${msg || ''}\n</div>`
              : msg
                ? `{msg && (\n  <div role="${role}">${msg}</div>\n)}`
                : '{msg && …}  // региона нет'}
          </pre>
          <div ref={stage} className="lrv-stage">
            {preMounted ? <div {...regionProps}>{msg}</div> : msg ? <div {...regionProps}>{msg}</div> : null}
          </div>
        </div>
        <div className="lrv-col">
          <div className="ma-h">журнал «скринридера»</div>
          <ul className="lrv-log">
            {log.length === 0 ? (
              <li className="muted">Нажми «Сохранить» дважды в разных режимах.</li>
            ) : (
              log.map((l, i) => (
                <li key={i} className={`lrv-${l.tone}`}>
                  {l.text}
                </li>
              ))
            )}
          </ul>
        </div>
      </div>
      <div className="viz-note">
        Надёжный рецепт: регион рендерится пустым <b>при загрузке страницы</b> и живёт всегда, меняется только его текст. Повтор
        того же сообщения не меняет DOM — поэтому его сначала очищают (или чередуют невидимый символ). Сообщение в этом
        примере — настоящий живой регион: со включённым скринридером ты его действительно услышишь.
      </div>
    </figure>
  );
}
