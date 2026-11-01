import { useEffect, useState } from 'react';

type Mode = 'csr' | 'ssr' | 'ssg' | 'stream';
type Lane = 'server' | 'html' | 'js' | 'main';
type Kind = 'server' | 'data' | 'html' | 'js' | 'paint' | 'hydrate';

interface Seg {
  lane: Lane;
  kind: Kind;
  start: number;
  end: number;
  label: string;
}

/** Когда блок страницы появляется и когда оживает (обработчики подключены). */
interface Block {
  skeleton?: number;
  visible: number;
  live: number;
}

interface Result {
  segs: Seg[];
  ttfb: number;
  fcp: number;
  lcp: number;
  tti: number;
  shell: Block;
  content: Block;
}

const MODE_LABEL: Record<Mode, string> = {
  csr: 'CSR',
  ssr: 'SSR',
  ssg: 'SSG',
  stream: 'SSR + стриминг',
};

const LANE_LABEL: Record<Lane, string> = {
  server: 'сервер',
  html: 'сеть: HTML',
  js: 'сеть: JS, API',
  main: 'главный поток',
};

const REQ = 20; // запрос долетает до сервера
const NET = 40; // передача HTML
const PAINT = 20;
const RENDER = 60; // renderToString на сервере

/** Мини-модель загрузки страницы. Главный поток один — работа на нём встаёт в очередь. */
function simulate(mode: Mode, api: number, dl: number, hy: number): Result {
  const segs: Seg[] = [];
  let free = 0;
  const main = (earliest: number, dur: number, kind: Kind, label: string) => {
    const start = Math.max(earliest, free);
    free = start + dur;
    segs.push({ lane: 'main', kind, start, end: free, label });
    return free;
  };
  const add = (lane: Lane, kind: Kind, start: number, end: number, label: string) => {
    segs.push({ lane, kind, start, end, label });
    return end;
  };

  if (mode === 'csr') {
    const sent = add('server', 'server', REQ, REQ + 10, 'index.html');
    const got = add('html', 'html', sent, sent + 20, 'пустой HTML');
    const js = add('js', 'js', got, got + dl, 'bundle.js');
    const shell = main(js, hy, 'hydrate', 'createRoot().render');
    const data = add('js', 'data', shell, shell + api + REQ * 2, 'fetch /api');
    const content = main(data, 30, 'paint', 'данные → DOM');
    return {
      segs,
      ttfb: sent,
      fcp: shell,
      lcp: content,
      tti: content,
      shell: { visible: shell, live: shell },
      content: { skeleton: shell, visible: content, live: content },
    };
  }

  if (mode === 'ssr' || mode === 'ssg') {
    let sent: number;
    if (mode === 'ssr') {
      const data = add('server', 'data', REQ, REQ + api, 'данные');
      sent = add('server', 'server', data, data + RENDER, 'renderToString');
    } else {
      sent = add('server', 'server', REQ, REQ + 10, 'CDN: готовый HTML');
    }
    const got = add('html', 'html', sent, sent + NET, 'полный HTML');
    const shown = main(got, PAINT, 'paint', 'разбор + отрисовка');
    const js = add('js', 'js', got, got + dl, 'bundle.js');
    const live = main(js, hy, 'hydrate', 'hydrateRoot');
    return {
      segs,
      ttfb: sent,
      fcp: shown,
      lcp: shown,
      tti: live,
      shell: { visible: shown, live },
      content: { visible: shown, live },
    };
  }

  // Стриминг: оболочка уходит сразу, данные догружаются на сервере и приходят вторым куском.
  const shellSent = add('server', 'server', REQ, REQ + 20, 'оболочка');
  const data = add('server', 'data', shellSent, shellSent + api, 'данные');
  const chunkSent = add('server', 'server', data, data + 20, '<Suspense> готов');
  const shellGot = add('html', 'html', shellSent, shellSent + NET, 'оболочка + fallback');
  const chunkGot = add('html', 'html', chunkSent, chunkSent + 20, 'кусок + <script>');
  const shellShown = main(shellGot, PAINT, 'paint', 'отрисовка оболочки');
  const js = add('js', 'js', shellGot, shellGot + dl, 'bundle.js');
  // Кто первым готов — то и попадает на главный поток первым.
  let shellLive: number;
  let contentShown: number;
  if (js <= chunkGot) {
    shellLive = main(js, Math.round(hy * 0.6), 'hydrate', 'гидрация оболочки');
    contentShown = main(chunkGot, PAINT, 'paint', 'вставка куска');
  } else {
    contentShown = main(chunkGot, PAINT, 'paint', 'вставка куска');
    shellLive = main(js, Math.round(hy * 0.6), 'hydrate', 'гидрация оболочки');
  }
  const contentLive = main(Math.max(contentShown, shellLive), Math.round(hy * 0.4), 'hydrate', 'гидрация куска');
  return {
    segs,
    ttfb: shellSent,
    fcp: shellShown,
    lcp: contentShown,
    tti: contentLive,
    shell: { visible: shellShown, live: shellLive },
    content: { skeleton: shellShown, visible: contentShown, live: contentLive },
  };
}

