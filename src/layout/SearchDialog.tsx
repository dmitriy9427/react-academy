import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import GithubSlugger from 'github-slugger';
import { LESSONS, type Lesson } from '../data/lessons';
import { findModule } from '../data/curriculum';

interface Section {
  lesson: Lesson;
  heading: string;
  anchor: string;
  text: string;
}

let indexPromise: Promise<Section[]> | null = null;

/** Превращает MDX в плоский текст по разделам (h2/h3) — для поиска. */
function toSections(lesson: Lesson, source: string): Section[] {
  const body = source
    .replace(/^---[\s\S]*?---/, '')
    .replace(/^(import|export) .*$/gm, '')
    .replace(/<[A-Z][\s\S]*?\/>/g, ' ')
    .replace(/<\/?[A-Za-z][^>]*>/g, ' ');
  const slugger = new GithubSlugger();
  const sections: Section[] = [];
  let current: Section = { lesson, heading: lesson.meta.title, anchor: '', text: '' };
  for (const line of body.split('\n')) {
    const h = line.match(/^#{2,3}\s+(.+)$/);
    if (h) {
      sections.push(current);
      const heading = h[1].replace(/`/g, '').trim();
      current = { lesson, heading, anchor: slugger.slug(heading), text: '' };
    } else {
      current.text += ` ${line.replace(/[`*_>#|]/g, ' ')}`;
    }
  }
  sections.push(current);
  return sections.map((s) => ({ ...s, text: s.text.replace(/\s+/g, ' ').trim() }));
}

function loadIndex() {
  indexPromise ??= Promise.all(LESSONS.map(async (l) => toSections(l, await l.loadRaw()))).then((all) => all.flat());
  return indexPromise;
}

function search(sections: Section[], query: string) {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];
  return sections
    .map((s) => {
      const title = `${s.lesson.meta.title} ${s.heading}`.toLowerCase();
      const text = s.text.toLowerCase();
      let score = 0;
      for (const t of terms) {
        if (title.includes(t)) score += 10;
        else if (text.includes(t)) score += 1;
        else return null;
      }
      const first = text.indexOf(terms[0]);
      const start = Math.max(0, first - 50);
      const snippet = (start > 0 ? '…' : '') + s.text.slice(start, start + 160) + '…';
      return { section: s, score, snippet };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, 20);
}

export function SearchDialog({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [sections, setSections] = useState<Section[] | null>(null);
  const [active, setActive] = useState(0);
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    loadIndex().then(setSections);
  }, []);

  const results = useMemo(() => (sections ? search(sections, query) : []), [sections, query]);

  const go = (s: Section) => {
    navigate(`/learn/${s.lesson.id}${s.anchor ? `#${s.anchor}` : ''}`);
    onClose();
  };

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="search" role="dialog" aria-modal="true" aria-label="Поиск" onMouseDown={(e) => e.stopPropagation()}>
        <input
          ref={inputRef}
          className="search-input"
          placeholder="замыкания, CORS, debounce, event loop…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onClose();
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, results.length - 1));
            }
            if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            }
            if (e.key === 'Enter' && results[active]) go(results[active].section);
          }}
        />
        <div className="search-results">
          {!sections && <div className="search-empty">Загружаю индекс…</div>}
          {sections && query && results.length === 0 && <div className="search-empty">Ничего не нашлось</div>}
          {sections && !query && <div className="search-empty">Ищи по названиям уроков, разделам и тексту</div>}
          {results.map((r, i) => (
            <button
              key={`${r.section.lesson.id}-${r.section.anchor}`}
              className={`search-result ${i === active ? 'active' : ''}`}
              onMouseEnter={() => setActive(i)}
              onClick={() => go(r.section)}
            >
              <div className="search-path">
                {findModule(r.section.lesson.moduleSlug)?.title} › {r.section.lesson.meta.title}
              </div>
              <div className="search-heading">{r.section.heading}</div>
              <div className="search-snippet">{r.snippet}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
