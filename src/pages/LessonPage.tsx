import { useEffect, useRef, useState, type ComponentType } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import type { MDXComponents } from 'mdx/types';
import { findModule } from '../data/curriculum';
import { LESSONS, findLesson } from '../data/lessons';
import { lessonStats } from '../data/stats';
import { LEVEL_LABEL } from '../data/types';
import { progress, useProgress } from '../state/progress';
import { LessonContext } from '../components/LessonContext';
import { mdxComponents } from '../components/mdx-components';
import { ProgressBar } from '../components/ProgressBar';
import { NotFoundPage } from './NotFoundPage';

type LessonComponent = ComponentType<{ components?: MDXComponents }>;
interface TocItem {
  id: string;
  text: string;
}

export function LessonPage() {
  const { module: moduleSlug = '', lesson: slug = '' } = useParams();
  const lesson = findLesson(moduleSlug, slug);
  const mod = findModule(moduleSlug);
  const p = useProgress();
  const { hash } = useLocation();
  const [loaded, setLoaded] = useState<{ id: string; Component: LessonComponent } | null>(null);
  const [toc, setToc] = useState<TocItem[]>([]);
  const [activeHeading, setActiveHeading] = useState('');
  const articleRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!lesson) return;
    let cancelled = false;
    progress.setLastLesson(lesson.id);
    lesson.load().then((m) => {
      if (!cancelled) setLoaded({ id: lesson.id, Component: m.default });
    });
    return () => {
      cancelled = true;
    };
  }, [lesson]);

  const ready = loaded && lesson && loaded.id === lesson.id;

  useEffect(() => {
    if (!ready || !articleRef.current) return;
    const headings = [...articleRef.current.querySelectorAll<HTMLHeadingElement>('h2[id]')];
    setToc(headings.map((h) => ({ id: h.id, text: h.textContent ?? '' })));

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveHeading(visible[0].target.id);
      },
      { rootMargin: '-80px 0px -70% 0px' },
    );
    headings.forEach((h) => observer.observe(h));
    return () => observer.disconnect();
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    if (hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [ready, hash]);

  if (!lesson || !mod) return <NotFoundPage />;

  const index = LESSONS.indexOf(lesson);
  const prev = LESSONS[index - 1];
  const next = LESSONS[index + 1];
  const stats = lessonStats(lesson, p);
  const isRead = !!p.read[lesson.id];
  const Component = ready ? loaded.Component : null;

  return (
    <div className="lesson-layout">
      <article className="page lesson" ref={articleRef}>
        <div className="eyebrow">
          <Link to={`/learn/${mod.slug}`}>
            Модуль {mod.id} · {mod.title}
          </Link>
        </div>
        <h1>{lesson.meta.title}</h1>
        <div className="lesson-head-meta">
          <span className={`level level-${lesson.meta.level.replace('+', 'p')}`}>{LEVEL_LABEL[lesson.meta.level]}</span>
          <span className="muted small">≈ {lesson.meta.minutes} мин</span>
          {stats.total > 0 && (
            <span className="muted small">
              Задачи: {stats.done}/{stats.total}
            </span>
          )}
        </div>
        <p className="lead">{lesson.meta.summary}</p>

        <div className="prose">
          {Component ? (
            <LessonContext.Provider value={lesson.id}>
              <Component components={mdxComponents} />
            </LessonContext.Provider>
          ) : (
            <div className="loading">Загружаю урок…</div>
          )}
        </div>

        <div className="lesson-footer">
          <ProgressBar value={stats.ratio} label="Прогресс урока" />
          <button className={`btn ${isRead ? '' : 'btn-primary'}`} onClick={() => progress.setRead(lesson.id, !isRead)}>
            {isRead ? '✓ Урок прочитан' : 'Отметить урок прочитанным'}
          </button>
          {stats.total > stats.done && (
            <span className="muted small">Осталось задач: {stats.total - stats.done}</span>
          )}
        </div>

        <nav className="pager" aria-label="Соседние уроки">
          {prev ? (
            <Link to={`/learn/${prev.id}`} className="pager-link">
              <span className="muted small">← Назад</span>
              <span>{prev.meta.title}</span>
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link to={`/learn/${next.id}`} className="pager-link pager-next">
              <span className="muted small">Дальше →</span>
              <span>{next.meta.title}</span>
            </Link>
          )}
        </nav>
      </article>

      {toc.length > 0 && (
        <nav className="toc" aria-label="Содержание урока">
          <div className="toc-title">В этом уроке</div>
          {toc.map((item) => (
            <a key={item.id} href={`#${item.id}`} className={item.id === activeHeading ? 'active' : ''}>
              {item.text}
            </a>
          ))}
        </nav>
      )}
    </div>
  );
}
