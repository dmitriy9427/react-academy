import { useMemo, useState } from 'react';
import { DEFAULT_MAX_FRAME, explainFrame, simulateFixedStep, SPIKE_AT, SPIKE_MS } from './fixedstep';

// Урок 43/01: цикл с фиксированным шагом на временной шкале. Сверху — кадры экрана (ширина = dt), посередине —
// сколько update выполнено в каждом кадре (и сколько реального времени они заняли), снизу — аккумулятор:
// растёт вместе с реальным временем и падает на шаг после каждого update. Щелчок по кадру — расчёт этого кадра.

const W = 720;
const LEFT = 104;
const RIGHT = 12;
const PLOT = W - LEFT - RIGHT;
const ROW_FRAMES = 18;
const ROW_UPD = 74;
const ROW_ACC = 150;
const ACC_H = 92;
const H = ROW_ACC + ACC_H + 26;

const n1 = (x: number) => x.toFixed(1).replace('.', ',');

type Props = {
  title?: string;
  /** Начальные настройки (урок показывает разные случаи). */
  displayHz?: number;
  stepHz?: number;
  spike?: boolean;
  updateCost?: number;
  clamp?: boolean;
};

export function FixedStepViz({ title, displayHz: hz0 = 144, stepHz: step0 = 60, spike: spike0 = false, updateCost: cost0 = 0, clamp: clamp0 = true }: Props) {
  const [displayHz, setDisplayHz] = useState(hz0);
  const [jitter, setJitter] = useState(false);
  const [stepHz, setStepHz] = useState(step0);
  const [spike, setSpike] = useState(spike0);
  const [clamp, setClamp] = useState(clamp0);
  const [updateCost, setUpdateCost] = useState(cost0);
  const [selected, setSelected] = useState(3);

  // Около 160 мс экрана, но не меньше SPIKE_AT + 4 кадров — чтобы рывок и то, что после него, были на шкале
  // Дорогой update — 16 кадров: видно, как кадры растут и как maxFrame начинает выбрасывать время
  const frames = updateCost > 1000 / stepHz ? 16 : Math.min(48, Math.max(SPIKE_AT + 4, Math.ceil(160 / (1000 / displayHz)) + 1));
  const { frames: list, step, spiral, lag } = useMemo(
    () => simulateFixedStep({ displayHz, jitter, stepHz, spike, clamp, updateCost, frames }),
    [displayHz, jitter, stepHz, spike, clamp, updateCost, frames],
  );
  const last = list[list.length - 1];
  const tooSlow = updateCost > step;
  const total = last.t + last.busy + 4;
  const x = (t: number) => LEFT + (t / total) * PLOT;
  const accMax = Math.max(step * 2, ...list.map((f) => f.accAdded));
  const accTop = Math.min(accMax, step * 6);
  const ay = (a: number) => ROW_ACC + ACC_H - (Math.min(a, accTop) / accTop) * ACC_H;
  const sel = list[Math.min(selected, list.length - 1)];

  // Пила аккумулятора: между кадрами растёт с реальным временем, в кадре падает на updates × step
  let path = `M ${x(0)} ${ay(0)}`;
  list.forEach((f, i) => {
    if (i > 0) path += ` L ${x(f.t)} ${ay(f.accBefore + f.counted)}`;
    path += ` L ${x(f.t)} ${ay(f.accAfter)}`;
  });
  path += ` L ${x(total)} ${ay(last.accAfter + Math.min(total - last.t, 1000 / displayHz))}`;

  const choice = (label: string, values: number[], value: number, set: (v: number) => void, unit: string) => (
    <div className="mp-tabs" role="group" aria-label={label}>
      <span className="gm-fs-label">{label}</span>
      {values.map((v) => (
        <button key={v} className={`btn btn-ghost ${value === v ? 'active' : ''}`} aria-pressed={value === v} onClick={() => set(v)}>
          {v} {unit}
        </button>
      ))}
    </div>
  );

  return (
    <figure className="viz gm-fs">
      <figcaption className="viz-title">{title ?? 'Фиксированный шаг: кадры экрана, вызовы update и аккумулятор'}</figcaption>
      <div className="gm-fs-controls">
        {choice('Экран', [30, 60, 144], displayHz, setDisplayHz, 'Гц')}
        {choice('Шаг update', [10, 30, 60], stepHz, setStepHz, 'Гц')}
        <label className="gm-fs-check">
          <input type="checkbox" checked={jitter} onChange={(e) => setJitter(e.target.checked)} /> неровные кадры
        </label>
        <label className="gm-fs-check">
          <input type="checkbox" checked={spike} onChange={(e) => setSpike(e.target.checked)} /> рывок +{SPIKE_MS} мс на кадре {SPIKE_AT}
        </label>
        <label className="gm-fs-check">
          <input type="checkbox" checked={clamp} onChange={(e) => setClamp(e.target.checked)} /> maxFrame = {DEFAULT_MAX_FRAME} мс
        </label>
        <label className="shader-control">
          <span>цена одного update</span>
          <input type="range" min={0} max={25} step={1} value={updateCost} onChange={(e) => setUpdateCost(Number(e.target.value))} />
          <code className="shader-control-value">{updateCost} мс</code>
        </label>
      </div>

      <div className="viz-scroll">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Временная шкала цикла с фиксированным шагом">
          <text x={8} y={ROW_FRAMES + 20} className="gm-fs-row">кадры (dt)</text>
          <text x={8} y={ROW_UPD + 24} className="gm-fs-row">update</text>
          <text x={8} y={ROW_ACC + 12} className="gm-fs-row">аккумулятор</text>
          <text x={8} y={ROW_ACC + 28} className="gm-fs-sub">пунктир — шаг</text>
          <text x={8} y={ROW_ACC + 42} className="gm-fs-sub">{n1(step)} мс</text>

          {list.map((f, i) => {
            if (i === 0) return null;
            const x0 = x(list[i - 1].t);
            const x1 = x(f.t);
            const isSel = f.index === sel.index;
            return (
              <g key={i} className="gm-fs-hit" onClick={() => setSelected(i)}>
                <rect x={x0} y={ROW_FRAMES} width={Math.max(1, x1 - x0)} height={30} className={`gm-fs-frame ${i % 2 ? 'odd' : ''} ${isSel ? 'sel' : ''} ${f.counted < f.dt ? 'clamped' : ''}`} />
                {x1 - x0 > 30 && (
                  <text x={(x0 + x1) / 2} y={ROW_FRAMES + 19} textAnchor="middle" className="gm-fs-num">
                    {n1(f.dt)}
                  </text>
                )}
                <rect x={x0} y={ROW_FRAMES} width={Math.max(1, x1 - x0)} height={H - ROW_FRAMES - 20} className="gm-fs-col" />
              </g>
            );
          })}

          {list.map((f, i) => (
            <g key={`u${i}`} pointerEvents="none">
              <line x1={x(f.t)} x2={x(f.t)} y1={ROW_FRAMES} y2={ROW_ACC + ACC_H} className={`gm-fs-tick ${f.index === sel.index ? 'sel' : ''}`} />
              {f.busy > 0 && <rect x={x(f.t)} y={ROW_UPD + 40} width={x(f.t + f.busy) - x(f.t)} height={6} className="gm-fs-busy" />}
              {f.updates <= 5
                ? Array.from({ length: f.updates }, (_, k) => <rect key={k} x={x(f.t) - 4} y={ROW_UPD + 30 - k * 8} width={8} height={6} rx={1.5} className="gm-fs-upd" />)
                : (
                  <>
                    <rect x={x(f.t) - 4} y={ROW_UPD} width={8} height={36} rx={1.5} className="gm-fs-upd" />
                    <text x={x(f.t) + 6} y={ROW_UPD + 10} className="gm-fs-num">×{f.updates}</text>
                  </>
                )}
            </g>
          ))}

          <line x1={LEFT} x2={W - RIGHT} y1={ay(step)} y2={ay(step)} className="gm-fs-step" />
          <line x1={LEFT} x2={W - RIGHT} y1={ay(0)} y2={ay(0)} className="gm-fs-axis" />
          <path d={path} className="gm-fs-acc" />
          {accMax > accTop && (
            <text x={8} y={ROW_ACC + 60} className="gm-fs-sub">
              ↑ выше {Math.round(accTop)} мс
              <tspan x={8} dy={13}>
                не влезло (до {Math.round(accMax)})
              </tspan>
            </text>
          )}
          <circle cx={x(sel.t)} cy={ay(sel.accAfter)} r={4} className="gm-fs-dot" />
          <text x={LEFT} y={H - 4} className="gm-fs-sub">0 мс</text>
          <text x={W - RIGHT} y={H - 4} textAnchor="end" className="gm-fs-sub">{Math.round(total)} мс реального времени</text>
        </svg>
      </div>

      <p className="viz-note gm-fs-explain">{explainFrame(sel, step, clamp)}</p>
      <p className={`viz-note ${tooSlow ? 'gm-fs-bad' : ''}`}>
        {tooSlow && !clamp
          ? `Спираль смерти: update (${updateCost} мс) дороже шага (${n1(step)} мс). Update по кадрам: ${list.slice(1).map((f) => f.updates).join(', ')} — каждый кадр длиннее прошлого, и так без конца${spiral ? ' (модель остановилась на 240 update за кадр)' : ''}. Настоящая игра зависла бы.`
          : tooSlow
            ? `Update (${updateCost} мс) дороже шага (${n1(step)} мс): игра не успевает за реальным временем — отстала на ${n1(lag)} мс и отстаёт дальше. Но maxFrame держит кадр: не больше ${Math.max(...list.map((f) => f.updates))} update за кадр, игра тормозит, а не виснет.`
            : `За ${n1(last.t)} мс реального времени симуляция прошла ${n1(last.simTime)} мс (${list.reduce((s, f) => s + f.updates, 0)} update). Разница ${n1(lag)} мс — остаток в аккумуляторе${clamp && list.some((f) => f.counted < f.dt) ? ' плюс время, выброшенное ограничением maxFrame' : ''}.`}
      </p>
    </figure>
  );
}
