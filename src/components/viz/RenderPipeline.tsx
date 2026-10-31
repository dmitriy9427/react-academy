import { useEffect, useRef, useState } from 'react';

const STAGES = [
  { key: 'js', label: 'JavaScript', note: 'код меняет DOM или стили' },
  { key: 'style', label: 'Style', note: 'пересчёт: какие правила применяются' },
  { key: 'layout', label: 'Layout', note: 'геометрия: размеры и позиции' },
  { key: 'paint', label: 'Paint', note: 'растеризация пикселей слоя' },
  { key: 'composite', label: 'Composite', note: 'GPU собирает слои в кадр' },
] as const;

type Stage = (typeof STAGES)[number]['key'];

const PROPS: { name: string; stages: Stage[]; frames: Keyframe[]; verdict: string }[] = [
  {
    name: 'width',
    stages: ['js', 'style', 'layout', 'paint', 'composite'],
    frames: [{ width: '60px' }, { width: '160px' }],
    verdict: 'Самый дорогой путь: меняется геометрия, браузер пересчитывает layout — а он может затронуть соседей и родителей.',
  },
  {
    name: 'top / left',
    stages: ['js', 'style', 'layout', 'paint', 'composite'],
    frames: [{ left: '0px' }, { left: '100px' }],
    verdict: 'Тоже layout. Анимировать позицию через top/left — частая причина дёрганых анимаций.',
  },
  {
    name: 'background-color',
    stages: ['js', 'style', 'paint', 'composite'],
    frames: [{ backgroundColor: '#5b5bf6' }, { backgroundColor: '#ef6d4f' }],
    verdict: 'Геометрия не меняется — layout пропущен, но нужно перерисовать пиксели.',
  },
  {
    name: 'box-shadow',
    stages: ['js', 'style', 'paint', 'composite'],
    frames: [{ boxShadow: '0 0 0 rgb(0 0 0 / 0.3)' }, { boxShadow: '0 12px 30px rgb(0 0 0 / 0.45)' }],
    verdict: 'Paint, причём тяжёлый: размытые тени дорого рисовать на больших площадях.',
  },
  {
    name: 'transform',
    stages: ['js', 'style', 'composite'],
    frames: [{ transform: 'translateX(0) rotate(0)' }, { transform: 'translateX(100px) rotate(90deg)' }],
    verdict: 'Только composite — может выполняться на GPU в отдельном потоке, даже когда главный поток занят. Лучший выбор для анимаций.',
  },
  {
    name: 'opacity',
    stages: ['js', 'style', 'composite'],
    frames: [{ opacity: 1 }, { opacity: 0.15 }],
    verdict: 'Тоже только composite. transform + opacity — «золотая пара» производительной анимации.',
  },
];

/** Какие этапы пайплайна запускает изменение CSS-свойства — с живой демонстрацией. */
export function RenderPipeline() {
  const [selected, setSelected] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const prop = PROPS[selected];

  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof el.animate !== 'function') return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const anim = el.animate(prop.frames, { duration: 1100, iterations: reduced ? 1 : Infinity, direction: 'alternate', easing: 'ease-in-out' });
    return () => anim.cancel();
  }, [prop]);

  return (
    <figure className="viz render-pipeline">
      <figcaption className="viz-title">Что меняем → какие этапы работают</figcaption>
      <div className="rp-props" role="radiogroup" aria-label="CSS-свойство">
        {PROPS.map((p, i) => (
          <button key={p.name} role="radio" aria-checked={i === selected} className={`chip ${i === selected ? 'active' : ''}`} onClick={() => setSelected(i)}>
            {p.name}
          </button>
        ))}
      </div>
      <ol className="rp-stages">
        {STAGES.map((s) => {
          const on = prop.stages.includes(s.key);
          return (
            <li key={s.key} className={`rp-stage ${on ? 'on' : 'off'} rp-${s.key}`}>
              <span className="rp-label">{s.label}</span>
              <span className="rp-note">{on ? s.note : 'пропущен'}</span>
            </li>
          );
        })}
      </ol>
      <div className="rp-demo">
        <div className="rp-track">
          <div ref={boxRef} className="rp-box" />
        </div>
        <p className="rp-verdict">{prop.verdict}</p>
      </div>
    </figure>
  );
}
