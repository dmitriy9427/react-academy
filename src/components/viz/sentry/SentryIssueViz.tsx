import { useMemo, useState } from 'react';
import { Chips, Legend } from '../modgraph/ModuleGraphViz';
import {
  BUNDLE_CODE,
  BUNDLE_FILE,
  EVENTS,
  PROD_STACK,
  SHOP_MAP,
  SHOP_SOURCES,
  fingerprint,
  groupEvents,
  groupKey,
  lookup,
  parseMappings,
  symbolicate,
  type ErrEvent,
  type GroupMode,
  type Segment,
} from './sentry';

/* ---------------- режим «стек»: карточка проблемы ---------------- */

type MapState = 'none' | 'late' | 'ok';

const LINES = parseMappings(SHOP_MAP.mappings);
const ROW = LINES[0];
const SRC_CLASS = ['si-src-analytics', 'si-src-cart', 'si-src-main'];
const srcClass = (s: Segment) => (s.mapped ? SRC_CLASS[s.src] : 'si-src-none');
const segEnd = (s: Segment) => ROW[s.index + 1]?.gCol ?? BUNDLE_CODE.length;

/** Окно минифицированной строки вокруг колонки (с нуля): запись подсвечена, под колонкой — ^ */
function MinWindow({ col, seg }: { col: number; seg?: Segment }) {
  const half = 19;
  const from = Math.max(0, Math.min(col - half, BUNDLE_CODE.length - half * 2));
  const to = Math.min(BUNDLE_CODE.length, from + half * 2);
  const hs = seg ? Math.max(seg.gCol, from) : col;
  const he = seg ? Math.min(segEnd(seg), to) : col + 1;
  return (
    <pre className="si-code si-min" aria-label={`Минифицированная строка 1, колонка ${col + 1}`}>
      <span className="si-gutter">1</span>
      {from > 0 ? '…' : ' '}
      {BUNDLE_CODE.slice(from, hs)}
      <mark className={seg ? srcClass(seg) : ''}>{BUNDLE_CODE.slice(hs, he)}</mark>
      {BUNDLE_CODE.slice(he, to)}
      {to < BUNDLE_CODE.length ? '…' : ''}
      {'\n'}
      <span className="si-gutter"> </span> {' '.repeat(col - from)}
      <span className="si-caret">^ колонка {col + 1}</span>
    </pre>
  );
}

/** Исходник вокруг строки (с 1) и колонки (с 0) */
function SourceWindow({ file, line, column }: { file: string; line: number; column: number }) {
  const all = SHOP_SOURCES[file].split('\n');
  const from = Math.max(1, line - 2);
  const to = Math.min(all.length, line + 2);
  const rows = [];
  for (let n = from; n <= to; n++) {
    rows.push(
      <span key={n} className={n === line ? 'si-cur' : undefined}>
        <span className="si-gutter">{n}</span>
        {all[n - 1]}
        {'\n'}
      </span>,
    );
    if (n === line)
      rows.push(
        <span key="caret">
          <span className="si-gutter"> </span>
          {' '.repeat(column)}
          <span className="si-caret">^ колонка {column + 1}</span>
          {'\n'}
        </span>,
      );
  }
  return (
    <pre className="si-code" aria-label={`${file}, строки ${from}–${to}`}>
      {rows}
    </pre>
  );
}

