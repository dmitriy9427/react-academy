import { useState } from 'react';

type Mode = 'context' | 'clone';

const TABS = ['a', 'b', 'c'];

/**
 * Compound-компонент Tabs: как дочерние части узнают активную вкладку.
 * Context доходит сквозь любые обёртки, cloneElement — только до прямых детей.
 */
export function CompoundTree() {
  const [mode, setMode] = useState<Mode>('context');
  const [active, setActive] = useState('a');
  const [wrapped, setWrapped] = useState(false);
  const [flash, setFlash] = useState(0);

  // Tab "b" обёрнут в <Tooltip>: при cloneElement он не получает isActive/onSelect
  const broken = (id: string) => mode === 'clone' && wrapped && id === 'b';

  function select(id: string) {
    if (broken(id)) return;
    setActive(id);
    setFlash((f) => f + 1);
  }

  const node = (label: string, cls: string, depth: number, key?: string) => (
    <div key={key ?? label} className={`ct-node ${cls}`} style={{ marginLeft: depth * 18 }}>
      {label}
    </div>
  );

  return (
    <figure className="viz compound-tree">
      <figcaption className="viz-title">Compound Tabs: как части находят друг друга</figcaption>
      <div className="viz-controls ct-tabs">
        <button className={`chip ${mode === 'context' ? 'active' : ''}`} onClick={() => setMode('context')}>
          Context
        </button>
        <button className={`chip ${mode === 'clone' ? 'active' : ''}`} onClick={() => setMode('clone')}>
          Children.map + cloneElement
        </button>
        <label className="cm-check">
          <input type="checkbox" checked={wrapped} onChange={(e) => setWrapped(e.target.checked)} /> обернуть Tab «b» в
          &lt;Tooltip&gt;
        </label>
      </div>
      <div className="ct-grid">
        <div>
          <div className="ma-h">дерево компонентов</div>
          <div className="ct-tree" key={flash}>
            {node(mode === 'context' ? `<Tabs> → <TabsContext value={{ active: "${active}" }}>` : `<Tabs active="${active}">`, 'root', 0)}
            {node('<Tabs.List>', mode === 'clone' ? 'pass' : 'quiet', 1)}
            {TABS.map((id) => (
              <div key={id}>
                {wrapped && id === 'b' && node('<Tooltip>', 'quiet', 2, 'tip')}
                {node(
                  `<Tabs.Tab id="${id}">${broken(id) ? ' ✗ не получил props' : ` isActive=${active === id}`}`,
                  broken(id) ? 'broken' : 'reads',
                  wrapped && id === 'b' ? 3 : 2,
                  `tab-${id}`,
                )}
              </div>
            ))}
            {TABS.map((id) =>
              node(`<Tabs.Panel id="${id}">${active === id ? ' видима' : ' hidden'}`, 'reads', 1, `panel-${id}`),
            )}
          </div>
        </div>
        <div>
          <div className="ma-h">что видит пользователь</div>
          <div className="ct-ui" role="presentation">
            <div className="ct-ui-tabs">
              {TABS.map((id) => (
                <button key={id} className={`ct-ui-tab ${active === id ? 'on' : ''} ${broken(id) ? 'dead' : ''}`} onClick={() => select(id)}>
                  Вкладка {id.toUpperCase()}
                </button>
              ))}
            </div>
            <div className="ct-ui-panel">Содержимое {active.toUpperCase()}</div>
          </div>
        </div>
      </div>
      <div className="viz-note">
        {mode === 'context'
          ? 'Подсвечены узлы, которые читают контекст и перерисуются при смене вкладки. Tabs.List контекст не читает — его можно мемоизировать. Обёртки между частями не мешают: useContext ищет провайдера вверх по дереву.'
          : wrapped
            ? 'cloneElement добавляет props только прямым детям. Tooltip получил isActive и onSelect, но не передал их дальше — вкладка «b» сломалась. Поэтому в библиотеках compound-компоненты строят на контексте.'
            : 'Tabs.List перебирает children и клонирует каждый Tab с isActive и onSelect. Работает, пока Tab — прямой ребёнок. Включи обёртку.'}
      </div>
    </figure>
  );
}
