// Куда пишет draw call и откуда читает сэмплер (урок 39/09). Слева — вызовы по шагам, справа — три framebuffer
// с их вложениями, текстуры с настоящим содержимым и экран; отмечено, что привязано к FRAMEBUFFER и к юниту 0,
// куда записал последний draw и что он прочитал. Петля обратной связи (читаем и пишем одну текстуру) — красным.
// Под схемой — тот же код в настоящем WebGL2 страницы: ошибка каждого вызова и сверка экрана с моделью.
// Модель (framebuffer.ts) сверена с Chrome в framebuffer.test.ts.

import { useEffect, useMemo, useRef, useState } from 'react';
import { SCENARIOS, SCREEN_H, SCREEN_W, SETUP_CODE, callToCode, simulate, type FbState, type Img, type Name, type Rect } from './framebuffer';

const NAMES: Name[] = ['A', 'B', 'C'];
const CELL = 11;

const ERR_NAMES: Record<number, string> = { 0x500: 'INVALID_ENUM', 0x501: 'INVALID_VALUE', 0x502: 'INVALID_OPERATION', 0x506: 'INVALID_FRAMEBUFFER_OPERATION' };

function Pixels({ img, viewport, label }: { img: Img; viewport?: Rect | null; label: string }) {
  const w = img.w * CELL;
  const h = img.h * CELL;
  // viewport может выходить за край цели (забытый viewport) — рисуем рамку поверх, с запасом
  const extra = viewport ? Math.max(0, (viewport[0] + viewport[2] - img.w) * CELL, (viewport[1] + viewport[3] - img.h) * CELL) : 0;
  const vbW = w + extra + 2;
  const vbH = h + extra + 2;
  return (
    <svg className="fbv-pixels" viewBox={`-1 ${-extra - 1} ${vbW} ${vbH}`} width={vbW} height={vbH} role="img" aria-label={label}>
      {Array.from({ length: img.h }, (_, y) =>
        Array.from({ length: img.w }, (_, x) => {
          const i = (y * img.w + x) * 4;
          const a = img.px[i + 3];
          return (
            <rect
              key={`${x}-${y}`}
              x={x * CELL}
              y={(img.h - 1 - y) * CELL}
              width={CELL}
              height={CELL}
              className={a === 0 ? 'fbv-empty' : undefined}
              fill={a === 0 ? undefined : `rgb(${img.px[i]}, ${img.px[i + 1]}, ${img.px[i + 2]})`}
            />
          );
        }),
      )}
      <rect x={0} y={0} width={w} height={h} className="fbv-border" />
      {viewport && (
        <rect
          x={viewport[0] * CELL}
          y={(img.h - viewport[1] - viewport[3]) * CELL}
          width={viewport[2] * CELL}
          height={viewport[3] * CELL}
          className="fbv-viewport"
        />
      )}
    </svg>
  );
}

function TexCard({ s, n }: { s: FbState; n: Name }) {
  const t = s.tex[n];
  const wrote = s.wrote === n;
  const read = s.read === n;
  const loop = wrote && read;
  const targetHere = s.bound !== null && s.attach[s.bound] === n;
  const cls = ['fbv-card', s.unit0 === n ? 'fbv-unit' : '', loop ? 'fbv-loop' : wrote ? 'fbv-wrote' : read ? 'fbv-read' : ''].filter(Boolean).join(' ');
  return (
    <div className={cls}>
      <div className="fbv-card-head">
        <code>tex.{n}</code> {t ? `${t.w}×${t.h}` : <span className="fbv-muted">нет памяти</span>}
      </div>
      {t ? <Pixels img={t} viewport={targetHere ? s.viewport : null} label={`Текстура ${n}`} /> : <div className="fbv-nomem">texImage2D ещё не вызван</div>}
      <div className="fbv-tags">
        {s.unit0 === n && <span className="fbv-tag fbv-tag-unit">TEXTURE0 · читает uSrc</span>}
        {loop ? (
          <span className="fbv-tag fbv-tag-loop">✗ петля: читаем и пишем её же</span>
        ) : (
          <>
            {wrote && <span className="fbv-tag fbv-tag-wrote">✎ записано {s.painted} пикс.</span>}
            {read && <span className="fbv-tag fbv-tag-read">👁 прочитана</span>}
          </>
        )}
      </div>
    </div>
  );
}

function FbCard({ s, n }: { s: FbState; n: Name }) {
  const a = s.attach[n];
  const st = !a ? 'MISSING_ATTACHMENT' : s.tex[a] ? 'COMPLETE' : 'INCOMPLETE_ATTACHMENT';
  return (
    <div className={`fbv-fb ${s.bound === n ? 'fbv-bound' : ''}`}>
      <code>fb.{n}</code>
      <span className="fbv-attach">
        COLOR_ATTACHMENT0 → {a ? <code>tex.{a}</code> : <span className="fbv-muted">пусто</span>}
      </span>
      <span className={`fbv-status ${st === 'COMPLETE' ? 'fbv-ok' : 'fbv-bad'}`}>{st}</span>
      {s.bound === n && <span className="fbv-tag fbv-tag-bound">← FRAMEBUFFER</span>}
    </div>
  );
}

