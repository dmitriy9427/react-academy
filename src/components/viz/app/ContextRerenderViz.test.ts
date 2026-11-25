// @vitest-environment happy-dom
// Счётчики ContextRerenderViz сверяются с таблицей «Живой пример» урока 10/11 (StrictMode — как на сайте в dev).
import { StrictMode, createElement } from 'react';
import { it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act, within } from '@testing-library/react';
import { ContextRerenderViz } from './ContextRerenderViz';

afterEach(cleanup);

const svg = () => screen.getByRole('img');
/** Счётчик узла схемы по его заголовку. */
function count(title: string) {
  const name = within(svg()).getAllByText(title)[0];
  const g = name.closest('g')!;
  const m = g.textContent!.match(/рендеров: (\d+)/);
  return Number(m![1]);
}
const tick = () => act(() => new Promise((r) => setTimeout(r, 10)));

async function scenario(mode: 'Один контекст' | 'Три контекста') {
  render(createElement(StrictMode, null, createElement(ContextRerenderViz)));
  await screen.findAllByText('В корзину', {}, { timeout: 2000 });
  fireEvent.click(screen.getByText(mode));
  await tick();
  const rows = screen.getAllByText('В корзину');
  const titles = ['Витрина', 'Значок', 'Промокод'];
  const snap = () => Object.fromEntries(titles.map((t) => [t, count(t)]));
  const rowTitle = rows[0].previousElementSibling!.textContent!.split(' · ')[0];
  const rowSnap = () => count(rowTitle);
  const start = { ...snap(), row: rowSnap() };
  fireEvent.click(rows[0]);
  await tick();
  const afterAdd = { ...snap(), row: rowSnap() };
  fireEvent.click(screen.getByText('ввести промокод SAVE10'));
  await tick();
  const afterPromo = { ...snap(), row: rowSnap() };
  return { start, afterAdd, afterPromo, log: document.querySelector('.cm-log')!.textContent };
}

it('три контекста: строки спят, значок 1→2, промокод 2→3', async () => {
  const r = await scenario('Три контекста');
  expect(r.start).toEqual({ Витрина: 1, Значок: 1, Промокод: 1, row: 1 });
  expect(r.afterAdd).toEqual({ Витрина: 1, Значок: 2, Промокод: 2, row: 1 });
  expect(r.afterPromo).toEqual({ Витрина: 1, Значок: 2, Промокод: 3, row: 1 });
  expect(r.log).toContain('новое значение — PromoContext');
});

it('один контекст: все потребители просыпаются от каждого действия', async () => {
  const r = await scenario('Один контекст');
  expect(r.start).toEqual({ Витрина: 1, Значок: 1, Промокод: 1, row: 1 });
  expect(r.afterAdd).toEqual({ Витрина: 1, Значок: 2, Промокод: 2, row: 2 });
  expect(r.afterPromo).toEqual({ Витрина: 1, Значок: 3, Промокод: 3, row: 3 });
  expect(r.log).toContain('новое значение — CartContext');
});
