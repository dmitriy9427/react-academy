import { useState } from 'react';
import { decode, exactDecimal, exactValue, fromBits, groupDigits, neighbor, sumRounding, toBits, toHex } from './float64';

const PRESETS: { label: string; value: number }[] = [
  { label: '0.1', value: 0.1 },
  { label: '0.2', value: 0.2 },
  { label: '0.3', value: 0.3 },
  { label: '0.1 + 0.2', value: 0.1 + 0.2 },
  { label: '1', value: 1 },
  { label: '5', value: 5 },
  { label: '-2.5', value: -2.5 },
  { label: '2 ** 53', value: 2 ** 53 },
  { label: 'Number.EPSILON', value: Number.EPSILON },
  { label: 'Number.MIN_VALUE', value: Number.MIN_VALUE },
  { label: 'Infinity', value: Infinity },
  { label: 'NaN', value: NaN },
  { label: '-0', value: -0 },
];

const SUMS: { label: string; a: number; b: number }[] = [
  { label: '0.1 + 0.2', a: 0.1, b: 0.2 },
  { label: '0.1 + 0.7', a: 0.1, b: 0.7 },
  { label: '0.5 + 0.25', a: 0.5, b: 0.25 },
  { label: 'MAX_SAFE_INTEGER + 2', a: Number.MAX_SAFE_INTEGER, b: 2 },
  { label: '1 + EPSILON / 2', a: 1, b: Number.EPSILON / 2 },
];

/** Длинную десятичную запись показываем с многоточием и числом знаков. */
function clip(s: string, max = 64) {
  if (s.length <= max) return s;
  const dot = s.indexOf('.');
  const after = dot < 0 ? 0 : s.length - dot - 1;
  return `${s.slice(0, max)}… (${after} знаков после точки)`;
}

const fmt = (x: number) => (Object.is(x, -0) ? '-0' : String(x));

function parse(text: string): number | null {
  const t = text.trim().replace(/\s+/g, '');
  if (t === '') return null;
  if (t === '-0') return -0;
  const n = Number(t);
  return Number.isNaN(n) && t !== 'NaN' ? null : n;
}

