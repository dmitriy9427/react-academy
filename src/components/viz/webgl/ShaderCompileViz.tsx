// Компиляция и линковка шейдеров по-настоящему (урок 39/02): примеры с типичными ошибками, исходник с номерами строк
// и ошибками прямо под строкой, итог линковки, «что знает программа» (активные атрибуты и uniform, выкинутые
// компилятором) и исходник, который ANGLE передал драйверу (WEBGL_debug_shaders). Компилирует WebGL2 этой страницы.

import { useEffect, useMemo, useRef, useState } from 'react';
import { EXAMPLES, inspectProgram, translatedLanguage, type LogEntry, type ProgramReport, type ShaderReport } from './shaderlog';

let sharedGl: WebGL2RenderingContext | null | undefined;
function getGl(): WebGL2RenderingContext | null {
  if (sharedGl === undefined) {
    try {
      sharedGl = document.createElement('canvas').getContext('webgl2');
    } catch {
      sharedGl = null;
    }
  }
  return sharedGl;
}

function SourceView({
  title,
  source,
  report,
  onChange,
}: {
  title: string;
  source: string;
  report: ShaderReport | null;
  onChange: (s: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const lines = source.split('\n');
  const byLine = new Map<number, LogEntry[]>();
  const loose: LogEntry[] = [];
  for (const e of report?.entries ?? []) {
    if (e.line && e.line <= lines.length) {
      if (!byLine.has(e.line)) byLine.set(e.line, []);
      byLine.get(e.line)!.push(e);
    } else loose.push(e);
  }
  return (
    <div className="sc-shader">
      <div className="sc-shader-head">
        <span>{title}</span>
        {report && (
          <span className={report.ok ? 'sc-ok' : 'sc-bad'}>
            {report.ok ? '✓ COMPILE_STATUS = true' : `✗ COMPILE_STATUS = false · ошибок в логе: ${report.entries.length}`}
          </span>
        )}
        <button className="btn btn-ghost btn-sm" onClick={() => setEditing((e) => !e)}>
          {editing ? 'Готово' : '✎ Править'}
        </button>
      </div>
      {editing ? (
        <textarea
          className="sc-edit"
          value={source}
          spellCheck={false}
          rows={Math.max(8, lines.length + 1)}
          onChange={(e) => onChange(e.target.value)}
          aria-label={`Исходник: ${title}`}
        />
      ) : (
        <ol className="sc-lines">
          {lines.map((text, i) => {
            const errs = byLine.get(i + 1);
            return (
              <li key={i} className={errs ? 'sc-line-bad' : undefined}>
                <span className="sc-num">{i + 1}</span>
                <code>{text || ' '}</code>
                {errs?.map((e, j) => (
                  <div key={j} className="sc-err">
                    ↑ {e.severity}
                    {e.token && (
                      <>
                        {' '}
                        на <code>{e.token}</code>
                      </>
                    )}
                    : {e.message}
                  </div>
                ))}
              </li>
            );
          })}
        </ol>
      )}
      {editing &&
        [...byLine.entries()].flatMap(([line, errs]) =>
          errs.map((e, j) => (
            <div key={`${line}-${j}`} className="sc-err sc-err-flat">
              строка {line}: {e.severity}
              {e.token && (
                <>
                  {' '}
                  на <code>{e.token}</code>
                </>
              )}
              : {e.message}
            </div>
          )),
        )}
      {loose.map((e, j) => (
        <div key={j} className="sc-err">
          {e.severity}: {e.message}
        </div>
      ))}
      {report && !report.ok && (
        <details className="sc-raw">
          <summary>Лог как есть (getShaderInfoLog)</summary>
          <pre>{report.log}</pre>
        </details>
      )}
    </div>
  );
}

function ProgramView({ r }: { r: ProgramReport }) {
  if (!r.link) {
    return (
      <div className="sc-link">
        <span className="sc-muted">linkProgram не вызывали: сначала нужны оба скомпилированных шейдера.</span>
      </div>
    );
  }
  if (!r.link.ok) {
    return (
      <div className="sc-link">
        <div className="sc-bad">✗ LINK_STATUS = false — getProgramInfoLog:</div>
        <pre className="sc-linklog">{r.link.log.trim()}</pre>
      </div>
    );
  }
  return (
    <div className="sc-link">
      <div className="sc-ok">✓ LINK_STATUS = true — программа готова. Что она знает о себе:</div>
      <div className="sc-tables">
        <table className="sc-table">
          <caption>Атрибуты (ACTIVE_ATTRIBUTES = {r.attributes.length})</caption>
          <thead>
            <tr>
              <th>location</th>
              <th>имя</th>
              <th>тип</th>
            </tr>
          </thead>
          <tbody>
            {r.attributes.map((a) => (
              <tr key={a.name}>
                <td>{a.location}</td>
                <td>
                  <code>{a.name}</code>
                </td>
                <td>
                  <code>{a.type}</code>
                </td>
              </tr>
            ))}
            {r.stripped.attributes.map((n) => (
              <tr key={n} className="sc-stripped">
                <td>−1</td>
                <td>
                  <code>{n}</code>
                </td>
                <td>выкинут: не влияет на результат</td>
              </tr>
            ))}
          </tbody>
        </table>
        <table className="sc-table">
          <caption>Uniform (ACTIVE_UNIFORMS = {r.uniforms.length})</caption>
          <thead>
            <tr>
              <th>имя</th>
              <th>тип</th>
              <th>size</th>
            </tr>
          </thead>
          <tbody>
            {r.uniforms.map((u) => (
              <tr key={u.name}>
                <td>
                  <code>{u.name}</code>
                </td>
                <td>
                  <code>{u.type}</code>
                </td>
                <td>{u.size}</td>
              </tr>
            ))}
            {r.stripped.uniforms.map((n) => (
              <tr key={n} className="sc-stripped">
                <td>
                  <code>{n}</code>
                </td>
                <td colSpan={2}>выкинут: location = null</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Translated({ r }: { r: ProgramReport }) {
  const [which, setWhich] = useState<'vs' | 'fs'>('fs');
  if (!r.translated) return null;
  const src = r.translated[which].replace(/\n{3,}/g, '\n\n').trim();
  const total = src.split('\n').length;
  const head = src.split('\n').slice(0, 80).join('\n');
  const mine = (which === 'vs' ? 'vs' : 'fs') as 'vs' | 'fs';
  return (
    <details className="sc-translated">
      <summary>
        Что получил драйвер: исходник после ANGLE — {translatedLanguage(r.translated.fs)}
      </summary>
      <div className="mp-tabs" role="tablist">
        {(['vs', 'fs'] as const).map((k) => (
          <button key={k} role="tab" aria-selected={k === which} className={`btn btn-ghost btn-sm ${k === which ? 'active' : ''}`} onClick={() => setWhich(k)}>
            {k === 'vs' ? 'вершинный' : 'фрагментный'}
          </button>
        ))}
      </div>
      <p className="sc-muted">
        Твой {mine === 'vs' ? 'вершинный' : 'фрагментный'} шейдер — около 10 строк; после перевода — {total} строк. Это
        не GLSL, который ты писал: ANGLE переписал его на язык графического API системы, добавил свои проверки и
        переименовал переменные. Показаны первые {Math.min(80, total)} строк.
      </p>
      <pre className="sc-translated-src">{head}</pre>
    </details>
  );
}

export function ShaderCompileViz({ title }: { title?: string }) {
  const [exampleId, setExampleId] = useState(EXAMPLES[0].id);
  const example = EXAMPLES.find((e) => e.id === exampleId)!;
  const [vs, setVs] = useState(example.vs);
  const [fs, setFs] = useState(example.fs);
  const [report, setReport] = useState<ProgramReport | null>(null);
  const [unsupported, setUnsupported] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  const choose = (id: string) => {
    const ex = EXAMPLES.find((e) => e.id === id)!;
    setExampleId(id);
    setVs(ex.vs);
    setFs(ex.fs);
  };

  useEffect(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const gl = getGl();
      if (!gl) return setUnsupported(true);
      setReport(inspectProgram(gl, vs, fs));
    }, 250);
    return () => window.clearTimeout(timer.current);
  }, [vs, fs]);

  const edited = vs !== example.vs || fs !== example.fs;
  const stage = useMemo(() => {
    if (!report) return 0;
    if (!report.vs.ok || !report.fs.ok) return 1;
    if (!report.link?.ok) return 2;
    return 3;
  }, [report]);

  return (
    <figure className="viz sc-viz">
      <figcaption className="viz-title">{title ?? 'Компиляция и линковка: что отвечает драйвер'}</figcaption>
      <div className="mp-tabs" role="tablist">
        {EXAMPLES.map((ex) => (
          <button
            key={ex.id}
            role="tab"
            aria-selected={ex.id === exampleId}
            className={`btn btn-ghost ${ex.id === exampleId ? 'active' : ''}`}
            onClick={() => choose(ex.id)}
          >
            {ex.label}
          </button>
        ))}
      </div>
      <p className="sc-note">
        {example.note}
        {edited && (
          <>
            {' '}
            <button className="btn btn-ghost btn-sm" onClick={() => choose(exampleId)}>
              ↺ вернуть пример
            </button>
          </>
        )}
      </p>
      {unsupported ? (
        <p className="sc-bad">В этом браузере нет WebGL2 — компилировать нечем.</p>
      ) : (
        <>
          <ol className="sc-steps" aria-label="Этапы">
            <li className={stage >= 1 ? (stage === 1 ? 'sc-step-bad' : 'sc-step-ok') : undefined}>compileShader ×2</li>
            <li className={stage >= 2 ? (stage === 2 ? 'sc-step-bad' : 'sc-step-ok') : stage === 1 ? 'sc-step-skip' : undefined}>
              linkProgram
            </li>
            <li className={stage === 3 ? 'sc-step-ok' : 'sc-step-skip'}>getActiveAttrib / getActiveUniform</li>
          </ol>
          <div className="sc-shaders">
            <SourceView title="Вершинный (VERTEX_SHADER)" source={vs} report={report?.vs ?? null} onChange={setVs} />
            <SourceView title="Фрагментный (FRAGMENT_SHADER)" source={fs} report={report?.fs ?? null} onChange={setFs} />
          </div>
          {report && <ProgramView r={report} />}
          {report && <Translated r={report} />}
        </>
      )}
    </figure>
  );
}
