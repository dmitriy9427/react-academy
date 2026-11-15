import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { fmt } from '../math/math2d';
import {
  DEG,
  distanceAttenuation,
  lightDir,
  lightRight,
  linearToSrgb,
  normalize,
  renderShadowMap,
  shadeDirect,
  shadowTest,
  spotAttenuation,
  type Mat,
  type MaterialKind,
  type ShadowCam,
  type ShadowScene,
  type ShadowSide,
  type V2,
  type V3,
} from './lighting';

type Mode = 'brdf' | 'falloff' | 'shadow';

const MODES: [Mode, string][] = [
  ['brdf', 'свет и материал'],
  ['falloff', 'затухание и конус'],
  ['shadow', 'карта теней'],
];

const css = (lin: number) => Math.round(linearToSrgb(lin) * 255);
const rgbCss = (c: V3) => `rgb(${css(c[0])}, ${css(c[1])}, ${css(c[2])})`;

/** Перетаскивание точки в SVG: координаты указателя в единицах viewBox. */
function svgPoint(e: PointerEvent<SVGSVGElement>): V2 {
  const svg = e.currentTarget;
  const r = svg.getBoundingClientRect();
  const vb = svg.viewBox.baseVal;
  return [vb.x + ((e.clientX - r.left) / r.width) * vb.width, vb.y + ((e.clientY - r.top) / r.height) * vb.height];
}

function Slider(props: { label: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void; shown?: string }) {
  return (
    <label className="sg-slider">
      <span>{props.label}</span>
      <input
        type="range"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
        aria-label={props.label}
      />
      <span className="sg-val">{props.shown ?? fmt(props.value, 2)}</span>
    </label>
  );
}

/* ============================ 1. Свет и материал ============================ */

const COLORS: { id: string; label: string; c: V3 }[] = [
  { id: 'white', label: 'светло-серый', c: [0.8, 0.8, 0.8] },
  { id: 'orange', label: 'оранжевый', c: [0.9, 0.3, 0.08] },
  { id: 'gold', label: 'золото', c: [1.0, 0.77, 0.34] },
];

const KINDS: { id: MaterialKind; label: string }[] = [
  { id: 'basic', label: 'MeshBasicMaterial' },
  { id: 'lambert', label: 'MeshLambertMaterial' },
  { id: 'phong', label: 'MeshPhongMaterial' },
  { id: 'standard', label: 'MeshStandardMaterial' },
];

const SKY: V3 = [0.35, 0.4, 0.5];
const GROUND: V3 = [0.12, 0.1, 0.08];

type Ch = { diffuse: V3; specular: V3; ambient: V3 };
type Pr = { shininess: number; specular: number; roughness: number; metalness: number };

/** Свет от одного направленного источника + (по желанию) HemisphereLight — по каналам. */
function shadeRgb(kind: MaterialKind, base: V3, p: Pr, n: V3, l: V3, v: V3, I: number, hemi: boolean): Ch {
  const out: Ch = { diffuse: [0, 0, 0], specular: [0, 0, 0], ambient: [0, 0, 0] };
  for (let k = 0; k < 3; k++) {
    const m: Mat = { kind, albedo: base[k], shininess: p.shininess, specular: p.specular, roughness: p.roughness, metalness: p.metalness };
    const s = shadeDirect(m, n, l, v, I);
    out.diffuse[k] = s.diffuse;
    out.specular[k] = s.specular;
    if (hemi && kind !== 'basic') {
      // getHemisphereLightIrradiance: mix(ground, sky, 0.5·n.y + 0.5), дальше — как рассеянный свет (BRDF_Lambert)
      const w = 0.5 * n[1] + 0.5;
      const irr = GROUND[k] * (1 - w) + SKY[k] * w;
      const diffuseColor = kind === 'standard' ? base[k] * (1 - p.metalness) : base[k];
      out.ambient[k] = (irr * diffuseColor) / Math.PI;
    }
  }
  return out;
}

function SphereCanvas(props: { kind: MaterialKind; base: V3; p: Pr; phi: number; I: number; hemi: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { kind, base, p, phi, I, hemi } = props;
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const S = Math.round(150 * dpr);
    cv.width = cv.height = S;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(S, S);
    const el = 25 * DEG;
    const l = normalize([Math.sin(phi) * Math.cos(el), Math.sin(el), Math.cos(phi) * Math.cos(el)]);
    const v: V3 = [0, 0, 1];
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const nx = ((x + 0.5) / S) * 2 - 1;
        const ny = 1 - ((y + 0.5) / S) * 2;
        const r2 = nx * nx + ny * ny;
        const o = (y * S + x) * 4;
        if (r2 > 1) {
          img.data[o + 3] = 0;
          continue;
        }
        const n: V3 = [nx, ny, Math.sqrt(1 - r2)];
        const s = shadeRgb(kind, base, p, n, l, v, I, hemi);
        for (let k = 0; k < 3; k++) img.data[o + k] = css(s.diffuse[k] + s.specular[k] + s.ambient[k]);
        img.data[o + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
  }, [kind, base, p, phi, I, hemi]);
  return <canvas ref={ref} className="lt-sphere" style={{ width: 150, height: 150 }} aria-label="Шар под тем же светом" />;
}

