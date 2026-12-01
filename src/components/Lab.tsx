import { useId, useState } from 'react';
import { LEVEL_LABEL, type LabCheck, type LabDef, type LabStep } from '../data/types';
import { taskKey } from '../data/lessons';
import { checkLabOutput } from '../engine/lab';
import { progress, useProgress } from '../state/progress';
import { Inline } from './Inline';
import { useLessonId } from './LessonContext';
import { TerminalReplay } from './viz/term/TerminalReplay';
import { framesFromLab } from './viz/term/term';

/** Пройденные шаги лабы храним в черновиках: ученик возвращается к лабе после долгой сборки или на другой день. */
const readPassed = (raw: string | undefined): number[] => {
  try {
    const value: unknown = JSON.parse(raw ?? '[]');
    return Array.isArray(value) ? value.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
};

export function Lab({ data }: { data: LabDef }) {
  const lessonId = useLessonId();
  const key = taskKey(lessonId, data.id);
  const draftKey = `${key}:lab`;
  const { solved, drafts } = useProgress();
  const isSolved = !!solved[key];
  const passed = readPassed(drafts[draftKey]);

  const checked = data.steps.map((s, i) => (s.check ? i : -1)).filter((i) => i >= 0);
  const done = checked.filter((i) => isSolved || passed.includes(i)).length;
  const hasReplay = framesFromLab(data).length > 0;

  const pass = (index: number) => {
    if (passed.includes(index)) return;
    const next = [...passed, index];
    progress.saveDraft(draftKey, JSON.stringify(next));
    if (checked.every((i) => next.includes(i))) progress.markSolved(key);
  };

  return (
    <section className={`block lab ${isSolved ? 'is-solved' : ''}`} id={`task-${data.id}`}>
      <header className="block-head">
        <span className="block-tag tag-lab">🧪 Лаба</span>
        <span className="block-title">{data.title}</span>
        {data.level && <span className={`level level-${data.level.replace('+', 'p')}`}>{LEVEL_LABEL[data.level]}</span>}
        {isSolved && <span className="solved-badge">✓ Пройдено</span>}
      </header>
      <div className="lab-intro">
        <p>
          <strong>Результат: </strong>
          <Inline text={data.goal} />
        </p>
        {data.requires && data.requires.length > 0 && (
          <p className="lab-requires">
            <span className="muted small">Понадобится:</span>
            {data.requires.map((r) => (
              <span key={r} className="lab-chip">
                {r}
              </span>
            ))}
          </p>
        )}
        <p className="muted small">
          Команды выполняются в твоём терминале, не в браузере. Проверка — по выводу, который ты вставишь.
        </p>
        {hasReplay && (
          <details className="lab-replay">
            <summary>Нет терминала под рукой? Посмотри запись прогона</summary>
            <TerminalReplay lab={data} />
          </details>
        )}
      </div>
      <ol className="lab-steps">
        {data.steps.map((step, i) => (
          <Step key={i} step={step} index={i} passed={isSolved || passed.includes(i)} onPass={() => pass(i)} />
        ))}
      </ol>
      {data.cleanup && (
        <details className="lab-cleanup">
          <summary>Уборка после лабы</summary>
          <Commands code={data.cleanup} />
        </details>
      )}
      {checked.length > 0 && (
        <div className={`notice ${isSolved ? 'notice-ok' : ''}`} aria-live="polite">
          {isSolved ? 'Лаба пройдена.' : `Проверок пройдено: ${done} из ${checked.length}`}
        </div>
      )}
    </section>
  );
}

function Step({ step, index, passed, onPass }: { step: LabStep; index: number; passed: boolean; onPass: () => void }) {
  return (
    <li className={`lab-step ${passed ? 'is-passed' : ''}`}>
      <div className="lab-step-head">
        <span className="lab-step-num" aria-hidden>
          {passed ? '✓' : index + 1}
        </span>
        <span className="lab-step-title">{step.title}</span>
      </div>
      <div className="lab-step-body">
        <p>
          <Inline text={step.text} />
        </p>
        {step.file && (
          <div className="lab-file">
            <div className="lab-file-head">
              <code>{step.file.path}</code>
              <CopyButton text={step.file.code.trim() + '\n'} />
            </div>
            <pre className="lab-pre">{step.file.code.trim()}</pre>
          </div>
        )}
        {step.commands && <Commands code={step.commands} />}
        {step.expected && (
          <details className="lab-expected">
            <summary>Ожидаемый результат</summary>
            <pre className="lab-pre">{step.expected.trim()}</pre>
          </details>
        )}
        {step.check?.type === 'output' && <OutputCheck check={step.check} passed={passed} onPass={onPass} />}
        {step.check?.type === 'question' && <QuestionCheck check={step.check} passed={passed} onPass={onPass} />}
        {step.hints && step.hints.length > 0 && (
          <details className="lab-hints">
            <summary>Не получается?</summary>
            <ul>
              {step.hints.map((h, i) => (
                <li key={i}>
                  <Inline text={h} />
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </li>
  );
}

/** Команды терминала: `$` перед командой, комментарии приглушены, копируются только сами команды. */
function Commands({ code }: { code: string }) {
  const lines = code.trim().split('\n');
  const commands = lines.filter((l) => l.trim() && !l.trim().startsWith('#')).join('\n');
  return (
    <div className="lab-cmd">
      <pre className="lab-pre" aria-label="Команды терминала">
        {lines.map((line, i) => (
          <div key={i} className={line.trim().startsWith('#') ? 'lab-cmd-comment' : 'lab-cmd-line'}>
            {line}
          </div>
        ))}
      </pre>
      <CopyButton text={commands} />
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* буфер обмена недоступен — текст можно выделить вручную */
    }
  };
  return (
    <button type="button" className="btn lab-copy" onClick={copy}>
      {copied ? 'Скопировано' : 'Копировать'}
    </button>
  );
}

type Output = Extract<LabCheck, { type: 'output' }>;
type Question = Extract<LabCheck, { type: 'question' }>;

function OutputCheck({ check, passed, onPass }: { check: Output; passed: boolean; onPass: () => void }) {
  const [text, setText] = useState('');
  const [problems, setProblems] = useState<string[] | null>(null);
  const id = useId();

  const run = () => {
    const found = checkLabOutput(check, text);
    setProblems(found);
    if (found.length === 0) onPass();
  };

  return (
    <div className="lab-check">
      <label className="lab-check-label" htmlFor={id}>
        <Inline text={check.prompt} />
      </label>
      <textarea
        id={id}
        className="predict-input lab-input"
        rows={4}
        value={text}
        spellCheck={false}
        placeholder="Вставь сюда вывод из терминала"
        onChange={(e) => {
          setText(e.target.value);
          setProblems(null);
        }}
      />
      <div className="toolbar">
        <button className="btn btn-primary" onClick={run} disabled={!text.trim()}>
          Проверить вывод
        </button>
      </div>
      {problems && problems.length > 0 && (
        <div className="notice notice-fail" aria-live="polite">
          <ul className="lab-problems">
            {problems.map((p, i) => (
              <li key={i}>
                <Inline text={p} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {passed && (
        <details className="lab-expected" open={problems?.length === 0}>
          <summary>{problems?.length === 0 ? 'Верно! Так выглядит эталонный вывод' : 'Шаг пройден — эталонный вывод'}</summary>
          <pre className="lab-pre">{check.sample.trim()}</pre>
        </details>
      )}
    </div>
  );
}

function QuestionCheck({ check, passed, onPass }: { check: Question; passed: boolean; onPass: () => void }) {
  const [chosen, setChosen] = useState<number | null>(null);
  const choose = (i: number) => {
    if (chosen !== null && check.options[chosen].correct) return;
    setChosen(i);
    if (check.options[i].correct) onPass();
  };

  return (
    <div className="lab-check">
      <div className="lab-check-label">
        <Inline text={check.question} />
      </div>
      <ul className="quiz-options" role="radiogroup">
        {check.options.map((opt, i) => {
          const state = chosen === i ? (opt.correct ? 'right' : 'wrong') : passed && opt.correct ? 'right' : '';
          return (
            <li key={i}>
              <button className={`quiz-option ${state}`} onClick={() => choose(i)} role="radio" aria-checked={chosen === i}>
                <span className="quiz-mark" aria-hidden>
                  {state === 'right' ? '✓' : state === 'wrong' ? '✕' : '○'}
                </span>
                <span>
                  <Inline text={opt.text} />
                  {chosen === i && opt.explain && (
                    <span className="quiz-explain">
                      <Inline text={opt.explain} />
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
