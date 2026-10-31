import { useEffect, useState } from 'react';
import { CodeEditor } from '../CodeEditor';

type Runtime = 'classic' | 'automatic';

/** JSX слева — во что его превращает компилятор справа. Сам компилятор (sucrase) грузится лениво. */
export function JsxCompiler({ initial }: { initial: string }) {
  const [code, setCode] = useState(initial.trim());
  const [runtime, setRuntime] = useState<Runtime>('classic');
  const [output, setOutput] = useState('…');

  useEffect(() => {
    let cancelled = false;
    import('sucrase').then(({ transform }) => {
      if (cancelled) return;
      try {
        const out = transform(code, {
          transforms: ['jsx', 'typescript'],
          jsxRuntime: runtime,
          production: true,
          disableESTransforms: true,
        }).code;
        setOutput(out.replace(/^"use strict";\s*/, '').trim());
      } catch (e) {
        setOutput(`// Ошибка компиляции:\n// ${(e as Error).message}`);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [code, runtime]);

  return (
    <figure className="viz jsx-compiler">
      <figcaption className="viz-title">JSX → JavaScript в реальном времени</figcaption>
      <div className="rp-props">
        <button className={`chip ${runtime === 'classic' ? 'active' : ''}`} onClick={() => setRuntime('classic')}>
          classic: React.createElement
        </button>
        <button className={`chip ${runtime === 'automatic' ? 'active' : ''}`} onClick={() => setRuntime('automatic')}>
          automatic: jsx() из react/jsx-runtime
        </button>
      </div>
      <div className="jc-grid">
        <div>
          <div className="react-preview-label">Ты пишешь</div>
          <CodeEditor value={code} onChange={setCode} ariaLabel="JSX" />
        </div>
        <div>
          <div className="react-preview-label">Получает браузер</div>
          <CodeEditor value={output} readOnly ariaLabel="Скомпилированный код" />
        </div>
      </div>
    </figure>
  );
}
