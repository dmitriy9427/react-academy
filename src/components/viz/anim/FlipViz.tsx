import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { cubicBezier } from './bezier';

type Rect = { x: number; y: number; w: number; h: number };
type Delta = { dx: number; dy: number };
type Phase = 'idle' | 'first' | 'last' | 'invert' | 'play';
type Action = 'shuffle' | 'sort' | 'add' | 'remove';

const EASE_PTS = [0.2, 0, 0, 1] as const;
const EASE_CSS = `cubic-bezier(${EASE_PTS.join(', ')})`;
const ease = cubicBezier(...EASE_PTS);
const DURATIONS = [300, 600, 1500, 3000];
const r0 = (v: number) => Math.round(v);
const center = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

/** Прямоугольники элементов относительно сцены — визуальные, с учётом идущих transform. */
function measure(stage: HTMLElement, els: Map<number, HTMLElement>) {
  const b = stage.getBoundingClientRect();
  const out = new Map<number, Rect>();
  for (const [id, el] of els) {
    const r = el.getBoundingClientRect();
    out.set(id, { x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height });
  }
  return out;
}

function nextOrder(kind: Action, items: number[], newId: () => number) {
  const next = [...items];
  if (kind === 'sort') return next.sort((a, b) => a - b);
  if (kind === 'add') {
    next.splice(Math.floor(Math.random() * (next.length + 1)), 0, newId());
    return next;
  }
  if (kind === 'remove') {
    if (next.length > 1) next.splice(Math.floor(Math.random() * next.length), 1);
    return next;
  }
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next.join() === items.join() ? next.reverse() : next;
}

const PHASES: { key: Exclude<Phase, 'idle'>; letter: string; name: string; text: string }[] = [
  { key: 'first', letter: 'F', name: 'First', text: 'Запомнили, где элементы сейчас (пунктир). DOM ещё не менялся.' },
  {
    key: 'last',
    letter: 'L',
    name: 'Last',
    text: 'Применили изменение — элементы мгновенно встали на новые места. Браузер пересчитал layout один раз, мы измерили новые прямоугольники. Стрелки — сколько каждому лететь.',
  },
  {
    key: 'invert',
    letter: 'I',
    name: 'Invert',
    text: 'transform вернул каждый элемент на старое место. На экране как будто ничего не изменилось, но layout уже новый — дальше его трогать не нужно.',
  },
  {
    key: 'play',
    letter: 'P',
    name: 'Play',
    text: 'Снимаем transform с анимацией. Каждый кадр меняет только transform — composite, без layout и paint. Новые элементы проявляются, удалённые гаснут на старом месте.',
  },
];

