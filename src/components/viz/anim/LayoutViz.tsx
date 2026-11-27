import { useEffect, useRef, useState } from 'react';
import {
  childProjection,
  cubicBezierAt,
  LAYOUT_DEFAULT,
  projection,
  radiusCss,
  seenRadius,
  transformCss,
  visualBox,
  type Box,
  type LayoutMode,
  type Projection,
} from './layout';

// layout-анимация Motion по шагам FLIP: карточка → развёрнутая карточка.
// Модель layout.ts сверена с настоящим Motion 14.10.1 (layout.test.ts).
const SMALL: Box = { x: 20, y: 70, w: 150, h: 96 };
const BIG: Box = { x: 240, y: 20, w: 330, h: 250 };
const R = 18; // border-radius карточки, px
const PAD = 14;
const LABEL = { w: 96, h: 22 };
const childIn = (b: Box): Box => ({ x: b.x + PAD, y: b.y + PAD, w: LABEL.w, h: LABEL.h });

type Phase = 'first' | 'last' | 'play';

const PHASES: { id: Phase; label: string; note: string }[] = [
  {
    id: 'first',
    label: 'First',
    note: 'Перед коммитом React Motion меряет карточку (getBoundingClientRect) и запоминает снимок — пунктир «до».',
  },
  {
    id: 'last',
    label: 'Last',
    note: 'React применил изменения: в DOM карточка уже на новом месте и нового размера. Motion меряет её ещё раз — до того, как браузер нарисует кадр, поэтому скачка вы не видите.',
  },
  {
    id: 'play',
    label: 'Invert → Play',
    note: 'Motion ставит transform, который возвращает карточку на вид «до» (это кадр 0), и ведёт его к none. Вёрстка за всё время не меняется — только transform.',
  },
];

const fmt = (v: number, d = 2) => String(Number(v.toFixed(d)));
const fmtProj = (p: Projection) => transformCss({ tx: +fmt(p.tx, 1), ty: +fmt(p.ty, 1), sx: +fmt(p.sx, 3), sy: +fmt(p.sy, 3) });

/** SVG-transform «как CSS с transform-origin в центре box». */
const svgTransform = (box: Box, p: Projection) => {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  return `translate(${cx + p.tx} ${cy + p.ty}) scale(${p.sx} ${p.sy}) translate(${-cx} ${-cy})`;
};

