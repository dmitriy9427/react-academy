// @vitest-environment happy-dom
// Числа StateMapViz — из урока 10/14: Nova S1 (id 1) 32 989 ₽, ☆ → ★; цена на сервере → 1 000 ₽; адрес
// `/?category=laptops`; поиск пишет в адрес через 400 мс с `replace`. Записи журнала — из событий queryCache,
// подписки Zustand и истории.
import { StrictMode, createElement } from 'react';
import { it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { StateMapViz } from './StateMapViz';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const norm = (s: string | null) => (s ?? '').replace(/\s/g, ' ');
const log = () => [...document.querySelectorAll('.smap-log > div')].map((d) => norm(d.textContent));
const hits = () => [...document.querySelectorAll('.smap-spot.hit')].map((d) => (d as HTMLElement).dataset.spot).sort();
const spot = (name: string) => norm(document.querySelector(`[data-spot="${name}"]`)!.textContent);
const addr = () => document.querySelector('.smap-addr code')!.textContent;
const mount = async () => {
  render(createElement(StrictMode, null, createElement(StateMapViz)));
  await wait(1000);
};

it('★ в списке: мутация на сервере, инвалидация по префиксу обновляет список и цены корзины; адрес и Zustand не тронуты', async () => {
  await mount();
  expect(spot('list')).toContain('Nova S1');
  expect(spot('list')).toContain('32 989 ₽☆');
  fireEvent.click(screen.getByRole('button', { name: '★ Nova S1' }));
  await wait(2000);
  expect(spot('list')).toContain('32 989 ₽★');
  const l = log();
  expect(l[0]).toBe('Действие: нажать ★ у Nova S1');
  expect(l[1]).toBe('#1 сервер: POST /products/1/favorite — мутация, стор не участвует');
  expect(l).toContain('#2 сервер: 200 OK: Nova S1 ★ → invalidateQueries(["products"])');
  expect(l.some((s) => s.includes('["products","list",{"category":"","q":"","sort":"popular","page":1}] помечен устаревшим'))).toBe(true);
  expect(l.some((s) => s.includes('["products","all"] — данные пришли'))).toBe(true);
  expect(l.at(-1)).toBe('Не изменилось: адрес, Zustand, useState, форма');
  expect(hits()).toEqual(['list', 'prices']);
});

it('смена категории: новый адрес → новый ключ → запрос; при «назад» ключ берётся из кэша без запроса', async () => {
  await mount();
  fireEvent.change(screen.getByLabelText('Категория'), { target: { value: 'laptops' } });
  await wait(1000);
  expect(addr()).toBe('/?category=laptops');
  const l = log();
  expect(l[1]).toBe('#1 адрес: push: / → /?category=laptops');
  expect(l[2]).toBe('#2 кэш запросов: новый ключ ["products","list",{"category":"laptops","q":"","sort":"popular","page":1}]');
  expect(l[3]).toContain('— запрос к серверу');
  expect(hits()).toEqual(['filters', 'list']);
  expect(spot('list')).toContain('Kvant Air 13');

  fireEvent.click(screen.getByRole('button', { name: 'Назад' }));
  await wait(100);
  expect(addr()).toBe('/');
  expect(log()[2]).toBe('#2 кэш запросов: ["products","list",{"category":"","q":"","sort":"popular","page":1}] уже в кэше и свежий — без запроса');
});

it('«+» меняет только Zustand; цена в корзине из кэша, итог пересчитывается после изменения цены на сервере', async () => {
  await mount();
  fireEvent.click(screen.getByRole('button', { name: 'В корзину Nova S1' }));
  fireEvent.click(screen.getByRole('button', { name: 'В корзину Nova S1' }));
  await wait(10);
  expect(log()[1]).toBe('#1 Zustand: lines: {"1":1} → {"1":2}');
  expect(hits()).toEqual(['cart']);
  expect(spot('cart')).toContain('Итого: 65 978 ₽');

  fireEvent.click(screen.getByText('Сервер: цена Nova S1 → 1 000 ₽'));
  await wait(2000);
  expect(spot('cart')).toContain('Итого: 2 000 ₽');
  expect(spot('cart')).toContain('lines: {"1":2}');
  expect(spot('list')).toContain('1 000 ₽');
});

it('копия товара в сторе: после ★ и смены цены карточка показывает старый снимок — расхождение', async () => {
  await mount();
  fireEvent.click(screen.getByLabelText(/положить копию товара в стор/));
  await wait(1000);
  fireEvent.click(screen.getByRole('button', { name: 'Открыть Nova S1' }));
  await wait(10);
  expect(log()[1]).toBe('#1 Zustand: selected: снимок «Nova S1», ☆, 32 989 ₽');
  fireEvent.click(screen.getByRole('button', { name: '★ Nova S1' }));
  await wait(2000);
  expect(spot('list')).toContain('★');
  expect(norm(screen.getByRole('alert').textContent)).toBe('Расхождение: в сторе ☆ 32 989 ₽, на сервере ★ 32 989 ₽');
  fireEvent.click(screen.getByText('Сервер: цена Nova S1 → 1 000 ₽'));
  await wait(2000);
  expect(norm(screen.getByRole('alert').textContent)).toBe('Расхождение: в сторе ☆ 32 989 ₽, на сервере ★ 1 000 ₽');
});

it('без копии: карточка читает кэш по selectedId и после ★ обновляется вместе со списком', async () => {
  await mount();
  fireEvent.click(screen.getByRole('button', { name: 'Открыть Nova S1' }));
  await wait(1000);
  expect(spot('selected')).toContain('selectedId: 1');
  expect(spot('card')).toContain('Nova S1 ☆');
  fireEvent.click(screen.getByRole('button', { name: '★ в карточке' }));
  await wait(2000);
  expect(spot('card')).toContain('Nova S1 ★');
  expect(spot('list')).toContain('32 989 ₽★');
  expect(hits()).toEqual(['card', 'list', 'prices']);
  expect(screen.queryByRole('alert')).toBeNull();
});

it('поиск: пока печатаешь, меняется только useState; через 400 мс — replace в адрес и новый запрос', async () => {
  await mount();
  fireEvent.change(screen.getByLabelText('Поиск'), { target: { value: 'nova' } });
  await wait(100);
  expect(addr()).toBe('/');
  expect(hits()).toEqual(['search']);
  expect(spot('search')).toContain('ещё не в адресе');
  await wait(400);
  expect(addr()).toBe('/?q=nova');
  expect(log()).toContain('#2 адрес: replace: / → /?q=nova');
  expect(hits()).toEqual(['filters', 'list', 'search']);
});
