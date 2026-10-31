import { useMemo } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { javascript } from '@codemirror/lang-javascript';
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
}

const baseTheme = EditorView.theme({
  '&': { fontSize: '14px' },
  '.cm-content': { fontFamily: 'var(--font-mono)', padding: '12px 0' },
  '.cm-gutters': { fontFamily: 'var(--font-mono)' },
  '&.cm-focused': { outline: 'none' },
});

export function CodeEditor({ value, onChange, onRun, readOnly = false, ariaLabel = 'Редактор кода' }: Props) {
  const { resolved } = useTheme();

  const extensions = useMemo(() => {
    const exts = [javascript({ jsx: true, typescript: true }), baseTheme, EditorView.lineWrapping];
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
  }, [onRun, ariaLabel]);

  return (
    <div className="code-editor">
      <CodeMirror
        value={value}
        onChange={onChange}
        readOnly={readOnly}
        editable={!readOnly}
        theme={resolved === 'dark' ? oneDark : 'light'}
        extensions={extensions}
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
