import { useState } from 'react';

type Shape = 'pyramid' | 'trophy' | 'honeycomb';

interface Layer {
  name: string;
  /** Доля тестов этого уровня, 0..1 — ширина полосы. */
  share: number;
  tone: string;
  speed: number;
  cost: number;
  confidence: number;
  note: string;
}

const L = {
  static: { name: 'Статика', tone: 'muted', speed: 5, cost: 1, confidence: 1, note: 'TypeScript, ESLint. Ловят опечатки и неверные типы ещё до запуска. Стоят почти ноль — работают в редакторе.' },
  unit: { name: 'Unit', tone: 'js', speed: 5, cost: 1, confidence: 2, note: 'Одна функция или класс в изоляции, зависимости заменены. Миллисекунды на тест. Ловят ошибки логики, но не стыков.' },
  integration: { name: 'Интеграционные', tone: 'cpu', speed: 3, cost: 3, confidence: 4, note: 'Несколько частей вместе: компонент + хуки + стор, сервис + настоящая БД в контейнере. Сеть замокана на границе (MSW).' },
  e2e: { name: 'E2E', tone: 'net', speed: 1, cost: 5, confidence: 5, note: 'Настоящий браузер, настоящий бэкенд. Максимум уверенности, но медленно, дорого и бывает нестабильно (flaky).' },
  services: { name: 'Интеграция сервисов', tone: 'cpu', speed: 3, cost: 3, confidence: 4, note: 'Сервис целиком через его API с настоящими зависимостями в контейнерах. Основная масса тестов в «соте».' },
  implementation: { name: 'Детали реализации', tone: 'muted', speed: 5, cost: 2, confidence: 1, note: 'Немного unit-тестов только там, где сложная изолированная логика (алгоритмы, парсеры).' },
  ui: { name: 'Интеграция с UI / контракты', tone: 'net', speed: 2, cost: 4, confidence: 5, note: 'Тонкий слой e2e и контрактных тестов между сервисами.' },
};

const SHAPES: Record<Shape, { title: string; who: string; layers: Layer[]; note: string }> = {
  pyramid: {
    title: 'Пирамида',
    who: 'Майк Кон, 2009',
    layers: [
      { ...L.e2e, share: 0.15 },
      { ...L.integration, share: 0.4 },
      { ...L.unit, share: 1 },
    ],
    note: 'Классика: много быстрых unit-тестов, меньше интеграционных, совсем немного e2e. Родилась, когда UI-тесты были очень медленными и хрупкими.',
  },
  trophy: {
    title: 'Трофей',
    who: 'Кент Доддс, 2018',
    layers: [
      { ...L.e2e, share: 0.25 },
      { ...L.integration, share: 1 },
      { ...L.unit, share: 0.45 },
      { ...L.static, share: 0.7 },
    ],
    note: '«Пишите тесты. Не слишком много. В основном интеграционные». Для фронтенда: компонент с хуками и стором, сеть замокана на границе — лучшее соотношение уверенности и цены.',
  },
  honeycomb: {
    title: 'Сота',
    who: 'Spotify, микросервисы',
    layers: [
      { ...L.ui, share: 0.3 },
      { ...L.services, share: 1 },
      { ...L.implementation, share: 0.3 },
    ],
    note: 'Для микросервисов: внутри сервиса мало логики, основные баги — на стыках. Поэтому больше всего тестов сервиса целиком.',
  },
};

const bar = (n: number) => '●'.repeat(n) + '○'.repeat(5 - n);

/** Формы тестового портфеля: пирамида, трофей, сота. Клик по слою — его свойства. */
export function TestShapes() {
  const [shape, setShape] = useState<Shape>('trophy');
  const [layer, setLayer] = useState<number | null>(null);
  const s = SHAPES[shape];
  const current = layer !== null ? s.layers[layer] : null;

  return (
    <figure className="viz test-shapes">
      <figcaption className="viz-title">Сколько тестов какого уровня писать</figcaption>
      <div className="viz-controls ts-tabs" role="tablist">
        {(Object.keys(SHAPES) as Shape[]).map((k) => (
          <button key={k} role="tab" aria-selected={shape === k} className={`chip ${shape === k ? 'active' : ''}`} onClick={() => (setShape(k), setLayer(null))}>
            {SHAPES[k].title}
          </button>
        ))}
        <span className="muted small">{s.who}</span>
      </div>
      <div className="ts-body">
        <div className="ts-stack">
          {s.layers.map((l, i) => (
            <button
              key={`${shape}-${l.name}`}
              className={`ts-layer tone-${l.tone} ${layer === i ? 'active' : ''}`}
              style={{ width: `${30 + l.share * 70}%` }}
              onClick={() => setLayer(layer === i ? null : i)}
            >
              {l.name}
            </button>
          ))}
        </div>
        <div className="ts-axis" aria-hidden>
          <span>↑ медленнее, дороже, увереннее</span>
          <span>↓ быстрее, дешевле, точнее локализует</span>
        </div>
      </div>
      <div className="viz-note">
        {current ? (
          <>
            <strong>{current.name}.</strong> {current.note}
            <div className="ts-metrics">
              <span>скорость <code>{bar(current.speed)}</code></span>
              <span>цена поддержки <code>{bar(current.cost)}</code></span>
              <span>уверенность <code>{bar(current.confidence)}</code></span>
            </div>
          </>
        ) : (
          s.note
        )}
      </div>
    </figure>
  );
}