type Real = { errors: number[]; screen: Uint8Array } | null;

/** Тот же код в настоящем WebGL2: с нуля до шага index. */
function useRealGl(canvas: React.RefObject<HTMLCanvasElement | null>, codes: string[]) {
  const [real, setReal] = useState<Real>(null);
  const key = codes.join('\n');
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const gl = el.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
    if (!gl) return;
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    const setup = new Function('gl', `${SETUP_CODE}\nreturn { prog, tex, fb };`) as (g: WebGL2RenderingContext) => {
      prog: Record<string, WebGLProgram>;
      tex: Record<string, WebGLTexture>;
      fb: Record<string, WebGLFramebuffer>;
    };
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, SCREEN_W, SCREEN_H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const objs = setup(gl);
    while (gl.getError() !== gl.NO_ERROR) {
      /* очистить очередь ошибок подготовки */
    }
    const errors = codes.map((code) => {
      // eslint-disable-next-line @typescript-eslint/no-implied-eval
      new Function('gl', 'prog', 'tex', 'fb', code)(gl, objs.prog, objs.tex, objs.fb);
      return gl.getError();
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const screen = new Uint8Array(SCREEN_W * SCREEN_H * 4);
    gl.readPixels(0, 0, SCREEN_W, SCREEN_H, gl.RGBA, gl.UNSIGNED_BYTE, screen);
    // экран оставить таким, каким его сделал код (последний bindFramebuffer мог быть не null — нам важен только экран)
    Object.values(objs.prog).forEach((p) => gl.deleteProgram(p));
    Object.values(objs.tex).forEach((t) => gl.deleteTexture(t));
    Object.values(objs.fb).forEach((f) => gl.deleteFramebuffer(f));
    setReal({ errors, screen });
  }, [canvas, key]); // eslint-disable-line react-hooks/exhaustive-deps
  return real;
}

