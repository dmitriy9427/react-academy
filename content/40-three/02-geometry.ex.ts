import { exercise, playground, quiz } from '../../src/data/types';

// ───────────────────────── квизы ─────────────────────────

export const countQuiz = quiz({
  id: 'three-geo-count-quiz',
  level: 'J',
  question: 'Сколько вершин в `new THREE.BoxGeometry(1, 1, 1)` и сколько чисел в индексе? (вершина — одна запись во всех атрибутах)',
  options: [
    { text: '24 вершины и 36 индексов', correct: true, explain: 'У куба 8 углов, но в каждом сходятся 3 грани с разными нормалями и uv, поэтому у каждой грани свои 4 вершины: 6 · 4 = 24. Граней 6, на грань 2 треугольника, на треугольник 3 индекса: 6 · 2 · 3 = 36.' },
    { text: '8 вершин и 36 индексов', explain: '8 — число углов куба. Но вершина в three — это набор «позиция + нормаль + uv», а в одном углу у трёх граней разные нормали и uv. Значит, это три разные вершины.' },
    { text: '8 вершин и 12 индексов', explain: '12 — число треугольников (6 граней · 2), а индексов на каждый треугольник по три.' },
    { text: '36 вершин и нет индекса', explain: '36 вершин было бы у `toNonIndexed()`: каждый треугольник со своими тремя вершинами. У `BoxGeometry` индекс есть.' },
  ],
});

export const segmentsQuiz = quiz({
  id: 'three-geo-segments-quiz',
  level: 'J',
  question: 'Сколько вершин и треугольников у `new THREE.PlaneGeometry(4, 4, 3, 2)` (сегментов 3 по ширине и 2 по высоте)?',
  options: [
    { text: '12 вершин и 12 треугольников', correct: true, explain: 'Вершин на единицу больше, чем сегментов: (3 + 1) · (2 + 1) = 12. Клеток 3 · 2 = 6, в каждой клетке 2 треугольника — всего 12.' },
    { text: '6 вершин и 6 треугольников', explain: '6 — число клеток (сегментов). Вершины стоят по углам клеток, и общих углов много: их (3 + 1) · (2 + 1) = 12.' },
    { text: '12 вершин и 6 треугольников', explain: 'Каждая клетка режется диагональю на 2 треугольника: 6 · 2 = 12.' },
    { text: '6 вершин и 12 треугольников', explain: 'Вершин не 6: четыре столбца и три ряда точек дают 12.' },
  ],
});

export const sharedNormalQuiz = quiz({
  id: 'three-geo-shared-quiz',
  level: 'M',
  question: 'После `computeVertexNormals()` на геометрии с индексом нормаль в общей вершине двух граней… Что верно? (несколько ответов)',
  options: [
    { text: 'Это среднее нормалей граней, которые к ней прилегают, — поверхность выглядит гладкой', correct: true, explain: 'Для индексированной геометрии three суммирует нормали всех треугольников, использующих вершину, и нормализует. Свет «плавно переходит» между гранями.' },
    { text: 'Чтобы получить острое ребро (как у куба), вершины на ребре должны быть разными — у каждой грани свои', correct: true, explain: 'Нормаль хранится в вершине. Раз вершина одна на две грани, нормаль у неё одна. Острое ребро получают, продублировав вершины — это делает `toNonIndexed()` или как раз `BoxGeometry` с 24 вершинами.' },
    { text: 'Нормаль остаётся нулевой, пока не вызвать `normalizeNormals()`', explain: '`computeVertexNormals` сама нормализует результат. `normalizeNormals` нужен, если нормали менялись вручную.' },
    { text: 'Нормаль считается по треугольнику, который в индексе идёт первым', explain: 'Учитываются все треугольники, использующие вершину.' },
  ],
});

// ───────────────────────── песочница ─────────────────────────

