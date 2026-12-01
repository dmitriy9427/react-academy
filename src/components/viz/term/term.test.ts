import { describe, expect, it } from 'vitest';
import type { LabDef } from '../../../data/types';
import { viteLab } from '../../../../content/22-bundlers/03-vite.ex';
import { framesFromLab, markLines, prompts, revealAt, splitCommands, typedCommands, MAX_OUT_MS, MAX_TYPE_MS, ENTER_MS } from './term';

describe('splitCommands', () => {
  it('убирает комментарии и пустые строки, как кнопка «Скопировать» лабы', () => {
    expect(splitCommands('\n# сначала\nnpm install\n\n  # ещё\nnpm run dev\n')).toEqual(['npm install', 'npm run dev']);
    expect(splitCommands(undefined)).toEqual([]);
  });

  it('тело heredoc остаётся целиком: пустые строки и # — это содержимое файла', () => {
    const cmds = splitCommands("cat > Dockerfile <<'EOF'\n# syntax=docker/dockerfile:1\n\nFROM alpine\nEOF\n# комментарий\ndocker build .");
    expect(cmds).toEqual(["cat > Dockerfile <<'EOF'", '# syntax=docker/dockerfile:1', '', 'FROM alpine', 'EOF', 'docker build .']);
    expect(prompts(cmds)).toEqual(['$', '>', '>', '>', '>', '$']);
  });

  it('строка с \\ в конце продолжается на следующей', () => {
    expect(prompts(['docker run \\', '  -p 80:80 \\', '  nginx', 'ls'])).toEqual(['$', '>', '>', '$']);
  });
});

describe('markLines', () => {
  it('подсвечивает строки, на которых срабатывает правило проверки', () => {
    const lines = markLines('\n  VITE v7.1.0  ready in 312 ms\n\n  ➜  Local:   http://localhost:5173/\n', [{ re: 'Local:\\s+http', fail: '' }]);
    expect(lines.map((l) => l.mark)).toEqual([false, false, true]);
    expect(lines[0].text).toBe('  VITE v7.1.0  ready in 312 ms');
  });

  it('многострочное правило подсвечивает все накрытые строки (как `im` в проверке лабы)', () => {
    expect(markLines('\n1\n1\n', [{ re: '^1\\s+1$', fail: '' }]).map((l) => l.mark)).toEqual([true, true]);
    const build = 'Scope\nBUILD utils\nDone\nBUILD ui\nBUILD web\ntail';
    expect(markLines(build, [{ re: 'BUILD utils[\\s\\S]*BUILD web', fail: '' }]).map((l) => l.mark)).toEqual([false, true, true, true, true, false]);
  });
});

describe('framesFromLab на лабе 22/03', () => {
  const frames = framesFromLab(viteLab);

  it('три шага с командами, вопрос пропущен', () => {
    expect(frames.map((f) => f.step)).toEqual([1, 2, 3]);
    expect(frames[0].commands).toEqual(['npm create vite@latest vite-lab -- --template react', 'cd vite-lab', 'npm install', 'npm run dev']);
  });

  it('вывод — из эталона, подсвечены строки, которые проверяет лаба', () => {
    const build = frames[2];
    expect(build.out.filter((l) => l.mark).map((l) => l.text)).toEqual([
      'dist/assets/index-DiwrgTda.js   188.31 kB │ gzip: 59.20 kB',
      '✓ built in 612ms',
    ]);
  });

  it('only — часть шагов', () => {
    expect(framesFromLab(viteLab, [3]).map((f) => f.step)).toEqual([3]);
  });
});

describe('revealAt', () => {
  const frame = { step: 1, title: '', commands: ['ab', 'cde'], out: markLines('1\n2\n3') };

  it('сначала печатается команда, потом пауза «Enter», потом строки вывода', () => {
    expect(revealAt(frame, 0)).toEqual({ chars: 0, lines: 0, done: false });
    expect(revealAt(frame, 18 * 5)).toMatchObject({ chars: 5, lines: 0 });
    expect(revealAt(frame, 18 * 5 + ENTER_MS)).toMatchObject({ lines: 1 });
    expect(revealAt(frame, 18 * 5 + ENTER_MS + 45 * 2)).toEqual({ chars: 5, lines: 3, done: true });
    expect(revealAt(frame, Infinity).done).toBe(true);
  });

  it('длинная команда и длинный вывод укладываются в потолок времени', () => {
    const long = { step: 1, title: '', commands: ['x'.repeat(500)], out: markLines(Array(200).fill('l').join('\n')) };
    expect(revealAt(long, MAX_TYPE_MS).chars).toBe(500);
    expect(revealAt(long, MAX_TYPE_MS + ENTER_MS + MAX_OUT_MS).done).toBe(true);
  });

  it('typedCommands раскладывает набранные символы по командам', () => {
    expect(typedCommands(frame, 3)).toEqual(['ab', 'c']);
    expect(typedCommands(frame, 1)).toEqual(['a', '']);
  });
});

describe('все лабы', () => {
  const labs = Object.entries(import.meta.glob('../../../../content/*/*.ex.ts', { eager: true }) as Record<string, Record<string, unknown>>).flatMap(([file, mod]) =>
    Object.values(mod)
      .filter((v): v is LabDef => typeof v === 'object' && v !== null && (v as LabDef).type === 'lab')
      .map((lab) => [file.replace(/^.*content\//, ''), lab] as const),
  );

  it('лабы найдены', () => expect(labs.length).toBeGreaterThan(30));

  it.each(labs)('%s: у каждого эталона есть подсвеченная строка', (_, lab) => {
    for (const frame of framesFromLab(lab)) if (frame.out.length) expect(frame.out.some((l) => l.mark), `${lab.id} шаг ${frame.step}`).toBe(true);
  });
});