export function FramebufferViz({ title }: { title?: string }) {
  const [scenarioId, setScenarioId] = useState(SCENARIOS[0].id);
  const [index, setIndex] = useState(0);
  const scenario = SCENARIOS.find((x) => x.id === scenarioId)!;
  const states = useMemo(() => simulate(scenario.calls), [scenario]);
  const s = states[index];
  const total = scenario.calls.length;
  const codes = useMemo(() => scenario.calls.slice(0, index).map(callToCode), [scenario, index]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const real = useRealGl(canvas, codes);

  const modelErrors = states.slice(1, index + 1).map((st) => st.error);
  const realErrors = real?.errors.map((e) => (e === 0 ? null : (ERR_NAMES[e] ?? `0x${e.toString(16)}`))) ?? [];
  const same =
    real !== null &&
    real.errors.length === index &&
    realErrors.every((e, i) => e === modelErrors[i]) &&
    real.screen.every((v, i) => v === s.screen.px[i]);

  const last = index > 0 ? scenario.calls[index - 1] : null;
  const fallback = s.error
    ? `Ошибка ${s.error}: вызов ничего не изменил.`
    : s.status
      ? `checkFramebufferStatus → ${s.status}.`
      : s.wrote
        ? `Записано ${s.painted} пикс. в ${s.wrote === 'screen' ? 'экран' : `текстуру ${s.wrote}`}.`
        : last
          ? 'Вызов изменил только состояние — пиксели те же.'
          : 'Шагай вперёд: «шаг ▶» или щелчок по строке кода.';
  const note = scenario.notes[index] ?? fallback;

  const choose = (id: string) => {
    setScenarioId(id);
    setIndex(0);
  };
  const lastReal = index > 0 ? realErrors[index - 1] : null;

  return (
    <figure className="viz fbv-viz">
      <figcaption className="viz-title">{title ?? 'Framebuffer: куда пишет draw call и откуда читает текстура'}</figcaption>
      <div className="mp-tabs" role="tablist">
        {SCENARIOS.map((sc) => (
          <button
            key={sc.id}
            role="tab"
            aria-selected={sc.id === scenarioId}
            className={`btn btn-ghost ${sc.id === scenarioId ? 'active' : ''}`}
            onClick={() => choose(sc.id)}
          >
            {sc.label}
          </button>
        ))}
      </div>
      <div className="fbv-row">
        {NAMES.map((n) => (
          <div key={n} className="fbv-col">
            <TexCard s={s} n={n} />
            <FbCard s={s} n={n} />
          </div>
        ))}
        <div className="fbv-col">
          <div className={`fbv-card fbv-screen ${s.wrote === 'screen' ? 'fbv-wrote' : ''}`}>
            <div className="fbv-card-head">
              экран {SCREEN_W}×{SCREEN_H}
            </div>
            <Pixels img={s.screen} viewport={s.bound === null ? s.viewport : null} label="Экран" />
            <div className="fbv-tags">{s.wrote === 'screen' && <span className="fbv-tag fbv-tag-wrote">✎ записано {s.painted} пикс.</span>}</div>
          </div>
          <div className={`fbv-fb ${s.bound === null ? 'fbv-bound' : ''}`}>
            <code>null</code>
            <span className="fbv-attach">буферы холста (браузер)</span>
            <span className="fbv-status fbv-ok">COMPLETE</span>
            {s.bound === null && <span className="fbv-tag fbv-tag-bound">← FRAMEBUFFER</span>}
          </div>
        </div>
      </div>
      <div className="viz-foot">
        <div className="viz-controls">
          <button className="btn btn-ghost btn-sm" onClick={() => setIndex(0)} disabled={index === 0} aria-label="В начало">
            ⏮
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0}>
            ◀ назад
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => setIndex((i) => Math.min(total, i + 1))} disabled={index === total}>
            шаг ▶
          </button>
          <span className="gs-count">
            {index} / {total}
          </span>
        </div>
        <div className="viz-note">{note}</div>
      </div>
      <div className="fbv-body">
        <div>
          <ol className="gs-calls fbv-calls" aria-label="Вызовы">
            {scenario.calls.map((c, i) => {
              const err = states[i + 1].error;
              return (
                <li
                  key={i}
                  className={[i < index ? 'gs-done' : '', i === index - 1 ? 'gs-current' : '', i < index && err ? 'fbv-call-err' : '']
                    .filter(Boolean)
                    .join(' ')}
                >
                  <button className="gs-call" onClick={() => setIndex(i + 1)} title="Выполнить до этой строки">
                    <code>{callToCode(c)}</code>
                    {i < index && err && <span className="fbv-err"> ✗ {err}</span>}
                    {i < index && states[i + 1].status && <span className="fbv-res"> → {states[i + 1].status!.replace('FRAMEBUFFER_', '')}</span>}
                  </button>
                </li>
              );
            })}
          </ol>
          <details className="fbv-setup">
            <summary>Подготовка (выполнена до шага 1)</summary>
            <p>
              Четыре программы рисуют полноэкранный треугольник: <code>scene</code> — круг, полоса и фон (ничего не читает);{' '}
              <code>copy</code>, <code>invert</code>, <code>trail</code> читают текстуру сэмплером <code>uSrc</code> из юнита 0.
              Текстуры <code>tex.A</code>, <code>tex.B</code>, <code>tex.C</code> созданы с <code>NEAREST</code> и{' '}
              <code>CLAMP_TO_EDGE</code>, но без памяти; framebuffer <code>fb.A</code>, <code>fb.B</code>, <code>fb.C</code> — пустые.
            </p>
          </details>
        </div>
        <div className="fbv-right">
          <div className="fbv-bottom">
            <table className="fbv-state">
              <tbody>
                <tr>
                  <th>
                    <code>FRAMEBUFFER_BINDING</code>
                  </th>
                  <td>
                    <code>{s.bound ? `fb.${s.bound}` : 'null (экран)'}</code>
                  </td>
                </tr>
                <tr>
                  <th>
                    <code>VIEWPORT</code>
                  </th>
                  <td>
                    <code>[{s.viewport.join(', ')}]</code> <span className="fbv-muted">· · · рамка на цели</span>
                  </td>
                </tr>
                <tr>
                  <th>
                    <code>TEXTURE_BINDING_2D</code> (юнит 0)
                  </th>
                  <td>
                    <code>{s.unit0 ? `tex.${s.unit0}` : 'null'}</code>
                  </td>
                </tr>
                <tr>
                  <th>
                    <code>getError()</code>
                  </th>
                  <td>
                    <code className={s.error ? 'fbv-err' : undefined}>{s.error ?? 'NO_ERROR'}</code>
                  </td>
                </tr>
              </tbody>
            </table>
            <div className="fbv-real">
              <canvas ref={canvas} width={SCREEN_W} height={SCREEN_H} className="fbv-canvas" aria-label="Экран в настоящем WebGL2" />
              <div>
                <div className="gs-sub">Настоящий WebGL2</div>
                <div>
                  getError последнего вызова: <code className={lastReal ? 'fbv-err' : undefined}>{index === 0 ? '—' : (lastReal ?? 'NO_ERROR')}</code>
                </div>
                <div className={same ? 'fbv-ok' : 'fbv-bad'}>{real === null ? 'нет WebGL2' : same ? '✓ экран и ошибки = модель' : '✗ не совпало с моделью'}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </figure>
  );
}