export const geometryDemo = playground({
  id: 'three-geo-demo',
  env: 'react',
  title: 'Своя геометрия: общие вершины, нормали-палочки, гладкое и плоское',
  code: `
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

// Сетка segX × segY клеток в плоскости XY; высоту z задаёт волна.
function makeGrid(w, h, segX, segY) {
  const nx = segX + 1;
  const ny = segY + 1;
  const pos = new Float32Array(nx * ny * 3);
  const uv = new Float32Array(nx * ny * 2);
  for (let iy = 0; iy < ny; iy++) {
    for (let ix = 0; ix < nx; ix++) {
      const i = iy * nx + ix;
      pos[i * 3] = -w / 2 + (w * ix) / segX;      // x
      pos[i * 3 + 1] = -h / 2 + (h * iy) / segY;  // y
      pos[i * 3 + 2] = 0;                          // z (потом поднимем)
      uv[i * 2] = ix / segX;
      uv[i * 2 + 1] = iy / segY;
    }
  }
  const index = [];
  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * nx + ix;
      const b = a + 1;
      const c = a + nx;
      const d = c + 1;
      index.push(a, b, d, a, d, c);               // два треугольника против часовой
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

// Нормали рисуем сами: отрезок от вершины на 0.4 вдоль нормали
function normalLines(geometry) {
  const p = geometry.attributes.position;
  const n = geometry.attributes.normal;
  const pts = new Float32Array(p.count * 6);
  for (let i = 0; i < p.count; i++) {
    pts[i * 6] = p.getX(i);
    pts[i * 6 + 1] = p.getY(i);
    pts[i * 6 + 2] = p.getZ(i);
    pts[i * 6 + 3] = p.getX(i) + n.getX(i) * 0.4;
    pts[i * 6 + 4] = p.getY(i) + n.getY(i) * 0.4;
    pts[i * 6 + 5] = p.getZ(i) + n.getZ(i) * 0.4;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  return g;
}

export default function App() {
  const host = useRef(null);
  const api = useRef({});
  const [flat, setFlat] = useState(false);
  const [info, setInfo] = useState('');

  useEffect(() => {
    const el = host.current;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0b1020');
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(0, -7, 6);
    camera.lookAt(0, 0, 0);
    scene.add(new THREE.DirectionalLight('#ffffff', 2.5).translateX(2).translateZ(5));
    scene.add(new THREE.AmbientLight('#ffffff', 0.4));

    let mesh;
    let lines;
    const build = (isFlat) => {
      if (mesh) {
        scene.remove(mesh, lines);
        mesh.geometry.dispose();
        lines.geometry.dispose();
      }
      let g = makeGrid(6, 4, 8, 5);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        p.setZ(i, 0.5 * Math.sin(p.getX(i) * 1.2) * Math.cos(p.getY(i) * 1.2));
      }
      p.needsUpdate = true;
      // «Плоское»: вершины продублированы по треугольникам — у каждого треугольника своя нормаль
      if (isFlat) g = g.toNonIndexed();
      g.computeVertexNormals();
      mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#60a5fa', roughness: 0.6, flatShading: false, side: THREE.DoubleSide }));
      lines = new THREE.LineSegments(normalLines(g), new THREE.LineBasicMaterial({ color: '#fbbf24' }));
      scene.add(mesh, lines);
      setInfo('вершин: ' + g.attributes.position.count + ', индекс: ' + (g.index ? g.index.count : 'нет') + ', треугольников: ' + (g.index ? g.index.count : g.attributes.position.count) / 3);
    };
    build(false);
    api.current.build = build;

    const fit = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    fit();
    renderer.setAnimationLoop((t) => {
      mesh.rotation.z = t / 4000;
      lines.rotation.z = t / 4000;
      renderer.render(scene, camera);
    });
    return () => {
      renderer.setAnimationLoop(null);
      ro.disconnect();
      mesh.geometry.dispose();
      lines.geometry.dispose();
      mesh.material.dispose();
      lines.material.dispose();
      renderer.dispose();
      el.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div style={{ fontFamily: 'sans-serif' }}>
      <div ref={host} style={{ height: 320 }} />
      <label style={{ display: 'block', marginTop: 8 }}>
        <input
          type="checkbox"
          checked={flat}
          onChange={(e) => {
            setFlat(e.target.checked);
            api.current.build(e.target.checked);
          }}
        />{' '}
        плоское затенение: toNonIndexed() — каждому треугольнику свои вершины
      </label>
      <p style={{ margin: '6px 0 0', fontSize: 14 }}>{info}</p>
    </div>
  );
}
`,
});

// ───────────────────────── задачи ─────────────────────────