function BitsMode() {
  const [bits, setBits] = useState(() => toBits(0.1));
  const [text, setText] = useState('0.1');
  const x = fromBits(bits);
  const d = decode(bits);

  const set = (v: number, label?: string) => {
    setBits(toBits(v));
    setText(label ?? fmt(v));
  };
  const flip = (i: number) => {
    const nb = bits.slice(0, i) + (bits[i] === '1' ? '0' : '1') + bits.slice(i + 1);
    setBits(nb);
    setText(fmt(fromBits(nb)));
  };

  const cell = (i: number, group: string) => (
    <button
      key={i}
      type="button"
      className={`fx-bit fx-${group} ${bits[i] === '1' ? 'on' : ''}`}
      onClick={() => flip(i)}
      aria-label={`бит ${63 - i}: ${bits[i]}`}
      title={`бит ${63 - i}`}
    >
      {bits[i]}
    </button>
  );

  const fracBits = bits.slice(12);
  const fracShown = fracBits.replace(/0+$/, '');
  const lead = d.kind === 'normal' ? '1' : '0';
  const mantissa = exactDecimal(d.significand, -52);

  let expText: string;
  if (d.kind === 'inf' || d.kind === 'nan') expText = `${d.stored} — все единицы: особое значение (${d.kind === 'inf' ? 'бесконечность, дробная часть 0' : 'NaN, дробная часть не 0'})`;
  else if (d.stored === 0) expText = `0 — все нули: ${d.kind === 'zero' ? 'ноль' : 'субнормальное число, степень −1022 и скрытая цифра 0'}`;
  else expText = `${d.stored} − 1023 = ${d.power}`;

  const finite = Number.isFinite(x);
  const up = finite ? neighbor(x, 1) : NaN;
  const down = finite ? neighbor(x, -1) : NaN;

  return (
    <>
      <div className="cj-buttons" role="group" aria-label="Готовые числа">
        {PRESETS.map((p) => (
          <button key={p.label} type="button" className={`chip ${text === p.label ? 'active' : ''}`} onClick={() => set(p.value, p.label)}>
            {p.label}
          </button>
        ))}
      </div>
      <label className="fx-input">
        <span>число</span>
        <input
          className="cj-input"
          value={text}
          spellCheck={false}
          inputMode="decimal"
          onChange={(e) => {
            setText(e.target.value);
            const v = parse(e.target.value);
            if (v !== null) setBits(toBits(v));
          }}
        />
      </label>

      <div className="fx-bits" aria-label="64 бита числа, нажми на бит, чтобы переключить">
        <div className="fx-group">
          <div className="fx-cap fx-sign-t">знак</div>
          <div className="fx-row">{cell(0, 'sign')}</div>
        </div>
        <div className="fx-group">
          <div className="fx-cap fx-exp-t">порядок, 11 бит</div>
          <div className="fx-row">{Array.from({ length: 11 }, (_, k) => cell(1 + k, 'exp'))}</div>
        </div>
        <div className="fx-group fx-group-frac">
          <div className="fx-cap fx-frac-t">дробная часть, 52 бита</div>
          <div className="fx-row">{Array.from({ length: 52 }, (_, k) => cell(12 + k, 'frac'))}</div>
        </div>
      </div>

      <dl className="fx-table">
        <dt className="fx-sign-t">знак</dt>
        <dd>
          {bits[0]} → {d.sign ? 'минус' : 'плюс'}
        </dd>
        <dt className="fx-exp-t">порядок</dt>
        <dd>
          <code>{bits.slice(1, 12)}</code>₂ = {expText}
        </dd>
        <dt className="fx-frac-t">мантисса</dt>
        <dd>
          {d.kind === 'inf' || d.kind === 'nan' ? (
            '—'
          ) : (
            <>
              <code className="fx-wrap">
                {lead},{fracShown || '0'}
              </code>
              ₂ = {clip(mantissa)}
            </>
          )}
        </dd>
        <dt>значение</dt>
        <dd>
          {finite && d.kind !== 'zero' ? (
            <>
              {d.sign ? '−' : ''}
              {clip(mantissa, 24)} × 2<sup>{d.power}</sup> = <code className="fx-wrap">{clip(exactValue(x), 80)}</code>
            </>
          ) : (
            <code>{exactValue(x)}</code>
          )}
        </dd>
        <dt>JS печатает</dt>
        <dd>
          <code>{fmt(x)}</code> <span className="fx-muted">— кратчайшая запись, которая однозначно даёт это же число</span>
        </dd>
        <dt>hex</dt>
        <dd>
          <code>{toHex(bits)}</code>
        </dd>
        {finite && (
          <>
            <dt>соседи</dt>
            <dd>
              <code>{fmt(down)}</code> ← <b>{fmt(x)}</b> → <code>{fmt(up)}</code>
              <br />
              <span className="fx-muted">шаг вверх: {fmt(up - x)}</span>
            </dd>
          </>
        )}
      </dl>
    </>
  );
}

