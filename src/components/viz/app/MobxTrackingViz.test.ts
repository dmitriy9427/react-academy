// @vitest-environment happy-dom
// Числа MobxTrackingViz сверяются с CodeSteps «Зависимости перестраиваются» урока 10/12 (StrictMode — как в dev).
import { StrictMode, createElement } from 'react';
import { it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act, within } from '@testing-library/react';
import { MobxTrackingViz } from './MobxTrackingViz';

afterEach(cleanup);

const tick = () => act(() => new Promise((r) => setTimeout(r, 10)));
function node(title: string) {
  return within(screen.getByRole('img')).getByText(title).closest('g')!.textContent!;
}
const runs = (title: string) => Number(node(title).match(/(?:запусков|рендеров): (\d+)/)![1]);
const reads = (title: string) => node(title).match(/читает: ([^→]*?)(?: →|(?:запусков|рендеров))/)![1].trim();

it('autorun: 1, 1, 2, 3, 3, 4 и перестройка зависимостей; observer и обычный компонент', async () => {
  render(createElement(StrictMode, null, createElement(MobxTrackingViz)));
  await tick();
  const A = 'autorun(() => flag ? x : y)';
  const seq: [string, number, string][] = [];
  const press = async (label: string) => {
    fireEvent.click(screen.getByText(label));
    await tick();
    seq.push([label, runs(A), reads(A)]);
  };
  expect([runs(A), reads(A)]).toEqual([1, 'flag, x']);
  expect(reads('<ShowX> observer')).toBe('x');
  expect(reads('<ShowNote> observer')).toBe('note');
  expect(reads('<Plain> обычный')).toContain('MobX о нём не знает');

  await press('y++');
  await press('x++');
  await press('flag переключить');
  await press('x++');
  await press('y++');
  expect(seq).toEqual([
    ['y++', 1, 'flag, x'],
    ['x++', 2, 'flag, x'],
    ['flag переключить', 3, 'flag, y'],
    ['x++', 3, 'flag, y'],
    ['y++', 4, 'flag, y'],
  ]);
  // ShowX перерисован на два x++ (1 + 2), ShowNote не трогали, Plain застыл на x = 1
  expect(runs('<ShowX> observer')).toBe(3);
  expect(runs('<ShowNote> observer')).toBe(1);
  expect(runs('<Plain> обычный')).toBe(1);
  const live = document.querySelector('.mtv-live')!.textContent;
  expect(live).toContain('ShowX x = 3');
  expect(live).toContain('Plain x = 1');

  fireEvent.click(screen.getByText('note++'));
  await tick();
  expect(runs('<ShowNote> observer')).toBe(2);
  expect(runs(A)).toBe(4);
  expect(document.querySelector('.cm-log')!.textContent).toContain('autorun перестал читать x');
});
