import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <div className="page">
      <h1>Страница не найдена</h1>
      <p className="lead">Такого урока пока нет — возможно, он ещё в разработке.</p>
      <Link to="/map" className="btn btn-primary">
        К карте курса
      </Link>
    </div>
  );
}