export function LayoutViz() {
  const [open, setOpen] = useState(true); // true: маленькая → большая
  const [mode, setMode] = useState<LayoutMode>('true');
  const [fix, setFix] = useState(false);
  const [phase, setPhase] = useState<Phase>('play');
  const [t, setT] = useState(0.3); // доля времени 0..1
  const [slow, setSlow] = useState(true);
  const raf = useRef(0);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const play = () => {
    cancelAnimationFrame(raf.current);
    setPhase('play');
    const dur = LAYOUT_DEFAULT.duration * 1000 * (slow ? 6 : 1);
    const start = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / dur);
      setT(k);
      if (k < 1) raf.current = requestAnimationFrame(step);
    };
    setT(0);
    raf.current = requestAnimationFrame(step);
  };

  const before = open ? SMALL : BIG;
  const after = open ? BIG : SMALL;
  const p = cubicBezierAt(0.4, 0, 0.1, 1, t);
  const vis = phase === 'first' ? before : phase === 'last' ? after : visualBox(before, after, p, mode);
  const layoutBox = phase === 'first' ? before : after; // где элемент на самом деле в DOM
  const proj = phase === 'play' ? projection(after, vis) : { tx: 0, ty: 0, sx: 1, sy: 1 };
  const cLayout = childIn(layoutBox);
  const cVis = phase === 'play' ? visualBox(childIn(before), childIn(after), p) : cLayout;
  const cProj = phase === 'play' ? childProjection(after, proj, cLayout, cVis) : { tx: 0, ty: 0, sx: 1, sy: 1 };
  const seen = seenRadius(R, proj);
  const scaled = proj.sx !== 1 || proj.sy !== 1;
  // В SVG радиус задаётся в единицах раскладки; родительский scale растянет его. С коррекцией Motion ставит
  // проценты от видимого прямоугольника — в единицах раскладки это R / scale.
  const rx = fix ? R / proj.sx : R;
  const ry = fix ? R / proj.sy : R;
  const ccx = cLayout.x + cLayout.w / 2;
  const ccy = cLayout.y + cLayout.h / 2;
  const childT =
    fix && phase === 'play'
      ? `translate(${cProj.tx} ${cProj.ty}) translate(${ccx} ${ccy}) scale(${cProj.sx} ${cProj.sy}) translate(${-ccx} ${-ccy})`
      : undefined;
  const seenLabel = fix ? { w: cVis.w, h: cVis.h } : { w: LABEL.w * proj.sx, h: LABEL.h * proj.sy };

  return (
    <figure className="viz lv">
      <figcaption className="viz-title">
        <code>layout</code>: FLIP по шагам и коррекция искажений
      </figcaption>
      <div className="fv-top">
        <div className="fv-tabs" role="group" aria-label="Направление">
          <button className={`btn btn-ghost ${open ? 'active' : ''}`} onClick={() => setOpen(true)}>
            развернуть
          </button>
          <button className={`btn btn-ghost ${!open ? 'active' : ''}`} onClick={() => setOpen(false)}>
            свернуть
          </button>
        </div>
        <div className="fv-tabs" role="group" aria-label="Значение layout">
          {(['true', 'position', 'size'] as const).map((m) => (
            <button key={m} className={`btn btn-ghost ${mode === m ? 'active' : ''}`} onClick={() => setMode(m)}>
              {m === 'true' ? 'layout' : `layout="${m}"`}
            </button>
          ))}
        </div>
        <label className="fv-check">
          <input type="checkbox" checked={fix} onChange={(e) => setFix(e.target.checked)} /> коррекция: скругление в
          %, <code>layout</code> у заголовка
        </label>
      </div>

      <div className="fv-steps">
        <ol className="fv-phases">
          {PHASES.map((ph) => (
            <li key={ph.id} className={phase === ph.id ? 'active' : ''}>
              <button className="lv-phase" onClick={() => (ph.id === 'play' ? play() : setPhase(ph.id))}>
                {ph.label}
              </button>
            </li>
          ))}
        </ol>
        <div className="viz-note lv-note">{PHASES.find((x) => x.id === phase)!.note}</div>
      </div>

      <svg viewBox="0 0 590 290" className="lv-svg" role="img" aria-label="Карточка до, после и в середине анимации">
        <rect x={before.x} y={before.y} width={before.w} height={before.h} rx={R} className="lv-ghost" />
        <text x={before.x + 4} y={before.y - 6} className="sv-tick">
          до (First)
        </text>
        <rect x={after.x} y={after.y} width={after.w} height={after.h} rx={R} className="lv-ghost lv-ghost-after" />
        <text x={after.x + 4} y={after.y + after.h + 14} className="sv-tick">
          после (Last) — здесь элемент в DOM
        </text>
        <g transform={svgTransform(layoutBox, proj)}>
          <rect x={layoutBox.x} y={layoutBox.y} width={layoutBox.w} height={layoutBox.h} rx={rx} ry={ry} className="lv-card" />
          <g transform={childT}>
            <rect x={cLayout.x} y={cLayout.y} width={cLayout.w} height={cLayout.h} rx={4} className="lv-label" />
            <text x={cLayout.x + 8} y={cLayout.y + 15} className="lv-label-text">
              Заголовок
            </text>
          </g>
        </g>
        {phase === 'play' && (
          <rect x={vis.x} y={vis.y} width={vis.w} height={vis.h} className="lv-target" />
        )}
      </svg>

      <label className="sv-row lv-time">
        <span>
          время <b>{Math.round(t * LAYOUT_DEFAULT.duration * 1000)} мс</b> из 450 · прогресс после ease{' '}
          <b>{fmt(p, 3)}</b>
        </span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={t}
          onChange={(e) => {
            cancelAnimationFrame(raf.current);
            setPhase('play');
            setT(Number(e.target.value));
          }}
        />
      </label>
      <div className="fv-actions">
        <button className="btn btn-primary" onClick={play}>
          ▶ проиграть
        </button>
        <label className="fv-check">
          <input type="checkbox" checked={slow} onChange={(e) => setSlow(e.target.checked)} /> замедлить в 6 раз
        </label>
      </div>

      <dl className="lv-nums">
        <dt>transform карточки</dt>
        <dd>
          <code>{fmtProj(proj)}</code>, origin <code>50% 50%</code>
        </dd>
        <dt>border-radius</dt>
        <dd>
          {fix && scaled ? (
            <>
              <code>
                {radiusCss(R, vis)
                  .split(' ')
                  .map((s) => `${fmt(parseFloat(s), 1)}%`)
                  .join(' ')}
              </code>{' '}
              → на экране {R} × {R} px
            </>
          ) : (
            <>
              <code>{R}px</code> → на экране{' '}
              <b className={scaled ? 'lv-bad' : ''}>
                {fmt(seen.rx, 1)} × {fmt(seen.ry, 1)} px
              </b>
            </>
          )}
        </dd>
        <dt>заголовок</dt>
        <dd>
          {fix ? (
            <>
              свой transform <code>{fmtProj(cProj)}</code> → {fmt(seenLabel.w, 0)} × {fmt(seenLabel.h, 0)} px
            </>
          ) : (
            <>
              своего transform нет, растянут родителем:{' '}
              <b className={scaled ? 'lv-bad' : ''}>
                {fmt(seenLabel.w, 0)} × {fmt(seenLabel.h, 0)} px
              </b>{' '}
              вместо {LABEL.w} × {LABEL.h}
            </>
          )}
        </dd>
      </dl>
      <div className="viz-note">
        {mode === 'true' &&
          'layout: плывут и место, и размер. Пунктир-рамка — куда Motion хочет поставить карточку в этот момент; transform — разница между ним и настоящей раскладкой.'}
        {mode === 'position' &&
          'layout="position": размер сразу новый (масштаба нет — искажать нечего), плывёт только левый верхний угол. Хорошо для текста, который меняет перенос строк.'}
        {mode === 'size' && 'layout="size": угол сразу на новом месте, плывёт только размер.'}
      </div>
    </figure>
  );
}
