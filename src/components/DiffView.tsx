import { diffLines } from '../engine/diff';

export function DiffView({ before, after }: { before: string; after: string }) {
  const lines = diffLines(before, after);
  return (
    <pre className="diff" aria-label="Сравнение кода">
      {lines.map((line, i) => (
        <div key={i} className={`diff-line diff-${line.type}`}>
          <span className="diff-sign" aria-hidden>
            {line.type === 'add' ? '+' : line.type === 'del' ? '−' : ' '}
          </span>
          {line.text || ' '}
        </div>
      ))}
    </pre>
  );
}