export const quad = exercise({
  id: 'three-geo-quad',
  title: 'Прямоугольник из четырёх вершин и индекса',
  level: 'J',
  env: 'react',
  starter: `
import * as THREE from 'three';

// makeQuad(w, h) -> THREE.BufferGeometry
// Прямоугольник w × h в плоскости XY с центром в начале координат, лицом к +z:
//   вершина 0 — (−w/2, −h/2, 0), 1 — (w/2, −h/2, 0), 2 — (w/2, h/2, 0), 3 — (−w/2, h/2, 0)
//   атрибут position — 4 вершины по 3 числа (Float32Array);
//   атрибут uv — (0,0), (1,0), (1,1), (0,1);
//   индекс — два треугольника против часовой стрелки (если смотреть с +z): (0, 1, 2) и (0, 2, 3);
//   нормали считать не нужно вручную — вызови computeVertexNormals().
export function makeQuad(w, h) {
  const geometry = new THREE.BufferGeometry();
  return geometry;
}
`,
  solution: `
import * as THREE from 'three';

export function makeQuad(w, h) {
  const geometry = new THREE.BufferGeometry();
  const x = w / 2;
  const y = h / 2;
  const position = new Float32Array([-x, -y, 0, x, -y, 0, x, y, 0, -x, y, 0]);
  const uv = new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]);
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.computeVertexNormals();
  return geometry;
}
`,
  tests: `
it('4 вершины, у position три числа на вершину', () => {
  const g = makeQuad(4, 2);
  expect(g.attributes.position.count).toBe(4);
  expect(g.attributes.position.itemSize).toBe(3);
  expect(Array.from(g.attributes.position.array)).toEqual([-2, -1, 0, 2, -1, 0, 2, 1, 0, -2, 1, 0]);
});
it('uv — четыре угла единичного квадрата', () => {
  const g = makeQuad(1, 1);
  expect(g.attributes.uv.itemSize).toBe(2);
  expect(Array.from(g.attributes.uv.array)).toEqual([0, 0, 1, 0, 1, 1, 0, 1]);
});
it('индекс: шесть чисел, два треугольника', () => {
  const g = makeQuad(1, 1);
  expect(g.index).not.toBeNull();
  expect(Array.from(g.index.array)).toEqual([0, 1, 2, 0, 2, 3]);
});
it('нормали у всех четырёх вершин смотрят на +z', () => {
  const g = makeQuad(3, 5);
  expect(g.attributes.normal.count).toBe(4);
  for (let i = 0; i < 4; i++) {
    expect(g.attributes.normal.getX(i)).toBeCloseTo(0, 5);
    expect(g.attributes.normal.getY(i)).toBeCloseTo(0, 5);
    expect(g.attributes.normal.getZ(i)).toBeCloseTo(1, 5);
  }
});
`,
  hints: [
    'Атрибут — это плоский типизированный массив и `itemSize`: `new THREE.BufferAttribute(new Float32Array([...]), 3)`.',
    'Добавляют атрибут через `geometry.setAttribute("position", …)`, индекс — `geometry.setIndex([0, 1, 2, 0, 2, 3])`.',
    'Нормали: `geometry.computeVertexNormals()` — после того, как заданы position и индекс.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Что такое вершина',
        text: 'В three вершина — это строка из нескольких массивов с одним номером: `position[i]` (3 числа), `uv[i]` (2 числа), позже `normal[i]`. Массивы плоские: позиция вершины 2 лежит в `position.array[6], [7], [8]`. `itemSize` говорит, сколько чисел на вершину.',
      },
      {
        title: 'Индекс: переиспользовать вершины',
        text: 'Прямоугольник — два треугольника, это 6 вершин. Но два угла (0 и 2) общие, поэтому хранят 4 вершины, а треугольники описывают номерами: `0,1,2` и `0,2,3`. Порядок против часовой стрелки при взгляде с +z задаёт лицевую сторону (см. 37/01: векторное произведение двух сторон смотрит на зрителя).',
        code: `geometry.setIndex([0, 1, 2, 0, 2, 3]);`,
      },
      {
        title: 'Нормали считаем не руками',
        text: '`computeVertexNormals` для каждого треугольника вычисляет перпендикуляр (векторное произведение его сторон), суммирует по вершинам и нормализует. Для плоского прямоугольника у всех вершин получается `(0, 0, 1)`.',
        code: `geometry.computeVertexNormals();`,
      },
    ],
    mistakes: [
      'Передать в `BufferAttribute` обычный массив `[…]`: нужен типизированный (`Float32Array`).',
      'Перепутать порядок вершин в треугольнике: по часовой стрелке — грань смотрит «спиной», материал её не покажет (по умолчанию `side: FrontSide`).',
      'Вызвать `computeVertexNormals()` до `setIndex`: нормали посчитаются для треугольников без индекса — по подряд идущим тройкам вершин, а это другое.',
    ],
  },
});

