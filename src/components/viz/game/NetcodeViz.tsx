import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { bInterp, bRawAt, clientAt, countsAt, idealAt, serverNow, simulate, type ClientMode, type Packet } from './netcode';

// Урок 43/17: сетевая игра на шкале времени. Сверху — что на экране у A, на сервере и у B в момент t; посередине —
// пакеты между ними (наклон — задержка, ✕ — потеря); снизу — позиция A по времени: что видит A (или B) и что на сервере.

export type NetMode = ClientMode | 'interp' | 'lagcomp';
const MODES: { id: NetMode; label: string }[] = [
  { id: 'wait', label: 'Ждать сервер' },
  { id: 'predict', label: 'Предсказание' },
  { id: 'reconcile', label: 'Предсказание + сверка' },
  { id: 'interp', label: 'Чужие: интерполяция' },
  { id: 'lagcomp', label: 'Выстрел: перемотка' },
];
const SNAP_HZ = [
  { every: 1, label: '20 Гц' },
  { every: 2, label: '10 Гц' },
  { every: 4, label: '5 Гц' },
];

const W = 720;
const H = 440;
const X0 = 78; // левая граница шкал времени
const X1 = W - 12;
const STRIP = [16, 46, 76]; // дорожки «экранов»: A, сервер, B
const LANE = { A: 124, S: 168, B: 212 }; // дорожки пакетов
const CH = [256, 420]; // график «время → x»: верх и низ
const POS = [0, 400];

const n0 = (v: number) => Math.round(v).toString();
const ms = (v: number) => `${Math.round(v).toLocaleString('ru-RU')} мс`;
const arrow = (i: number) => (i > 0 ? '→' : i < 0 ? '←' : '·');

