import { useMemo, useState } from 'react';
import { COMPONENTS, FIELDS, initialWorld, LAYOUTS, NAMES, picture, plural, SHORT, SYSTEMS, toggle, type Comp, type Layout, type SystemId, type World } from './ecs';

// Урок 43/04: один и тот же мир из 8 сущностей в четырёх раскладках памяти. Сверху — кто какими компонентами
// владеет (галочки можно менять), снизу — как это лежит в памяти и какие ячейки читает выбранная система.

const ABOUT: Record<Layout, string> = {
  objects: 'Каждая сущность — отдельный объект где-то в куче, массив хранит только ссылки. Система обходит все объекты и спрашивает у каждого «есть ли у тебя Position и Velocity?».',
  soa: 'Как в bitECS: на каждое поле — свой массив, индекс = номер сущности. Запрос заранее знает список подходящих сущностей. У кого компонента нет — дыра в массиве.',
  sparse: 'Как в EnTT: у каждого компонента плотный массив данных без дыр (dense) и таблица «номер сущности → индекс» (sparse). Система идёт по самому короткому набору и проверяет остальные через sparse.',
  archetypes: 'Как в Unity DOTS, Bevy, flecs: таблица на каждый набор компонентов. Система берёт целые таблицы, где есть всё нужное, и читает колонки подряд. Смена набора — переезд в другую таблицу.',
};

const UNIT_FIELDS = (s: SystemId) => SYSTEMS.find((x) => x.id === s)!.needs.flatMap((c) => FIELDS[c]).join(', ');

export function EcsViz({ title, layout: layout0 = 'objects', system: system0 = 'move' }: { title?: string; layout?: Layout; system?: SystemId }) {
  const [world, setWorld] = useState<World>(initialWorld);
  const [layout, setLayout] = useState<Layout>(layout0);
  const [system, setSystem] = useState<SystemId>(system0);
  const [selected, setSelected] = useState<number | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [lastNotes, setLastNotes] = useState<Record<Layout, string> | null>(null);

  const pic = useMemo(() => picture(world, layout, system), [world, layout, system]);
  const sys = SYSTEMS.find((s) => s.id === system)!;
  const st = pic.stats;

  const flip = (e: number, c: Comp) => {
    const ch = toggle(world, e, c);
    setWorld(ch.world);
    setLastNotes(ch.notes);
    setNote(ch.notes[layout]);
    setSelected(e);
  };
  const pickLayout = (l: Layout) => {
    setLayout(l);
    setNote(lastNotes ? lastNotes[l] : null);
  };
  const reset = () => {
    setWorld(initialWorld());
    setNote(null);
    setLastNotes(null);
    setSelected(null);
  };

  return (
    <figure className="viz gm-ecs">
      <figcaption className="viz-title">{title ?? 'Один мир — четыре раскладки памяти'}</figcaption>

      <div className="gm-fs-controls">
        <div className="mp-tabs" role="group" aria-label="Раскладка">
          <span className="gm-fs-label">Память</span>
          {LAYOUTS.map((l) => (
            <button key={l.id} className={`btn btn-ghost ${layout === l.id ? 'active' : ''}`} aria-pressed={layout === l.id} onClick={() => pickLayout(l.id)}>
              {l.label}
            </button>
          ))}
        </div>
        <div className="mp-tabs" role="group" aria-label="Система">
          <span className="gm-fs-label">Система</span>
          {SYSTEMS.map((s) => (
            <button key={s.id} className={`btn btn-ghost ${system === s.id ? 'active' : ''}`} aria-pressed={system === s.id} onClick={() => setSystem(s.id)}>
              {s.label}
              {s.needs.length > 0 && <span className="gm-ecs-need"> {s.needs.map((c) => SHORT[c]).join('+')}</span>}
            </button>
          ))}
        </div>
      </div>

      <div className="gm-ecs-top">
        <table className="gm-ecs-matrix">
          <thead>
            <tr>
              <th>сущность</th>
              {COMPONENTS.map((c) => (
                <th key={c} title={FIELDS[c].join(', ')}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {world.has.map((comps, e) => (
              <tr key={e} className={`${selected === e ? 'sel' : ''} ${st.matched.includes(e) ? 'hit' : ''}`}>
                <th>
                  <button className="gm-ecs-ent" onClick={() => setSelected(selected === e ? null : e)} aria-pressed={selected === e}>
                    e{e} {NAMES[e]}
                  </button>
                </th>
                {COMPONENTS.map((c) => (
                  <td key={c}>
                    <input type="checkbox" checked={comps.includes(c)} onChange={() => flip(e, c)} aria-label={`e${e} ${NAMES[e]}: ${c}`} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="gm-ecs-side">
          <p className="viz-note">{ABOUT[layout]}</p>
          {system !== 'none' && (
            <p className="viz-note">
              <b>Система «{sys.label}»</b>: для каждой сущности с {sys.needs.join(' и ')} — {sys.code}.
            </p>
          )}
          <p className="viz-note gm-ecs-legend">
            <span className="gm-ecs-cell check">e3</span> проверили <span className="gm-ecs-cell read">5</span> прочитали{' '}
            <span className="gm-ecs-cell write">5</span> записали <span className="gm-ecs-cell empty">·</span> дыра
          </p>
          <button className="btn btn-ghost" onClick={reset}>
            ⟲ исходный мир
          </button>
        </div>
      </div>

      <div className="viz-scroll gm-ecs-mem" aria-label="Раскладка в памяти">
        {pic.groups.map((g, gi) => (
          <div key={gi} className={`gm-ecs-group ${g.active ? 'active' : ''} ${layout === 'objects' && gi > 0 ? 'obj' : ''}`}>
            <div className="gm-ecs-gtitle">
              {g.title}
              {g.note && <span className="gm-ecs-gnote"> · {g.note}</span>}
            </div>
            {g.rows.map((r, ri) => (
              <div key={ri} className={`gm-ecs-row ${r.kind === 'meta' ? 'meta' : ''}`}>
                <span className="gm-ecs-rlabel">{r.label}</span>
                {r.cells.length === 0 && <span className="gm-ecs-gnote">пусто</span>}
                {r.cells.map((c, ci) => (
                  <span
                    key={ci}
                    className={`gm-ecs-cell ${c.state} ${c.entity !== null && c.entity === selected ? 'sel' : ''}`}
                    onClick={() => c.entity !== null && setSelected(c.entity === selected ? null : c.entity)}
                  >
                    {c.text}
                  </span>
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>

      {system !== 'none' && (
        <p className="viz-note gm-fs-explain">
          Перебрано {st.visited} {plural(st.visited, st.unit)}, {st.matched.length === 1 ? 'подошла' : 'подошли'} {st.matched.length} ({st.matched.map((e) => `e${e}`).join(', ') || 'никто'}). Прочитано{' '}
          {st.values} {plural(st.values, ['значение', 'значения', 'значений'])} ({UNIT_FIELDS(system)}) в {st.runs} {st.runs === 1 ? 'непрерывном куске' : 'непрерывных кусках'} памяти.
          {st.holes > 0 && ` Дыр в массивах: ${st.holes} из ${st.slots} ячеек.`}
        </p>
      )}
      {note && <p className="viz-note gm-ecs-change">Что случилось: {note}</p>}
    </figure>
  );
}