function FlipList({ duration, stepMode }: { duration: number; stepMode: boolean }) {
  const [items, setItems] = useState(() => [1, 2, 3, 4, 5, 6, 7, 8]);
  const [phase, setPhase] = useState<Phase>('idle');
  const [ghosts, setGhosts] = useState<Map<number, Rect> | null>(null);
  const [deltas, setDeltas] = useState<Map<number, Delta>>(new Map());
  const [leaving, setLeaving] = useState<{ id: number; rect: Rect }[]>([]);
  const [sample, setSample] = useState<number | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const els = useRef(new Map<number, HTMLElement>());
  const leavingEls = useRef(new Map<number, HTMLElement>());
  const first = useRef(new Map<number, Rect>());
  const pending = useRef<number[] | null>(null);
  const job = useRef<'measure' | 'play' | 'auto' | null>(null);
  const idCounter = useRef(9);

  const play = (d: Map<number, Delta>) => {
    const anims: Animation[] = [];
    for (const [id, el] of els.current) {
      const delta = d.get(id);
      if (delta) {
        anims.push(el.animate([{ transform: `translate(${delta.dx}px, ${delta.dy}px)` }, { transform: 'none' }], { duration, easing: EASE_CSS }));
      } else if (!first.current.has(id)) {
        anims.push(el.animate([{ opacity: 0, transform: 'scale(0.4)' }, { opacity: 1, transform: 'none' }], { duration, easing: EASE_CSS }));
      }
    }
    for (const [id, el] of leavingEls.current) {
      if (el.getAnimations().length) continue;
      const a = el.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(0.6)' }], { duration: duration * 0.6, fill: 'forwards' });
      a.finished.then(
        () => setLeaving((l) => l.filter((x) => x.id !== id)),
        () => {},
      );
      anims.push(a);
    }
    if (stepMode) {
      Promise.all(anims.map((a) => a.finished)).then(
        () => {
          setPhase('idle');
          setGhosts(null);
          setDeltas(new Map());
        },
        () => {},
      );
    }
  };

  // Last + Invert + Play живут здесь: после коммита DOM, но до отрисовки кадра
  useLayoutEffect(() => {
    const j = job.current;
    if (!j || !stage.current) return;
    job.current = null;
    if (j === 'play') return play(deltas);
    // прерывание: снимаем идущие анимации, иначе Last измерится вместе с их transform
    for (const el of els.current.values()) el.getAnimations().forEach((a) => a.cancel());
    const last = measure(stage.current, els.current);
    const d = new Map<number, Delta>();
    for (const [id, l] of last) {
      const f = first.current.get(id);
      if (!f) continue;
      const delta = { dx: f.x - l.x, dy: f.y - l.y };
      if (Math.abs(delta.dx) > 0.5 || Math.abs(delta.dy) > 0.5) d.set(id, delta);
    }
    if (j === 'measure') setDeltas(d);
    else play(d);
  });

  const act = (kind: Action) => {
    if (!stage.current || (stepMode && phase !== 'idle')) return;
    const next = nextOrder(kind, items, () => idCounter.current++);
    first.current = measure(stage.current, els.current);
    const gone = items.filter((id) => !next.includes(id));
    const goneRects = gone.flatMap((id) => {
      const rect = first.current.get(id);
      return rect ? [{ id, rect }] : [];
    });
    if (stepMode) {
      pending.current = next;
      setGhosts(first.current);
      setSample(next.find((id, i) => items.includes(id) && items.indexOf(id) !== i) ?? next[0]);
      setLeaving((l) => [...l, ...goneRects]);
      setPhase('first');
      return;
    }
    job.current = 'auto';
    setLeaving((l) => [...l, ...goneRects]);
    setItems(next);
  };

  const advance = () => {
    if (phase === 'first' && pending.current) {
      job.current = 'measure';
      setItems(pending.current);
      pending.current = null;
      setPhase('last');
    } else if (phase === 'last') {
      setPhase('invert');
    } else if (phase === 'invert') {
      job.current = 'play';
      setPhase('play');
    }
  };

  const showGhosts = stepMode && ghosts && phase !== 'idle' && phase !== 'play';
  const showArrows = stepMode && (phase === 'last' || phase === 'invert');
  const sf = sample !== null ? first.current.get(sample) : undefined;
  const sd = sample !== null ? deltas.get(sample) : undefined;
  const sl = sf && sd ? { x: sf.x - sd.dx, y: sf.y - sd.dy } : undefined;
  const tr = sd ? `translate(${r0(sd.dx)}px, ${r0(sd.dy)}px)` : 'translate(0px, 0px)';
  const code: Record<Phase, string> = {
    idle: stepMode ? '// выберите действие' : '// first → change → last → invert → play — в одном кадре',
    first: `const first = el.getBoundingClientRect();\n// #${sample}: left ${r0(sf?.x ?? 0)}, top ${r0(sf?.y ?? 0)}`,
    last: `applyChange(); // DOM обновлён\nconst last = el.getBoundingClientRect();\n// #${sample}: left ${r0(sl?.x ?? sf?.x ?? 0)}, top ${r0(sl?.y ?? sf?.y ?? 0)}`,
    invert: `const dx = first.left - last.left; // ${r0(sd?.dx ?? 0)}\nconst dy = first.top - last.top;   // ${r0(sd?.dy ?? 0)}\nel.style.transform = '${tr}';`,
    play: `el.animate(\n  [{ transform: '${tr}' }, { transform: 'none' }],\n  { duration: ${duration}, easing: '${EASE_CSS}' },\n);`,
  };
  const current = PHASES.find((p) => p.key === phase);
  const busy = stepMode && phase !== 'idle';

  return (
    <>
      <div className="fv-actions" role="group" aria-label="Изменить список">
        <button className="btn" onClick={() => act('shuffle')} disabled={busy}>
          Перемешать
        </button>
        <button className="btn" onClick={() => act('sort')} disabled={busy}>
          По порядку
        </button>
        <button className="btn" onClick={() => act('add')} disabled={busy}>
          + Добавить
        </button>
        <button className="btn" onClick={() => act('remove')} disabled={busy || items.length < 2}>
          − Удалить
        </button>
      </div>
      <div className="fv-stage" ref={stage}>
        {items.map((id) => {
          // Invert: перемещённые — на старом месте, новые — ещё невидимы
          const d = phase === 'invert' ? deltas.get(id) : undefined;
          const style: CSSProperties | undefined = d
            ? { transform: `translate(${d.dx}px, ${d.dy}px)` }
            : phase === 'invert' && !first.current.has(id)
              ? { opacity: 0 }
              : undefined;
          return (
            <div
              key={id}
              ref={(el) => {
                if (el) els.current.set(id, el);
                else els.current.delete(id);
              }}
              className={`fv-item fv-c${id % 6} ${stepMode && id === sample && phase !== 'idle' ? 'fv-sample' : ''}`}
              style={style}
            >
              {id}
            </div>
          );
        })}
        {showGhosts &&
          [...ghosts].map(([id, r]) => (
            <div key={`g${id}`} className="fv-ghost" style={{ left: r.x, top: r.y, width: r.w, height: r.h }}>
              {id}
            </div>
          ))}
        {leaving.map(({ id, rect }) =>
          stepMode && phase === 'first' ? null : (
            <div
              key={`l${id}`}
              ref={(el) => {
                if (el) leavingEls.current.set(id, el);
                else leavingEls.current.delete(id);
              }}
              className={`fv-item fv-leaving fv-c${id % 6}`}
              style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
            >
              {id}
            </div>
          ),
        )}
        {showArrows && (
          <svg className="fv-arrows" aria-hidden="true">
            <defs>
              <marker id="fv-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0 0L10 5L0 10z" className="fv-head" />
              </marker>
            </defs>
            {[...deltas].map(([id, d]) => {
              const f = first.current.get(id);
              if (!f) return null;
              const a = center(f);
              return <line key={id} x1={a.x} y1={a.y} x2={a.x - d.dx} y2={a.y - d.dy} className="fv-arrow" markerEnd="url(#fv-head)" />;
            })}
          </svg>
        )}
      </div>
      {stepMode && (
        <div className="fv-steps">
          <ol className="fv-phases">
            {PHASES.map((p) => (
              <li key={p.key} className={p.key === phase ? 'active' : undefined}>
                <b>{p.letter}</b> {p.name}
              </li>
            ))}
          </ol>
          <pre className="fv-code">{code[phase]}</pre>
        </div>
      )}
      <div className="viz-foot">
        <div className="viz-note" aria-live="polite">
          {current
            ? `${current.name}: ${current.text}`
            : stepMode
              ? 'Выберите действие — пройдём FLIP по шагам кнопкой «Дальше».'
              : 'Каждое нажатие — одна FLIP-анимация: измерить, изменить, измерить, вернуть transform-ом и отпустить. Нажмите во время движения — элементы полетят с того места, где были.'}
        </div>
        {stepMode && (
          <div className="viz-controls">
            <button className="btn btn-primary" onClick={advance} disabled={phase === 'idle' || phase === 'play'}>
              Дальше →
            </button>
          </div>
        )}
      </div>
    </>
  );
}