function SumMode() {
  const [pair, setPair] = useState({ a: 0.1, b: 0.2, label: '0.1 + 0.2' });
  const [ta, setTa] = useState('0.1');
  const [tb, setTb] = useState('0.2');
  let r: ReturnType<typeof sumRounding> | null = null;
  let err = '';
  try {
    r = sumRounding(pair.a, pair.b);
  } catch {
    err = 'Нужны конечные числа с конечной суммой.';
  }

  const pick = (p: (typeof SUMS)[number]) => {
    setPair(p);
    setTa(fmt(p.a));
    setTb(fmt(p.b));
  };
  const edit = (which: 'a' | 'b', v: string) => {
    if (which === 'a') setTa(v);
    else setTb(v);
    const n = parse(v);
    if (n !== null) setPair((p) => ({ ...p, [which]: n, label: '' }));
  };

  const rows = r && [
    { name: 'a (как хранится)', v: r.a, num: pair.a },
    { name: 'b (как хранится)', v: r.b, num: pair.b },
    { name: 'точная сумма', v: r.exact, num: null, cls: 'fx-exact' },
    ...(r.chosen === 'exact'
      ? []
      : [
          { name: 'сосед снизу', v: r.loUnits, num: r.lo, cls: r.chosen === 'lo' ? 'fx-chosen' : '' },
          { name: 'сосед сверху', v: r.hiUnits, num: r.hi, cls: r.chosen === 'hi' ? 'fx-chosen' : '' },
        ]),
  ];

  // положение точной суммы между соседями: 0…1
  let pos = 0.5;
  if (r && r.chosen !== 'exact') {
    const span = Number(r.hiUnits - r.loUnits);
    pos = span ? Number(r.exact - r.loUnits) / span : 0.5;
  }
  const parity = (n: bigint) => (n % 2n === 0n ? 'чётная' : 'нечётная');

  return (
    <>
      <div className="cj-buttons" role="group" aria-label="Готовые суммы">
        {SUMS.map((p) => (
          <button key={p.label} type="button" className={`chip ${pair.label === p.label ? 'active' : ''}`} onClick={() => pick(p)}>
            {p.label}
          </button>
        ))}
      </div>
      <div className="fx-sum-inputs">
        <input className="cj-input" value={ta} aria-label="a" spellCheck={false} onChange={(e) => edit('a', e.target.value)} />
        <span>+</span>
        <input className="cj-input" value={tb} aria-label="b" spellCheck={false} onChange={(e) => edit('b', e.target.value)} />
        <span>
          = <code>{fmt(pair.a + pair.b)}</code>
        </span>
      </div>
      {err && <p className="cj-error">{err}</p>}
      {r && rows && (
        <>
          <p className="fx-muted">
            Единица счёта u = 2<sup>{r.unitExp}</sup>: в ней все числа ниже — целые.
          </p>
          <div className="viz-scroll">
            <table className="fx-units">
              <thead>
                <tr>
                  <th>что</th>
                  <th>в единицах u</th>
                  <th>как печатает JS</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.name} className={row.cls}>
                    <td>{row.name}</td>
                    <td>
                      <code>{groupDigits(row.v)}</code>
                    </td>
                    <td>{row.num === null ? '—' : <code>{fmt(row.num)}</code>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {r.chosen !== 'exact' && (
            <svg className="fx-line" viewBox="0 0 400 74" role="img" aria-label="Точная сумма между двумя соседними числами">
              <line x1="40" y1="34" x2="360" y2="34" className="fx-axis" />
              <circle cx="40" cy="34" r="7" className={r.chosen === 'lo' ? 'fx-dot-on' : 'fx-dot'} />
              <circle cx="360" cy="34" r="7" className={r.chosen === 'hi' ? 'fx-dot-on' : 'fx-dot'} />
              <line x1={40 + pos * 320} y1="16" x2={40 + pos * 320} y2="52" className="fx-mark" />
              <text x="40" y="68" textAnchor="middle">
                …{String(r.loUnits).slice(-3)}
              </text>
              <text x="360" y="68" textAnchor="middle">
                …{String(r.hiUnits).slice(-3)}
              </text>
              <text x={40 + pos * 320} y="11" textAnchor="middle" className="fx-mark-t">
                точная …{String(r.exact).slice(-3)}
              </text>
            </svg>
          )}
          <div className={`cs-verdict ${r.chosen === 'exact' ? 'cs-ok' : 'cs-fail'}`} aria-live="polite">
            <div>
              <span className="cs-k">итог</span>
              <span>
                {r.chosen === 'exact'
                  ? 'Точная сумма сама представима — округлять нечего, результат точный.'
                  : r.tie
                    ? `Ничья: точная сумма ровно посередине. Мантиссы соседей: ${groupDigits(r.loSignificand)} (${parity(r.loSignificand)}) и ${groupDigits(r.hiSignificand)} (${parity(r.hiSignificand)}) — по правилу «к чётной» выбран ${r.chosen === 'lo' ? 'нижний' : 'верхний'}: ${fmt(r.result)}.`
                    : `Точная сумма ближе к ${r.chosen === 'lo' ? 'нижнему' : 'верхнему'} соседу — он и выбран: ${fmt(r.result)}.`}
              </span>
            </div>
          </div>
        </>
      )}
    </>
  );
}

/** Число double по битам: поля, точное значение, соседи; второй режим — округление суммы a + b. */
export function IEEE754Viz({ mode = 'bits' }: { mode?: 'bits' | 'sum' }) {
  const [m, setM] = useState(mode);
  return (
    <figure className="viz fx">
      <figcaption className="viz-title">Число double: 64 бита IEEE 754</figcaption>
      <div className="cj-buttons fx-modes" role="tablist">
        <button type="button" role="tab" aria-selected={m === 'bits'} className={`chip ${m === 'bits' ? 'active' : ''}`} onClick={() => setM('bits')}>
          биты числа
        </button>
        <button type="button" role="tab" aria-selected={m === 'sum'} className={`chip ${m === 'sum' ? 'active' : ''}`} onClick={() => setM('sum')}>
          округление суммы
        </button>
      </div>
      {m === 'bits' ? <BitsMode /> : <SumMode />}
      <p className="viz-note">
        {m === 'bits'
          ? 'Нажми на любой бит — он переключится, и значение пересчитается. Значения посчитаны точно (без округления) через BigInt.'
          : 'Сначала a и b уже округлены при записи в память, потом точная сумма округляется ещё раз — к ближайшему соседу, а при ничьей — к чётной мантиссе.'}
      </p>
    </figure>
  );
}
