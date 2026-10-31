import { useEffect, useRef, useState } from 'react';

type Scenario = 'bad' | 'good';

interface Shift {
  t: number;
  value: number;
  what: string;
}

interface Timeline {
  ttfb: number;
  fcp: number;
  fontSwap: number;
  lcp: number;
  banner: number;
  shifts: Shift[];
  click: number;
  inp: { delay: number; processing: number; presentation: number };
}

const DATA: Record<Scenario, Timeline> = {
  bad: {
    ttfb: 0.9,
    fcp: 1.6,
    fontSwap: 2.1,
    lcp: 3.4,
    banner: 4.2,
    shifts: [
      { t: 2.1, value: 0.02, what: 'веб-шрифт заменил запасной — строки стали другой ширины' },
      { t: 3.4, value: 0.21, what: 'картинка без размеров раздвинула текст' },
      { t: 4.2, value: 0.12, what: 'баннер вставлен над контентом' },
    ],
    click: 5.0,
    inp: { delay: 150, processing: 230, presentation: 30 },
  },
  good: {
    ttfb: 0.5,
    fcp: 1.0,
    fontSwap: 1.2,
    lcp: 1.7,
    banner: 4.2,
    shifts: [],
    click: 5.0,
    inp: { delay: 10, processing: 40, presentation: 20 },
  },
};

const MAX_T = 6;

type Rate = 'good' | 'ni' | 'poor';
/** Пороги web-vitals: [хорошо, плохо]. */
const rate = (v: number, good: number, poor: number): Rate => (v <= good ? 'good' : v <= poor ? 'ni' : 'poor');
const RATE_LABEL: Record<Rate, string> = { good: 'хорошо', ni: 'надо улучшить', poor: 'плохо' };

/** CLS: максимальная сумма в окне сессии (разрыв < 1 с, окно < 5 с). */
function cls(shifts: Shift[]) {
  let best = 0;
  let sum = 0;
  let first = -Infinity;
  let prev = -Infinity;
  for (const s of shifts) {
    if (s.t - prev < 1 && s.t - first < 5) sum += s.value;
    else {
      sum = s.value;
      first = s.t;
    }
    prev = s.t;
    best = Math.max(best, sum);
  }
  return best;
}

