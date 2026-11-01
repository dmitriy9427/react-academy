import { useId, useState } from 'react';

const channel = (c: number) => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex).map(channel);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const PRESETS: { label: string; fg: string; bg: string }[] = [
  { label: 'серый #777 на белом', fg: '#777777', bg: '#ffffff' },
  { label: 'серый #767676 на белом', fg: '#767676', bg: '#ffffff' },
  { label: 'белый на фиолетовом', fg: '#ffffff', bg: '#5b5bf6' },
  { label: 'красный на белом', fg: '#ff0000', bg: '#ffffff' },
  { label: 'плейсхолдер #aaa', fg: '#aaaaaa', bg: '#ffffff' },
];

const CHECKS = [
  { label: 'обычный текст AA', min: 4.5 },
  { label: 'обычный текст AAA', min: 7 },
  { label: 'крупный текст AA', min: 3, hint: '≥ 24px или ≥ 18.66px жирный' },
  { label: 'крупный текст AAA', min: 4.5 },
  { label: 'иконки, рамки полей, фокус (1.4.11)', min: 3 },
];

/** Калькулятор контраста WCAG: относительная яркость каждого цвета и итоговое отношение. */
export function ContrastChecker() {
  const [fg, setFg] = useState('#777777');
  const [bg, setBg] = useState('#ffffff');
  const id = useId();
  const L1 = luminance(fg);
  const L2 = luminance(bg);
  const hi = Math.max(L1, L2);
  const lo = Math.min(L1, L2);
  const ratio = (hi + 0.05) / (lo + 0.05);

  const breakdown = (hex: string) => {
    const [r, g, b] = rgb(hex);
    const [lr, lg, lb] = [r, g, b].map(channel);
    return `R ${r}→${lr.toFixed(3)} · G ${g}→${lg.toFixed(3)} · B ${b}→${lb.toFixed(3)}`;
  };

  return (
    <figure className="viz ccheck">
      <figcaption className="viz-title">Контраст по WCAG 2.2</figcaption>
      <div className="viz-controls ccheck-presets" role="group" aria-label="Готовые пары цветов">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            className={`chip ${p.fg === fg && p.bg === bg ? 'active' : ''}`}
            aria-pressed={p.fg === fg && p.bg === bg}
            onClick={() => {
              setFg(p.fg);
              setBg(p.bg);
            }}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="ccheck-grid">
        <div className="ccheck-col">
          <label className="ccheck-pick" htmlFor={`${id}-fg`}>
            <input id={`${id}-fg`} type="color" value={fg} onChange={(e) => setFg(e.target.value)} /> Текст <code>{fg}</code>
          </label>
          <label className="ccheck-pick" htmlFor={`${id}-bg`}>
            <input id={`${id}-bg`} type="color" value={bg} onChange={(e) => setBg(e.target.value)} /> Фон <code>{bg}</code>
          </label>
          <div className="ccheck-sample" style={{ color: fg, background: bg, borderColor: fg }}>
            <span className="ccheck-big">Крупный заголовок</span>
            <span>Обычный текст абзаца, 16px. Его читают чаще всего.</span>
          </div>
        </div>
        <div className="ccheck-col">
          <div className="ma-h">расчёт</div>
          <ol className="ccheck-math">
            <li>
              Каналы sRGB → линейные: <code>c ≤ 0.04045 ? c/12.92 : ((c+0.055)/1.055)^2.4</code>
            </li>
            <li>
              <small>текст:</small> <code>{breakdown(fg)}</code>
            </li>
            <li>
              <small>фон:</small> <code>{breakdown(bg)}</code>
            </li>
            <li>
              L = 0.2126·R + 0.7152·G + 0.0722·B → <code>L₁ = {hi.toFixed(4)}</code>, <code>L₂ = {lo.toFixed(4)}</code>
            </li>
            <li>
              (L₁ + 0.05) / (L₂ + 0.05) = <strong className="ccheck-ratio">{ratio.toFixed(2)} : 1</strong>
            </li>
          </ol>
        </div>
      </div>
      <ul className="ccheck-checks">
        {CHECKS.map((c) => {
          const ok = ratio >= c.min;
          return (
            <li key={c.label} className={ok ? 'ok' : 'bad'}>
              <span aria-hidden="true">{ok ? '✓' : '✗'}</span> {c.label} <span className="muted">≥ {c.min}</span>
              <span className="a11y-sr">{ok ? ' — проходит' : ' — не проходит'}</span>
              {c.hint && <span className="muted small"> ({c.hint})</span>}
            </li>
          );
        })}
      </ul>
      <div className="viz-note">
        Зелёный канал весит 0.7152, синий — 0.0722: глаз гораздо чувствительнее к зелёному. Поэтому чистый синий #0000ff на
        белом даёт 8.6 : 1, а чистый красный — только 4 : 1. Сравни #777 и #767676: разница в одну единицу на канал решает, пройдёт ли AA.
      </div>
    </figure>
  );
}