type CardRun = { sx: number; sy: number; cx: number; cy: number } | null;

function FlipCard({ duration }: { duration: number }) {
  const [open, setOpen] = useState(false);
  const [counter, setCounter] = useState(false);
  const [run, setRun] = useState<CardRun>(null);
  const card = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const first = useRef<DOMRect | null>(null);
  const frame = useRef(0);

  const toggle = () => {
    if (!card.current) return;
    // при прерывании getBoundingClientRect вернёт текущее визуальное положение — продолжим с него
    first.current = card.current.getBoundingClientRect();
    cancelAnimationFrame(frame.current);
    setOpen((v) => !v);
  };

  useLayoutEffect(() => {
    const el = card.current;
    const kid = inner.current;
    const f = first.current;
    if (!el || !kid || !f) return;
    first.current = null;
    el.style.transform = '';
    kid.style.transform = '';
    const l = el.getBoundingClientRect();
    const dx = f.left - l.left;
    const dy = f.top - l.top;
    const sx = f.width / l.width;
    const sy = f.height / l.height;
    const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - t0) / duration));
      const e = ease(p);
      const csx = sx + (1 - sx) * e;
      const csy = sy + (1 - sy) * e;
      el.style.transform = p < 1 ? `translate(${dx * (1 - e)}px, ${dy * (1 - e)}px) scale(${csx}, ${csy})` : '';
      kid.style.transform = p < 1 && counter ? `scale(${1 / csx}, ${1 / csy})` : '';
      setRun(p < 1 ? { sx: csx, sy: csy, cx: counter ? 1 / csx : 1, cy: counter ? 1 / csy : 1 } : null);
      if (p < 1) frame.current = requestAnimationFrame(step);
    };
    step(t0);
  }, [open]);

  useLayoutEffect(() => () => cancelAnimationFrame(frame.current), []);

  const f2 = (v: number) => v.toFixed(2);
  return (
    <>
      <div className="fv-actions">
        <button className="btn btn-primary" onClick={toggle}>
          {open ? 'Свернуть' : 'Развернуть'}
        </button>
        <label className="fv-check">
          <input type="checkbox" checked={counter} onChange={(e) => setCounter(e.target.checked)} /> контр-масштаб детей
        </label>
      </div>
      <div className="fv-cardstage">
        <div ref={card} className={`fv-card ${open ? 'open' : ''}`}>
          <div ref={inner} className="fv-card-inner">
            <span className="fv-avatar" />
            <div>
              <strong>Ада Лавлейс</strong>
              <p>Первая программа для аналитической машины, 1843 год.</p>
            </div>
          </div>
        </div>
      </div>
      <div className="viz-foot">
        <div className="viz-note" aria-live="off">
          {run
            ? `Карточка: scale(${f2(run.sx)}, ${f2(run.sy)}) · содержимое: scale(${f2(run.cx)}, ${f2(run.cy)}) → итог ${f2(run.sx * run.cx)} × ${f2(run.sy * run.cy)}`
            : counter
              ? 'Содержимое получает обратный масштаб в каждом кадре: карточка растёт, а текст и аватар остаются своего размера.'
              : 'Размер тоже анимируется через transform: карточка сразу получает конечный размер, а scale() возвращает её к старому. Но scale растягивает и детей — текст сплющен. Включите контр-масштаб.'}
        </div>
      </div>
    </>
  );
}