function Timeline() {
  const [sc, setSc] = useState<Scenario>('bad');
  const [t, setT] = useState(MAX_T);
  const [playing, setPlaying] = useState(false);
  const d = DATA[sc];

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setT((x) => Math.min(MAX_T, Math.round((x + 0.1) * 10) / 10)), 80);
    return () => clearInterval(id);
  }, [playing]);
  useEffect(() => {
    if (playing && t >= MAX_T) setPlaying(false);
  }, [playing, t]);

  const inpTotal = d.inp.delay + d.inp.processing + d.inp.presentation;
  const clsVal = cls(d.shifts.filter((s) => s.t <= t));
  const x = (s: number) => `${(s / MAX_T) * 100}%`;

  const painted = t >= d.fcp;
  const webfont = t >= d.fontSwap;
  const heroLoaded = t >= d.lcp;
  const bannerOn = t >= d.banner;
  const clicked = t >= d.click;
  const responded = t >= d.click + inpTotal / 1000;
  const lastShift = [...d.shifts].reverse().find((s) => s.t <= t && t - s.t < 0.4);

  const metrics = [
    { name: 'LCP', value: t >= d.lcp ? `${d.lcp.toFixed(1)} с` : '…', r: t >= d.lcp ? rate(d.lcp, 2.5, 4) : null, hint: '≤ 2,5 с' },
    { name: 'CLS', value: clsVal.toFixed(2), r: rate(clsVal, 0.1, 0.25), hint: '≤ 0,1' },
    { name: 'INP', value: responded ? `${inpTotal} мс` : '…', r: responded ? rate(inpTotal, 200, 500) : null, hint: '≤ 200 мс' },
  ];

  return (
    <div className="wv-part">
      <div className="viz-controls wv-tabs">
        <button className={`chip ${sc === 'bad' ? 'active' : ''}`} onClick={() => setSc('bad')}>
          Без оптимизаций
        </button>
        <button className={`chip ${sc === 'good' ? 'active' : ''}`} onClick={() => setSc('good')}>
          preload + размеры + резерв
        </button>
        <button
          className="btn"
          onClick={() => {
            setT(0);
            setPlaying(true);
          }}
        >
          ▶ Загрузить заново
        </button>
      </div>

      <div className="wv-grid">
        <div className="wv-phone" aria-label="Страница в момент времени">
          {!painted ? (
            <div className="wv-blank">{t < d.ttfb ? 'ждём ответ сервера…' : 'HTML пришёл, CSS блокирует отрисовку…'}</div>
          ) : (
            <div className={`wv-page ${webfont ? 'webfont' : 'fallback'} ${sc}`}>
              {sc === 'good' ? (
                <div className={`wv-banner ${bannerOn ? 'on' : 'slot'}`}>{bannerOn ? 'Реклама' : ''}</div>
              ) : (
                bannerOn && <div className="wv-banner on">Реклама</div>
              )}
              <div className="wv-h">Кроссовки Run 3</div>
              {sc === 'good' ? (
                <div className={`wv-hero ${heroLoaded ? 'loaded' : 'slot'}`}>{heroLoaded ? 'hero.avif' : ''}</div>
              ) : (
                heroLoaded && <div className="wv-hero loaded">hero.jpg</div>
              )}
              <div className="wv-text">Лёгкие беговые кроссовки с амортизацией. Доставка завтра.</div>
              <div className={`wv-buy ${clicked && !responded ? 'pressed' : ''} ${responded ? 'done' : ''}`}>
                {responded ? 'В корзине ✓' : 'Купить'}
              </div>
              {lastShift && <div className="wv-shift-flash">сдвиг {lastShift.value}</div>}
            </div>
          )}
        </div>

        <div className="wv-right">
          <div className="wv-metrics">
            {metrics.map((m) => (
              <div key={m.name} className={`wv-metric ${m.r ?? 'wait'}`}>
                <div className="wv-metric-name">{m.name}</div>
                <div className="wv-metric-val">{m.value}</div>
                <div className="wv-metric-rate">{m.r ? RATE_LABEL[m.r] : `цель ${m.hint}`}</div>
              </div>
            ))}
          </div>
          <div className="wv-track" aria-label="Лента загрузки">
            <div className="wv-axis" />
            <div className="wv-now" style={{ left: x(t) }} />
            {[
              { at: d.ttfb, label: 'TTFB' },
              { at: d.fcp, label: 'FCP' },
              { at: d.lcp, label: 'LCP' },
            ].map((m) => (
              <div key={m.label} className="wv-mark" style={{ left: x(m.at) }}>
                <span>{m.label}</span>
              </div>
            ))}
            {d.shifts.map((s) => (
              <div key={s.t} className="wv-shift" style={{ left: x(s.t), height: `${8 + s.value * 120}px` }} title={`${s.value}: ${s.what}`} />
            ))}
            <div className="wv-inp" style={{ left: x(d.click), width: `max(4px, ${(inpTotal / 1000 / MAX_T) * 100}%)` }} title="взаимодействие" />
            <div className="wv-ticks">
              {[0, 1, 2, 3, 4, 5, 6].map((s) => (
                <span key={s} style={{ left: x(s) }}>
                  {s}с
                </span>
              ))}
            </div>
          </div>
          <input
            className="wv-scrub"
            type="range"
            min={0}
            max={MAX_T}
            step={0.1}
            value={t}
            aria-label="Время"
            onChange={(e) => {
              setPlaying(false);
              setT(Number(e.target.value));
            }}
          />
          <div className="wv-inp-break">
            Клик «Купить» на {d.click} с: задержка ввода <b>{d.inp.delay}</b> + обработчики <b>{d.inp.processing}</b> + отрисовка{' '}
            <b>{d.inp.presentation}</b> = <b>{inpTotal} мс</b>
          </div>
        </div>
      </div>
      <div className="viz-note">
        {sc === 'bad'
          ? 'Красные столбики — сдвиги макета. Сдвиги на 3,4 и 4,2 с идут с разрывом меньше секунды и попадают в одно окно сессии: CLS = 0,21 + 0,12 = 0,33. LCP ждёт картинку, которую браузер нашёл поздно и грузил с обычным приоритетом.'
          : 'Картинка открыта preload + fetchpriority="high", у неё есть width/height, место под баннер зарезервировано, шрифт подогнан (size-adjust). Ни одного сдвига, LCP на 1,7 с, а клик обрабатывается за 70 мс — главный поток свободен.'}
      </div>
    </div>
  );
}

// --- Живое демо сдвига ---

