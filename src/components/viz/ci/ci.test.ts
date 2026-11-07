import { describe, expect, it } from 'vitest';
import { CANARY_SCENARIOS, CI_PIPELINES, runCanary, simulateRun } from './ci';

const statuses = (run: ReturnType<typeof simulateRun>) => Object.fromEntries(run.jobs.map((j) => [j.name, j.status]));

describe('simulateRun', () => {
  it('числа из таблицы 27/02: старты, концы, 20 минут', () => {
    const run = simulateRun(CI_PIPELINES.full, null, 0);
    expect(run.total).toBe(20);
    expect(run.jobs.map((j) => [j.name, j.start, j.end])).toEqual([
      ['lint', 0, 2], ['typecheck', 0, 3], ['test', 0, 6], ['build', 6, 10], ['e2e', 10, 18], ['deploy', 18, 20],
    ]);
  });

  it('волны из таблицы 27/01', () => {
    expect(simulateRun(CI_PIPELINES.simple, null, 0).jobs.map((j) => j.wave)).toEqual([0, 0, 1, 2]);
  });

  it('критический путь проходит через самый долгий job волны', () => {
    const run = simulateRun(CI_PIPELINES.full, null, 0);
    expect(run.jobs.filter((j) => j.critical).map((j) => j.name)).toEqual(['test', 'build', 'e2e', 'deploy']);
  });

  it('статусы меняются со временем', () => {
    expect(statuses(simulateRun(CI_PIPELINES.simple, null, 0))).toEqual({ lint: 'running', test: 'running', build: 'queued', deploy: 'queued' });
    expect(statuses(simulateRun(CI_PIPELINES.simple, null, 3))).toEqual({ lint: 'success', test: 'running', build: 'queued', deploy: 'queued' });
    const end = simulateRun(CI_PIPELINES.simple, null, 12);
    expect(statuses(end)).toEqual({ lint: 'success', test: 'success', build: 'success', deploy: 'success' });
    expect([end.done, end.result]).toEqual([true, 'success']);
  });

  it('упавший job пропускает всех потомков, а соседний доходит до конца', () => {
    const middle = simulateRun(CI_PIPELINES.full, 'lint', 3);
    expect(statuses(middle)).toEqual({ lint: 'failed', typecheck: 'success', test: 'running', build: 'skipped', e2e: 'skipped', deploy: 'skipped' });
    expect(middle.done).toBe(false);
    const end = simulateRun(CI_PIPELINES.full, 'lint', 6);
    expect([end.total, end.done, end.result]).toEqual([6, true, 'failure']);
    expect(statuses(end).test).toBe('success');
  });

  it('потомки ждут, пока зависимость не упала', () => {
    expect(statuses(simulateRun(CI_PIPELINES.simple, 'test', 5)).build).toBe('queued');
    expect(statuses(simulateRun(CI_PIPELINES.simple, 'test', 6)).build).toBe('skipped');
  });

  it('падение в середине цепочки: предки успешны', () => {
    const end = simulateRun(CI_PIPELINES.full, 'e2e', 18);
    expect(statuses(end)).toEqual({ lint: 'success', typecheck: 'success', test: 'success', build: 'success', e2e: 'failed', deploy: 'skipped' });
    expect([end.total, end.result]).toEqual([18, 'failure']);
  });

  it('последний job падает в самом конце', () => {
    const end = simulateRun(CI_PIPELINES.simple, 'deploy', 12);
    expect([statuses(end).deploy, end.result, end.total]).toEqual(['failed', 'failure', 12]);
  });
});

describe('runCanary: пример из 27/05', () => {
  it('замер с ошибкой на 50 %: откат', () => {
    const run = runCanary(CANARY_SCENARIOS.bug);
    expect(run.rows.map((r) => `${r.verdict}@${r.percent}`)).toEqual(['wait@5', 'pass@5', 'pass@25', 'fail@50']);
    expect([run.status, run.percent]).toEqual(['rolledBack', 0]);
    expect(run.rows[3].rate).toBeCloseTo(0.03, 9);
  });

  it('здоровая версия доходит до 100 %', () => {
    const run = runCanary(CANARY_SCENARIOS.healthy);
    expect(run.rows.map((r) => `${r.verdict}@${r.percent}`)).toEqual(['wait@5', 'pass@5', 'pass@25', 'pass@50', 'pass@100']);
    expect([run.status, run.percent]).toEqual(['done', 100]);
  });

  it('промежуточные состояния', () => {
    expect(runCanary([])).toEqual({ rows: [], percent: 5, status: 'running' });
    expect(runCanary(CANARY_SCENARIOS.bug.slice(0, 1)).percent).toBe(5);
    expect(runCanary(CANARY_SCENARIOS.bug.slice(0, 2)).percent).toBe(25);
    expect(runCanary(CANARY_SCENARIOS.bug.slice(0, 3)).percent).toBe(50);
  });
});
