/** Кнопки «назад / дальше» для пошаговых визуализаций. */
export function StepNav({ i, n, onChange }: { i: number; n: number; onChange: (i: number) => void }) {
  return (
    <div className="viz-controls">
      <button className="btn" onClick={() => onChange(Math.max(0, i - 1))} disabled={i === 0} aria-label="Назад">
        ←
      </button>
      <span className="muted small">
        {i + 1}/{n}
      </span>
      <button className="btn btn-primary" onClick={() => onChange(Math.min(n - 1, i + 1))} disabled={i === n - 1}>
        Дальше →
      </button>
    </div>
  );
}
