import { describe, expect, it } from 'vitest';
import { buildSteps, type ScenarioId } from './effects';

// Ожидания — настоящий журнал React 19.3.1 (дерево Parent > A, B; см. effects.ts).
const short = (id: ScenarioId, layout: boolean) =>
  buildSteps(id, layout)
    .filter((s) => s.phase === 'layout' || s.phase === 'effect')
    .map((s) => `${s.phase === 'layout' ? 'L' : ''}${s.kind === 'setup' ? 'set' : 'cln'} ${s.node}`)
    .join(', ');

describe('порядок эффектов', () => {
  it('монтирование', () => {
    expect(short('mount', false)).toBe('set A, set B, set P');
    expect(short('mount', true)).toBe('Lset A, Lset B, Lset P, set A, set B, set P');
  });
  it('обновление', () => {
    expect(short('update', true)).toBe(
      'Lcln A, Lcln B, Lcln P, Lset A, Lset B, Lset P, cln A, cln B, cln P, set A, set B, set P',
    );
  });
  it('размонтирование — родитель первым', () => {
    expect(short('unmount', true)).toBe('Lcln P, Lcln A, Lcln B, cln P, cln A, cln B');
  });
  it('StrictMode', () => {
    expect(short('strict', false)).toBe('set A, set B, set P, cln P, cln A, cln B, set A, set B, set P');
    expect(short('strict', true)).toBe(
      'Lset A, Lset B, Lset P, set A, set B, set P, Lcln P, Lcln A, Lcln B, cln P, cln A, cln B, Lset A, Lset B, Lset P, set A, set B, set P',
    );
  });
  it('удаление одного ребёнка', () => {
    expect(short('hide', true)).toBe('Lcln A, cln A');
  });
  it('рендер сверху вниз, отрисовка до useEffect', () => {
    const s = buildSteps('mount', false);
    expect(s.filter((x) => x.kind === 'render').map((x) => x.node)).toEqual(['P', 'A', 'B']);
    expect(s.findIndex((x) => x.phase === 'paint')).toBeLessThan(s.findIndex((x) => x.phase === 'effect'));
  });
});