const VP_H = 300;
const HEAD = 44;
const IMG = 140;
const TEXT = 110;

function ShiftDemo() {
  const [sized, setSized] = useState(false);
  const [phase, setPhase] = useState<'idle' | 'loading' | 'loaded'>('loaded');
  const [shiftedFor, setShiftedFor] = useState<boolean | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  function load() {
    clearTimeout(timer.current);
    setPhase('loading');
    setShiftedFor(null);
    timer.current = setTimeout(() => {
      setPhase('loaded');
      setShiftedFor(sized);
    }, 1100);
  }

  const imgHeight = phase === 'loaded' || sized ? IMG : 0;
  const before = HEAD;
  const after = HEAD + IMG;
  const impact = (Math.min(VP_H, after + TEXT) - before) / VP_H;
  const distance = IMG / VP_H;
  const score = impact * distance;

  return (
    <div className="wv-part">
      <div className="viz-controls wv-tabs">
        <label className="cm-check">
          <input type="checkbox" checked={sized} onChange={(e) => setSized(e.target.checked)} /> &lt;img width="1100" height="700"&gt;
          (aspect-ratio)
        </label>
        <button className="btn" onClick={load}>
          ↻ Загрузить картинку
        </button>
      </div>
      <div className="wv-grid">
        <div className="wv-phone wv-live" style={{ height: VP_H }}>
          <div className="wv-h" style={{ height: HEAD }}>
            Новости
          </div>
          <div className={`wv-img ${phase === 'loaded' ? 'loaded' : 'slot'}`} style={{ height: imgHeight }}>
            {phase === 'loaded' ? 'photo.jpg' : sized ? 'место зарезервировано' : ''}
          </div>
          <div className={`wv-par ${shiftedFor === false ? 'jumped' : ''}`} style={{ height: TEXT }}>
            Ты начал читать этот абзац, а картинка над ним ещё грузится. Сейчас она придёт — и посмотрим, куда уедет текст.
          </div>
        </div>
        <div className="wv-right">
          {phase === 'loading' && <div className="smv-verdict">Картинка грузится… {sized ? 'место под неё уже есть.' : 'высота блока пока 0.'}</div>}
          {phase === 'loaded' && shiftedFor === false && (
            <>
              <div className="smv-verdict bad">Сдвиг макета: абзац уехал вниз на {IMG}px.</div>
              <pre className="sm-pre wv-calc">{`вьюпорт: 220×${VP_H}
абзац был: y ${before}…${before + TEXT}, стал: y ${after}…${Math.min(VP_H, after + TEXT)}
impact fraction   = объединение областей / вьюпорт
                  = (${Math.min(VP_H, after + TEXT)} − ${before}) / ${VP_H} = ${impact.toFixed(3)}
distance fraction = сдвиг / большая сторона вьюпорта
                  = ${IMG} / ${VP_H} = ${distance.toFixed(3)}
layout shift      = ${impact.toFixed(3)} × ${distance.toFixed(3)} = ${score.toFixed(3)}`}</pre>
              <div className="viz-note">Один такой сдвиг — уже {score.toFixed(2)}, а «хорошо» — это CLS ≤ 0,1 за всё окно сессии.</div>
            </>
          )}
          {phase === 'loaded' && shiftedFor === true && (
            <div className="smv-verdict ok">Сдвига нет: браузер знал пропорцию заранее (width/height → aspect-ratio) и оставил место. Score = 0.</div>
          )}
          {phase === 'loaded' && shiftedFor === null && <div className="viz-note">Включи или выключи размеры и нажми «Загрузить картинку».</div>}
        </div>
      </div>
    </div>
  );
}

/** Core Web Vitals на ленте загрузки и живое демо сдвига макета. */
export function WebVitalsViz() {
  const [tab, setTab] = useState<'timeline' | 'shift'>('timeline');
  return (
    <figure className="viz wv">
      <figcaption className="viz-title">Core Web Vitals: LCP, CLS, INP</figcaption>
      <div className="viz-controls wv-tabs">
        <button className={`chip ${tab === 'timeline' ? 'active' : ''}`} onClick={() => setTab('timeline')}>
          Лента загрузки
        </button>
        <button className={`chip ${tab === 'shift' ? 'active' : ''}`} onClick={() => setTab('shift')}>
          Живой сдвиг макета
        </button>
      </div>
      {tab === 'timeline' ? <Timeline /> : <ShiftDemo />}
    </figure>
  );
}
