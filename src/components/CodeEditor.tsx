import { useEffect, useMemo, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { javascript } from '@codemirror/lang-javascript';
import { StreamLanguage } from '@codemirror/language';
import { shader } from '@codemirror/legacy-modes/mode/clike';
import { lintGutter, setDiagnostics, type Diagnostic } from '@codemirror/lint';
import { oneDark } from '@codemirror/theme-one-dark';
import { EditorView, keymap } from '@codemirror/view';
import { Prec } from '@codemirror/state';
import { useTheme } from '../state/theme';

interface Props {
  value: string;
  onChange?: (value: string) => void;
  onRun?: () => void;
  readOnly?: boolean;
  ariaLabel?: string;
  /** Язык подсветки: по умолчанию JS/TS/JSX; 'glsl' — шейдеры. */
  lang?: 'js' | 'glsl';
  /** Ошибки по строкам (с 1): подчёркивание и значок на полях. */
  diagnostics?: { line: number; message: string; severity?: 'error' | 'warning' }[];
}

const glsl = StreamLanguage.define(shader);

const baseTheme = EditorView.theme({
  '&': { fontSize: '14px' },
  '.cm-content': { fontFamily: 'var(--font-mono)', padding: '12px 0' },
  '.cm-gutters': { fontFamily: 'var(--font-mono)' },
  '&.cm-focused': { outline: 'none' },
});

export function CodeEditor({ value, onChange, onRun, readOnly = false, ariaLabel = 'Редактор кода', lang = 'js', diagnostics }: Props) {
  const { resolved } = useTheme();
  const [view, setView] = useState<EditorView | null>(null);

  useEffect(() => {
    if (!view || !diagnostics) return;
    const doc = view.state.doc;
    const list: Diagnostic[] = diagnostics
      .filter((d) => d.line >= 1 && d.line <= doc.lines)
      .map((d) => {
        const line = doc.line(d.line);
        return { from: line.from, to: Math.max(line.from, line.to), severity: d.severity ?? 'error', message: d.message };
      });
    view.dispatch(setDiagnostics(view.state, list));
  }, [view, diagnostics, value]);

  const extensions = useMemo(() => {
    const exts = [lang === 'glsl' ? glsl : javascript({ jsx: true, typescript: true }), baseTheme, EditorView.lineWrapping];
    if (lang === 'glsl') exts.push(lintGutter());
    exts.push(EditorView.contentAttributes.of({ 'aria-label': ariaLabel }));
    if (onRun) {
      exts.push(
        Prec.highest(
          keymap.of([
            {
              key: 'Mod-Enter',
              run: () => {
                onRun();
                return true;
              },
            },
          ]),
        ),
      );
    }
    return exts;
  }, [onRun, ariaLabel, lang]);

  return (
    <div className="code-editor">
      <CodeMirror
        value={value}
        onChange={onChange}
        readOnly={readOnly}
        editable={!readOnly}
        theme={resolved === 'dark' ? oneDark : 'light'}
        extensions={extensions}
        onCreateEditor={setView}
        basicSetup={{
          lineNumbers: true,
          foldGutter: false,
          highlightActiveLine: !readOnly,
          highlightActiveLineGutter: !readOnly,
          autocompletion: !readOnly,
        }}
      />
    </div>
  );
}
