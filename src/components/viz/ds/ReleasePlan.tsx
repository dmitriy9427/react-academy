import { useState } from 'react';

type Bump = 'patch' | 'minor' | 'major';
const RANK: Record<Bump, number> = { patch: 1, minor: 2, major: 3 };

interface Pkg {
  name: string;
  version: string;
  deps: string[];
}

const PACKAGES: Pkg[] = [
  { name: '@acme/tokens', version: '1.4.2', deps: [] },
  { name: '@acme/icons', version: '0.6.1', deps: [] },
  { name: '@acme/ui', version: '2.3.0', deps: ['@acme/tokens', '@acme/icons'] },
  { name: '@acme/charts', version: '1.0.4', deps: ['@acme/ui'] },
];

interface Changeset {
  file: string;
  releases: [string, Bump][];
  summary: string;
}

const CHANGESETS: Changeset[] = [
  { file: 'brave-owls-sing.md', releases: [['@acme/ui', 'patch']], summary: 'Кольцо фокуса у Input больше не обрезается' },
  { file: 'quiet-dogs-run.md', releases: [['@acme/ui', 'minor']], summary: 'Новый компонент Tooltip' },
  { file: 'tidy-cats-jump.md', releases: [['@acme/ui', 'major']], summary: 'Button: проп size="small" переименован в size="sm"' },
  { file: 'warm-bees-fly.md', releases: [['@acme/tokens', 'minor']], summary: 'Добавлены токены color.success.*' },
  { file: 'odd-fish-swim.md', releases: [['@acme/icons', 'minor'], ['@acme/tokens', 'patch']], summary: 'Иконки: новый API размеров' },
];

function bumpVersion(v: string, type: Bump) {
  const [ma, mi, pa] = v.split('.').map(Number);
  if (type === 'major') return `${ma + 1}.0.0`;
  if (type === 'minor') return `${ma}.${mi + 1}.0`;
  return `${ma}.${mi}.${pa + 1}`;
}

/** changeset version: собираем выбранные changeset-файлы в план релиза — старший bump побеждает, зависимые получают patch. */
export function ReleasePlan() {
  const [on, setOn] = useState<string[]>(['brave-owls-sing.md', 'quiet-dogs-run.md']);
  const active = CHANGESETS.filter((c) => on.includes(c.file));

  const plan = new Map<string, { type: Bump; reasons: string[] }>();
  const raise = (name: string, type: Bump, reason: string) => {
    const cur = plan.get(name);
    if (!cur) plan.set(name, { type, reasons: [reason] });
    else {
      cur.reasons.push(reason);
      if (RANK[type] > RANK[cur.type]) cur.type = type;
    }
  };
  for (const c of active) for (const [name, type] of c.releases) raise(name, type, `${type} из ${c.file}`);
  // Зависимые пакеты: обновляем диапазон зависимости и выпускаем patch (транзитивно)
  let changed = true;
  while (changed) {
    changed = false;
    for (const p of PACKAGES) {
      if (plan.has(p.name)) continue;
      const dep = p.deps.find((d) => plan.has(d));
      if (dep) {
        plan.set(p.name, { type: 'patch', reasons: [`зависит от ${dep}`] });
        changed = true;
      }
    }
  }

  return (
    <figure className="viz rlp">
      <figcaption className="viz-title">changesets: из заметок — в версии</figcaption>
      <div className="rlp-grid">
        <div className="rlp-col">
          <div className="ma-h">.changeset/*.md</div>
          {CHANGESETS.map((c) => (
            <label key={c.file} className={`rlp-cs ${on.includes(c.file) ? 'on' : ''}`}>
              <input
                type="checkbox"
                checked={on.includes(c.file)}
                onChange={() => setOn((xs) => (xs.includes(c.file) ? xs.filter((x) => x !== c.file) : [...xs, c.file]))}
              />
              <span className="rlp-cs-body">
                <code className="rlp-file">{c.file}</code>
                {c.releases.map(([n, t]) => (
                  <span key={n} className="rlp-rel">
                    <code>"{n}"</code>: <span className={`rlp-bump ${t}`}>{t}</span>
                  </span>
                ))}
                <span className="muted small">{c.summary}</span>
              </span>
            </label>
          ))}
        </div>
        <div className="rlp-col">
          <div className="ma-h">changeset version</div>
          {PACKAGES.map((p) => {
            const r = plan.get(p.name);
            const next = r ? bumpVersion(p.version, r.type) : p.version;
            return (
              <div key={p.name} className={`rlp-pkg ${r ? 'bumped' : ''}`}>
                <div className="rlp-pkg-head">
                  <code>{p.name}</code>
                  {r && <span className={`rlp-bump ${r.type}`}>{r.type}</span>}
                </div>
                <div className="rlp-ver">
                  <code>{p.version}</code>
                  {r && (
                    <>
                      <span className="tkp-arrow">→</span>
                      <code className="rlp-next">{next}</code>
                    </>
                  )}
                </div>
                {r && <div className="muted small">{r.reasons.join('; ')}</div>}
                {r && p.version.startsWith('0.') && r.type !== 'patch' && (
                  <div className="rlp-warn small">0.x: по semver любой minor может ломать API — пользователи с ^0.6.1 его не получат</div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div className="viz-foot">
        <div className="viz-note">
          {active.length === 0
            ? 'Нет changeset-файлов — релиза нет. Отметь несколько заметок слева.'
            : `Файлы удаляются, версии в package.json поднимаются, тексты уходят в CHANGELOG.md. Из ${active.length} заметок — ${plan.size} релизов.`}
        </div>
      </div>
    </figure>
  );
}
