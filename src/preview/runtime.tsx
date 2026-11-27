// Рантайм iframe-песочницы React: живое превью компонента и запуск тестов с Testing Library.

import './process-shim';
import { Component, type ComponentType, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { LogEntry, RunResult } from '../engine/harness';
import type { FramePayload, FrameRequest } from '../engine/frame';
import { evaluateModule, runReactTests } from '../engine/react-env';
import './preview.css';

function post(message: FramePayload) {
  window.parent.postMessage({ source: 'ra-preview', ...message }, '*');
}

const log = (entry: LogEntry) => post({ type: 'log', entry });

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    log({ level: 'error', text: `${error.name}: ${error.message}` });
  }
  render() {
    if (this.state.error) {
      return (
        <div className="preview-error">
          <strong>Ошибка при рендере</strong>
          <pre>{`${this.state.error.name}: ${this.state.error.message}`}</pre>
        </div>
      );
    }
    return this.props.children;
  }
}

let root: Root | null = null;

async function preview(code: string) {
  root?.unmount();
  const container = document.getElementById('root')!;
  root = createRoot(container);
  const { result, exports } = await evaluateModule(code, log);
  if (result.error) {
    root.render(
      <div className="preview-error">
        <strong>Код не выполнился</strong>
        <pre>{result.error}</pre>
      </div>,
    );
    return;
  }
  const App = (exports.default ?? exports.App) as ComponentType | undefined;
  if (typeof App !== 'function') {
    root.render(<div className="preview-hint">Экспортируй компонент: <code>export default function App() {'{…}'}</code></div>);
    return;
  }
  root.render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>,
  );
  // ResizeObserver и rAF не срабатывают в фоновой вкладке — дублируем таймером
  requestAnimationFrame(reportHeight);
  setTimeout(reportHeight, 50);
}

window.addEventListener('message', async (e: MessageEvent<FrameRequest & { theme?: string }>) => {
  const data = e.data;
  if (!data || typeof data !== 'object' || !('type' in data)) return;
  if (data.theme) document.documentElement.dataset.theme = data.theme;
  if (data.type === 'preview') {
    await preview(data.code);
  } else if (data.type === 'test') {
    let result: RunResult;
    try {
      result = await runReactTests(data.code, data.tests);
    } catch (error) {
      const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
      result = { logs: [], error: message, tests: [{ name: 'Песочница', passed: false, error: message }], durationMs: 0 };
    }
    post({ type: 'result', result });
  }
});

window.addEventListener('error', (e) => log({ level: 'error', text: `Uncaught ${e.message}` }));
window.addEventListener('unhandledrejection', (e) => {
  const reason = e.reason instanceof Error ? `${e.reason.name}: ${e.reason.message}` : String(e.reason);
  log({ level: 'error', text: `Uncaught (in promise) ${reason}` });
});

// Высота содержимого, а не документа: scrollHeight у <html> не бывает меньше самого iframe
const reportHeight = () => post({ type: 'height', height: Math.ceil(document.body.getBoundingClientRect().height) });
new ResizeObserver(reportHeight).observe(document.body);

post({ type: 'ready' });
