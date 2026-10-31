import { useState } from 'react';

/** Интерактивная шкала жизни ответа в кэше: max-age и stale-while-revalidate. */
export function CacheTimeline({ maxAge = 60, swr = 120 }: { maxAge?: number; swr?: number }) {
  const total = Math.round((maxAge + swr) * 1.4);
  const [age, setAge] = useState(Math.round(maxAge / 2));
  const pct = (v: number) => `${(v / total) * 100}%`;
  const zone = age < maxAge ? 'fresh' : age < maxAge + swr ? 'swr' : 'stale';

  const verdict = {
    fresh: { title: 'Свежий', text: 'Браузер отдаёт ответ из кэша, запроса в сеть нет вообще. 0 мс.' },
    swr: { title: 'stale-while-revalidate', text: 'Пользователь мгновенно получает старый ответ, а браузер в фоне сходит на сервер и обновит кэш.' },
    stale: { title: 'Устарел', text: 'Нужен условный запрос (If-None-Match). Если не изменилось — 304 без тела, иначе 200 с новыми данными.' },
  }[zone];

  return (
    <figure className="viz cache-timeline">
      <figcaption className="viz-title">
        <code>Cache-Control: max-age={maxAge}, stale-while-revalidate={swr}</code>
      </figcaption>
      <div className="ct-bar">
        <div className="ct-zone ct-fresh" style={{ width: pct(maxAge) }}>
          fresh
        </div>
        <div className="ct-zone ct-swr" style={{ width: pct(swr) }}>
          swr
        </div>
        <div className="ct-zone ct-stale" style={{ flex: 1 }}>
          revalidate
        </div>
        <div className="ct-marker" style={{ left: pct(age) }} />
      </div>
      <div className="ct-scale">
        <span>0 с</span>
        <span style={{ left: pct(maxAge) }}>{maxAge} с</span>
        <span style={{ left: pct(maxAge + swr) }}>{maxAge + swr} с</span>
      </div>
      <label className="ct-slider">
        Возраст ответа: <strong>{age} с</strong>
        <input type="range" min={0} max={total} value={age} onChange={(e) => setAge(Number(e.target.value))} />
      </label>
      <div className={`ct-verdict ct-v-${zone}`} aria-live="polite">
        <strong>{verdict.title}.</strong> {verdict.text}
      </div>
    </figure>
  );
}
