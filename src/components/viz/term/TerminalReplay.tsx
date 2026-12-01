import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { LabDef } from '../../../data/types';
import { Inline } from '../../Inline';
import { framesFromLab, prompts, revealAt, typedCommands, typedLength, type TermFrame } from './term';

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Запись прогона лабы: шаг за шагом команда «набирается», потом приходит вывод из эталона лабы.
 * Строки, которые проверяет лаба, подсвечены. Это запись, а не живой терминал — так и подписано.
 */
export function TerminalReplay({ lab, steps, title }: { lab: LabDef; steps?: number[]; title?: string }) {
  const frames = framesFromLab(lab, steps);
  // Первый кадр виден сразу: без клика ученик всё равно видит, как выглядит терминал
  const [cur, setCur] = useState(0);
  const [elapsed, setElapsed] = useState(Infinity);
  const startAt = useRef(0);
  const body = useRef<HTMLDivElement>(null);
  const frame = frames[cur];
  const reveal = frame ? revealAt(frame, elapsed) : { chars: 0, lines: 0, done: true };

  useEffect(() => {
    if (reveal.done || !frame) return;
    let raf = 0;
    const loop = (now: number) => {
      if (!startAt.current) startAt.current = now;
      const ms = now - startAt.current;
      setElapsed(ms);
      if (!revealAt(frame, ms).done) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [cur, frame, reveal.done]);

  // Новые строки появляются внизу — держим окно прокрученным к ним, как настоящий терминал
  useLayoutEffect(() => {
    const el = body.current;
    if (el && cur > 0) el.scrollTop = el.scrollHeight;
  }, [cur, reveal.chars, reveal.lines]);

  if (!frames.length) return null;

  const go = (index: number, animate: boolean) => {
    setCur(index);
    startAt.current = 0;
    setElapsed(animate && !reducedMotion() ? 0 : Infinity);
  };
  const last = frames.length - 1;

  return (
    <figure className="viz term-replay">
      <figcaption className="viz-title">{title ?? `Запись прогона: ${lab.title}`}</figcaption>
      <div className="term-controls">
        <button className="btn" onClick={() => go(cur - 1, false)} disabled={cur === 0} aria-label="Предыдущий шаг">
          ◀
        </button>
        {cur < last ? (
          <button className="btn btn-primary" onClick={() => go(cur + 1, true)}>
            ▶ Следующий шаг
          </button>
        ) : (
          <button className="btn btn-primary" onClick={() => go(0, true)}>
            ↺ Сначала
          </button>
        )}
        <button className="btn" onClick={() => go(last, false)} disabled={cur === last && reveal.done}>
          Показать всё
        </button>
        <span className="term-progress" aria-live="polite">
          Шаг лабы {frame.step} · кадр {cur + 1} из {frames.length}
        </span>
      </div>
      <div className="term-window">
        <div className="term-bar" aria-hidden>
          <span className="term-dots">
            <i />
            <i />
            <i />
          </span>
          <span>терминал · запись, не живой</span>
        </div>
        <div className="term-body" ref={body} tabIndex={0} aria-label="Запись терминала">
          {frames.slice(0, cur + 1).map((f, i) => (
            <Frame key={f.step} frame={f} chars={i === cur ? reveal.chars : Infinity} lines={i === cur ? reveal.lines : Infinity} typing={i === cur && reveal.chars < typedLength(f)} />
          ))}
        </div>
      </div>
      <p className="viz-note">
        <span className="term-legend" aria-hidden>
          ▌
        </span>{' '}
        подсвечены строки, которые проверяет лаба. Запись, а не живой терминал: команды и вывод — из эталонов лабы, время,
        хеши и размеры у тебя будут другими.
        {lab.samplesFromDocs && ' Вывод написан по документации: эту лабу на машине автора не запускали, у тебя строки могут немного отличаться.'}
      </p>
    </figure>
  );
}

function Frame({ frame, chars, lines, typing }: { frame: TermFrame; chars: number; lines: number; typing: boolean }) {
  const typed = typedCommands(frame, chars);
  const marks = prompts(frame.commands);
  // Строка видна, когда все строки до неё набраны: новое приглашение появляется сразу после предыдущей команды
  const shown = typed.filter((_, i) => chars >= frame.commands.slice(0, i).reduce((sum, c) => sum + c.length, 0));
  const done = lines >= frame.out.length && !typing;
  return (
    <div className="term-frame">
      <div className="term-comment">
        # Шаг {frame.step}. {frame.title}
      </div>
      {frame.file && <div className="term-comment"># создан файл {frame.file}</div>}
      {shown.map((cmd, i) => (
        <div key={i} className="term-cmd">
          <span className="term-prompt">{marks[i]} </span>
          {cmd}
          {typing && i === shown.length - 1 && <span className="term-caret" />}
        </div>
      ))}
      {frame.out.slice(0, lines).map((l, i) => (
        <div key={i} className={`term-out ${l.mark ? 'term-mark' : ''}`}>
          {l.text || ' '}
        </div>
      ))}
      {done && frame.note && (
        <div className="term-comment term-note">
          # Результат: <Inline text={frame.note} />
        </div>
      )}
    </div>
  );
}
