import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider, createBrowserRouter } from 'react-router';
import { Layout } from './layout/Layout';
import { HomePage } from './pages/HomePage';
import { LessonPage } from './pages/LessonPage';
import { MapPage } from './pages/MapPage';
import { ModulePage } from './pages/ModulePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RoadmapPage } from './pages/RoadmapPage';
import { TrainerPage } from './pages/TrainerPage';
import { BackendPage } from './pages/BackendPage';
import { PracticePage } from './pages/PracticePage';
import './styles/global.css';
import './styles/viz.css';
import './styles/viz-testing.css';
import './styles/viz-app.css';
import './styles/viz-routing.css';
import './styles/viz-perf.css';
import './styles/viz-ssr.css';
import './styles/viz-a11y.css';
import './styles/viz-ds.css';
import './styles/viz-anim.css';
import './styles/viz-ci.css';
import './styles/viz-term.css';
import './styles/viz-git.css';
import './styles/viz-docker.css';
import './styles/viz-modgraph.css';
import './styles/viz-deptree.css';
import './styles/viz-trace.css';
import './styles/viz-sentry.css';
import './styles/viz-burnrate.css';
import './styles/viz-nodeloop.css';
import './styles/viz-backpressure.css';
import './styles/viz-ast.css';
import './styles/viz-math.css';
import './styles/viz-three.css';
import './styles/viz-r3f.css';
import './styles/viz-shader.css';
import './styles/viz-game.css';
import './styles/viz-canvas.css';
import './styles/viz-raster.css';
import './styles/viz-webgl.css';
import './styles/viz-net.css';
import './styles/viz-js.css';
import './styles/viz-css.css';
import './styles/trainer.css';

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'map', element: <MapPage /> },
      { path: 'roadmap', element: <RoadmapPage /> },
      { path: 'trainer', element: <TrainerPage /> },
      { path: 'practice', element: <PracticePage /> },
      { path: 'backend', element: <BackendPage /> },
      { path: 'learn/:module', element: <ModulePage /> },
      { path: 'learn/:module/:lesson', element: <LessonPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
], { basename: import.meta.env.BASE_URL });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