export const gridPlane = exercise({
  id: 'three-geo-grid',
  title: 'Сетка-плоскость: позиции, uv и индекс',
  level: 'M',
  env: 'react',
  starter: `
import * as THREE from 'three';

// makeGridPlane(w, h, segX, segY) -> THREE.BufferGeometry
// Плоскость w × h в XY с центром в начале координат, segX × segY клеток.
//   Вершин (segX + 1) · (segY + 1), нумерация по рядам снизу вверх: i = iy · (segX + 1) + ix.
//   position: x = −w/2 + w · ix / segX, y = −h/2 + h · iy / segY, z = 0.
//   uv: (ix / segX, iy / segY).
//   Клетка (ix, iy): a = i, b = a + 1, c = a + (segX + 1), d = c + 1; два треугольника (a, b, d) и (a, d, c)
//   — против часовой стрелки, если смотреть с +z.
//   Индекс — массив чисел (three сам выберет Uint16Array или Uint32Array).
//   Нормали — computeVertexNormals().
export function makeGridPlane(w, h, segX, segY) {
  return new THREE.BufferGeometry();
}
`,
  solution: `
import * as THREE from 'three';

export function makeGridPlane(w, h, segX, segY) {
  const nx = segX + 1;
  const ny = segY + 1;
  const position = new Float32Array(nx * ny * 3);
  const uv = new Float32Array(nx * ny * 2);
  for (let iy = 0; iy < ny; iy++) {
    for (let ix = 0; ix < nx; ix++) {
      const i = iy * nx + ix;
      position[i * 3] = -w / 2 + (w * ix) / segX;
      position[i * 3 + 1] = -h / 2 + (h * iy) / segY;
      uv[i * 2] = ix / segX;
      uv[i * 2 + 1] = iy / segY;
    }
  }
  const index = [];
  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * nx + ix;
      const b = a + 1;
      const c = a + nx;
      const d = c + 1;
      index.push(a, b, d, a, d, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
`,
  tests: `
it('3×2 клетки: 12 вершин и 36 индексов (6 клеток · 2 треугольника · 3)', () => {
  const g = makeGridPlane(6, 4, 3, 2);
  expect(g.attributes.position.count).toBe(12);
  expect(g.index.count).toBe(36);
  expect(g.attributes.uv.count).toBe(12);
});
it('углы: вершина 0 — левый нижний, последняя — правый верхний', () => {
  const g = makeGridPlane(6, 4, 3, 2);
  const p = g.attributes.position;
  expect([p.getX(0), p.getY(0), p.getZ(0)]).toEqual([-3, -2, 0]);
  expect([p.getX(11), p.getY(11), p.getZ(11)]).toEqual([3, 2, 0]);
  expect([p.getX(3), p.getY(3)]).toEqual([3, -2]); // последняя в нижнем ряду
  expect([p.getX(4), p.getY(4)]).toEqual([-3, 0]); // первая во втором ряду
});
it('uv растут от 0 до 1 по рядам и столбцам', () => {
  const g = makeGridPlane(2, 2, 2, 2);
  const uv = g.attributes.uv;
  expect([uv.getX(0), uv.getY(0)]).toEqual([0, 0]);
  expect([uv.getX(4), uv.getY(4)]).toEqual([0.5, 0.5]);
  expect([uv.getX(8), uv.getY(8)]).toEqual([1, 1]);
});
it('uv при разном числе клеток по осям: вершина (ix = 1, iy = 3) при 2×4 — (0.5, 0.75)', () => {
  const g = makeGridPlane(2, 2, 2, 4);
  const i = 3 * 3 + 1;
  expect([g.attributes.uv.getX(i), g.attributes.uv.getY(i)]).toEqual([0.5, 0.75]);
  expect(g.attributes.position.getY(i)).toBeCloseTo(0.5, 5);
});
it('индексы в пределах вершин, и каждый треугольник смотрит на +z', () => {
  const g = makeGridPlane(5, 3, 5, 3);
  const p = g.attributes.position;
  const idx = g.index.array;
  expect(Math.max(...idx)).toBe(p.count - 1);
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]].map((i) => new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)));
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    expect(n.z).toBeGreaterThan(0);
  }
});
it('каждая клетка покрыта ровно двумя треугольниками: суммарная площадь = w · h', () => {
  const g = makeGridPlane(5, 3, 5, 3);
  const p = g.attributes.position;
  const idx = g.index.array;
  let area = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]].map((i) => new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)));
    area += b.clone().sub(a).cross(c.clone().sub(a)).length() / 2;
  }
  expect(area).toBeCloseTo(15, 5);
});
it('нормали на +z', () => {
  const g = makeGridPlane(4, 4, 4, 4);
  for (let i = 0; i < g.attributes.normal.count; i++) expect(g.attributes.normal.getZ(i)).toBeCloseTo(1, 5);
});
`,
  hints: [
    'Двойной цикл: внешний по рядам `iy` (от 0 до `segY` включительно), внутренний по столбцам `ix` (от 0 до `segX` включительно) — вершин на одну больше, чем клеток.',
    'Номер вершины `i = iy * (segX + 1) + ix`; положение — линейная интерполяция: `-w / 2 + w * ix / segX`.',
    'Индекс строится отдельным двойным циклом по КЛЕТКАМ (до `segX − 1` и `segY − 1`): `a` — левая нижняя вершина клетки, `c = a + (segX + 1)` — левая верхняя.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Сколько чего',
        text: 'Клеток `segX · segY`, вершин `(segX + 1) · (segY + 1)`: у клетки 4 угла, но соседние клетки делят углы. Для 3×2 клеток — 4 столбца и 3 ряда вершин, 12 штук; треугольников 3 · 2 · 2 = 12, индексов 36.',
      },
      {
        title: 'Позиции и uv',
        text: 'Вершина `(ix, iy)` стоит в доле `ix / segX` по ширине. При `w = 6`, `segX = 3`: x = −3, −1, 1, 3. Тот же отношение идёт в `uv` — от 0 до 1. Нумерация `i = iy · (segX + 1) + ix` — по рядам: сначала весь нижний ряд, потом следующий.',
        code: `position[i * 3]     = -w / 2 + (w * ix) / segX;
position[i * 3 + 1] = -h / 2 + (h * iy) / segY;`,
      },
      {
        title: 'Клетка → два треугольника',
        text: 'Вершины клетки: `a` (левая нижняя), `b = a + 1` (правая нижняя), `c = a + segX + 1` (левая верхняя), `d = c + 1` (правая верхняя). Треугольники `(a, b, d)` и `(a, d, c)` оба идут против часовой стрелки.',
        code: `index.push(a, b, d, a, d, c);`,
      },
      {
        title: 'Как ещё можно',
        text: 'Встроенная `PlaneGeometry(w, h, segX, segY)` делает то же самое (но нумерует ряды сверху вниз). Зачем писать самому: чтобы управлять порядком вершин, добавлять свои атрибуты и менять сетку (волны, рельеф).',
      },
    ],
    mistakes: [
      'Крутить циклы до `segX`/`segY` не включительно при расстановке вершин: получится на ряд и столбец меньше, края не доедут до `w/2`.',
      'Использовать `segX` вместо `segX + 1` в формуле номера вершины: соседние ряды наложатся.',
      'Обойти треугольник по часовой стрелке: сетка исчезнет с лицевой стороны.',
    ],
  },
});