/** Вся строка 1 бандла полосой: кусок на каждую запись карты, цвет — исходный файл */
function Strip({ col, onPick }: { col: number; onPick: (c: number) => void }) {
  return (
    <div className="si-strip-wrap">
      <div
        className="si-strip"
        role="slider"
        tabIndex={0}
        aria-label="Колонка минифицированной строки"
        aria-valuemin={1}
        aria-valuemax={BUNDLE_CODE.length}
        aria-valuenow={col + 1}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          onPick(Math.max(0, Math.min(BUNDLE_CODE.length - 1, Math.floor(((e.clientX - r.left) / r.width) * BUNDLE_CODE.length))));
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') onPick(Math.min(BUNDLE_CODE.length - 1, col + 1));
          if (e.key === 'ArrowLeft') onPick(Math.max(0, col - 1));
        }}
      >
        {ROW.map((s) => (
          <span key={s.index} className={`si-piece ${srcClass(s)}`} style={{ width: `${((segEnd(s) - s.gCol) / BUNDLE_CODE.length) * 100}%` }} title={`запись с колонки ${s.gCol}`} />
        ))}
        <span className="si-marker" style={{ left: `${((col + 0.5) / BUNDLE_CODE.length) * 100}%` }} />
      </div>
      <div className="si-strip-scale">
        <span>колонка 0</span>
        <span>
          {BUNDLE_CODE.length - 1} — вся строка 1 файла {BUNDLE_FILE}, {BUNDLE_CODE.length} символа
        </span>
      </div>
    </div>
  );
}

const fmtOrig = (s: Segment) =>
  s.mapped ? `${SHOP_MAP.sources[s.src]} ${s.oLine}:${s.oCol}${s.name >= 0 ? `, имя ${SHOP_MAP.names[s.name]}` : ''}` : 'исходного кода нет (код сборщика)';

/** Как нашли: колонка → запись → исходная позиция */
function Lookup({ col, stackCol, onPick }: { col: number; stackCol: number | null; onPick: (c: number) => void }) {
  const { seg, next, result } = lookup(SHOP_MAP, LINES, 1, col);
  const from = Math.max(0, (seg?.index ?? 0) - 2);
  const rows = ROW.slice(from, (next?.index ?? ROW.length - 1) + 1);
  return (
    <div className="si-how">
      <p className="viz-note">
        {stackCol !== null ? (
          <>
            В стеке <code>1:{stackCol}</code> — Chrome считает колонки с единицы. В карте колонки с нуля, поэтому ищем колонку <b>{col}</b> строки 1.
          </>
        ) : (
          <>
            Выбрана колонка <b>{col}</b> (с нуля; в стеке Chrome она была бы {col + 1}). Нажмите на полосу в другом месте или двигайте стрелками.
          </>
        )}
      </p>
      <Strip col={col} onPick={onPick} />
      <Legend
        items={[
          ['si-key si-src-analytics', 'src/analytics.js'],
          ['si-key si-src-cart', 'src/cart.js'],
          ['si-key si-src-main', 'src/main.js'],
          ['si-key si-src-none', 'код сборщика'],
        ]}
      />
      <MinWindow col={col} seg={seg ?? undefined} />
      <div className="si-table-wrap">
        <table className="si-table">
          <thead>
            <tr>
              <th>№</th>
              <th>колонка</th>
              <th>буквы</th>
              <th>числа</th>
              <th>накоплено → исходник (с нуля)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.index} className={s === seg ? 'si-hit' : s === next ? 'si-after' : undefined}>
                <td>{s.index + 1}</td>
                <td>
                  {s.gCol}
                  {s === seg && ' ≤ ' + col}
                  {s === next && ' > ' + col}
                </td>
                <td>
                  <code>{s.text}</code>
                </td>
                <td>{s.deltas.join(', ')}</td>
                <td>
                  <i className={`si-dot ${srcClass(s)}`} />
                  {fmtOrig(s)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="viz-note">
        {seg && result ? (
          <>
            Последняя запись с колонкой не больше {col} — №{seg.index + 1} (колонка {seg.gCol}){next ? `; следующая начинается с ${next.gCol}, дальше не смотрим` : ''}. Числа в записи — разницы с
            предыдущей записью: строка 1 начинается с колонки 0, а файл, строка и колонка исходника накапливаются через всю карту. Итог: <b>{result.source}</b>, строка {result.line - 1} → для
            человека <b>{result.line}</b>, колонка {result.column} → в интерфейсе <b>{result.column + 1}</b>.
          </>
        ) : (
          <>Подходит запись №{(seg?.index ?? 0) + 1} из одного числа: этот код вставил сборщик, исходника у него нет. Честный ответ — «неизвестно» (null).</>
        )}
      </p>
    </div>
  );
}

