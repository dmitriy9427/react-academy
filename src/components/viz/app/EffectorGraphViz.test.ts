// @vitest-environment happy-dom
// Числа EffectorGraphViz сверяются со статусом 10/13 в modules/10-state.md: «nova» — 6 товаров, «no» — 8; гонка
// «no» → «nova» с медленным первым ответом. Порядок шагов — тот, что сообщает effector/inspect.
import { StrictMode, createElement } from 'react';
import { it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { EffectorGraphViz } from './EffectorGraphViz';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const log = () => [...document.querySelectorAll('.cm-log > div')].map((d) => d.textContent);
const screenText = () => document.querySelector('.mtv-live')!.textContent!;
const reqs = () => [...document.querySelectorAll('.egv-req')].map((li) => li.textContent);
const mount = () => render(createElement(StrictMode, null, createElement(EffectorGraphViz)));

it('волна queryChanged идёт в настоящем порядке: хранилища, combine, sample, эффект; ответ — через filter в $result', async () => {
  mount();
  fireEvent.click(screen.getByRole('button', { name: 'queryChanged' }));
  await wait(5000);
  expect(log()).toEqual([
    'queryChanged ("nova") → $query "nova" → $page 1 (не изменилось) → $filters {q:"nova",page:1} → sample → searchFx вызов №1',
    'searchFx.done №1 «nova»: 6 шт. → sample filter → пропустил (ответ на текущие фильтры) → $result «nova» с.1: 6',
  ]);
  expect(screenText()).toContain('ответ на «nova», стр. 1 — найдено 6');
  expect(screenText()).toContain('Nova Зарядка 65 Вт');

  fireEvent.click(screen.getByText('pageChanged(2)'));
  await wait(5000);
  // pageChanged не трогает $query: волна начинается с $page
  expect(log()[2]).toBe('pageChanged (2) → $page 2 → $filters {q:"nova",page:2} → sample → searchFx вызов №2');
  expect(screenText()).toContain('стр. 2 — найдено 6');
});

it('ответы вперемешку: filter выбрасывает старый ответ на «no», в списке остаются 6 товаров Nova', async () => {
  mount();
  fireEvent.click(screen.getByLabelText(/ответы приходят вперемешку/));
  fireEvent.click(screen.getByText('«no», через 10 мс «nova»'));
  await wait(8000);
  expect(reqs()).toEqual([
    '№1 «no», стр. 1 — сервер отвечает 2,4 с — выброшен filter-ом',
    '№2 «nova», стр. 1 — сервер отвечает 0,6 с — принят',
  ]);
  const lines = log();
  expect(lines[2]).toContain('searchFx.done №2 «nova»: 6 шт.');
  expect(lines[3]).toBe('searchFx.done №1 «no»: 8 шт. → sample filter → выбросил (ответ на старые фильтры)');
  expect(screenText()).toContain('ответ на «nova», стр. 1 — найдено 6');
  expect(screenText()).not.toContain('Расхождение');
});

it('без filter старый ответ затирает новый: в поле «nova», в списке 8 товаров на «no»', async () => {
  mount();
  fireEvent.click(screen.getByLabelText(/ответы приходят вперемешку/));
  fireEvent.click(screen.getByLabelText(/filter: isLatest/));
  fireEvent.click(screen.getByText('«no», через 10 мс «nova»'));
  await wait(8000);
  expect(reqs()[0]).toContain('принят, хотя устарел');
  expect(screenText()).toContain('ответ на «no», стр. 1 — найдено 8');
  expect(screenText()).toContain('Расхождение: в поле «nova», а в списке ответ на «no»');
});