export const faceNormalsEx = exercise({
  id: 'three-geo-face-normals',
  title: 'Нормали граней: векторное произведение двух сторон',
  level: 'M',
  env: 'react',
  starter: `
import * as THREE from 'three';

// faceNormals(geometry) -> THREE.Vector3[]
// Для каждого треугольника геометрии — единичная нормаль грани (порядок как в геометрии).
// Геометрия может быть с индексом (geometry.index) или без — тогда треугольники идут тройками подряд.
// Нормаль: нормализованное (b − a) × (c − a), где a, b, c — вершины треугольника в порядке обхода.
// Вырожденный треугольник (нулевая площадь) — нулевой вектор, а не NaN.
export function faceNormals(geometry) {
  return [];
}
`,
  solution: `
import * as THREE from 'three';

export function faceNormals(geometry) {
  const p = geometry.attributes.position;
  const idx = geometry.index;
  const count = idx ? idx.count : p.count;
  const at = (k) => (idx ? idx.getX(k) : k);
  const out = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let t = 0; t < count; t += 3) {
    a.fromBufferAttribute(p, at(t));
    b.fromBufferAttribute(p, at(t + 1));
    c.fromBufferAttribute(p, at(t + 2));
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    if (n.lengthSq() > 0) n.normalize();
    out.push(n);
  }
  return out;
}
`,
  tests: `
const tri = (pts, index) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3));
  if (index) g.setIndex(index);
  return g;
};
const arr = (v) => v.toArray().map((x) => Math.round(x * 1e4) / 1e4 + 0);

it('один треугольник в плоскости XY против часовой — нормаль +z', () => {
  const n = faceNormals(tri([0, 0, 0, 1, 0, 0, 0, 1, 0]));
  expect(n).toHaveLength(1);
  expect(arr(n[0])).toEqual([0, 0, 1]);
});
it('обход по часовой стрелке — нормаль −z', () => {
  const n = faceNormals(tri([0, 0, 0, 0, 1, 0, 1, 0, 0]));
  expect(arr(n[0])).toEqual([0, 0, -1]);
});
it('нормаль единичной длины для большого треугольника', () => {
  const n = faceNormals(tri([0, 0, 0, 10, 0, 0, 0, 7, 0]));
  expect(n[0].length()).toBeCloseTo(1, 5);
});
it('с индексом: квадрат из двух треугольников — две нормали +z', () => {
  const g = tri([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], [0, 1, 2, 0, 2, 3]);
  const n = faceNormals(g);
  expect(n.map(arr)).toEqual([[0, 0, 1], [0, 0, 1]]);
});
it('наклонная грань: (0,0,0) (1,0,0) (0,0,−1) → нормаль +y', () => {
  const n = faceNormals(tri([0, 0, 0, 1, 0, 0, 0, 0, -1]));
  expect(arr(n[0])).toEqual([0, 1, 0]);
});
it('куб BoxGeometry: 12 граней, шесть разных направлений по две', () => {
  const n = faceNormals(new THREE.BoxGeometry(2, 2, 2));
  expect(n).toHaveLength(12);
  const keys = new Set(n.map((v) => arr(v).join(',')));
  expect([...keys].sort()).toEqual(['-1,0,0', '0,-1,0', '0,0,-1', '0,0,1', '0,1,0', '1,0,0'].sort());
});
it('вырожденный треугольник — нулевой вектор без NaN', () => {
  const n = faceNormals(tri([0, 0, 0, 1, 1, 1, 2, 2, 2]));
  expect(arr(n[0])).toEqual([0, 0, 0]);
});
`,
  hints: [
    'Вершину `i` читают так: `new THREE.Vector3().fromBufferAttribute(position, i)`.',
    'С индексом номер вершины k-го «угла» — `geometry.index.getX(k)`; без индекса — просто `k`.',
    'Нормаль: `b.clone().sub(a).cross(c.clone().sub(a)).normalize()` — но проверь, что длина не нулевая, иначе `normalize` вернёт нули.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Откуда берётся нормаль',
        text: 'Две стороны треугольника из вершины `a`: `u = b − a`, `v = c − a`. Векторное произведение `u × v` перпендикулярно обеим, а его длина — удвоенная площадь. Для `a=(0,0,0)`, `b=(1,0,0)`, `c=(0,1,0)`: `u=(1,0,0)`, `v=(0,1,0)`, `u × v = (0·0−0·1, 0·0−1·0, 1·1−0·0) = (0, 0, 1)`.',
      },
      {
        title: 'Индекс или нет',
        text: 'Если геометрия с индексом, тройка чисел в нём задаёт треугольник; без индекса вершины идут подряд (0,1,2), (3,4,5)… Удобно свести оба случая к одной функции `at(k)`.',
        code: `const count = idx ? idx.count : p.count;
const at = (k) => (idx ? idx.getX(k) : k);`,
      },
      {
        title: 'Вырожденные треугольники',
        text: 'Если три точки лежат на одной прямой, произведение — ноль, и `normalize()` в three вернёт нули (не NaN). В этой задаче мы всё равно явно проверяем длину: так видно намерение.',
      },
    ],
    mistakes: [
      'Читать `position.array[i]` вместо `getX(i)`: на индекс `i` надо умножить на 3.',
      'Не учесть геометрию без индекса: `geometry.index.count` упадёт на `null`.',
      'Поменять порядок вершин при вычитании (`a − b`): нормаль развернётся на 180°.',
    ],
  },
});