const MAP_NOTES: Record<MapState, string> = {
  none: 'Карты нет: сервер знает только позиции в минифицированном файле. Имена c и l ничего не говорят, строка у всех кадров 1.',
  late: 'Событие пришло в 21:04, карта загружена в 21:06. Sentry расшифровывает стек, когда получает событие, — это событие так и останется нечитаемым; расшифруются только следующие. Поэтому карты загружают в CI до выкладки.',
  ok: 'Карта загружена при сборке, Debug ID в бандле и в карте совпал: сервер перевёл каждую позицию в исходник. Нажмите на кадр — внизу видно, как именно.',
};

function StackMode() {
  const [mapState, setMapState] = useState<MapState>('none');
  const [sel, setSel] = useState(0);
  const [probe, setProbe] = useState<number | null>(null);
  const frames = useMemo(() => symbolicate(PROD_STACK), []);
  const ok = mapState === 'ok';
  const f = frames[sel];
  const label = (i: number) => {
    const x = frames[i];
    if (ok && x.original) return { fn: x.fnName ?? '<anonymous>', file: x.original.source, pos: `${x.original.line}:${x.original.column + 1}` };
    return { fn: x.frame.fn ?? '<anonymous>', file: BUNDLE_FILE, pos: `${x.frame.line}:${x.frame.col}` };
  };
  const top = label(0);
  return (
    <>
      <div className="si-issue">
        <div className="si-issue-title">
          <b>TypeError</b> <span>Cannot read properties of undefined (reading 'price')</span>
        </div>
        <div className="si-culprit">
          {top.fn} <span>({top.file})</span>
        </div>
        <div className="si-tags">
          <span>release: shop@2.4.0</span>
          <span>environment: production</span>
          <span>browser: Chrome</span>
          <span>
            <b>10 000</b> событий
          </span>
          <span>
            <b>3 400</b> пользователей
          </span>
        </div>
      </div>
      <Chips
        label="Source map"
        value={mapState}
        onChange={(v) => {
          setMapState(v);
          setProbe(null);
        }}
        options={[
          ['none', 'не загружена'],
          ['late', 'загружена после выкладки'],
          ['ok', 'загружена при сборке'],
        ]}
      />
      <p className="viz-note">{MAP_NOTES[mapState]}</p>
      <div className="si-frames" role="list" aria-label="Стек: сначала место падения">
        <div className="si-frames-head">Стек · сверху — место падения</div>
        {frames.map((x, i) => {
          const l = label(i);
          const open = i === sel;
          return (
            <div key={i} role="listitem" className={`si-frame ${open ? 'si-open' : ''}`}>
              <button
                type="button"
                className="si-frame-row"
                aria-expanded={open}
                onClick={() => {
                  setSel(i);
                  setProbe(null);
                }}
              >
                <span className="si-fold">{open ? '▾' : '▸'}</span>
                <code className="si-fn">{l.fn}</code>
                <span className="si-file">
                  {l.file}:{l.pos}
                </span>
                <span className={`si-badge ${ok ? 'si-badge-ok' : ''}`}>{ok ? 'исходник' : 'минифицировано'}</span>
              </button>
              {open &&
                (ok && x.original ? (
                  <SourceWindow file={x.original.source} line={x.original.line} column={x.original.column} />
                ) : (
                  <MinWindow col={x.frame.col - 1} />
                ))}
            </div>
          );
        })}
      </div>
      {ok && f.original && (
        <>
          <h4 className="si-h">Как сервер нашёл {label(sel).file}:{label(sel).pos}</h4>
          <Lookup col={probe ?? f.mapCol} stackCol={probe === null ? f.frame.col : null} onPick={setProbe} />
          {probe !== null && (
            <button type="button" className="btn si-back" onClick={() => setProbe(null)}>
              ↺ Вернуться к колонке кадра
            </button>
          )}
          {probe === null && (
            <p className="viz-note">
              {f.fnName ? (
                <>
                  Имя функции: в стеке она называлась <code>{f.frame.fn}</code>, а у найденной записи имени нет. Его берут с места вызова — кадр ниже указывает на колонку {f.fnFrom}, там запись
                  с именем <b>{f.fnName}</b>.
                </>
              ) : (
                <>Безымянный кадр: это код верхнего уровня файла, его никто не вызывал как функцию — в стеке он без имени, и после расшифровки тоже.</>
              )}
            </p>
          )}
        </>
      )}
      <details className="si-details">
        <summary>Текст стека, который прислал браузер</summary>
        <pre className="si-code">{PROD_STACK}</pre>
      </details>
    </>
  );
}