const BW = 300;
const BH = 190;
const C: V2 = [150, 170];
const R = 140;

function BrdfTab() {
  const [kind, setKind] = useState<MaterialKind>('standard');
  const [color, setColor] = useState('white');
  const [thL, setThL] = useState(-40);
  const [thV, setThV] = useState(25);
  const [I, setI] = useState(3);
  const [shininess, setShininess] = useState(30);
  const [specular, setSpecular] = useState(0.0056);
  const [roughness, setRoughness] = useState(0.35);
  const [metalness, setMetalness] = useState(0);
  const [hemi, setHemi] = useState(false);
  const drag = useRef<'l' | 'v' | null>(null);

  const base = COLORS.find((c) => c.id === color)!.c;
  const p = useMemo(() => ({ shininess, specular, roughness, metalness }), [shininess, specular, roughness, metalness]);
  const dir = (th: number): V3 => [Math.sin(th * DEG), 0, Math.cos(th * DEG)];
  const n: V3 = [0, 0, 1];
  const l = dir(thL);
  const v = dir(thV);
  const s = shadeRgb(kind, base, p, n, l, v, I, hemi);
  const mean = (c: V3) => (c[0] + c[1] + c[2]) / 3;
  const total: V3 = [0, 1, 2].map((k) => s.diffuse[k] + s.specular[k] + s.ambient[k]) as V3;

  // лепесток: яркость точки, если смотреть с направления θ (свет на месте)
  const lobe = useMemo(() => {
    const pts: [number, number][] = [];
    for (let th = -88; th <= 88; th += 2) {
      const ss = shadeRgb(kind, base, p, n, l, dir(th), I, false);
      pts.push([th, mean(ss.diffuse) + mean(ss.specular)]);
    }
    return pts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, base, p, thL, I]);
  const lobeMax = Math.max(1e-6, ...lobe.map(([, val]) => val));
  const lobePath = lobe
    .map(([th, val], i) => {
      const rr = (val / lobeMax) * R * 0.85;
      return `${i ? 'L' : 'M'}${fmt(C[0] + Math.sin(th * DEG) * rr, 1)} ${fmt(C[1] - Math.cos(th * DEG) * rr, 1)}`;
    })
    .join(' ');

  const tip = (th: number, rr = R): V2 => [C[0] + Math.sin(th * DEG) * rr, C[1] - Math.cos(th * DEG) * rr];
  const h = normalize([l[0] + v[0], 0, l[2] + v[2]]);
  const thH = Math.atan2(h[0], h[2]) / DEG;

  const onDown = (e: PointerEvent<SVGSVGElement>) => {
    const q = svgPoint(e);
    const dl = Math.hypot(q[0] - tip(thL)[0], q[1] - tip(thL)[1]);
    const dv = Math.hypot(q[0] - tip(thV)[0], q[1] - tip(thV)[1]);
    drag.current = dl <= dv ? 'l' : 'v';
    e.currentTarget.setPointerCapture(e.pointerId);
    onMove(e);
  };
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!drag.current) return;
    const q = svgPoint(e);
    const th = Math.max(-89, Math.min(89, Math.atan2(q[0] - C[0], C[1] - q[1]) / DEG));
    (drag.current === 'l' ? setThL : setThV)(Math.round(th));
  };

  const dotNL = Math.max(0, Math.cos(thL * DEG));
  const maxBar = Math.max(1, mean(total));
  const bar = (val: number) => `${Math.min(100, (val / maxBar) * 100)}%`;

  const note =
    kind === 'basic'
      ? 'MeshBasicMaterial не считает свет вообще: цвет одинаков при любом источнике и любом взгляде. Годится для интерфейса, линий, неба, «светящихся» объектов.'
      : kind === 'lambert'
        ? `Ламберт: яркость = intensity · cos(угла к нормали) · цвет / π = ${fmt(I, 1)} · ${fmt(dotNL, 2)} · цвет / π. От взгляда не зависит — лепесток круглый. Двигайте глаз: цифры не меняются.`
        : kind === 'phong'
          ? `Блинн–Фонг: к Ламберту добавлен блик — там, где «середина» h между светом и глазом совпадает с нормалью (угол h сейчас ${fmt(thH, 0)}°). shininess сужает пятно. По умолчанию specular = 0x111111 — это 0.0056 в линейном цвете, блик почти незаметен; поднимите specular до 0.3–1.`
          : metalness > 0.5 && !hemi
            ? 'Металл: рассеянной части нет совсем, только блик цвета металла. Вне блика он почти чёрный — в настоящей сцене металл видно только с окружением (scene.environment): ему нечего отражать.'
            : `PBR (GGX): блик и рассеянный свет делят одну энергию — у глянца (roughness ${fmt(roughness, 2)}) пятно узкое и яркое, у матового широкое и тусклое. У края (глаз под 80°) блик сильнее — Френель.`;

  return (
    <>
      <div className="mp-body lt-body">
        <div className="lt-left">
          <svg viewBox={`0 0 ${BW} ${BH}`} className="mp-svg lt-slice" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={() => (drag.current = null)} role="img" aria-label="Срез: нормаль, свет, взгляд и лепесток отражения">
            <defs>
              <marker id="lt-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M0 0 L10 5 L0 10 z" className="lt-head" />
              </marker>
            </defs>
            <rect x={10} y={C[1]} width={BW - 20} height={14} className="lt-surface" />
            <path d={`M${C[0] - R} ${C[1]} A${R} ${R} 0 0 1 ${C[0] + R} ${C[1]}`} className="lt-arc" />
            {kind !== 'basic' && <path d={lobePath} className="lt-lobe" />}
            <line x1={C[0]} y1={C[1]} x2={C[0]} y2={C[1] - 70} className="lt-n" markerEnd="url(#lt-arrow)" />
            <text x={C[0] + 4} y={C[1] - 72} className="lt-lbl">n</text>
            {kind === 'phong' || kind === 'standard' ? (
              <>
                <line x1={C[0]} y1={C[1]} x2={tip(thH, 60)[0]} y2={tip(thH, 60)[1]} className="lt-h" />
                <text x={tip(thH, 64)[0]} y={tip(thH, 64)[1]} className="lt-lbl lt-hl">h</text>
              </>
            ) : null}
            <line x1={tip(thL)[0]} y1={tip(thL)[1]} x2={C[0]} y2={C[1]} className="lt-l" markerEnd="url(#lt-arrow)" />
            <line x1={C[0]} y1={C[1]} x2={tip(thV)[0]} y2={tip(thV)[1]} className="lt-v" />
            <circle cx={tip(thL)[0]} cy={tip(thL)[1]} r={9} className="lt-sun" />
            <text x={tip(thL)[0] + 11} y={tip(thL)[1] + 4} className="lt-lbl">свет</text>
            <circle cx={tip(thV)[0]} cy={tip(thV)[1]} r={8} className="lt-eye" />
            <text x={tip(thV)[0] + 10} y={tip(thV)[1] + 4} className="lt-lbl">глаз</text>
          </svg>
          <div className="ts-cap">тащите солнце и глаз; заливка — лепесток: насколько ярка точка, если смотреть с каждого направления</div>
          <div className="lt-sphere-row">
            <SphereCanvas kind={kind} base={base} p={p} phi={(thL - thV) * DEG} I={I} hemi={hemi} />
            <div className="ts-cap">весь шар под тем же светом (угол между светом и глазом тот же)</div>
          </div>
        </div>
        <div className="mp-side">
          <div className="sg-controls">
            <label className="sg-slider">
              <span>материал</span>
              <select value={kind} onChange={(e) => setKind(e.target.value as MaterialKind)} aria-label="Материал">
                {KINDS.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.label}
                  </option>
                ))}
              </select>
              <span />
            </label>
            <label className="sg-slider">
              <span>color</span>
              <select value={color} onChange={(e) => setColor(e.target.value)} aria-label="Цвет">
                {COLORS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <span className="lt-swatch" style={{ background: rgbCss(base) }} />
            </label>
            <Slider label="intensity" min={0} max={6} step={0.1} value={I} onChange={setI} shown={fmt(I, 1)} />
            {kind === 'phong' && (
              <>
                <Slider label="shininess" min={1} max={200} step={1} value={shininess} onChange={setShininess} shown={String(shininess)} />
                <Slider label="specular" min={0} max={1} step={0.0001} value={specular} onChange={setSpecular} shown={specular < 0.01 ? fmt(specular, 4) : fmt(specular, 2)} />
              </>
            )}
            {kind === 'standard' && (
              <>
                <Slider label="roughness" min={0} max={1} step={0.01} value={roughness} onChange={setRoughness} />
                <Slider label="metalness" min={0} max={1} step={0.01} value={metalness} onChange={setMetalness} />
              </>
            )}
            <label className="sg-check">
              <input type="checkbox" checked={hemi} onChange={(e) => setHemi(e.target.checked)} />
              добавить HemisphereLight (небо сверху, земля снизу)
            </label>
          </div>
          <table className="sg-table lt-table">
            <tbody>
              <tr>
                <td>угол к нормали</td>
                <td>
                  свет {Math.abs(thL)}°, глаз {Math.abs(thV)}°
                </td>
              </tr>
              <tr>
                <td>irradiance = intensity · cos</td>
                <td>{kind === 'basic' ? '—' : `${fmt(I, 1)} · ${fmt(dotNL, 2)} = ${fmt(I * dotNL, 2)}`}</td>
              </tr>
            </tbody>
          </table>
          <div className="lt-bars">
            {(
              [
                ['рассеянный (diffuse)', mean(s.diffuse), 'lt-b-d'],
                ['блик (specular)', mean(s.specular), 'lt-b-s'],
                ['от неба (hemisphere)', mean(s.ambient), 'lt-b-a'],
              ] as const
            ).map(([label, val, cls]) => (
              <div className="lt-bar" key={label}>
                <span>{label}</span>
                <span className="lt-track">
                  <span className={`lt-fill ${cls}`} style={{ width: bar(val) }} />
                </span>
                <span className="sg-val">{fmt(val, 3)}</span>
              </div>
            ))}
            <div className="lt-bar lt-total">
              <span>итог (linear → sRGB)</span>
              <span className="lt-swatch lt-swatch-wide" style={{ background: rgbCss(total) }} />
              <span className="sg-val">
                {fmt(mean(total), 3)}
                {mean(total) > 1 ? ' > 1!' : ''}
              </span>
            </div>
          </div>
        </div>
      </div>
      <div className="viz-note">{note}</div>
    </>
  );
}

