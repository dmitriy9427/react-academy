import type { ReactNode } from 'react';
import { LEVEL_LABEL, type Level } from '../data/types';

type CalloutType = 'note' | 'tip' | 'warn' | 'deep' | 'interview' | 'mistake' | 'work';

const DEFAULTS: Record<CalloutType, { icon: string; title: string }> = {
  note: { icon: 'ℹ', title: 'Заметка' },
  tip: { icon: '✦', title: 'Совет' },
  warn: { icon: '⚠', title: 'Осторожно' },
  deep: { icon: '⚙', title: 'Под капотом' },
  interview: { icon: '◎', title: 'На собеседовании' },
  mistake: { icon: '✕', title: 'Типичная ошибка' },
  // Материал, который редко спрашивают на собеседовании, но он нужен в работе: при подготовке можно пропустить.
  work: { icon: '⚒', title: 'Для работы — на собеседовании спрашивают редко' },
};

export function Callout({ type = 'note', title, children }: { type?: CalloutType; title?: string; children: ReactNode }) {
  const d = DEFAULTS[type];
  return (
    <aside className={`callout callout-${type}`}>
      <div className="callout-title">
        <span aria-hidden>{d.icon}</span> {title ?? d.title}
      </div>
      <div className="callout-body">{children}</div>
    </aside>
  );
}

export function LevelBadge({ l }: { l: Level }) {
  return <span className={`level level-${l.replace('+', 'p')}`}>{LEVEL_LABEL[l]}</span>;
}

export function Cheatsheet({ children }: { children: ReactNode }) {
  return (
    <section className="cheatsheet">
      <div className="cheatsheet-title">Шпаргалка</div>
      {children}
    </section>
  );
}
