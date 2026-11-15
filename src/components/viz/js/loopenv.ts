/**
 * Модель цикла `for (… i …) { setTimeout(() => console.log(i)) }`: какие окружения создаёт движок
 * и на какое из них смотрит каждый колбэк. `let` — по алгоритму ForBodyEvaluation / CreatePerIterationEnvironment
 * (копия значения в новое окружение перед каждой итерацией, инкремент — уже в новом).
 */

export type LoopMode = 'var' | 'let' | 'outer';

export interface Env {
  id: string; // E0, E1, …
  i: number;
}

export interface LoopStep {
  note: string;
  /** Все созданные к этому шагу окружения. */
  envs: Env[];
  /** Окружение, в котором сейчас идёт выполнение (id) или null. */
  current: string | null;
  /** На какое окружение смотрит k-й колбэк (id). */
  callbacks: string[];
  out: string[];
  tone?: 'ok' | 'fail';
}

export function loopCode(mode: LoopMode, n: number): string {
  if (mode === 'outer') return `let i;\nfor (i = 0; i < ${n}; i++) {\n  setTimeout(() => console.log(i));\n}`;
  return `for (${mode === 'var' ? 'var' : 'let'} i = 0; i < ${n}; i++) {\n  setTimeout(() => console.log(i));\n}`;
}

export function loopSteps(mode: LoopMode, n: number): LoopStep[] {
  const steps: LoopStep[] = [];
  const envs: Env[] = [];
  const callbacks: string[] = [];
  const snap = (): Env[] => envs.map((e) => ({ ...e }));
  const push = (note: string, current: string | null, out: string[] = [], tone?: 'ok' | 'fail') =>
    steps.push({ note, envs: snap(), current, callbacks: [...callbacks], out, tone });

  const single = mode !== 'let';
  const where = mode === 'var' ? 'в окружении функции (или глобальном)' : 'в окружении, где объявлена `let i` перед циклом';

  if (single) {
    envs.push({ id: 'E', i: 0 });
    push(`Переменная \`i\` одна, она живёт ${where}. Сначала \`i = 0\`.`, 'E');
    for (let k = 0; k < n; k++) {
      callbacks.push('E');
      push(
        `Итерация ${k}: \`i = ${k}\`. Стрелка \`() => console.log(i)\` создана и отдана таймеру. Она замкнула окружение \`E\` — саму переменную \`i\`, а не число ${k}. Колбэк пока не выполняется.`,
        'E',
      );
      envs[0].i = k + 1;
      push(`\`i++\` меняет ту же переменную: теперь \`i = ${k + 1}\`. Все созданные колбэки смотрят на неё.`, 'E');
    }
    push(`Проверка \`${n} < ${n}\` ложна, цикл закончился. \`i\` осталась равна ${n}.`, null);
    push(
      `Синхронный код кончился — event loop запускает колбэки. Каждый читает одну и ту же \`i\`, равную ${n}.`,
      null,
      Array.from({ length: n }, () => String(n)),
      'fail',
    );
    return steps;
  }

  envs.push({ id: 'E0', i: 0 });
  push('Перед первой итерацией создаётся окружение E0, в него копируется `i = 0` из начальных значений заголовка. Тело цикла работает в E0.', 'E0');
  for (let k = 0; k < n; k++) {
    callbacks.push(`E${k}`);
    push(`Итерация ${k}, тело в E${k} (\`i = ${k}\`). Стрелка создана и замкнула именно E${k}. Таймер пока ждёт.`, `E${k}`);
    envs.push({ id: `E${k + 1}`, i: k });
    push(`Конец итерации: создаётся E${k + 1} — копия E${k} (\`i = ${k}\`). E${k} больше никто не изменит.`, `E${k + 1}`);
    envs[k + 1].i = k + 1;
    push(`\`i++\` выполняется уже в E${k + 1}: там \`i = ${k + 1}\`. У колбэка ${k} в E${k} по-прежнему ${k}.`, `E${k + 1}`);
  }
  push(`Проверка \`${n} < ${n}\` ложна, цикл закончился. Последнее окружение E${n} (\`i = ${n}\`) никому не нужно.`, null);
  push(
    'Колбэки запущены: каждый читает i из своего окружения.',
    null,
    Array.from({ length: n }, (_, k) => String(k)),
    'ok',
  );
  return steps;
}

/** Что напечатают колбэки по модели (для сверки с настоящим запуском). */
export function loopOutput(mode: LoopMode, n: number): string[] {
  const s = loopSteps(mode, n);
  return s[s.length - 1].out;
}