/* ---------------- режим «группировка» ---------------- */

const TEXT_NOTES: Record<string, string> = {
  e4: 'Текст тот же — та же проблема: здесь сравнение по тексту не ошиблось.',
  e5: 'Текст тот же — та же проблема.',
  e6: 'Первое «Order … failed»: новая проблема.',
  e7: 'Другой номер заказа — другой текст. Причина одна, а проблем уже две: на каждый заказ будет своя строка.',
  e8: 'Текст совпал с корзиной, и событие склеилось с ней. Но это другой баг в другом файле: два бага прячутся в одной строке.',
  e9: 'Другой текст — новая проблема.',
  e10: 'Сравнение по тексту не знает про ручной отпечаток: событие просто ушло в общую строку корзины.',
};

function EventCard({ e, mode }: { e: ErrEvent; mode: GroupMode }) {
  const fp = fingerprint(e);
  return (
    <div className="si-event">
      <div className="si-event-head">
        <b>{e.type}</b>: {e.message}
      </div>
      <div className="si-tags">
        <span>user: {e.user}</span>
        <span>release: {e.release}</span>
        {e.fingerprint && <span>fingerprint: [{e.fingerprint.map((p) => `'${p}'`).join(', ')}]</span>}
      </div>
      {e.frames.length > 0 ? (
        <ul className="si-event-frames">
          {e.frames.map((fr, i) => {
            const dropped = mode === 'fingerprint' && fp.dropped.includes(fr);
            return (
              <li key={i} className={dropped ? 'si-dropped' : undefined}>
                <code>{fr.fn}</code> {fr.file}
                <span className={mode === 'fingerprint' ? 'si-lineno' : undefined}>:{fr.line}</span>
                {fr.inApp === false && <span className="si-badge">чужой код</span>}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="si-event-frames si-dim">кадров нет</p>
      )}
      <div className="si-key-line">
        <span className="si-dim">{mode === 'fingerprint' ? 'отпечаток' : 'ключ'}:</span>{' '}
        <code>
          {mode === 'fingerprint'
            ? fp.by === 'frames'
              ? [e.type, ...fp.used.map((u) => `${u.file} ${u.fn}`)].join(' · ') + (fp.manual ? ' · ' + fp.manual.filter((p) => p !== '{{ default }}').join(' · ') : '')
              : `${e.type} · ${fp.normalized}`
            : groupKey(e, 'text')}
        </code>
      </div>
      {mode === 'fingerprint' && (
        <p className="si-small">
          {fp.by === 'frames'
            ? `Взяты пары «файл, функция» из кода приложения${fp.dropped.length ? `; чужой кадр ${fp.dropped[0].file} отброшен` : ''}; номера строк зачёркнуты — в отпечаток не входят.`
            : `Кадров нет — отпечаток по сообщению после подчистки: «${e.message}» → «${fp.normalized}».`}
        </p>
      )}
    </div>
  );
}

function GroupingMode() {
  const [mode, setMode] = useState<GroupMode>('fingerprint');
  const [count, setCount] = useState(1);
  const issues = groupEvents(EVENTS, mode, count);
  const prev = groupEvents(EVENTS, mode, count - 1);
  const e = EVENTS[count - 1];
  const target = issues.find((i) => i.ids.includes(e.id))!;
  const created = !prev.some((i) => i.key === target.key);
  const done = count === EVENTS.length;
  const other = groupEvents(EVENTS, mode === 'text' ? 'fingerprint' : 'text');
  return (
    <>
      <Chips
        label="Склеивать"
        value={mode}
        onChange={setMode}
        options={[
          ['fingerprint', 'по отпечатку (стек)'],
          ['text', 'по тексту сообщения'],
        ]}
      />
      <div className="term-controls">
        <button className="btn" onClick={() => setCount(Math.max(1, count - 1))} disabled={count === 1} aria-label="Предыдущее событие">
          ◀
        </button>
        {done ? (
          <button className="btn btn-primary" onClick={() => setCount(1)}>
            ↺ Сначала
          </button>
        ) : (
          <button className="btn btn-primary" onClick={() => setCount(count + 1)}>
            ▶ Следующее событие
          </button>
        )}
        {!done && (
          <button className="btn" onClick={() => setCount(EVENTS.length)}>
            Все сразу
          </button>
        )}
        <span className="term-progress" aria-live="polite">
          событие {count} из {EVENTS.length}
        </span>
      </div>
      <EventCard e={e} mode={mode} />
      <p className="viz-note">
        {created ? '➕ Новая проблема. ' : '＋1 к существующей проблеме. '}
        {mode === 'fingerprint' ? e.note : (TEXT_NOTES[e.id] ?? e.note)}
      </p>
      <div className="si-table-wrap">
        <table className="si-table si-issues" aria-label="Список проблем">
          <thead>
            <tr>
              <th>Проблема</th>
              <th>событий</th>
              <th>пользователей</th>
            </tr>
          </thead>
          <tbody>
            {issues.map((i) => (
              <tr key={i.key} className={i === target ? 'si-hit' : undefined}>
                <td>
                  <div className="si-issue-name">
                    {i.title}
                    {i.key.endsWith('|eu') && <span className="si-badge">eu</span>}
                    {i === target && created && <span className="si-badge si-badge-new">новая</span>}
                  </div>
                  <div className="si-small">{i.culprit}</div>
                </td>
                <td>{i.events}</td>
                <td>{i.users.size}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {done && (
        <p className="viz-note">
          {mode === 'fingerprint'
            ? `По отпечатку — ${issues.length} проблем: каждая строка списка — один баг. Переключите на «по тексту»: их станет ${other.length}, и обе ошибки наивного способа будут видны сразу.`
            : `По тексту — ${issues.length} проблемы: «Order 4821» и «Order 77» разъехались, а таблица заказов спряталась в строке корзины (${issues[0].events} событий вместо ${other[0].events}). По отпечатку их ${other.length}.`}
        </p>
      )}
    </>
  );
}

/* ---------------- обёртка ---------------- */

export type SentryIssueMode = 'stack' | 'grouping';

const TITLES: Record<SentryIssueMode, string> = {
  stack: 'Карточка проблемы: стек без карты и с картой',
  grouping: 'Группировка: как события становятся проблемами',
};

export function SentryIssueViz({ mode, title }: { mode: SentryIssueMode; title?: string }) {
  return (
    <figure className="viz mg-viz si-viz">
      <figcaption className="viz-title">{title ?? TITLES[mode]}</figcaption>
      {mode === 'stack' && <StackMode />}
      {mode === 'grouping' && <GroupingMode />}
      <p className="mg-small">
        Схема на данных урока, а не снимок экрана: так устроена страница проблемы в Sentry (и похоже — в Bugsnag, Rollbar). Карта и бандл собраны для схемы, расшифровка — тем же алгоритмом, что в
        задачах урока.
      </p>
    </figure>
  );
}