/**
 * FLIP вживую. «Список» — перестановка, добавление и удаление; в режиме «по шагам» видны First, Last, Invert и Play
 * с настоящими числами. «Масштаб» — карточка меняет размер через scale и искажение детей с контр-масштабом.
 */
export function FlipViz({ mode: initialMode = 'list', title }: { mode?: 'list' | 'scale'; title?: string }) {
  const [mode, setMode] = useState(initialMode);
  const [stepMode, setStepMode] = useState(true);
  const [duration, setDuration] = useState(600);

  return (
    <figure className="viz flip-viz">
      <figcaption className="viz-title">{title ?? 'FLIP: смена раскладки как анимация transform'}</figcaption>
      <div className="fv-top">
        <div className="fv-tabs" role="group" aria-label="Режим">
          <button className={`btn btn-ghost ${mode === 'list' ? 'active' : ''}`} onClick={() => setMode('list')}>
            Список
          </button>
          <button className={`btn btn-ghost ${mode === 'scale' ? 'active' : ''}`} onClick={() => setMode('scale')}>
            Масштаб
          </button>
        </div>
        {mode === 'list' && (
          <label className="fv-check">
            <input type="checkbox" checked={stepMode} onChange={(e) => setStepMode(e.target.checked)} /> по шагам
          </label>
        )}
        <label className="fv-check">
          длительность{' '}
          <select value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
            {DURATIONS.map((d) => (
              <option key={d} value={d}>
                {d} мс
              </option>
            ))}
          </select>
        </label>
      </div>
      {mode === 'list' ? <FlipList key={String(stepMode)} duration={duration} stepMode={stepMode} /> : <FlipCard duration={duration} />}
    </figure>
  );
}