type BlockState = 'blank' | 'skeleton' | 'static' | 'live';

function stateAt(b: Block, t: number): BlockState {
  if (t >= b.live) return 'live';
  if (t >= b.visible) return 'static';
  if (b.skeleton !== undefined && t >= b.skeleton) return 'skeleton';
  return 'blank';
}

const STATE_LABEL: Record<BlockState, string> = {
  blank: 'пусто',
  skeleton: 'скелетон',
  static: 'виден, но не кликается',
  live: 'интерактивен',
};

const NOTE: Record<Mode, string> = {
  csr: 'Сервер отдаёт пустой <div id="root">. Пока не скачан и не выполнен весь JS, пользователь видит белый экран, а данные начинают грузиться только после этого — водопад «HTML → JS → API». Зато потом всё работает без сервера.',
  ssr: 'Сервер сам ходит за данными и рендерит HTML: экран полный уже после прихода ответа. Но TTFB растёт на время запроса к API, а между отрисовкой и гидрацией — «мёртвая зона»: кнопки видны, но не нажимаются.',
  ssg: 'HTML собран заранее, на этапе сборки, и лежит на CDN: TTFB минимальный и не зависит от API. Цена — данные такие, какими были при сборке (решается ревалидацией, ISR). Гидрация та же, что у SSR.',
  stream: 'Оболочка уходит сразу, медленная часть — внутри <Suspense> — дописывается в тот же ответ позже: кусок HTML и <script>, который ставит его на место fallback. Гидрация идёт по границам Suspense, независимо.',
};