export const terrainBug = exercise({
  id: 'three-geo-terrain-bug',
  title: '🐞 Рельеф поднялся, а свет и обрезка — нет',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import * as THREE from 'three';

// displaceTerrain(geometry, height) — поднимает вершины плоскости (она лежит в XY) на высоту height(x, y) по оси z.
// После изменения позиций нужно: сообщить видеокарте, что position изменился; пересчитать нормали
// (иначе свет считается по старым); пересчитать bounding box и bounding sphere (иначе обрезка по frustum
// и raycast используют старые границы).
// Сейчас вершины двигаются, но остальное забыто. Исправь функцию.
export function displaceTerrain(geometry, height) {
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    p.setZ(i, height(p.getX(i), p.getY(i)));
  }
  return geometry;
}
`,
  solution: `
import * as THREE from 'three';

export function displaceTerrain(geometry, height) {
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    p.setZ(i, height(p.getX(i), p.getY(i)));
  }
  p.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
`,
  tests: `
const slope = (x) => 0.5 * x;
it('позиции изменены', () => {
  const g = displaceTerrain(new THREE.PlaneGeometry(2, 2, 4, 4), (x) => slope(x));
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) expect(p.getZ(i)).toBeCloseTo(slope(p.getX(i)), 5);
});
it('position помечен как изменённый (version вырос)', () => {
  const g = new THREE.PlaneGeometry(2, 2, 4, 4);
  const v0 = g.attributes.position.version;
  displaceTerrain(g, (x) => slope(x));
  expect(g.attributes.position.version).toBeGreaterThan(v0);
});
it('нормали наклонены: (−0.5, 0, 1) / √1.25 на склоне z = 0.5·x', () => {
  const g = displaceTerrain(new THREE.PlaneGeometry(2, 2, 4, 4), (x) => slope(x));
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) {
    expect(n.getX(i)).toBeCloseTo(-0.5 / Math.sqrt(1.25), 4);
    expect(n.getY(i)).toBeCloseTo(0, 4);
    expect(n.getZ(i)).toBeCloseTo(1 / Math.sqrt(1.25), 4);
  }
});
it('bounding box охватывает новые высоты: z от −0.5 до 0.5', () => {
  const g = displaceTerrain(new THREE.PlaneGeometry(2, 2, 4, 4), (x) => slope(x));
  expect(g.boundingBox).not.toBeNull();
  expect(g.boundingBox.min.z).toBeCloseTo(-0.5, 5);
  expect(g.boundingBox.max.z).toBeCloseTo(0.5, 5);
});
it('bounding sphere пересчитана: все вершины внутри, и она больше нуля', () => {
  const g = displaceTerrain(new THREE.PlaneGeometry(2, 2, 2, 2), (x, y) => 3 * Math.abs(x) + y);
  const s = g.boundingSphere;
  expect(s).not.toBeNull();
  expect(s.radius).toBeGreaterThan(0);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    expect(v.distanceTo(s.center)).toBeLessThanOrEqual(s.radius + 1e-4);
  }
});
it('вторая высота после первой: границы обновляются заново', () => {
  const g = new THREE.PlaneGeometry(2, 2, 2, 2);
  displaceTerrain(g, () => 10);
  displaceTerrain(g, () => 0);
  expect(g.boundingBox.max.z).toBeCloseTo(0, 5);
  expect(g.attributes.normal.getZ(0)).toBeCloseTo(1, 5);
});
`,
  hints: [
    'Что three узнаёт сам, а что нет? Он не следит за записью в массив: изменение надо пометить.',
    'Четыре дела после цикла: `needsUpdate = true` у атрибута, `computeVertexNormals()`, `computeBoundingBox()`, `computeBoundingSphere()`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Три копии данных',
        text: 'Массив в JS — одна копия. Вторая — буфер в памяти видеокарты (создаётся при первом рисовании). Three не следит за записью в `Float32Array`, поэтому без `needsUpdate = true` видеокарта продолжает рисовать старые вершины (внутри атрибута растёт счётчик `version`, по нему three понимает, что буфер надо перезалить).',
      },
      {
        title: 'Производные данные',
        text: 'Нормали, `boundingBox` и `boundingSphere` — это не атрибуты «сами по себе», а результат вычислений по позициям. Они не обновляются автоматически: свет будет считаться по старым нормалям, а frustum culling (отсев невидимых объектов) и `Raycaster` — использовать старую сферу.',
        code: `p.needsUpdate = true;
geometry.computeVertexNormals();
geometry.computeBoundingBox();
geometry.computeBoundingSphere();`,
      },
      {
        title: 'Проверка на числах',
        text: 'Склон `z = 0.5·x`: поверхность идёт на 0.5 вверх на каждый шаг вправо. Касательные `(1, 0, 0.5)` и `(0, 1, 0)`, их произведение `(0·0 − 0.5·1, 0.5·0 − 1·0, 1)` = `(−0.5, 0, 1)`; делим на длину √1.25 ≈ 1.118: нормаль `(−0.447, 0, 0.894)`.',
      },
    ],
    mistakes: [
      'Пересчитать нормали, но не поставить `needsUpdate`: на CPU всё верно, на экране ничего не изменилось.',
      'Пересчитать границы только один раз при создании: после смены вершин объект может исчезать с края экрана («обрезка не знает, что он вырос»).',
    ],
  },
});

export const ribbon = exercise({
  id: 'three-geo-ribbon',
  title: '🔧 Лента вдоль пути с ростом через setDrawRange',
  level: 'S',
  env: 'react',
  starter: `
