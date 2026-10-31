import { useEffect, useRef, useState, type RefObject } from 'react';

const W = 160;
const H = 60;

type Variant = 'same' | 'shift' | 'color' | 'font' | 'aa';

const VARIANTS: Record<Variant, string> = {
  same: 'без изменений',
  shift: 'сдвиг на 1px',
  color: 'другой цвет',
  font: 'другой шрифт (другая ОС)',
  aa: 'сглаживание',
};

function draw(ctx: CanvasRenderingContext2D, variant: Variant | 'base') {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  const dx = variant === 'shift' ? 1 : 0;
  ctx.fillStyle = variant === 'color' ? '#4b6bff' : '#5b5bf6';
  ctx.beginPath();
  ctx.roundRect(20 + dx, 12, 120, 36, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = variant === 'font' ? 'bold 16px Georgia, serif' : 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (variant === 'aa') ctx.fillText('Купить', 80.4 + dx, 30.4);
  else ctx.fillText('Купить', 80 + dx, 30);
}

/** Попиксельное сравнение скриншотов: порог цвета и доля отличающихся пикселей. */
export function PixelDiff() {
  const baseRef = useRef<HTMLCanvasElement>(null);
  const curRef = useRef<HTMLCanvasElement>(null);
  const diffRef = useRef<HTMLCanvasElement>(null);
  const [variant, setVariant] = useState<Variant>('shift');
  const [threshold, setThreshold] = useState(0.2);
  const [maxRatio, setMaxRatio] = useState(0.01);
  const [stats, setStats] = useState({ diff: 0, ratio: 0 });

  useEffect(() => {
    const base = baseRef.current?.getContext('2d', { willReadFrequently: true });
    const cur = curRef.current?.getContext('2d', { willReadFrequently: true });
    const out = diffRef.current?.getContext('2d');
    if (!base || !cur || !out) return;
    draw(base, 'base');
    draw(cur, variant);
    const a = base.getImageData(0, 0, W, H).data;
    const b = cur.getImageData(0, 0, W, H).data;
    const img = out.createImageData(W, H);
    let diff = 0;
    for (let i = 0; i < a.length; i += 4) {
      // нормированное расстояние в RGB, 0..1 (pixelmatch использует YIQ — ближе к восприятию)
      const d = Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2]) / 441.7;
      const gray = 255 - (255 - (a[i] + a[i + 1] + a[i + 2]) / 3) * 0.15;
      if (d > threshold) {
        diff++;
        img.data.set([230, 40, 60, 255], i);
      } else img.data.set([gray, gray, gray, 255], i);
    }
    out.putImageData(img, 0, 0);
    setStats({ diff, ratio: diff / (W * H) });
  }, [variant, threshold]);

  const pass = stats.ratio <= maxRatio;

  return (
    <figure className="viz pixel-diff">
      <figcaption className="viz-title">Визуальная регрессия: попиксельный diff</figcaption>
      <div className="viz-controls pd-tabs">
        {(Object.keys(VARIANTS) as Variant[]).map((v) => (
          <button key={v} className={`chip ${v === variant ? 'active' : ''}`} onClick={() => setVariant(v)}>
            {VARIANTS[v]}
          </button>
        ))}
      </div>
      <div className="pd-row">
        {[
          ['эталон', baseRef],
          ['сейчас', curRef],
          ['diff', diffRef],
        ].map(([label, ref]) => (
          <div key={label as string} className="pd-cell">
            <canvas ref={ref as RefObject<HTMLCanvasElement>} width={W} height={H} />
            <span className="small muted">{label as string}</span>
          </div>
        ))}
      </div>
      <div className="aw-controls">
        <label className="small">
          threshold (цвет): <strong>{threshold.toFixed(2)}</strong>
          <input type="range" min={0} max={0.6} step={0.01} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} />
        </label>
        <label className="small">
          maxDiffPixelRatio: <strong>{(maxRatio * 100).toFixed(1)}%</strong>
          <input type="range" min={0} max={0.1} step={0.001} value={maxRatio} onChange={(e) => setMaxRatio(Number(e.target.value))} />
        </label>
      </div>
      <div className={`viz-note ${pass ? '' : 'notice-fail'}`}>
        Отличается <strong>{stats.diff}</strong> пикселей ({(stats.ratio * 100).toFixed(2)}%) → тест{' '}
        <strong>{pass ? 'проходит' : 'падает'}</strong>. Шрифты и сглаживание разные на macOS, Linux и Windows — поэтому
        эталонные скриншоты снимают в одном Docker-образе, и локально, и в CI.
      </div>
    </figure>
  );
}