export function NetcodeViz({
  title,
  mode: mode0 = 'reconcile',
  rtt: rtt0 = 100,
  loss: loss0 = 0,
  jitter: jitter0 = 0,
  time: time0,
}: {
  title?: string;
  mode?: NetMode;
  rtt?: number;
  loss?: number;
  jitter?: number;
  time?: number;
}) {
  const [mode, setMode] = useState<NetMode>(mode0);
  const [rtt, setRtt] = useState(rtt0);
  const [jitter, setJitter] = useState(jitter0);
  const [loss, setLoss] = useState(loss0);
  const [snapEvery, setSnapEvery] = useState(1);
  const [redundancy, setRedundancy] = useState(0);
  const [interpDelay, setInterpDelay] = useState(100);
  const [interpOn, setInterpOn] = useState(true);
  const [seed, setSeed] = useState(1);
  const [t, setT] = useState(time0 ?? (mode0 === 'lagcomp' ? 1500 : mode0 === 'interp' ? 1400 : 300));
  const [playing, setPlaying] = useState(false);
  const [hoverT, setHoverT] = useState<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const sim = useMemo(
    () => simulate({ rtt, jitter, loss, snapEvery, redundancy, interpDelay, seed }),
    [rtt, jitter, loss, snapEvery, redundancy, interpDelay, seed],
  );
  const D = sim.cfg.duration;
  const isB = mode === 'interp' || mode === 'lagcomp';
  const cm: ClientMode = isB ? 'reconcile' : mode;

  // сколько миллисекунд B показывал «замершего» A (буфер кончился) — накопительно по 5 мс
  const holdAcc = useMemo(() => {
    const acc: number[] = [];
    let s = 0;
    for (let tt = 0; tt <= D; tt += 5) {
      if (bInterp(sim, tt).state === 'hold') s += 5;
      acc.push(s);
    }
    return acc;
  }, [sim, D]);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setT((v) => {
        const next = v + 10;
        if (next >= D) {
          setPlaying(false);
          return D;
        }
        return next;
      });
    }, 40);
    return () => clearInterval(id);
  }, [playing, D]);

  const tx = (tt: number) => X0 + ((X1 - X0) * tt) / D;
  const px = (x: number) => X0 + ((X1 - X0) * (x - POS[0])) / (POS[1] - POS[0]);
  const cy = (x: number) => CH[1] - ((CH[1] - CH[0]) * (x - POS[0])) / (POS[1] - POS[0]);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    if (cv.width !== W * dpr || cv.height !== H * dpr) {
      cv.width = W * dpr;
      cv.height = H * dpr;
    }
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const css = getComputedStyle(cv);
    const v = (name: string, fb: string) => css.getPropertyValue(name).trim() || fb;
    const C = {
      bg: v('--bg-sunken', '#f4f4f5'),
      line: v('--border', '#d4d4d8'),
      text: v('--text', '#18181b'),
      text2: v('--text-2', '#52525b'),
      accent: v('--accent', '#2563eb'),
      warn: v('--warn', '#d97706'),
      fail: v('--fail', '#dc2626'),
      ok: v('--ok', '#16a34a'),
    };
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.font = '12px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.lineCap = 'round';

    const label = (s: string, x: number, y: number, color = C.text2, align: CanvasTextAlign = 'left') => {
      ctx.fillStyle = color;
      ctx.textAlign = align;
      ctx.fillText(s, x, y);
    };
    const dot = (x: number, y: number, r: number, fill: string | null, stroke?: string) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    };

    // ---- экраны в момент t ----
    const names = ['экран A', 'сервер', 'экран B'];
    STRIP.forEach((y, i) => {
      label(names[i], 8, y);
      ctx.strokeStyle = C.line;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(px(POS[0]), y);
      ctx.lineTo(px(POS[1]), y);
      ctx.stroke();
    });
    const srvX = serverNow(sim, t);
    const aView = clientAt(sim, cm, t)!.x;
    const lastSnapA = [...sim.client[cm]].reverse().find((p) => p.t <= t && p.kind === 'snap');
    // A: своя позиция и «призрак» — последнее, что подтвердил сервер
    if (lastSnapA) {
      const snapX = sim.packets.find((p) => p.kind === 'snapA' && !p.lost && p.arrive === lastSnapA.t && p.ack === lastSnapA.ack)?.x;
      if (snapX !== undefined) dot(px(snapX), STRIP[0], 7, null, C.text2);
    }
    dot(px(aView), STRIP[0], 7, C.accent);
    dot(px(srvX), STRIP[1], 7, C.text2);
    const bi = bInterp(sim, t);
    const bShown = interpOn ? bi.x : bRawAt(sim, t);
    dot(px(bShown), STRIP[2], 7, C.warn);
    if (mode === 'lagcomp' && t >= sim.lag.shotAt) {
      const ax = px(sim.lag.aim);
      ctx.strokeStyle = C.fail;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ax - 10, STRIP[2]);
      ctx.lineTo(ax + 10, STRIP[2]);
      ctx.moveTo(ax, STRIP[2] - 10);
      ctx.lineTo(ax, STRIP[2] + 10);
      ctx.stroke();
      if (t >= sim.lag.evalT) {
        // на сервере: где A сейчас и где был в момент, который видел B
        dot(px(sim.lag.xRewind), STRIP[1], 7, null, C.ok);
        ctx.strokeStyle = C.fail;
        ctx.beginPath();
        ctx.moveTo(ax, STRIP[1] - 10);
        ctx.lineTo(ax, STRIP[1] + 10);
        ctx.stroke();
      }
    }
    label(`${POS[0]}`, px(POS[0]), STRIP[2] + 14, C.text2, 'center');
    label(`x = ${POS[1]}`, px(POS[1]) - 8, STRIP[2] + 14, C.text2, 'center');

    // ---- пакеты ----
    label('A', 8, LANE.A, C.text);
    label('сервер', 8, LANE.S, C.text);
    label('B', 8, LANE.B, C.text);
    ctx.lineWidth = 1;
    for (const y of [LANE.A, LANE.S, LANE.B]) {
      ctx.strokeStyle = C.line;
      ctx.beginPath();
      ctx.moveTo(X0, y);
      ctx.lineTo(X1, y);
      ctx.stroke();
    }
    // тики сервера — засечки
    ctx.strokeStyle = C.text2;
    for (const s of sim.server) {
      ctx.beginPath();
      ctx.moveTo(tx(s.t), LANE.S - 3);
      ctx.lineTo(tx(s.t), LANE.S + 3);
      ctx.stroke();
    }
    const laneOf = (p: Packet): [number, number] =>
      p.kind === 'input' ? [LANE.A, LANE.S] : p.kind === 'snapA' ? [LANE.S, LANE.A] : p.kind === 'snapB' ? [LANE.S, LANE.B] : [LANE.B, LANE.S];
    const colorOf = (p: Packet) => (p.kind === 'input' ? C.accent : p.kind === 'snapA' ? C.ok : p.kind === 'snapB' ? C.warn : C.fail);
    const relevant = (p: Packet) => (isB ? p.kind === 'snapB' || p.kind === 'shot' : p.kind === 'input' || p.kind === 'snapA');
    for (const p of sim.packets) {
      if (p.sent > t) continue;
      if (p.kind === 'shot' && mode !== 'lagcomp') continue;
      const [ya, yb] = laneOf(p);
      const end = p.lost ? (p.sent + p.arrive) / 2 : p.arrive;
      const tEnd = Math.min(end, t);
      const k = (tEnd - p.sent) / (p.arrive - p.sent);
      ctx.globalAlpha = relevant(p) ? (p.kind === 'shot' ? 1 : 0.8) : 0.18;
      ctx.strokeStyle = colorOf(p);
      ctx.lineWidth = p.kind === 'shot' ? 2.5 : 1.3;
      ctx.beginPath();
      ctx.moveTo(tx(p.sent), ya);
      ctx.lineTo(tx(tEnd), ya + (yb - ya) * k);
      ctx.stroke();
      if (p.lost && t >= end) {
        const mx = tx(end);
        const my = (ya + yb) / 2;
        ctx.strokeStyle = C.fail;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(mx - 3.5, my - 3.5);
        ctx.lineTo(mx + 3.5, my + 3.5);
        ctx.moveTo(mx + 3.5, my - 3.5);
        ctx.lineTo(mx - 3.5, my + 3.5);
        ctx.stroke();
      } else if (t < end) dot(tx(tEnd), ya + (yb - ya) * k, 2.5, colorOf(p));
    }
    ctx.globalAlpha = 1;

    // ---- график: позиция A по времени ----
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    for (let x = 0; x <= POS[1]; x += 100) {
      ctx.beginPath();
      ctx.moveTo(X0, cy(x));
      ctx.lineTo(X1, cy(x));
      ctx.stroke();
      label(String(x), X0 - 6, cy(x), C.text2, 'right');
    }
    for (let tt = 0; tt <= D; tt += 400) label(`${(tt / 1000).toString().replace('.', ',')} с`, tx(tt), CH[1] + 12, C.text2, 'center');
    label('x', 8, CH[0] + 4, C.text2);

    // ступенчатый ряд: до t ярко, после — бледно
    const stairs = (pts: { t: number; x: number }[], color: string, width: number, dash: number[] = [], x0 = sim.cfg.start) => {
      for (const [from, to, alpha] of [
        [0, t, 1],
        [t, D, 0.22],
      ] as const) {
        if (to <= from) continue;
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.setLineDash(dash);
        ctx.beginPath();
        let cur = x0;
        for (const p of pts) if (p.t <= from) cur = p.x;
        ctx.moveTo(tx(from), cy(cur));
        for (const p of pts) {
          if (p.t <= from) continue;
          if (p.t > to) break;
          ctx.lineTo(tx(p.t), cy(cur));
          ctx.lineTo(tx(p.t), cy(p.x));
          cur = p.x;
        }
        ctx.lineTo(tx(to), cy(cur));
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    };
    const srvPts = sim.server.map((s) => ({ t: s.t, x: s.x }));
    if (!isB) {
      stairs(
        sim.ideal.map((x, n) => ({ t: n * sim.cfg.clientTick, x })),
        C.text2,
        1.2,
        [4, 4],
      );
      stairs(srvPts, C.text2, 3);
      if (mode !== 'reconcile' || loss > 0 || jitter > 0) stairs(sim.client[cm], C.accent, 2.2);
      else stairs(sim.client[cm], C.accent, 2.2, [7, 5]);
      // рывки сверки — красные отметки
      for (const p of sim.client[cm]) {
        if (p.t > t) break;
        if (p.kind === 'snap' && Math.abs(p.jump) > 1e-9) {
          ctx.strokeStyle = C.fail;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(tx(p.t), cy(p.x - p.jump));
          ctx.lineTo(tx(p.t), cy(p.x));
          ctx.stroke();
        }
      }
    } else {
      stairs(srvPts, C.text2, 3);
      stairs(sim.bRaw, C.warn, 1.4, [4, 3]);
      // интерполированная кривая — по 5 мс
      ctx.strokeStyle = C.accent;
      ctx.lineWidth = 2.2;
      for (const [from, to, alpha] of [
        [0, t, 1],
        [t, D, 0.22],
      ] as const) {
        if (to <= from) continue;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        for (let tt = from; tt <= to; tt += 5) {
          const r = bInterp(sim, tt);
          if (tt === from) ctx.moveTo(tx(tt), cy(r.x));
          else ctx.lineTo(tx(tt), cy(r.x));
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // где буфер кончился — красная полоса снизу
      ctx.fillStyle = C.fail;
      for (let tt = 0; tt <= Math.min(t, D); tt += 5) if (bInterp(sim, tt).state === 'hold') ctx.fillRect(tx(tt), CH[1] - 3, Math.max(1, tx(5) - tx(0)), 3);
      // время, которое B показывает в момент t
      ctx.strokeStyle = C.accent;
      ctx.setLineDash([2, 3]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tx(Math.max(0, bi.renderTime)), CH[0]);
      ctx.lineTo(tx(Math.max(0, bi.renderTime)), CH[1]);
      ctx.stroke();
      ctx.setLineDash([]);
      if (mode === 'lagcomp' && t >= sim.lag.shotAt) {
        const L = sim.lag;
        ctx.fillStyle = C.fail;
        ctx.globalAlpha = 0.12;
        ctx.fillRect(X0, cy(L.aim + sim.cfg.hitR), X1 - X0, cy(L.aim - sim.cfg.hitR) - cy(L.aim + sim.cfg.hitR));
        ctx.globalAlpha = 1;
        dot(tx(L.shotAt), cy(L.aim), 5, C.fail);
        label('выстрел', tx(L.shotAt) + 7, cy(L.aim) - 10, C.fail);
        if (t >= L.evalT) {
          dot(tx(L.evalT), cy(L.xNow), 5, null, C.fail);
          label(`без перемотки: ${n0(L.distNow)} px`, tx(L.evalT) + 8, cy(L.xNow) + 12, C.fail);
          dot(tx(L.rewindT), cy(L.xRewind), 6, null, C.ok);
          label(`перемотка: ${n0(L.distRewind)} px`, tx(L.rewindT) - 8, cy(L.xRewind) - 12, C.ok, 'right');
        }
      }
    }

    // курсор времени и наведение
    ctx.strokeStyle = C.text;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(tx(t), LANE.A - 14);
    ctx.lineTo(tx(t), CH[1]);
    ctx.stroke();
    label(`t = ${ms(t)}`, Math.min(tx(t) + 4, X1 - 70), LANE.A - 14, C.text);
    if (hoverT !== null) {
      ctx.strokeStyle = C.text2;
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tx(hoverT), LANE.A - 8);
      ctx.lineTo(tx(hoverT), CH[1]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }, [sim, t, mode, cm, isB, interpOn, hoverT, loss, jitter, D]);

  // ---- подписи ----
  const counts = countsAt(sim, t, cm);
  const cp = clientAt(sim, cm, t)!;
  const ideal = idealAt(sim, t);
  const srv = serverNow(sim, t);
  const stats: [string, string][] = [];
  let status = '';
  const bi = bInterp(sim, t);
  const raw = bRawAt(sim, t);
  const L = sim.lag;

  if (!isB) {
    stats.push(['пинг (RTT)', `${rtt} мс${jitter ? ` ± ${jitter}` : ''}`]);
    stats.push(['хочет (ввод)', n0(ideal)]);
    stats.push(['видит A', n0(cp.x)]);
    stats.push(['на сервере', n0(srv)]);
    stats.push(['отстаёт от ввода', `${n0(ideal - cp.x)} px`]);
    stats.push(['неподтверждённых', String(cp.pending)]);
    stats.push(['подтверждён ввод', cp.ack < 0 ? '—' : `#${cp.ack}`]);
    stats.push(['пакетов / потеряно', `${counts.sent} / ${counts.lost}`]);
    stats.push(['рывков (макс.)', `${counts.jumps}${counts.jumps ? ` (${n0(counts.maxJump)} px)` : ''}`]);
    const recent = sim.client[cm].filter((p) => p.t <= t);
    const e = recent[recent.length - 1];
    if (!e) status = 't = 0: игра началась.';
    else if (e.kind === 'tick') {
      const n = Math.round(e.t / sim.cfg.clientTick);
      const i = sim.inputs[n];
      const sentPk = sim.packets.find((p) => p.kind === 'input' && p.seq === n)!;
      status = `${ms(e.t)}: тик клиента #${n}, ввод ${arrow(i)}. ${
        mode === 'wait' ? 'Клиент ничего не двигает сам — ждёт сервер.' : `Предсказание: x = ${n0(e.x)} сразу.`
      } Пакет с вводом #${n} ${sentPk.lost ? 'потеряется' : `дойдёт к ${ms(sentPk.arrive)}`}. Неподтверждённых: ${e.pending}.`;
    } else if (e.kind === 'stale') status = `${ms(e.t)}: пришёл снапшот старше уже применённого — выбрасываем.`;
    else {
      const sp = sim.packets.find((p) => p.kind === 'snapA' && !p.lost && p.arrive === e.t && p.ack === e.ack)!;
      const age = e.t - sp.sent;
      status = `${ms(e.t)}: пришёл снапшот тика ${ms(sp.sent)} (на ${age} мс в прошлом): x = ${n0(sp.x)}, обработан ввод #${sp.ack}. `;
      if (mode === 'wait') status += `Показываем x = ${n0(e.x)}.`;
      else if (mode === 'predict') status += `Ставим x = ${n0(sp.x)}${Math.abs(e.jump) > 1e-9 ? ` — рывок на ${n0(e.jump)} px` : ''}, неподтверждённые вводы не повторяем.`;
      else
        status += `Ставим x = ${n0(sp.x)}, выбрасываем вводы ≤ #${sp.ack}, повторяем ${e.pending} неподтверждённых → x = ${n0(e.x)}${
          Math.abs(e.jump) > 1e-9 ? ` (поправка ${n0(e.jump)} px: сервер не получил часть ввода)` : ' — совпало с предсказанием, рывка нет'
        }.`;
    }
  } else {
    const holdMs = holdAcc[Math.min(holdAcc.length - 1, Math.floor(t / 5))];
    stats.push(['пинг (RTT)', `${rtt} мс${jitter ? ` ± ${jitter}` : ''}`]);
    stats.push(['B показывает момент', ms(bi.renderTime)]);
    stats.push(['A у B: интерп.', n0(bi.x)]);
    stats.push(['A у B: без интерп.', n0(raw)]);
    stats.push(['A на сервере сейчас', n0(srv)]);
    stats.push(['снапшотов впереди', String(bi.buffered)]);
    stats.push(['буфер пуст, всего', ms(holdMs)]);
    if (mode === 'lagcomp') {
      stats.push(['целился в', t >= L.shotAt ? n0(L.aim) : '—']);
      stats.push(['без перемотки', t >= L.evalT ? `${n0(L.distNow)} px — ${L.hitNow ? 'попал' : 'мимо'}` : '—']);
      stats.push(['с перемоткой', t >= L.evalT ? `${n0(L.distRewind)} px — ${L.hitRewind ? 'попал' : 'мимо'}` : '—']);
    }
    const ab =
      bi.state === 'interp' && bi.a && bi.b
        ? `между снапшотами ${ms(bi.a.seq * sim.cfg.serverTick)} (x = ${n0(bi.a.x)}) и ${ms(bi.b.seq * sim.cfg.serverTick)} (x = ${n0(bi.b.x)})`
        : bi.state === 'hold'
          ? `нового снапшота ещё нет — A замер на x = ${n0(bi.x)} (буфер пуст)`
          : 'снапшотов ещё нет';
    status = `${ms(t)}: B рисует A в момент ${ms(t)} − ${rtt / 2} (полпинга) − ${interpDelay} (буфер) = ${ms(bi.renderTime)}, ${ab}${
      bi.state === 'interp' ? ` → x = ${n0(bi.x)}` : ''
    }. Сервер сейчас: ${n0(srv)}.`;
    if (mode === 'lagcomp') {
      if (t < L.shotAt) status += ` В ${ms(L.shotAt)} B выстрелит туда, где видит A.`;
      else if (t < L.evalT) status += ` B выстрелил в x = ${n0(L.aim)}; пакет летит, сервер проверит на тике ${ms(L.evalT)}.`;
      else
        status = `Сервер на тике ${ms(L.evalT)}: A сейчас в ${n0(L.xNow)} — до прицела ${n0(L.distNow)} px, ${L.hitNow ? 'попадание' : 'промах'}. Перемотка в ${ms(
          L.rewindT,
        )} (${ms(L.evalT)} − ${rtt / 2} − ${interpDelay}${L.rewindT > L.renderTime ? `, но не дальше ${sim.cfg.maxRewind} мс` : ''}): A был в ${n0(L.xRewind)} — ${n0(L.distRewind)} px, ${
          L.hitRewind ? 'попадание' : 'промах'
        } (хитбокс ±${sim.cfg.hitR}).`;
    }
  }

  let hoverText = 'Наведи на шкалу — покажу числа в этот момент; щелчок — перейти туда.';
  if (hoverT !== null) {
    const h = hoverT;
    if (!isB) hoverText = `${ms(h)}: хочет ${n0(idealAt(sim, h))} · видит A ${n0(clientAt(sim, cm, h)!.x)} · сервер ${n0(serverNow(sim, h))}`;
    else {
      const r = bInterp(sim, h);
      hoverText = `${ms(h)}: у B интерп. ${n0(r.x)}${r.state === 'hold' ? ' (замер)' : ''} · без ${n0(bRawAt(sim, h))} · сервер ${n0(serverNow(sim, h))}`;
    }
  }

  const timeAt = (e: RPointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * H;
    if (y < LANE.A - 20 || x < X0 - 4 || x > X1 + 4) return null;
    return Math.max(0, Math.min(D, Math.round((((x - X0) / (X1 - X0)) * D) / 5) * 5));
  };
  const go = (v: number) => {
    setPlaying(false);
    setT(Math.max(0, Math.min(D, v)));
  };

  const explain: Record<NetMode, string> = {
    wait: 'Клиент шлёт только ввод и рисует то, что прислал сервер. Честно, но каждое нажатие видно через пинг плюс ожидание тика сервера: при RTT 100 мс — через 100 мс.',
    predict: 'Клиент двигает себя сразу, а пришедший снапшот просто ставит поверх. Но снапшот — о прошлом: в нём нет вводов, которые ещё в пути. Отсюда рывки назад и «ватное» движение.',
    reconcile: 'Клиент двигает себя сразу и помнит неподтверждённые вводы. Пришёл снапшот: ставим позицию сервера, выбрасываем подтверждённые вводы и повторяем остальные. Без потерь — ни одного рывка; с потерями — небольшие поправки.',
    interp: 'Чужих B рисует в прошлом: между двумя снапшотами, которые уже пришли. Пунктир — без интерполяции (ступеньки, рывки при потерях). Красная полоса снизу — буфер кончился, A замер.',
    lagcomp: 'B стреляет туда, где видит A, — а видит он прошлое. Сервер помнит историю позиций и проверяет попадание в тот момент, который был на экране у B.',
  };

  return (
    <figure className="viz gm-nc">
      <figcaption className="viz-title">{title ?? 'Сетевая игра на шкале времени'}</figcaption>

      <div className="gm-fs-controls">
        <div className="mp-tabs" role="group" aria-label="Режим">
          {MODES.map((m) => (
            <button key={m.id} className={`btn btn-ghost ${mode === m.id ? 'active' : ''}`} aria-pressed={mode === m.id} onClick={() => setMode(m.id)}>
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="gm-fs-controls">
        <label className="gm-fs-check">
          пинг
          <input type="range" min={0} max={300} step={10} value={rtt} onChange={(e) => setRtt(Number(e.target.value))} aria-label="Пинг, RTT в миллисекундах" />
          <span className="gm-sat-num">{rtt} мс</span>
        </label>
        <label className="gm-fs-check">
          разброс
          <input type="range" min={0} max={60} step={5} value={jitter} onChange={(e) => setJitter(Number(e.target.value))} aria-label="Разброс задержки" />
          <span className="gm-sat-num">±{jitter}</span>
        </label>
        <label className="gm-fs-check">
          потери
          <input type="range" min={0} max={0.4} step={0.05} value={loss} onChange={(e) => setLoss(Number(e.target.value))} aria-label="Доля потерянных пакетов" />
          <span className="gm-sat-num">{Math.round(loss * 100)} %</span>
        </label>
        <button className="btn btn-ghost" onClick={() => setSeed((s) => s + 1)} disabled={loss === 0 && jitter === 0} title="Другие потери и разброс при тех же настройках">
          🎲 другие потери
        </button>
      </div>

      <div className="gm-fs-controls">
        <div className="mp-tabs" role="group" aria-label="Частота снапшотов">
          {SNAP_HZ.map((s) => (
            <button key={s.every} className={`btn btn-ghost ${snapEvery === s.every ? 'active' : ''}`} aria-pressed={snapEvery === s.every} onClick={() => setSnapEvery(s.every)}>
              снапшоты {s.label}
            </button>
          ))}
        </div>
        {!isB && (
          <label className="gm-fs-check">
            <input type="checkbox" checked={redundancy > 0} onChange={(e) => setRedundancy(e.target.checked ? 3 : 0)} />в пакете ещё 3 прошлых ввода
          </label>
        )}
        {isB && (
          <>
            <label className="gm-fs-check">
              буфер
              <input type="range" min={0} max={200} step={25} value={interpDelay} onChange={(e) => setInterpDelay(Number(e.target.value))} aria-label="Задержка интерполяции" />
              <span className="gm-sat-num">{interpDelay} мс</span>
            </label>
            <label className="gm-fs-check">
              <input type="checkbox" checked={interpOn} onChange={(e) => setInterpOn(e.target.checked)} />
              интерполяция на экране B
            </label>
          </>
        )}
      </div>

      <div className="gm-fs-controls">
        <button className="btn btn-ghost" onClick={() => go(0)} aria-label="В начало">
          ⏮
        </button>
        <button className="btn btn-ghost" onClick={() => go(t - sim.cfg.clientTick)} disabled={t <= 0}>
          ◀ 25 мс
        </button>
        <button className="btn btn-ghost" onClick={() => go(t + sim.cfg.clientTick)} disabled={t >= D}>
          25 мс ▶
        </button>
        <button
          className="btn btn-ghost"
          aria-pressed={playing}
          onClick={() => {
            if (playing) return setPlaying(false);
            if (t >= D) setT(0);
            setPlaying(true);
          }}
        >
          {playing ? '⏸ пауза' : '▶ ×¼'}
        </button>
        <button className="btn btn-ghost" onClick={() => go(D)} aria-label="В конец">
          ⏭
        </button>
        <input className="gm-nc-time" type="range" min={0} max={D} step={5} value={t} onChange={(e) => go(Number(e.target.value))} aria-label="Время" />
        <span className="gm-sat-num">{ms(t)}</span>
      </div>

      <div className="gm-bp-body">
        <canvas
          ref={canvasRef}
          className="gm-pf-canvas gm-nc-canvas"
          style={{ aspectRatio: `${W} / ${H}` }}
          onPointerMove={(e) => setHoverT(timeAt(e))}
          onPointerLeave={() => setHoverT(null)}
          onPointerDown={(e) => {
            const v = timeAt(e);
            if (v !== null) go(v);
          }}
          role="img"
          aria-label={`${MODES.find((m) => m.id === mode)!.label}: пинг ${rtt} мс, потери ${Math.round(loss * 100)} %, момент ${ms(t)}`}
        />
        <div className="gm-sat-side">
          <table className="gm-sat-table gm-pf-table">
            <tbody>
              {stats.map(([a, b]) => (
                <tr key={a}>
                  <th>{a}</th>
                  <td>{b}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="viz-note gm-pf-hover">{hoverText}</p>
        </div>
      </div>
      <p className="viz-note gm-pf-status">{status}</p>
      <p className="viz-note">{explain[mode]}</p>
      <p className="viz-note">
        Сверху — экраны в момент t ({isB ? 'жёлтая точка — A на экране B' : 'синяя — A у себя, кольцо — последнее подтверждение сервера'}). Посередине — пакеты:{' '}
        {isB ? 'жёлтые — снапшоты к B, красный — выстрел' : 'синие — ввод A, зелёные — снапшоты к A'}, ✕ — потерян. Снизу — x по времени: толстая серая — сервер,{' '}
        {isB ? 'синяя — A у B с интерполяцией, жёлтый пунктир — без неё' : 'пунктир — куда ведёт ввод, синяя — что видит A, красные чёрточки — рывки'}.
      </p>
    </figure>
  );
}
