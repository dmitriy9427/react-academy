import { describe, expect, it } from 'vitest';
import { SCENARIOS, mount, update, collectIds, type Inst } from './reconcile';

function run(id: string) {
  const sc = SCENARIOS.find((s) => s.id === id)!;
  const ids = { n: 0 };
  const before = mount(sc.before, ids);
  const deleted: Inst[] = [];
  const after = update(before, sc.after, ids, deleted);
  return { before, after, deleted };
}
const kids = (n: Inst) => n.children.map((c) => `${c.text}:${c.status}:${c.id}:${c.state}`);

describe('reconcile', () => {
  it('тот же тип — экземпляр и state сохранены', () => {
    const { before, after, deleted } = run('same-type');
    expect(after.children[0].id).toBe(before.children[0].id);
    expect(after.children[0].state).toBe('anna');
    expect(after.children[0].status).toBe('update');
    expect(deleted).toEqual([]);
  });
  it('другой тип / обёртка / key / вложенный компонент — пересоздание', () => {
    for (const id of ['other-type', 'wrapper', 'key-reset', 'nested']) {
      const { before, after, deleted } = run(id);
      expect(after.children[0].id).not.toBe(before.children[0].id);
      expect(after.children[0].state).toBe('');
      expect(deleted.map((d) => d.id)).toContain(before.children[0].id);
    }
  });
  it('вставка в начало с ключами: одно создание', () => {
    const { after, deleted } = run('prepend-keys');
    expect(kids(after)).toEqual(['Ксения:create:5:', 'Анна:keep:2:a1', 'Борис:keep:3:b1', 'Вера:keep:4:c1']);
    expect(deleted).toEqual([]);
  });
  it('вставка в начало по индексу: state съехал', () => {
    const { after } = run('prepend-index');
    expect(kids(after)).toEqual(['Ксения:update:2:a1', 'Анна:update:3:b1', 'Борис:update:4:c1', 'Вера:create:5:']);
  });
  it('перестановка: двигаются Анна и Борис', () => {
    const { after } = run('reorder');
    expect(after.children.map((c) => `${c.text}:${c.status}`)).toEqual(['Вера:keep', 'Анна:move', 'Борис:move']);
  });
  it('удаление: по индексу удаляется последний, с ключами — нужный', () => {
    expect(run('remove-index').deleted.map((d) => d.id)).toEqual([4]);
    expect(run('remove-keys').deleted.map((d) => d.text)).toEqual(['Борис']);
    expect(collectIds(run('remove-keys').after)).toEqual([1, 2, 4]);
  });
});
