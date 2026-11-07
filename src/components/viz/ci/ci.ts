// Модели визуализаций CI: проигрывание пайплайна по времени и ступени canary. Числа — из уроков 27/01, 27/02 и 27/05.

export interface CiJob {
  name: string;
  minutes: number;
  needs: string[];
}

export type JobStatus = 'queued' | 'running' | 'success' | 'failed' | 'skipped';

export interface JobState extends CiJob {
  wave: number;
  start: number;
  end: number;
  status: JobStatus;
  critical: boolean;
}

export const CI_PIPELINES: Record<'simple' | 'full', CiJob[]> = {
  simple: [
    { name: 'lint', minutes: 2, needs: [] },
    { name: 'test', minutes: 6, needs: [] },
    { name: 'build', minutes: 4, needs: ['lint', 'test'] },
    { name: 'deploy', minutes: 2, needs: ['build'] },
  ],
  full: [
    { name: 'lint', minutes: 2, needs: [] },
    { name: 'typecheck', minutes: 3, needs: [] },
    { name: 'test', minutes: 6, needs: [] },
    { name: 'build', minutes: 4, needs: ['lint', 'typecheck', 'test'] },
    { name: 'e2e', minutes: 8, needs: ['build'] },
    { name: 'deploy', minutes: 2, needs: ['e2e'] },
  ],
};

/**
 * Состояние запуска в минуту `time`, если job `failing` упадёт в конце своей работы.
 * Упавший job пропускает всех потомков по цепочке needs, а остальные jobs доходят до конца.
 */
export function simulateRun(jobs: CiJob[], failing: string | null, time: number): { jobs: JobState[]; total: number; done: boolean; result: 'running' | 'success' | 'failure' } {
  const byName = new Map<string, { wave: number; start: number; end: number; willSkip: boolean; skipAt: number }>();
  for (const job of jobs) {
    const deps = job.needs.map((n) => byName.get(n)!);
    const failedDeps = deps.filter((d) => d.willSkip || jobs.find((j) => byName.get(j.name) === d)?.name === failing);
    const start = Math.max(0, ...deps.map((d) => d.end));
    const willSkip = failedDeps.length > 0;
    byName.set(job.name, {
      wave: deps.length ? Math.max(...deps.map((d) => d.wave)) + 1 : 0,
      start,
      end: willSkip ? start : start + job.minutes,
      willSkip,
      skipAt: willSkip ? Math.min(...failedDeps.map((d) => d.skipAt)) : 0,
    });
    if (job.name === failing) byName.get(job.name)!.skipAt = start + job.minutes;
  }
  const total = Math.max(0, ...[...byName.values()].filter((j) => !j.willSkip).map((j) => j.end));

  // Критический путь: идём от самого позднего job назад через зависимость, которая кончила последней
  const critical = new Set<string>();
  const walk = (name: string) => {
    critical.add(name);
    const job = jobs.find((j) => j.name === name)!;
    const start = byName.get(name)!.start;
    const dep = job.needs.find((n) => byName.get(n)!.end === start);
    if (dep) walk(dep);
  };
  const last = jobs.filter((j) => !byName.get(j.name)!.willSkip && byName.get(j.name)!.end === total).at(-1);
  if (last) walk(last.name);

  const states = jobs.map((job): JobState => {
    const s = byName.get(job.name)!;
    let status: JobStatus;
    if (s.willSkip) status = time >= s.skipAt ? 'skipped' : 'queued';
    else if (time < s.start) status = 'queued';
    else if (time < s.end) status = 'running';
    else status = job.name === failing ? 'failed' : 'success';
    return { ...job, wave: s.wave, start: s.start, end: s.end, status, critical: critical.has(job.name) };
  });
  const done = time >= total;
  const result = !done ? 'running' : failing && jobs.some((j) => j.name === failing) ? 'failure' : 'success';
  return { jobs: states, total, done, result };
}

export interface CanarySample {
  requests: number;
  errors: number;
  latency: number;
}

export type CanaryVerdict = 'wait' | 'pass' | 'fail';

export interface CanaryRow extends CanarySample {
  percent: number;
  rate: number;
  verdict: CanaryVerdict;
}

export const CANARY = { stages: [5, 25, 50, 100], maxErrorRate: 0.02, maxLatency: 300, minRequests: 100 };

export const CANARY_SCENARIOS: Record<'bug' | 'healthy', CanarySample[]> = {
  bug: [
    { requests: 40, errors: 3, latency: 120 },
    { requests: 1000, errors: 8, latency: 180 },
    { requests: 4000, errors: 60, latency: 200 },
    { requests: 9000, errors: 270, latency: 210 },
  ],
  healthy: [
    { requests: 40, errors: 3, latency: 120 },
    { requests: 1000, errors: 8, latency: 180 },
    { requests: 4000, errors: 60, latency: 200 },
    { requests: 9000, errors: 90, latency: 210 },
    { requests: 15000, errors: 120, latency: 190 },
  ],
};

/** Пройти первые замеры по правилу из 27/05: мало данных — ждём, порог превышен — откат, иначе следующая ступень. */
export function runCanary(samples: CanarySample[]): { rows: CanaryRow[]; percent: number; status: 'running' | 'done' | 'rolledBack' } {
  const rows: CanaryRow[] = [];
  let stage = 0;
  let status: 'running' | 'done' | 'rolledBack' = 'running';
  for (const sample of samples) {
    if (status !== 'running') break;
    const percent = CANARY.stages[stage];
    const rate = sample.errors / sample.requests;
    let verdict: CanaryVerdict = 'pass';
    if (sample.requests < CANARY.minRequests) verdict = 'wait';
    else if (rate > CANARY.maxErrorRate || sample.latency > CANARY.maxLatency) verdict = 'fail';
    rows.push({ ...sample, percent, rate, verdict });
    if (verdict === 'fail') status = 'rolledBack';
    if (verdict === 'pass') {
      if (stage === CANARY.stages.length - 1) status = 'done';
      else stage += 1;
    }
  }
  const percent = status === 'rolledBack' ? 0 : status === 'done' ? 100 : CANARY.stages[stage];
  return { rows, percent, status };
}