import * as THREE from 'three';

// createRibbon(points, width) -> { geometry, setProgress }
//   points — массив THREE.Vector3 (путь на плоскости XZ, минимум 2 точки), width — ширина ленты.
//
// Для каждой точки i две вершины: левая 2i и правая 2i + 1.
//   Касательная t_i: у внутренних точек normalize(p[i+1] − p[i−1]) (центральная разность),
//   у первой — normalize(p[1] − p[0]), у последней — normalize(p[n−1] − p[n−2]).
//   Боковой вектор side = normalize(cross(t, (0, 1, 0))); левая = p − side·width/2, правая = p + side·width/2.
// uv: u = 0 у левой и 1 у правой; v = накопленная длина пути до точки / полная длина (0 у первой точки, 1 у последней).
// Индекс: для каждого сегмента i (между точками i и i + 1): l0 = 2i, r0 = 2i+1, l1 = 2i+2, r1 = 2i+3;
//   треугольники (l0, r0, l1) и (r0, r1, l1). Для пути вдоль +x они смотрят на +y.
// normal — computeVertexNormals().
// setProgress(t) — t от 0 до 1: показывает первые floor(t · (n − 1)) сегментов через geometry.setDrawRange(0, число индексов).
export function createRibbon(points, width) {
  const geometry = new THREE.BufferGeometry();
  function setProgress(t) {}
  return { geometry, setProgress };
}
`,
  solution: `
import * as THREE from 'three';

export function createRibbon(points, width) {
  const n = points.length;
  const position = new Float32Array(n * 2 * 3);
  const uv = new Float32Array(n * 2 * 2);
  const up = new THREE.Vector3(0, 1, 0);

  // накопленная длина пути
  const dist = [0];
  for (let i = 1; i < n; i++) dist.push(dist[i - 1] + points[i].distanceTo(points[i - 1]));
  const total = dist[n - 1] || 1;

  const t = new THREE.Vector3();
  const side = new THREE.Vector3();
  const l = new THREE.Vector3();
  const r = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const prev = points[Math.max(i - 1, 0)];
    const next = points[Math.min(i + 1, n - 1)];
    t.copy(next).sub(prev).normalize();
    side.crossVectors(t, up).normalize();
    l.copy(points[i]).addScaledVector(side, -width / 2);
    r.copy(points[i]).addScaledVector(side, width / 2);
    l.toArray(position, i * 6);
    r.toArray(position, i * 6 + 3);
    uv.set([0, dist[i] / total, 1, dist[i] / total], i * 4);
  }

  const index = [];
  for (let i = 0; i < n - 1; i++) {
    const l0 = 2 * i;
    const r0 = l0 + 1;
    const l1 = l0 + 2;
    const r1 = l0 + 3;
    index.push(l0, r0, l1, r0, r1, l1);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();

  function setProgress(p) {
    const segments = Math.floor(Math.min(Math.max(p, 0), 1) * (n - 1));
    geometry.setDrawRange(0, segments * 6);
  }
  setProgress(1);
  return { geometry, setProgress };
}
`,
  tests: `
const straight = () => [0, 1, 2, 3, 4].map((x) => new THREE.Vector3(x, 0, 0));
const get = (g, i) => new THREE.Vector3().fromBufferAttribute(g.attributes.position, i);
const round = (v) => v.toArray().map((x) => Math.round(x * 1e4) / 1e4 + 0);