export function RenderModes() {
  const [mode, setMode] = useState<Mode>('ssr');
  const [api, setApi] = useState(400);
  const [dl, setDl] = useState(300);
  const [hy, setHy] = useState(200);
  const r = simulate(mode, api, dl, hy);
  const maxT = Math.max(1200, ...r.segs.map((s) => s.end)) + 40;
  const [t, setT] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setT((v) => {
        const next = (v ?? 0) + 20;
        if (next >= maxT) {
          setPlaying(false);
          return maxT;
        }
        return next;
      });
    }, 30);
    return () => clearInterval(id);
  }, [playing, maxT]);

  const now = t ?? maxT;
  const x = (ms: number) => `${(ms / maxT) * 100}%`;
  const ticks = [];
  for (let ms = 0; ms <= maxT; ms += 200) ticks.push(ms);
  const marks = [
    { key: 'ttfb', at: r.ttfb, label: 'TTFB' },
    { key: 'fcp', at: r.fcp, label: 'FCP' },
    { key: 'lcp', at: r.lcp, label: 'LCP' },
    { key: 'tti', at: r.tti, label: 'TTI' },
  ];
  const shell = stateAt(r.shell, now);
  const content = stateAt(r.content, now);
  // Самый долгий промежуток «блок виден, но не кликается».
  const dead = Math.max(r.shell.live - r.shell.visible, r.content.live - r.content.visible);

  return (
    <figure className="viz rm">
      <figcaption className="viz-title">Режимы рендеринга: кто и когда строит HTML</figcaption>
      <div className="viz-controls rm-tabs">
        {(Object.keys(MODE_LABEL) as Mode[]).map((m) => (
          <button key={m} className={`chip ${mode === m ? 'active' : ''}`} onClick={() => setMode(m)}>
            {MODE_LABEL[m]}
          </button>
        ))}
      </div>
      <div className="rm-sliders">
        <label>
          ответ API <b>{api} мс</b>
          <input type="range" min={50} max={1200} step={50} value={api} onChange={(e) => setApi(Number(e.target.value))} />
        </label>
        <label>
          загрузка JS <b>{dl} мс</b>
          <input type="range" min={50} max={1200} step={50} value={dl} onChange={(e) => setDl(Number(e.target.value))} />
        </label>
        <label>
          выполнение / гидрация <b>{hy} мс</b>
          <input type="range" min={50} max={800} step={50} value={hy} onChange={(e) => setHy(Number(e.target.value))} />
        </label>
        <button
          className="btn"
          onClick={() => {
            setT(0);
            setPlaying(true);
          }}
        >
          ▶ Проиграть
        </button>
      </div>

      <div className="rm-body">
        <div className="rm-chart">
          {(Object.keys(LANE_LABEL) as Lane[]).map((lane) => (
            <div className="rm-row" key={lane}>
              <div className="rm-lane-label">{LANE_LABEL[lane]}</div>
              <div className="rm-lane">
                {r.segs
                  .filter((s) => s.lane === lane && s.start < now)
                  .map((s, i) => (
                    <div
                      key={i}
                      className={`rm-seg ${s.kind}`}
                      style={{ left: x(s.start), width: x(Math.min(s.end, now) - s.start) }}
                      title={`${s.label}: ${s.start}–${s.end} мс`}
                    >
                      <span>{s.end - s.start >= maxT / 14 ? s.label : ''}</span>
                    </div>
                  ))}
                {marks.map((m) => (
                  <div key={m.key} className={`rm-mark ${m.key}`} style={{ left: x(m.at) }} />
                ))}
                {t !== null && <div className="rm-head" style={{ left: x(now) }} />}
              </div>
            </div>
          ))}
          <div className="rm-row">
            <div />
            <div className="rm-ticks">
              {ticks.map((ms) => (
                <span key={ms} style={{ left: x(ms) }}>
                  {ms}
                </span>
              ))}
              {marks.map((m) => (
                <b key={m.key} className={`rm-mark-label ${m.key}`} style={{ left: x(m.at) }}>
                  {m.label}
                </b>
              ))}
            </div>
          </div>
        </div>

        <div className="rm-page" aria-label={`страница на ${now} мс`}>
          <div className="rm-page-bar">
            <span>{now} мс</span>
          </div>
          <div className={`rm-block head ${shell}`}>
            <span>меню · поиск · кнопка «В корзину»</span>
            <small>{STATE_LABEL[shell]}</small>
          </div>
          <div className={`rm-block main ${content}`}>
            <span>{content === 'skeleton' ? 'загрузка…' : 'товары из API'}</span>
            <small>{STATE_LABEL[content]}</small>
          </div>
        </div>
      </div>

      <div className="rm-stats">
        <div className="rm-stat">
          <b>{r.ttfb} мс</b>TTFB
        </div>
        <div className={`rm-stat ${r.fcp > 1000 ? 'bad' : 'ok'}`}>
          <b>{r.fcp} мс</b>FCP — первый контент
        </div>
        <div className={`rm-stat ${r.lcp > 1500 ? 'bad' : 'ok'}`}>
          <b>{r.lcp} мс</b>LCP — главный контент
        </div>
        <div className="rm-stat">
          <b>{r.tti} мс</b>всё интерактивно
        </div>
        <div className={`rm-stat ${dead > 300 ? 'bad' : dead > 0 ? 'warn' : 'ok'}`}>
          <b>{dead} мс</b>«мёртвая зона»
        </div>
      </div>
      <div className="viz-note">{NOTE[mode]}</div>
    </figure>
  );
}