/* ============================ 2. Затухание и конус ============================ */

const GW = 320;
const GH = 170;
const PAD = 28;

function FalloffTab() {
  const [I, setI] = useState(20);
  const [decay, setDecay] = useState(2);
  const [distance, setDistance] = useState(0);
  const [angle, setAngle] = useState(30);
  const [penumbra, setPenumbra] = useState(0.3);
  const DMAX = 10;
  const YMAX = I; // на 1 м свет равен intensity: выше — только у самой лампы
  const gx = (d: number) => PAD + (d / DMAX) * (GW - PAD - 8);
  const gy = (val: number) => GH - PAD + 4 - (Math.min(val, YMAX) / YMAX) * (GH - PAD - 12);
  const curve = (dec: number, dist: number) =>
    Array.from({ length: 201 }, (_, i) => {
      const d = 0.05 + (i / 200) * (DMAX - 0.05);
      return `${i ? 'L' : 'M'}${fmt(gx(d), 1)} ${fmt(gy(I * distanceAttenuation(d, dist, dec)), 1)}`;
    }).join(' ');
  const at = (d: number) => I * distanceAttenuation(d, distance, decay);

  const SW = 320;
  const SH = 168;
  const apex: V2 = [SW / 2, 14];
  const spotLen = 120;
  const ray = (a: number): V2 => [apex[0] + Math.sin(a * DEG) * spotLen, apex[1] + Math.cos(a * DEG) * spotLen];
  const inner = angle * (1 - penumbra);
  const floorPts = Array.from({ length: 121 }, (_, i) => {
    const x = (i / 120) * SW;
    const a = Math.atan2(Math.abs(x - apex[0]), spotLen);
    return [x, spotAttenuation(a, angle * DEG, penumbra)] as const;
  });

  return (
    <>
      <div className="mp-body lt-body">
        <div className="lt-left">
          <svg viewBox={`0 0 ${GW} ${GH}`} className="mp-svg" role="img" aria-label="Освещённость от расстояния">
            {[0, 2, 4, 6, 8, 10].map((d) => (
              <g key={d}>
                <line x1={gx(d)} y1={gy(0)} x2={gx(d)} y2={gy(YMAX)} className="mp-grid" />
                <text x={gx(d)} y={GH - 8} className="mp-tick" textAnchor="middle">
                  {d}
                </text>
              </g>
            ))}
            {[0.25, 0.5, 0.75, 1].map((k) => (
              <text key={k} x={PAD - 6} y={gy(YMAX * k) + 3} className="mp-tick" textAnchor="end">
                {fmt(YMAX * k, YMAX * k < 10 ? 1 : 0)}
              </text>
            ))}
            <line x1={gx(0)} y1={gy(0)} x2={GW - 8} y2={gy(0)} className="mp-axis" />
            {distance > 0 && <rect x={gx(distance)} y={gy(YMAX)} width={Math.max(0, GW - 8 - gx(distance))} height={gy(0) - gy(YMAX)} className="lt-cut" />}
            {decay !== 2 && <path d={curve(2, 0)} className="lt-ref" />}
            <path d={curve(decay, distance)} className="lt-curve" />
            {[1, 2, 4].map((d) => (
              <circle key={d} cx={gx(d)} cy={gy(at(d))} r={3.5} className="lt-dot" />
            ))}
            <text x={GW - 10} y={16} className="mp-tick" textAnchor="end">
              intensity · затухание
            </text>
          </svg>
          <div className="ts-cap">по горизонтали — расстояние до точки, пунктир — физический decay = 2</div>
          <svg viewBox={`0 0 ${SW} ${SH}`} className="mp-svg lt-spot" role="img" aria-label="Конус прожектора">
            <polygon points={`${apex[0]},${apex[1]} ${ray(-angle).join(',')} ${ray(angle).join(',')}`} className="lt-cone" />
            {penumbra > 0 && <polygon points={`${apex[0]},${apex[1]} ${ray(-inner).join(',')} ${ray(inner).join(',')}`} className="lt-cone-in" />}
            <line x1={apex[0]} y1={apex[1]} x2={apex[0]} y2={apex[1] + spotLen} className="lt-axis" />
            {floorPts.slice(0, -1).map(([x, k], i) => (
              <rect key={i} x={x} y={apex[1] + spotLen} width={SW / 120 + 0.4} height={10} style={{ fill: `rgb(${css(k * 0.8)}, ${css(k * 0.75)}, ${css(k * 0.5)})` }} />
            ))}
            <circle cx={apex[0]} cy={apex[1]} r={6} className="lt-sun" />
            <text x={8} y={SH - 6} className="mp-tick">
              пол под прожектором: яркость по углу от оси
            </text>
          </svg>
        </div>
        <div className="mp-side">
          <div className="sg-controls">
            <Slider label="intensity (кд)" min={1} max={60} step={1} value={I} onChange={setI} shown={String(I)} />
            <Slider label="decay" min={0} max={3} step={0.1} value={decay} onChange={setDecay} shown={fmt(decay, 1)} />
            <Slider label="distance" min={0} max={10} step={0.5} value={distance} onChange={setDistance} shown={distance === 0 ? '0 (∞)' : fmt(distance, 1)} />
            <Slider label="angle (SpotLight)" min={5} max={80} step={1} value={angle} onChange={setAngle} shown={`${angle}°`} />
            <Slider label="penumbra" min={0} max={1} step={0.05} value={penumbra} onChange={setPenumbra} />
          </div>
          <table className="sg-table">
            <thead>
              <tr>
                <th>до точки</th>
                <th>свет</th>
                <th>от 1 м</th>
              </tr>
            </thead>
            <tbody>
              {[1, 2, 4, 8].map((d) => (
                <tr key={d}>
                  <td>{d} м</td>
                  <td>{fmt(at(d), 2)}</td>
                  <td>{at(1) > 0 ? `${fmt((at(d) / at(1)) * 100, 1)}%` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="lt-power">
            PointLight.power = intensity · 4π = {fmt(I * 4 * Math.PI, 0)} лм · SpotLight.power = intensity · π = {fmt(I * Math.PI, 0)} лм
          </div>
        </div>
      </div>
      <div className="viz-note">
        {decay === 2 && distance === 0
          ? 'Физически верно: свет на расстоянии d — intensity / d². Вдвое дальше — вчетверо темнее. Свет не кончается нигде, поэтому three считает каждый источник для каждого пикселя.'
          : distance > 0
            ? `distance = ${fmt(distance, 1)}: поверх 1/d^decay наложено окно (1 − (d/distance)⁴)², и ровно на distance свет плавно гаснет до нуля. Это не физика, а оптимизация и художественный приём: дальше источник ничего не освещает.`
            : `decay = ${fmt(decay, 1)}: не физично (пунктир — честный decay = 2). Меньше 2 — свет «добивает» далеко, больше — гаснет у самой лампы. Встречается в старом коде до r155, где по умолчанию был decay = 1.`}
      </div>
    </>
  );
}

/* ============================ 3. Карта теней ============================ */

const SCENE: ShadowScene = { groundHalf: 9, box: { x0: -0.6, x1: 0.6, h: 2.4 } };
const VW = 480;
const VH = 260;
const PX = VW / 19; // пикселей на единицу
const wx = (x: number) => VW / 2 + x * PX;
const wy = (y: number) => VH - 34 - y * PX;
const MAP_SIZES = [8, 16, 32, 64, 128, 256, 512];

const SIDES: { id: ShadowSide; label: string }[] = [
  { id: 'back', label: 'задние (FrontSide — по умолчанию)' },
  { id: 'double', label: 'все (DoubleSide)' },
  { id: 'front', label: 'передние (shadowSide = FrontSide)' },
];

type Seg = { x0: number; y0: number; x1: number; y1: number; lit: boolean; dark: boolean };

function ShadowTab() {
  const [angle, setAngle] = useState(55);
  const [bias, setBias] = useState(0);
  const [normalBias, setNormalBias] = useState(0);
  const [mapIdx, setMapIdx] = useState(2);
  const [halfWidth, setHalfWidth] = useState(9);
  const [side, setSide] = useState<ShadowSide>('double');
  const [probe, setProbe] = useState(-4);
  const drag = useRef<'sun' | 'probe' | null>(null);

  const mapSize = MAP_SIZES[mapIdx];
  const cam: ShadowCam = useMemo(() => ({ angle, halfWidth, mapSize, near: 0.5, far: 30, dist: 15 }), [angle, halfWidth, mapSize]);
  const map = useMemo(() => renderShadowMap(SCENE, cam, side), [cam, side]);
  const d = lightDir(angle);
  const rgt = lightRight(angle);
  const toLight: V2 = [-d[0], -d[1]];

  // поверхности, которые принимают тень: земля, крыша ящика, две боковины
  const segs = useMemo(() => {
    const out: Seg[] = [];
    const add = (a: V2, b: V2, nrm: V2, count: number) => {
      const dark = nrm[0] * toLight[0] + nrm[1] * toLight[1] <= 0;
      for (let i = 0; i < count; i++) {
        const t0 = i / count;
        const t1 = (i + 1) / count;
        const mid: V2 = [a[0] + (b[0] - a[0]) * (t0 + t1) * 0.5, a[1] + (b[1] - a[1]) * (t0 + t1) * 0.5];
        const lit = !dark && shadowTest(mid, nrm, map, cam, bias, normalBias).lit;
        out.push({ x0: a[0] + (b[0] - a[0]) * t0, y0: a[1] + (b[1] - a[1]) * t0, x1: a[0] + (b[0] - a[0]) * t1, y1: a[1] + (b[1] - a[1]) * t1, lit, dark });
      }
    };
    const { x0, x1, h } = SCENE.box;
    add([-SCENE.groundHalf, 0], [x0, 0], [0, 1], 300);
    add([x1, 0], [SCENE.groundHalf, 0], [0, 1], 300);
    add([x0, h], [x1, h], [0, 1], 40);
    add([x0, 0], [x0, h], [-1, 0], 80);
    add([x1, 0], [x1, h], [1, 0], 80);
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, cam, bias, normalBias]);

  // доля «полос» на земле, куда тень от ящика не падает
  const { x0, x1, h } = SCENE.box;
  const shadowFrom = d[0] > 0 ? x1 : x0 + (d[0] / -d[1]) * h; // где кончается настоящая тень (без учёта bias)
  const shadowTo = d[0] > 0 ? x1 + (d[0] / -d[1]) * h : x0;
  const openGround = segs.filter((s) => s.y0 === 0 && s.y1 === 0 && !s.dark && ((s.x1 < Math.min(shadowFrom, shadowTo) - 0.3) || s.x0 > Math.max(shadowFrom, shadowTo) + 0.3));
  const acne = openGround.length ? openGround.filter((s) => !s.lit).length / openGround.length : 0;
  const behind: V2 = [d[0] > 0 ? x1 + 0.15 : x0 - 0.15, 0];
  const gapLit = shadowTest(behind, [0, 1], map, cam, bias, normalBias).lit && Math.abs(d[0]) > 0.05;

  const pr = shadowTest([probe, 0], [0, 1], map, cam, bias, normalBias);
  const texelW = (2 * halfWidth) / mapSize;

  const sunAt: V2 = [toLight[0] * 8.5, toLight[1] * 8.5];
  const onDown = (e: PointerEvent<SVGSVGElement>) => {
    const [sx, sy] = svgPoint(e);
    const dSun = Math.hypot(sx - wx(sunAt[0]), sy - wy(sunAt[1]));
    const dProbe = Math.hypot(sx - wx(probe), sy - wy(0));
    drag.current = dSun < dProbe ? 'sun' : 'probe';
    e.currentTarget.setPointerCapture(e.pointerId);
    onMove(e);
  };
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!drag.current) return;
    const [sx, sy] = svgPoint(e);
    const X = (sx - VW / 2) / PX;
    const Y = (VH - 34 - sy) / PX;
    if (drag.current === 'sun') setAngle(Math.round(Math.max(-80, Math.min(80, Math.atan2(-X, Y) / DEG))));
    else setProbe(Math.max(-SCENE.groundHalf + 0.05, Math.min(SCENE.groundHalf - 0.05, X)));
  };

  const preset = (p: { side: ShadowSide; bias: number; nb: number; map: number; hw: number; angle?: number }) => {
    setSide(p.side);
    setBias(p.bias);
    setNormalBias(p.nb);
    setMapIdx(p.map);
    setHalfWidth(p.hw);
    if (p.angle !== undefined) setAngle(p.angle);
  };

  // лучи текселей (если их немного) — из-за кадра до попадания
  const rays =
    mapSize <= 64
      ? Array.from({ length: mapSize }, (_, i) => {
          const u = -halfWidth + (i + 0.5) * texelW;
          const o: V2 = [rgt[0] * u - d[0] * cam.dist, rgt[1] * u - d[1] * cam.dist];
          const t = map[i] >= 1 ? cam.far : cam.near + map[i] * (cam.far - cam.near);
          return { o, e: [o[0] + d[0] * t, o[1] + d[1] * t] as V2, hit: map[i] < 1 };
        })
      : [];
  // где проба смотрит в карту: точка того же текселя, записанная в карту
  const prU = -halfWidth + (pr.texel + 0.5) * texelW;
  const prO: V2 = [rgt[0] * prU - d[0] * cam.dist, rgt[1] * prU - d[1] * cam.dist];
  const prT = cam.near + pr.stored * (cam.far - cam.near);
  const prHit: V2 = [prO[0] + d[0] * prT, prO[1] + d[1] * prT];
  // граница кадра камеры тени: две линии вдоль лучей на u = ±halfWidth
  const edge = (u: number) => {
    const o: V2 = [rgt[0] * u - d[0] * 20, rgt[1] * u - d[1] * 20];
    return { x1: wx(o[0]), y1: wy(o[1]), x2: wx(o[0] + d[0] * 40), y2: wy(o[1] + d[1] * 40) };
  };

  const note = !pr.outside && !gapLit && acne > 0.05
    ? `Полосы (shadow acne): ${Math.round(acne * 100)}% открытой земли затенено ею же. Тексель карты шириной ${fmt(texelW, 2)} м ложится на косую землю длинной полоской, а глубина в нём одна — из центра. Половина точки под текселем «глубже» записанного и считает себя в тени. Лечат сдвигом: bias < 0 или normalBias > 0.`
    : gapLit
      ? 'Питер-пэн: bias так велик, что точки сразу за ящиком «выталкиваются» к свету дальше, чем толщина преграды, — тень отрывается от основания, и ящик будто парит. Уменьшайте bias или лечите полосы normalBias вместо bias.'
      : side === 'back'
        ? 'Так three делает по умолчанию: у материала FrontSide в карту рисуются задние грани. Земля смотрит на свет лицом и в карту не попадает, у ящика записана дальняя от света стенка — освещённым поверхностям не с чем себя путать, полос нет даже при bias = 0. Включите DoubleSide.'
        : `Чисто. Тексель ${fmt(texelW, 2)} м: шире кадр камеры тени — крупнее тексели и «ступеньки» на краю тени; подгонять кадр под сцену (fitShadowCamera) выгоднее, чем поднимать mapSize.`;

  return (
    <>
      <div className="lt-shadow">
        <svg viewBox={`0 0 ${VW} ${VH}`} className="mp-svg lt-side" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={() => (drag.current = null)} role="img" aria-label="Сцена сбоку: свет, ящик, земля и карта теней">
          <defs>
            <clipPath id="lt-clip">
              <rect x={0} y={0} width={VW} height={VH} />
            </clipPath>
          </defs>
          <g clipPath="url(#lt-clip)">
            <line {...edge(-halfWidth)} className="lt-frustum" />
            <line {...edge(halfWidth)} className="lt-frustum" />
            {rays.map((r, i) => (
              <line key={i} x1={wx(r.o[0])} y1={wy(r.o[1])} x2={wx(r.e[0])} y2={wy(r.e[1])} className={`lt-ray ${i === pr.texel && !pr.outside ? 'lt-ray-hot' : ''}`} />
            ))}
            {rays.map((r, i) => r.hit && <circle key={`h${i}`} cx={wx(r.e[0])} cy={wy(r.e[1])} r={1.8} className="lt-hit" />)}
            <rect x={wx(x0)} y={wy(h)} width={(x1 - x0) * PX} height={h * PX} className="lt-box" />
            {segs.map((s, i) => (
              <line key={i} x1={wx(s.x0)} y1={wy(s.y0)} x2={wx(s.x1)} y2={wy(s.y1)} className={s.dark ? 'lt-seg-dark' : s.lit ? 'lt-seg-lit' : 'lt-seg-shadow'} />
            ))}
            {!pr.outside && (
              <>
                <line x1={wx(probe)} y1={wy(0)} x2={wx(probe - d[0] * 12)} y2={wy(-d[1] * 12)} className="lt-probe-ray" />
                <circle cx={wx(prHit[0])} cy={wy(prHit[1])} r={4} className="lt-probe-hit" />
              </>
            )}
            <circle cx={wx(probe)} cy={wy(0)} r={6} className={`lt-probe ${pr.lit ? 'lt-probe-lit' : ''}`} />
            <circle cx={wx(sunAt[0])} cy={wy(sunAt[1])} r={10} className="lt-sun" />
          </g>
          <text x={8} y={VH - 8} className="mp-tick">
            карта теней ({mapSize} текселей; светлее — дальше от света):
          </text>
        </svg>
        <div className="lt-map" aria-label="Карта глубины">
          {map.map((v, i) => (
            <span key={i} className={i === pr.texel && !pr.outside ? 'lt-texel-hot' : ''} style={{ background: `hsl(210 20% ${Math.round(12 + v * 80)}%)` }} />
          ))}
        </div>
      </div>
      <div className="mp-body lt-body lt-shadow-ctrl">
        <div>
          <table className="sg-table lt-table">
            <tbody>
              <tr>
                <td>проба (тащите кружок на земле)</td>
                <td>x = {fmt(probe, 2)}</td>
              </tr>
              <tr>
                <td>её глубина + bias</td>
                <td>
                  {pr.outside ? 'вне кадра камеры тени → светло' : `${fmt(pr.depth, 4)} ${bias < 0 ? '−' : '+'} ${fmt(Math.abs(bias), 4)} = ${fmt(pr.depth + bias, 4)}`}
                </td>
              </tr>
              <tr>
                <td>в карте (тексель {pr.texel})</td>
                <td>{pr.outside ? '—' : fmt(pr.stored, 4)}</td>
              </tr>
              <tr>
                <td>итог</td>
                <td className={pr.lit ? 'sg-ok' : 'sg-bad'}>{pr.lit ? 'глубина ≤ записанной → свет' : 'глубина > записанной → тень'}</td>
              </tr>
            </tbody>
          </table>
          <div className="mp-presets">
            <button className="btn btn-ghost" onClick={() => preset({ side: 'double', bias: 0, nb: 0, map: 2, hw: 9, angle: 55 })}>
              полосы
            </button>
            <button className="btn btn-ghost" onClick={() => preset({ side: 'double', bias: -0.06, nb: 0, map: 2, hw: 9, angle: 55 })}>
              питер-пэн
            </button>
            <button className="btn btn-ghost" onClick={() => preset({ side: 'back', bias: 0, nb: 0, map: 2, hw: 9, angle: 55 })}>
              как в three по умолчанию
            </button>
            <button className="btn btn-ghost" onClick={() => preset({ side: 'double', bias: -0.0005, nb: 0.05, map: 4, hw: 3.5, angle: 55 })}>
              подобрано
            </button>
          </div>
        </div>
        <div className="sg-controls">
          <label className="sg-slider">
            <span>грани в карте</span>
            <select value={side} onChange={(e) => setSide(e.target.value as ShadowSide)} aria-label="Какие грани рисуются в карту теней">
              {SIDES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            <span />
          </label>
          <Slider label="shadow.bias" min={-0.08} max={0.01} step={0.0005} value={bias} onChange={setBias} shown={fmt(bias, 4)} />
          <Slider label="normalBias" min={0} max={0.5} step={0.01} value={normalBias} onChange={setNormalBias} />
          <Slider label="mapSize" min={0} max={MAP_SIZES.length - 1} step={1} value={mapIdx} onChange={setMapIdx} shown={String(mapSize)} />
          <Slider label="кадр ±(left…right)" min={2} max={9} step={0.5} value={halfWidth} onChange={setHalfWidth} shown={`${fmt(halfWidth, 1)} м`} />
          <Slider label="угол света" min={-80} max={80} step={1} value={angle} onChange={setAngle} shown={`${angle}°`} />
        </div>
      </div>
      <div className="viz-note">{note}</div>
    </>
  );
}

/**
 * Свет, материалы и тени three.js (урок 40/03): срез «нормаль — свет — глаз» с лепестком отражения и шаром,
 * затухание точечного света и конус прожектора, одномерная карта теней с bias/normalBias. Модель — lighting.ts.
 */
export function LightingViz({ initial = 'brdf', title }: { initial?: Mode; title?: string }) {
  const [mode, setMode] = useState<Mode>(initial);
  return (
    <figure className="viz lighting-viz">
      <figcaption className="viz-title">{title ?? 'Свет, материал и тени: что считает шейдер'}</figcaption>
      <div className="mp-tabs" role="tablist">
        {MODES.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={mode === id} className={`btn btn-ghost ${mode === id ? 'active' : ''}`} onClick={() => setMode(id)}>
            {label}
          </button>
        ))}
      </div>
      {mode === 'brdf' && <BrdfTab />}
      {mode === 'falloff' && <FalloffTab />}
      {mode === 'shadow' && <ShadowTab />}
    </figure>
  );
}
