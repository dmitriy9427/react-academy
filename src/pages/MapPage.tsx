import { Link } from 'react-router';
import { PARTS } from '../data/curriculum';
import { lessonsOf } from '../data/lessons';
import { lessonsStats } from '../data/stats';
import { useProgress } from '../state/progress';
import { ProgressBar } from '../components/ProgressBar';

export function MapPage() {
  const p = useProgress();
  return (
    <div className="page wide">
      <h1>Карта курса</h1>
      <p className="lead">
        54 модуля в 10 частях — от устройства браузера до шейдеров, игр и навыков staff-инженера. Модули открываются по
        этапам; зелёные уже доступны.
      </p>
      {PARTS.map((part) => (
        <section key={part.id} className="map-part">
          <h2 className="map-part-title">
            <span className="part-id">{part.id}</span> {part.title}
          </h2>
          <div className="map-grid">
            {part.modules.map((mod) => {
              const lessons = lessonsOf(mod.slug);
              const open = lessons.length > 0;
              const s = lessonsStats(lessons, p);
              const body = (
                <>
                  <div className="map-head">
                    <span className="map-num">{mod.id}</span>
                    <span className={`map-status ${open ? 'open' : ''}`}>{open ? `${lessons.length} уроков` : 'скоро'}</span>
                  </div>
                  <div className="map-title">{mod.title}</div>
                  <div className="map-blurb">{mod.blurb}</div>
                  {open && <ProgressBar value={s.ratio} />}
                </>
              );
              return open ? (
                <Link key={mod.slug} to={`/learn/${mod.slug}`} className="map-card open">
                  {body}
                </Link>
              ) : (
                <div key={mod.slug} className="map-card">
                  {body}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
