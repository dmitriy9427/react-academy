import { describe, expect, it } from 'vitest';
import { COMPONENTS, initialWorld, keyOf, LAYOUTS, picture, plural, SYSTEMS, toggle } from './ecs';

describe('модель EcsViz', () => {
  it('начальный мир: 5 архетипов, sparse set по порядку сущностей', () => {
    const w = initialWorld();
    expect(w.tables.map((t) => `${keyOf(t.comps)}:${t.entities.join(',')}`)).toEqual(['PVHS:0,3,6', 'PVS:1,5', 'PHS:2', 'PS:4', 'P:7']);
    expect(w.dense.Velocity).toEqual([0, 1, 3, 5, 6]);
    expect(w.dense.Health).toEqual([0, 2, 3, 6]);
  });

  it('во всех раскладках система находит одни и те же сущности', () => {
    let w = initialWorld();
    w = toggle(w, 4, 'Velocity').world;
    w = toggle(w, 1, 'Position').world;
    for (const s of SYSTEMS) {
      const brute = w.has.map((_, e) => e).filter((e) => s.id !== 'none' && s.needs.every((c) => w.has[e].includes(c)));
      for (const l of LAYOUTS) expect(picture(w, l.id, s.id).stats.matched).toEqual(brute);
    }
  });

  it('числа для текста урока: движение', () => {
    const w = initialWorld();
    const s = (l: Parameters<typeof picture>[1]) => picture(w, l, 'move').stats;
    expect(s('objects')).toMatchObject({ visited: 8, values: 20, runs: 5, holes: 0 });
    expect(s('soa')).toMatchObject({ visited: 5, values: 20, runs: 12, holes: 11, slots: 48 });
    expect(s('sparse')).toMatchObject({ visited: 5, values: 20, runs: 8, holes: 0 });
    expect(s('archetypes')).toMatchObject({ visited: 5, values: 20, runs: 8, holes: 0 });
  });

  it('значений прочитано = подошедшие × поля нужных компонентов', () => {
    const w = initialWorld();
    for (const s of SYSTEMS.filter((x) => x.id !== 'none')) {
      const per = s.needs.reduce((n, c) => n + (c === 'Health' || c === 'Sprite' ? 1 : 2), 0);
      for (const l of LAYOUTS) {
        const p = picture(w, l.id, s.id).stats;
        expect(p.values).toBe(p.matched.length * per);
      }
    }
  });

  it('снять компонент: sparse set — swap-remove, архетипы — переезд', () => {
    const { world, notes } = toggle(initialWorld(), 1, 'Velocity');
    expect(world.dense.Velocity).toEqual([0, 6, 3, 5]);
    expect(notes.sparse).toContain('e6');
    expect(world.tables.map((t) => `${keyOf(t.comps)}:${t.entities.join(',')}`)).toEqual(['PVHS:0,3,6', 'PVS:5', 'PHS:2', 'PS:4,1', 'P:7']);
    expect(notes.archetypes).toContain('встала последняя e5');
  });

  it('добавить компонент: новая таблица и запись в конец dense; исходный мир не меняется', () => {
    const w0 = initialWorld();
    const { world, notes } = toggle(w0, 7, 'Health');
    expect(world.dense.Health).toEqual([0, 2, 3, 6, 7]);
    expect(keyOf(world.tables[5].comps)).toBe('PH');
    expect(world.tables[4].entities).toEqual([]);
    expect(notes.archetypes).toContain('новая таблица');
    expect(w0.dense.Health).toEqual([0, 2, 3, 6]);
    expect(w0.tables).toHaveLength(5);
  });

  it('добавить и снять — вернуть тот же набор компонентов', () => {
    const w = toggle(toggle(initialWorld(), 2, 'Sprite').world, 2, 'Sprite').world;
    expect(w.has[2]).toEqual(['Position', 'Health', 'Sprite']);
    expect(COMPONENTS.every((c) => [...w.dense[c]].sort().join() === [...initialWorld().dense[c]].sort().join())).toBe(true);
  });

  it('склонение после числа', () => {
    const f: [string, string, string] = ['запись', 'записи', 'записей'];
    expect([1, 2, 4, 5, 11, 12, 21, 22, 25, 111].map((n) => plural(n, f))).toEqual(['запись', 'записи', 'записи', 'записей', 'записей', 'записей', 'запись', 'записи', 'записей', 'записей']);
    expect(plural(5, picture(initialWorld(), 'sparse', 'move').stats.unit)).toBe('записей Velocity');
  });
});
