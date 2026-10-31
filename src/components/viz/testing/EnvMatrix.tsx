import { useState } from 'react';

const ENVS = ['node', 'happy-dom', 'jsdom', 'browser mode'] as const;
type EnvName = (typeof ENVS)[number];

const FEATURES: { name: string; support: Record<EnvName, 'yes' | 'part' | 'no'>; note: string }[] = [
  { name: 'DOM-дерево, события', support: { node: 'no', 'happy-dom': 'yes', jsdom: 'yes', 'browser mode': 'yes' }, note: 'document, querySelector, dispatchEvent.' },
  { name: 'Раскладка (getBoundingClientRect, offsetWidth)', support: { node: 'no', 'happy-dom': 'no', jsdom: 'no', 'browser mode': 'yes' }, note: 'В эмуляторах DOM нет движка раскладки: размеры всегда 0. Виртуализация списков, позиционирование попапов — только в настоящем браузере.' },
  { name: 'Применение CSS', support: { node: 'no', 'happy-dom': 'part', jsdom: 'part', 'browser mode': 'yes' }, note: 'Частично: inline-стили и простые правила. Медиазапросы, каскад, анимации — нет.' },
  { name: 'canvas / WebGL', support: { node: 'no', 'happy-dom': 'no', jsdom: 'no', 'browser mode': 'yes' }, note: 'Без пакета canvas — getContext вернёт null. Для логики — мок контекста, для картинки — browser mode или скриншоты.' },
  { name: 'matchMedia, IntersectionObserver, ResizeObserver', support: { node: 'no', 'happy-dom': 'part', jsdom: 'no', 'browser mode': 'yes' }, note: 'Обычно подменяют в setup-файле управляемыми фейками.' },
  { name: 'fetch, Request, Response', support: { node: 'yes', 'happy-dom': 'yes', jsdom: 'part', 'browser mode': 'yes' }, note: 'В Node 18+ встроены (undici). MSW перехватывает во всех средах.' },
  { name: 'Скорость старта', support: { node: 'yes', 'happy-dom': 'yes', jsdom: 'part', 'browser mode': 'no' }, note: 'node — мгновенно; happy-dom заметно быстрее jsdom; browser mode запускает Chromium/Firefox/WebKit через Playwright.' },
  { name: 'Близость к реальности', support: { node: 'no', 'happy-dom': 'part', jsdom: 'part', 'browser mode': 'yes' }, note: 'jsdom — самая полная эмуляция стандартов; happy-dom — быстрее, но местами отличается; browser mode — настоящий движок.' },
];

const ENV_NOTE: Record<EnvName, string> = {
  node: 'Чистая логика, утилиты, серверный код. По умолчанию в Vitest.',
  'happy-dom': 'Компоненты и хуки — быстро. Этот учебник проверяет React-задачи именно в happy-dom.',
  jsdom: 'Компоненты — когда нужна максимальная совместимость со стандартами и экосистемой Jest.',
  'browser mode': 'Компоненты, которым нужны раскладка, CSS, canvas, настоящие события. Медленнее, но без моков браузера.',
};

const ICON = { yes: '●', part: '◐', no: '○' };

/** Окружения Vitest: что в каждом доступно. */
export function EnvMatrix() {
  const [env, setEnv] = useState<EnvName>('happy-dom');
  const [feature, setFeature] = useState<number | null>(null);

  return (
    <figure className="viz env-matrix">
      <figcaption className="viz-title">environment: где выполняются тесты</figcaption>
      <div className="table-wrap">
        <table className="em-table">
          <thead>
            <tr>
              <th />
              {ENVS.map((e) => (
                <th key={e}>
                  <button className={`chip ${env === e ? 'active' : ''}`} onClick={() => setEnv(e)}>
                    {e}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {FEATURES.map((f, i) => (
              <tr key={f.name} className={feature === i ? 'active' : ''} onClick={() => setFeature(i)}>
                <th>{f.name}</th>
                {ENVS.map((e) => (
                  <td key={e} className={`em-${f.support[e]} ${env === e ? 'em-col' : ''}`}>
                    {ICON[f.support[e]]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="viz-note">
        <strong>{env}:</strong> {ENV_NOTE[env]} {feature !== null && <span className="muted">{FEATURES[feature].note}</span>}
      </div>
    </figure>
  );
}
