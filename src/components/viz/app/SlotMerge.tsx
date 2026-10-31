import { useState } from 'react';

interface Row {
  prop: string;
  slot: string;
  child: string;
  result: string;
  rule: string;
}

const ROWS: Row[] = [
  { prop: 'className', slot: '"btn"', child: '"link"', result: '"btn link"', rule: 'склеиваются' },
  { prop: 'style', slot: '{ color: red }', child: '{ color: blue, margin: 4 }', result: '{ color: blue, margin: 4 }', rule: 'объединяются, ребёнок побеждает' },
  { prop: 'onClick', slot: 'track', child: 'log', result: '(e) => { log(e); track(e) }', rule: 'вызываются оба: сначала ребёнка' },
  { prop: 'href', slot: '—', child: '"/docs"', result: '"/docs"', rule: 'обычный prop: ребёнок побеждает' },
  { prop: 'ref', slot: 'buttonRef', child: 'linkRef', result: 'composeRefs(buttonRef, linkRef)', rule: 'оба получают узел' },
];

const CODE = `<Button asChild className="btn" onClick={track}>
  <a href="/docs" className="link" onClick={log}>Документация</a>
</Button>`;

/** asChild: Button не рендерит свой тег, а сливает свои props в единственного ребёнка. */
export function SlotMerge() {
  const [asChild, setAsChild] = useState(true);
  const [calls, setCalls] = useState<string[]>([]);

  const output = asChild
    ? '<a href="/docs" class="btn link">Документация</a>'
    : '<button class="btn">\n  <a href="/docs" class="link">Документация</a>\n</button>';

  return (
    <figure className="viz slot-merge">
      <figcaption className="viz-title">asChild и Slot: слияние props</figcaption>
      <div className="viz-controls">
        <label className="cm-check">
          <input
            type="checkbox"
            checked={asChild}
            onChange={(e) => {
              setAsChild(e.target.checked);
              setCalls([]);
            }}
          />{' '}
          asChild
        </label>
      </div>
      <div className="sm-grid">
        <div>
          <div className="ma-h">JSX</div>
          <pre className="sm-pre">{asChild ? CODE : CODE.replace(' asChild', '')}</pre>
        </div>
        <div>
          <div className="ma-h">DOM</div>
          <pre className={`sm-pre ${asChild ? 'ok' : 'bad'}`}>{output}</pre>
          {!asChild && <div className="sm-warn">Ссылка внутри кнопки — невалидный HTML: интерактивный элемент в интерактивном.</div>}
        </div>
      </div>
      {asChild && (
        <div className="table-wrap">
          <table className="sm-table">
            <thead>
              <tr>
                <th>prop</th>
                <th>у Slot (Button)</th>
                <th>у ребёнка</th>
                <th>итог</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r) => (
                <tr key={r.prop}>
                  <td>
                    <code>{r.prop}</code>
                  </td>
                  <td>
                    <code>{r.slot}</code>
                  </td>
                  <td>
                    <code>{r.child}</code>
                  </td>
                  <td>
                    <code>{r.result}</code>
                    <div className="muted small">{r.rule}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="viz-foot">
        <div className="viz-note">
          {calls.length ? `Вызовы: ${calls.join(' → ')}` : 'Кликни по элементу, чтобы увидеть порядок обработчиков.'}
        </div>
        <div className="viz-controls">
          <button
            className="btn btn-primary"
            onClick={() => setCalls(asChild ? ['log (ребёнок)', 'track (Slot)'] : ['log (ссылка)', 'track (всплытие до button)'])}
          >
            Клик
          </button>
        </div>
      </div>
    </figure>
  );
}