it('прямая вдоль x: левые вершины на z = −w/2, правые на z = +w/2', () => {
  const { geometry: g } = createRibbon(straight(), 2);
  expect(g.attributes.position.count).toBe(10);
  expect(round(get(g, 0))).toEqual([0, 0, -1]);
  expect(round(get(g, 1))).toEqual([0, 0, 1]);
  expect(round(get(g, 8))).toEqual([4, 0, -1]);
  expect(round(get(g, 9))).toEqual([4, 0, 1]);
});
it('индекс: по 6 чисел на сегмент, первый сегмент — (0,1,2) и (1,3,2)', () => {
  const { geometry: g } = createRibbon(straight(), 1);
  expect(g.index.count).toBe(24);
  expect(Array.from(g.index.array).slice(0, 6)).toEqual([0, 1, 2, 1, 3, 2]);
  expect(Array.from(g.index.array).slice(6, 12)).toEqual([2, 3, 4, 3, 5, 4]);
});
it('лента лежит лицом вверх: нормали +y', () => {
  const { geometry: g } = createRibbon(straight(), 1);
  for (let i = 0; i < g.attributes.normal.count; i++) expect(g.attributes.normal.getY(i)).toBeCloseTo(1, 4);
});
it('uv: u = 0/1 с краёв, v — доля длины пути', () => {
  const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(4, 0, 0)];
  const { geometry: g } = createRibbon(pts, 1);
  const uv = g.attributes.uv;
  expect([uv.getX(0), uv.getX(1)]).toEqual([0, 1]);
  expect(uv.getY(0)).toBe(0);
  expect(uv.getY(2)).toBeCloseTo(0.25, 5);
  expect(uv.getY(4)).toBeCloseTo(1, 5);
  expect(uv.getY(5)).toBeCloseTo(1, 5);
});
it('на повороте: ширина сохраняется, а вершины симметричны относительно точки пути и перпендикулярны касательной', () => {
  const pts = [[0, 0], [1, 0], [2, 0], [3, 1], [3, 2]].map(([x, z]) => new THREE.Vector3(x, 0, z));
  const { geometry: g } = createRibbon(pts, 0.6);
  for (let i = 0; i < pts.length; i++) {
    const l = get(g, 2 * i);
    const r = get(g, 2 * i + 1);
    expect(l.distanceTo(r)).toBeCloseTo(0.6, 4);
    const mid = l.clone().add(r).multiplyScalar(0.5);
    expect(mid.distanceTo(pts[i])).toBeCloseTo(0, 4);
    const t = pts[Math.min(i + 1, 4)].clone().sub(pts[Math.max(i - 1, 0)]).normalize();
    expect(Math.abs(r.clone().sub(l).normalize().dot(t))).toBeCloseTo(0, 4);
  }
});
it('setProgress управляет drawRange: 0 → 0, 0.5 → 2 сегмента (12 индексов), 1 → все (24)', () => {
  const { geometry: g, setProgress } = createRibbon(straight(), 1);
  setProgress(0);
  expect(g.drawRange.count).toBe(0);
  setProgress(0.5);
  expect(g.drawRange.start).toBe(0);
  expect(g.drawRange.count).toBe(12);
  setProgress(0.99);
  expect(g.drawRange.count).toBe(18);
  setProgress(1);
  expect(g.drawRange.count).toBe(24);
});
it('setProgress обрезает значения вне 0..1', () => {
  const { geometry: g, setProgress } = createRibbon(straight(), 1);
  setProgress(-3);
  expect(g.drawRange.count).toBe(0);
  setProgress(7);
  expect(g.drawRange.count).toBe(24);
});
`,
  hints: [
    'План: (1) накопить длины `dist[i]` и общую длину; (2) цикл по точкам: касательная → `side` → две вершины и uv; (3) цикл по сегментам: индексы; (4) `setProgress`.',
    'Касательная у точки `i` — разность соседей: `points[min(i+1, n−1)] − points[max(i−1, 0)]`. На концах это автоматически даёт одностороннюю разность.',
    'Боковой вектор: `side.crossVectors(t, up).normalize()` с `up = (0, 1, 0)`. Для пути вдоль +x получится `(0, 0, 1)`: правая вершина на +z.',
    'Записать вектор в массив: `v.toArray(position, i * 6)`; индексы клетки — `[l0, r0, l1, r0, r1, l1]`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Идея: рамка вдоль пути',
        text: 'Ленту строят как «поперечный разрез» в каждой точке пути: идём вдоль пути со скоростью-касательной `t`, от неё вбок — `side = t × up`. Для пути вдоль +x: `(1,0,0) × (0,1,0) = (0,0,1)`. Вершины — на `±width/2` вдоль `side`.',
      },
      {
        title: 'Касательная на изгибе',
        text: 'У внутренней точки берём разность соседей `p[i+1] − p[i−1]`: она усредняет направления входящего и выходящего отрезков, и на повороте лента не ломается. У концов соседа с одной стороны нет — используем саму точку (`max(i−1, 0)`, `min(i+1, n−1)`), получается обычная разность.',
        code: `const prev = points[Math.max(i - 1, 0)];
const next = points[Math.min(i + 1, n - 1)];
t.copy(next).sub(prev).normalize();
side.crossVectors(t, up).normalize();`,
      },
      {
        title: 'Индекс и uv',
        text: 'Между точками `i` и `i+1` — четырёхугольник из вершин `l0, r0, l1, r1`; два треугольника `(l0, r0, l1)` и `(r0, r1, l1)`. Координата `v` — доля пройденной длины, `u` — 0 слева и 1 справа: на такую ленту можно «натянуть» текстуру.',
        code: `index.push(l0, r0, l1, r0, r1, l1);`,
      },
      {
        title: 'Рост через setDrawRange',
        text: '`geometry.setDrawRange(0, k)` велит рисовать только первые `k` индексов (у индексированной геометрии — чисел индекса). Данные не меняются и не заливаются заново — это почти бесплатно, поэтому так «рисуют» линии и ленты, растущие во времени. При `t = 0.5` и 4 сегментах: `floor(0.5 · 4) = 2` сегмента → 12 индексов.',
        code: `geometry.setDrawRange(0, segments * 6);`,
      },
    ],
    mistakes: [
      'Считать касательную только вперёд (`p[i+1] − p[i]`): на последней точке выйдешь за массив, а на повороте лента перекосится.',
      'Не нормализовать `side`: ширина ленты изменится вместе с длиной касательной.',
      'Поставить `drawRange.count` в числах сегментов или вершин, а не индексов: у индексированной геометрии считаются индексы.',
      'Забыть, что при `t = 1` надо показать все сегменты: `floor(1 · (n − 1)) = n − 1`, и это верно.',
    ],
  },
});
