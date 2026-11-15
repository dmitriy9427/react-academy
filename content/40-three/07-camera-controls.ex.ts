import { exercise, playground, predict, quiz } from '../../src/data/types';

// ───────────────────────── квизы и предсказание ─────────────────────────

export const fovQuiz = quiz({
  id: 'three-cam-fov-quiz',
  level: 'M',
  question:
    'Вы вписываете модель в кадр по формуле `distance = radius / sin(fov / 2)`. На ноутбуке всё хорошо, а на телефоне в портретной ориентации (холст 400×800, `aspect = 0.5`) модель обрезается слева и справа. Почему?',
  code: `const camera = new THREE.PerspectiveCamera(60, 400 / 800, 0.1, 100);
// camera.fov — это 60 градусов. По вертикали или по горизонтали?`,
  options: [
    { text: '`camera.fov` — угол по вертикали. При узком холсте по горизонтали угол меньше (около 32° вместо 60°), и «узким местом» становится ширина: нужна дистанция по меньшему из двух углов', correct: true, explain: 'Угол по горизонтали считается как `2 · atan(tan(fov / 2) · aspect)`: при `fov = 60°` и `aspect = 0.5` получается 32.2°. Чем меньше угол, тем дальше надо отъехать, чтобы объект поместился: в этом примере 3.61 вместо 2.0 радиуса.' },
    { text: '`camera.fov` — угол по горизонтали, поэтому на узком холсте надо просто увеличить `fov`', explain: 'В three `fov` — всегда угол **по вертикали**. Увеличение `fov` меняет перспективу (сильнее «рыбий глаз»), но не «вписывает» объект по ширине так, как нужно.' },
    { text: 'Надо поменять местами `near` и `far`', explain: '`near` и `far` задают, какую глубину видно, но не ширину кадра. Они к вписыванию по бокам отношения не имеют.' },
    { text: 'Ошибка в `radius`: у модели надо брать `boundingBox`, а не `boundingSphere`', explain: 'Сфера, наоборот, удобна для вписывания: она одинакова с любой стороны. Проблема не в ней, а в том, что дистанция посчитана только по вертикальному углу.' },
  ],
});

export const dampingQuiz = quiz({
  id: 'three-cam-damping-quiz',
  level: 'M',
  question:
    'Вы включили `controls.enableDamping = true` (инерция вращения). Сцена рисуется «по требованию»: кадр только по событию `change` у контролов. Мышью камера крутится нормально, но как только пользователь отпускает кнопку, вращение останавливается мгновенно, без инерции. В чём дело?',
  code: `controls.enableDamping = true;
controls.addEventListener('change', render); // кадр только по событию
// цикла requestAnimationFrame с controls.update() нет`,
  options: [
    { text: 'Остаток вращения «выплачивается» только вызовами `controls.update()`; после отпускания мыши событий нет, значит, и вызовов нет, и камера стоит. Нужен цикл, который зовёт `update()`, пока контролы двигаются', correct: true, explain: 'Во время перетаскивания обработчик мыши сам вызывает `update()`, поэтому драг работает. А хвост инерции — это накопленная «дельта» угла, которая за каждый вызов `update()` уменьшается на долю `dampingFactor`. Нет вызовов — нет движения.' },
    { text: 'У `enableDamping` по умолчанию слишком большой `dampingFactor`, надо поставить 0.5', explain: 'Фактор меняет только скорость затухания (чем он больше, тем быстрее камера останавливается). Если `update()` вообще не вызывается, никакой фактор не поможет.' },
    { text: 'Инерцию в three нельзя использовать вместе с `Raycaster`', explain: 'Эти вещи не связаны: луч считается по текущему положению камеры, а инерция лишь двигает камеру.' },
    { text: 'Нужно вызвать `controls.dispose()` после отпускания кнопки', explain: '`dispose()` снимает обработчики мыши, то есть «выключает» управление совсем. Инерцию это не включает.' },
  ],
});

export const orthoQuiz = quiz({
  id: 'three-cam-ortho-quiz',
  level: 'M',
  question:
    'Сцена с `OrthographicCamera` (вид сверху на карту). Вы хотите приблизить карту колесом мыши и пишете `camera.position.y -= 1`. Картинка почти не меняется. Что правильно?',
  options: [
    { text: 'Менять `camera.zoom` и вызывать `camera.updateProjectionMatrix()`: в ортографической камере размер предмета на экране не зависит от расстояния, зум — это масштаб окна проекции', correct: true, explain: 'Все лучи параллельны, поэтому дальше или ближе — размер тот же. Окно проекции `left/right/top/bottom` делится на `zoom`: при `zoom = 2` в кадр попадает половина высоты и ширины. Именно так делает и `OrbitControls` для ортографической камеры.' },
    { text: 'Подвинуть камеру ближе к карте на 10 единиц, а не на 1', explain: 'Расстояние в ортографической проекции не влияет на размер. Придвинув камеру слишком близко, вы лишь начнёте отсекать объекты по `near`.' },
    { text: 'Уменьшить `camera.fov`', explain: 'У `OrthographicCamera` нет поля `fov`: угла обзора нет, лучи параллельны.' },
    { text: 'Увеличить `camera.far`', explain: '`far` задаёт, как далеко камера видит вдоль взгляда, и на масштаб картинки не влияет.' },
  ],
});

export const sphericalPredict = predict({
  id: 'three-cam-spherical-predict',
  level: 'M',
  code: `// Как three переводит позицию камеры относительно цели в сферические координаты:
// radius — расстояние, phi — угол от оси y (вверх), theta — угол вокруг оси y, от оси z к оси x.
const [x, y, z] = [3, 4, 0];
const radius = Math.hypot(x, y, z);   // длина вектора (3, 4, 0)
const phi = Math.acos(y / radius);
const theta = Math.atan2(x, z);
console.log(radius);
console.log(+phi.toFixed(4));
console.log(+theta.toFixed(4));`,
  expected: ['5', '0.6435', '1.5708'],
});

// ───────────────────────── песочница ─────────────────────────

export const orbitDemo = playground({
  id: 'three-cam-orbit-demo',
  env: 'react',
  title: 'Орбитальная камера на числах: вращение, зум, сдвиг, инерция, вписывание и перелёт',
  code: `
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

// Камера хранится не позицией, а тремя числами (radius, phi, theta) вокруг точки target — как в OrbitControls.
export default function App() {
  const host = useRef(null);
  const out = useRef(null);
  const api = useRef({});
  const [damp, setDamp] = useState(true);
  const [floor, setFloor] = useState(true);
  api.current.damp = damp;
  api.current.floor = floor;

  useEffect(() => {
    const el = host.current;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const canvas = renderer.domElement;
    canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;cursor:grab';
    el.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0b1020');
    scene.add(new THREE.HemisphereLight('#ffffff', '#223', 1.8));
    const sun = new THREE.DirectionalLight('#ffffff', 2);
    sun.position.set(3, 6, 4);
    scene.add(sun);
    scene.add(new THREE.GridHelper(10, 10, '#475569', '#1e293b'));
    const box = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 3), new THREE.MeshStandardMaterial({ color: '#38bdf8' }));
    box.position.y = 0.5;
    scene.add(box);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2, 0.6), new THREE.MeshStandardMaterial({ color: '#fbbf24' }));
    post.position.set(-3, 1, -2);
    scene.add(post);

    // ограничивающая сфера голубого бруса: от неё считаем «вписать в кадр»
    const bounds = new THREE.Sphere();
    new THREE.Box3().setFromObject(box).getBoundingSphere(bounds);

    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
    const target = new THREE.Vector3(0, 0.5, 0);
    const s = new THREE.Spherical(9, 1.1, 0.6); // radius, phi (от оси y), theta (вокруг y)
    let dTheta = 0, dPhi = 0;                   // накопленные «толчки» вращения
    const pan = new THREE.Vector3();            // накопленный сдвиг цели
    const right = new THREE.Vector3(), up = new THREE.Vector3();
    let fly = null, raf = 0, drag = null;

    // один «update»: применить толчки (с затуханием или целиком), ограничить углы и расстояние, поставить камеру
    function apply() {
      if (fly) {
        const t = Math.min(1, (performance.now() - fly.t0) / fly.dur);
        const k = t * t * (3 - 2 * t); // плавный старт и финиш
        s.radius = fly.from.radius + (fly.to.radius - fly.from.radius) * k;
        s.phi = fly.from.phi + (fly.to.phi - fly.from.phi) * k;
        s.theta = fly.from.theta + fly.dTheta * k; // по КРАТЧАЙШЕЙ дуге
        target.lerpVectors(fly.from.target, fly.to.target, k);
        if (t === 1) fly = null;
      }
      const f = api.current.damp ? 0.12 : 1;
      s.theta += dTheta * f;
      s.phi += dPhi * f;
      target.addScaledVector(pan, f);
      if (api.current.damp) { dTheta *= 1 - f; dPhi *= 1 - f; pan.multiplyScalar(1 - f); }
      else { dTheta = 0; dPhi = 0; pan.set(0, 0, 0); }
      const maxPhi = api.current.floor ? Math.PI / 2 - 0.02 : Math.PI; // не уходить под «пол»
      s.phi = Math.max(0, Math.min(maxPhi, s.phi));
      s.makeSafe(); // не доходить до полюса (иначе lookAt «переворачивает» камеру)
      s.radius = Math.max(2, Math.min(30, s.radius));
      camera.position.setFromSpherical(s).add(target);
      camera.lookAt(target);
      camera.updateMatrixWorld();
      out.current.textContent =
        'radius ' + s.radius.toFixed(2) + ' · phi ' + THREE.MathUtils.radToDeg(s.phi).toFixed(0) + '° · theta ' +
        THREE.MathUtils.radToDeg(s.theta).toFixed(0) + '° · target (' + target.x.toFixed(2) + ', ' + target.y.toFixed(2) + ', ' + target.z.toFixed(2) + ')';
      return Math.abs(dTheta) + Math.abs(dPhi) + pan.length() > 1e-4 || fly !== null;
    }
    const render = () => renderer.render(scene, camera);
    function tick() {
      raf = 0;
      const moving = apply();
      render();
      if (moving) raf = requestAnimationFrame(tick); // кадры идут, пока что-то движется
    }
    const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };

    const onDown = (e) => {
      canvas.setPointerCapture(e.pointerId);
      fly = null; // пользователь взял управление: перелёт отменяется
      drag = { x: e.clientX, y: e.clientY, pan: e.shiftKey };
      canvas.style.cursor = 'grabbing';
    };
    const onMove = (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY;
      const h = canvas.clientHeight;
      if (drag.pan) {
        // сколько мировых единиц в одном пикселе на расстоянии radius: высота кадра 2·radius·tan(fov/2), делим на высоту в пикселях
        const k = (2 * s.radius * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / h;
        right.setFromMatrixColumn(camera.matrixWorld, 0);
        up.setFromMatrixColumn(camera.matrixWorld, 1);
        pan.addScaledVector(right, -dx * k).addScaledVector(up, dy * k);
      } else {
        dTheta -= (2 * Math.PI * dx) / h; // полный оборот на высоту холста (как в OrbitControls)
        dPhi -= (2 * Math.PI * dy) / h;
      }
      wake();
    };
    const onUp = () => { drag = null; canvas.style.cursor = 'grab'; };
    const onWheel = (e) => {
      e.preventDefault();
      s.radius *= e.deltaY > 0 ? 1.1 : 1 / 1.1; // зум умножает расстояние, а не прибавляет
      wake();
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    api.current.flyTo = (to) => {
      let d = to.theta - s.theta;
      d = ((((d + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI; // кратчайшая дуга
      dTheta = 0; dPhi = 0; pan.set(0, 0, 0); // остатки инерции не должны спорить с перелётом
      fly = { t0: performance.now(), dur: 800, from: { radius: s.radius, phi: s.phi, theta: s.theta, target: target.clone() }, to, dTheta: d };
      wake();
    };
    api.current.fit = () => {
      const v = THREE.MathUtils.degToRad(camera.fov / 2);       // половина вертикального угла
      const h = Math.atan(Math.tan(v) * camera.aspect);         // половина горизонтального
      const distance = (1.15 * bounds.radius) / Math.sin(Math.min(v, h)); // запас 15 %
      api.current.flyTo({ radius: distance, phi: s.phi, theta: s.theta, target: bounds.center.clone() });
    };

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      apply();
      render();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('wheel', onWheel);
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
      renderer.dispose();
      el.removeChild(canvas);
    };
  }, []);

  const btn = { marginRight: 8, padding: '3px 10px' };
  return (
    <div style={{ fontFamily: 'sans-serif', padding: '0 0 0 48px' }}>
      <div ref={host} style={{ height: 320 }} />
      <div style={{ marginTop: 6, fontSize: 14 }}>
        <button style={btn} onClick={() => api.current.fit()}>вписать голубой брус</button>
        <button style={btn} onClick={() => api.current.flyTo({ radius: 14, phi: 0.05, theta: -2.4, target: new THREE.Vector3(0, 0.5, 0) })}>перелёт: вид сверху</button>
        <label style={{ marginRight: 12 }}><input type="checkbox" checked={damp} onChange={(e) => setDamp(e.target.checked)} /> инерция</label>
        <label><input type="checkbox" checked={floor} onChange={(e) => setFloor(e.target.checked)} /> не уходить под пол</label>
      </div>
      <pre ref={out} style={{ margin: '6px 0 0', fontSize: 13 }}></pre>
      <div style={{ fontSize: 13, opacity: 0.8 }}>Тяни — вращение, колесо — зум, Shift + тяни — сдвиг. Отпусти мышь с включённой инерцией: камера ещё доедет.</div>
    </div>
  );
}
`,
});

// ───────────────────────── задачи ─────────────────────────

export const sphericalMath = exercise({
  id: 'three-cam-spherical',
  title: 'Сферические координаты: туда, обратно и по кратчайшей дуге',
  level: 'J',
  env: 'react',
  starter: `
import * as THREE from 'three';

// Как в three (класс Spherical): radius — расстояние до цели; phi — угол от оси y (0 — прямо сверху, π/2 — на уровне цели,
// π — снизу); theta — угол вокруг оси y, отсчитывается от оси z к оси x.
//
// sphericalToVector(radius, phi, theta) -> [x, y, z]
//   x = radius · sin(phi) · sin(theta),  y = radius · cos(phi),  z = radius · sin(phi) · cos(theta)
export function sphericalToVector(radius, phi, theta) {
  return [0, 0, 0];
}

// vectorToSpherical(x, y, z) -> { radius, phi, theta }
//   radius — длина вектора (Math.hypot(x, y, z) считает √(x² + y² + z²)); phi = acos(y / radius); theta = atan2(x, z).
//   Нулевой вектор -> { radius: 0, phi: 0, theta: 0 } (делить на ноль нельзя).
export function vectorToSpherical(x, y, z) {
  return { radius: 0, phi: 0, theta: 0 };
}

// lerpSpherical(a, b, t) -> { radius, phi, theta }, t от 0 до 1.
//   radius и phi — обычная линейная интерполяция; theta — по КРАТЧАЙШЕЙ дуге
//   (от 170° к −170° идём через 180°, всего 20°, а не обратно через 0°, это 340°). Входные объекты не менять.
export function lerpSpherical(a, b, t) {
  return a;
}
`,
  solution: `
import * as THREE from 'three';

export function sphericalToVector(radius, phi, theta) {
  const sp = Math.sin(phi);
  return [radius * sp * Math.sin(theta), radius * Math.cos(phi), radius * sp * Math.cos(theta)];
}

export function vectorToSpherical(x, y, z) {
  const radius = Math.hypot(x, y, z);
  if (radius === 0) return { radius: 0, phi: 0, theta: 0 };
  const c = Math.max(-1, Math.min(1, y / radius)); // защита от 1.0000000000000002
  return { radius, phi: Math.acos(c), theta: Math.atan2(x, z) };
}

export function lerpSpherical(a, b, t) {
  const TWO_PI = 2 * Math.PI;
  let d = b.theta - a.theta;
  d = ((((d + Math.PI) % TWO_PI) + TWO_PI) % TWO_PI) - Math.PI; // в диапазон [−π, π)
  return {
    radius: a.radius + (b.radius - a.radius) * t,
    phi: a.phi + (b.phi - a.phi) * t,
    theta: a.theta + d * t,
  };
}
`,
  tests: `
const close = (a, b, digits = 6) => expect(a).toBeCloseTo(b, digits);
const closeArr = (a, b) => a.forEach((v, i) => close(v, b[i]));

it('sphericalToVector: углы-ориентиры из урока', () => {
  closeArr(sphericalToVector(5, Math.PI / 2, 0), [0, 0, 5]);        // на уровне цели, на оси z
  closeArr(sphericalToVector(5, Math.PI / 2, Math.PI / 2), [5, 0, 0]); // повернули вокруг y на 90°: на оси x
  closeArr(sphericalToVector(5, 0, 0), [0, 5, 0]);                   // прямо сверху
  closeArr(sphericalToVector(5, Math.PI, 0), [0, -5, 0]);            // прямо снизу
});
it('sphericalToVector: пример из урока (2, 60°, 45°) → (1.2247, 1, 1.2247)', () => {
  closeArr(sphericalToVector(2, Math.PI / 3, Math.PI / 4), [1.224744871391589, 1, 1.224744871391589]);
});
it('sphericalToVector совпадает с настоящим THREE.Spherical', () => {
  for (const [r, p, th] of [[3, 0.4, -1.2], [10, 2.5, 2.9], [0.5, 1.3, 0.1]]) {
    const v = new THREE.Vector3().setFromSpherical(new THREE.Spherical(r, p, th));
    closeArr(sphericalToVector(r, p, th), v.toArray());
  }
});
it('vectorToSpherical: вектор (3, 4, 0) — это radius 5, phi 0.6435, theta π/2', () => {
  const s = vectorToSpherical(3, 4, 0);
  close(s.radius, 5);
  close(s.phi, 0.6435011087932843);
  close(s.theta, Math.PI / 2);
});
it('vectorToSpherical: (1, 0, 1) — на уровне цели, theta 45°', () => {
  const s = vectorToSpherical(1, 0, 1);
  close(s.phi, Math.PI / 2);
  close(s.theta, Math.PI / 4);
});
it('vectorToSpherical: нулевой вектор и вектор вдоль оси y', () => {
  expect(vectorToSpherical(0, 0, 0)).toEqual({ radius: 0, phi: 0, theta: 0 });
  const down = vectorToSpherical(0, -2, 0);
  close(down.radius, 2);
  close(down.phi, Math.PI);
  close(down.theta, 0);
});
it('туда и обратно: вектор → сферические → вектор', () => {
  for (const v of [[3, 4, 0], [-2, 1, 5], [0.5, -3, -0.7]]) {
    const s = vectorToSpherical(...v);
    closeArr(sphericalToVector(s.radius, s.phi, s.theta), v);
  }
});
it('vectorToSpherical совпадает с настоящим THREE.Spherical', () => {
  const real = new THREE.Spherical().setFromVector3(new THREE.Vector3(-2, 1, 5));
  const mine = vectorToSpherical(-2, 1, 5);
  close(mine.radius, real.radius); close(mine.phi, real.phi); close(mine.theta, real.theta);
});
it('lerpSpherical: середина по radius, phi и обычной theta', () => {
  const m = lerpSpherical({ radius: 4, phi: 1, theta: 0 }, { radius: 8, phi: 2, theta: 1 }, 0.5);
  close(m.radius, 6); close(m.phi, 1.5); close(m.theta, 0.5);
});
it('lerpSpherical: от 170° к −170° идём через 180° (20°), а не через 0°', () => {
  const deg = (x) => (x * Math.PI) / 180;
  const a = { radius: 5, phi: 1, theta: deg(170) };
  const b = { radius: 5, phi: 1, theta: deg(-170) };
  const m = lerpSpherical(a, b, 0.5);
  close(Math.cos(m.theta), -1); // 180°
  close(m.theta, Math.PI);
  const q = lerpSpherical(a, b, 0.25);
  close(q.theta, deg(175));
});
it('lerpSpherical: концы и неизменность входов', () => {
  const a = { radius: 3, phi: 0.5, theta: 1 };
  const b = { radius: 6, phi: 1.5, theta: -2 };
  const copyA = { ...a }, copyB = { ...b };
  const s = lerpSpherical(a, b, 0);
  close(s.radius, 3); close(s.theta, 1);
  const e = lerpSpherical(a, b, 1);
  close(e.radius, 6); close(Math.cos(e.theta), Math.cos(-2)); close(Math.sin(e.theta), Math.sin(-2));
  expect(a).toEqual(copyA); expect(b).toEqual(copyB);
});
it('перелёт по кратчайшей дуге держит расстояние до цели, а прямая интерполяция позиций — нет', () => {
  const a = { radius: 5, phi: Math.PI / 2, theta: -100 * Math.PI / 180 };
  const b = { radius: 5, phi: Math.PI / 2, theta: 100 * Math.PI / 180 };
  const m = lerpSpherical(a, b, 0.5);
  close(Math.hypot(...sphericalToVector(m.radius, m.phi, m.theta)), 5);
});
`,
  hints: [
    '`sphericalToVector` — три формулы из комментария. Сначала посчитай `Math.sin(phi)` один раз: он нужен и для `x`, и для `z`.',
    '`vectorToSpherical`: `radius = Math.hypot(x, y, z)`. Для нулевого вектора верни нули сразу, иначе деление `y / radius` даст `NaN`. Угол `theta` — это `Math.atan2(x, z)`: именно `x` первым, как в three.',
    '`lerpSpherical`: разность `d = b.theta − a.theta` приведи в диапазон от −π до π формулой `((d + π) % 2π + 2π) % 2π − π`, потом `theta = a.theta + d · t`. Внешний `+ 2π` нужен, потому что `%` в JS у отрицательных чисел даёт отрицательный остаток.',
  ],
  walkthrough: {
    steps: [
      { title: 'От углов к точке', text: 'Сначала проекция на горизонтальную плоскость: если `phi` — угол от вертикали, то длина «тени» радиуса на пол равна `radius · sin(phi)`. Эту тень раскладываем по осям: `theta = 0` смотрит вдоль `z`, `theta = 90°` — вдоль `x`. Высота — оставшаяся часть: `radius · cos(phi)`.', code: `const sp = Math.sin(phi);\nreturn [radius * sp * Math.sin(theta), radius * Math.cos(phi), radius * sp * Math.cos(theta)];` },
      { title: 'От точки к углам', text: 'Обратная задача. `radius` — длина вектора. `cos(phi) = y / radius`, поэтому `phi = acos(y / radius)`. Угол вокруг оси `y` — это угол вектора «тени» `(x, z)`: `atan2(x, z)` (аргументы именно в таком порядке, потому что `theta` отсчитывается от `z`).', code: `const radius = Math.hypot(x, y, z);\nif (radius === 0) return { radius: 0, phi: 0, theta: 0 };\nreturn { radius, phi: Math.acos(y / radius), theta: Math.atan2(x, z) };` },
      { title: 'Кратчайшая дуга', text: 'Углы по кругу: 170° и −170° — на 20° друг от друга, но разность `b − a` даёт −340°. Приводим разность в диапазон от −180° до 180°: прибавляем 180°, берём остаток от деления на 360°, возвращаем 180°. Дополнительный `+ 360°` нужен, потому что остаток отрицательного числа в JS отрицательный.', code: `let d = b.theta - a.theta;\nd = (((d + Math.PI) % TWO_PI) + TWO_PI) % TWO_PI - Math.PI;` },
      { title: 'Интерполяция', text: '`radius` и `phi` смешиваем обычной формулой `a + (b − a) · t`. А `theta` — от `a.theta` на долю `t` кратчайшей разности. Тогда камера идёт по дуге вокруг цели и расстояние не проваливается, как при смешивании позиций.', code: `return { radius: a.radius + (b.radius - a.radius) * t, phi: ..., theta: a.theta + d * t };` },
    ],
    mistakes: [
      'Поменять аргументы `atan2(z, x)`: `theta` отсчитывается от оси `z`, а не `x`, и камера окажется на 90° в стороне.',
      'Не защититься от нулевого вектора: `acos(NaN)` даёт `NaN`, и камера «исчезает».',
      'Интерполировать `theta` как обычное число: от 170° к −170° камера делает почти полный оборот вместо короткого шага.',
    ],
  },
});

export const fitCamera = exercise({
  id: 'three-cam-fit',
  title: 'Вписать объект в кадр: fitDistance и fitCamera',
  level: 'M',
  env: 'react',
  starter: `
import * as THREE from 'three';

// fitDistance(radius, fovDeg, aspect, margin = 1) -> расстояние от камеры до центра сферы радиуса radius,
//   на котором сфера целиком помещается в кадр. fovDeg — вертикальный угол (как camera.fov, в градусах),
//   aspect — ширина / высота холста, margin — запас (1.2 — на 20 % дальше).
//   Подсказка: помещаться надо и по вертикали, и по горизонтали — берём тот угол, который меньше.
export function fitDistance(radius, fovDeg, aspect, margin = 1) {
  return 0;
}

// fitCamera(camera, sphere, margin = 1.1) -> расстояние. sphere — { center: THREE.Vector3, radius }.
//   Ставит camera.position на ту же сторону от центра, где камера уже стоит (то есть направление от центра к камере
//   сохраняется), на расстояние fitDistance(...), и направляет камеру на центр (lookAt).
//   Если камера точно в центре сферы — смотрим по оси z (направление (0, 0, 1)).
//   В конце камера должна быть готова к рендеру: обнови её матрицы.
export function fitCamera(camera, sphere, margin = 1.1) {
  return 0;
}
`,
  solution: `
import * as THREE from 'three';

export function fitDistance(radius, fovDeg, aspect, margin = 1) {
  const halfV = THREE.MathUtils.degToRad(fovDeg) / 2;
  const halfH = Math.atan(Math.tan(halfV) * aspect);
  return (margin * radius) / Math.sin(Math.min(halfV, halfH));
}

export function fitCamera(camera, sphere, margin = 1.1) {
  const distance = fitDistance(sphere.radius, camera.fov, camera.aspect, margin);
  const dir = camera.position.clone().sub(sphere.center);
  if (dir.lengthSq() === 0) dir.set(0, 0, 1);
  dir.normalize();
  camera.position.copy(sphere.center).addScaledVector(dir, distance);
  camera.lookAt(sphere.center);
  camera.updateMatrixWorld();
  return distance;
}
`,
  tests: `
const close = (a, b, digits = 6) => expect(a).toBeCloseTo(b, digits);
// расстояния от центра сферы до четырёх боковых плоскостей пирамиды видимости (должны быть не меньше radius)
function sideDistances(camera, center) {
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  return fr.planes.slice(0, 4).map((p) => p.distanceToPoint(center));
}

it('fitDistance: широкий холст — решает вертикальный угол (fov 60°, aspect 2 → радиус / sin 30° = 2)', () => {
  close(fitDistance(1, 60, 2), 2);
});
it('fitDistance: узкий холст — решает горизонтальный угол (aspect 0.5 → 3.6056)', () => {
  close(fitDistance(1, 60, 0.5), 3.605551275463989);
});
it('fitDistance: квадрат — углы равны', () => {
  close(fitDistance(1, 60, 1), 2);
});
it('fitDistance: радиус и запас масштабируют расстояние линейно', () => {
  close(fitDistance(3, 60, 2), 6);
  close(fitDistance(1, 60, 2, 1.25), 2.5);
});
it('fitDistance: при другом угле обзора (fov 90°, aspect 2 → radius / sin 45°)', () => {
  close(fitDistance(1, 90, 2), 1 / Math.sin(Math.PI / 4));
});
it('fitCamera: камера смотрит на центр и стоит на нужном расстоянии', () => {
  const cam = new THREE.PerspectiveCamera(60, 2, 0.1, 100);
  cam.position.set(0, 0, 10);
  const center = new THREE.Vector3(1, 2, 3);
  const d = fitCamera(cam, { center, radius: 1.5 }, 1);
  close(d, 3);
  close(cam.position.distanceTo(center), 3);
  const look = cam.getWorldDirection(new THREE.Vector3());
  const expected = center.clone().sub(cam.position).normalize();
  close(look.x, expected.x); close(look.y, expected.y); close(look.z, expected.z);
});
it('fitCamera: направление от центра к камере сохраняется', () => {
  const cam = new THREE.PerspectiveCamera(50, 1.5, 0.1, 100);
  cam.position.set(4, 3, 0);
  const center = new THREE.Vector3(1, 0, 0);
  const before = cam.position.clone().sub(center).normalize();
  fitCamera(cam, { center, radius: 2 });
  const after = cam.position.clone().sub(center).normalize();
  close(after.x, before.x); close(after.y, before.y); close(after.z, before.z);
});
it('fitCamera: сфера действительно помещается — все четыре боковые плоскости не ближе радиуса (широкий и узкий холст)', () => {
  for (const aspect of [2, 1, 0.5]) {
    const cam = new THREE.PerspectiveCamera(60, aspect, 0.1, 100);
    cam.position.set(3, 2, 6);
    const center = new THREE.Vector3(0.5, 1, -1);
    fitCamera(cam, { center, radius: 1 }, 1);
    for (const dist of sideDistances(cam, center)) expect(dist).toBeGreaterThan(1 - 1e-9);
  }
});
it('fitCamera: запас margin отодвигает камеру, но не ломает направление', () => {
  const cam = new THREE.PerspectiveCamera(60, 2, 0.1, 100);
  cam.position.set(0, 5, 5);
  const center = new THREE.Vector3(0, 0, 0);
  const d1 = fitCamera(cam, { center, radius: 1 }, 1);
  const d2 = fitCamera(cam, { center, radius: 1 }, 1.5);
  close(d2 / d1, 1.5);
  close(cam.position.y, cam.position.z);
});
it('fitCamera: камера в самом центре — уезжает вдоль +z, а не в NaN', () => {
  const cam = new THREE.PerspectiveCamera(60, 2, 0.1, 100);
  cam.position.set(1, 1, 1);
  const center = new THREE.Vector3(1, 1, 1);
  fitCamera(cam, { center, radius: 1 }, 1);
  close(cam.position.x, 1); close(cam.position.y, 1); close(cam.position.z, 3);
});
`,
  hints: [
    'Угол `fov` задан в градусах и целиком: нужна его половина в радианах. `THREE.MathUtils.degToRad(fovDeg) / 2` — это угол от центра взгляда до верхнего края кадра.',
    'Угол до бокового края: `Math.atan(Math.tan(halfV) * aspect)` (на единичном расстоянии кадр в `aspect` раз шире, чем высок). Берёшь меньший из двух углов, потому что он первым «упрётся» в сферу.',
    'Сфера радиуса `R` касается кадра, когда `sin(половина угла) = R / расстояние`. Отсюда `расстояние = R / sin(...)`. В `fitCamera`: `camera.position.copy(center).addScaledVector(dir, distance)`, затем `lookAt` и `updateMatrixWorld()`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Откуда формула', text: 'Из камеры в сторону сферы идёт край кадра под углом `α` от оси взгляда. Сфера радиуса `R` в центре кадра касается этого края, когда расстояние от её центра до края (по перпендикуляру) равно `R`. В треугольнике «камера — центр — точка касания» гипотенуза — это `distance`, противолежащий катет — `R`, угол — `α`: `sin(α) = R / distance`.', code: `distance = R / Math.sin(alpha);` },
      { title: 'Два угла, а не один', text: '`camera.fov` — угол по вертикали, `α_v = fov / 2`. По горизонтали на единичном расстоянии кадр в `aspect` раз шире, поэтому `tan(α_h) = tan(α_v) · aspect`. Чем меньше угол, тем дальше надо отъехать, чтобы влезть; поэтому подходит меньший из двух.', code: `const halfV = degToRad(fovDeg) / 2;\nconst halfH = Math.atan(Math.tan(halfV) * aspect);\nreturn margin * radius / Math.sin(Math.min(halfV, halfH));` },
      { title: 'Куда ставить камеру', text: 'Направление «от центра к камере» сохраняем: пользователь не должен терять ракурс. Вычитаем центр из позиции камеры, нормируем и откладываем найденное расстояние. Если камера точно в центре, направления нет, берём `(0, 0, 1)`.', code: `const dir = camera.position.clone().sub(center);\nif (dir.lengthSq() === 0) dir.set(0, 0, 1);\ndir.normalize();` },
      { title: 'Довести камеру до рендера', text: '`lookAt` меняет поворот камеры, а матрица мира обновится только при рендере. Если сразу после `fitCamera` идёт луч или проверка видимости, нужен `updateMatrixWorld()` (40/06).', code: `camera.lookAt(center);\ncamera.updateMatrixWorld();` },
    ],
    mistakes: [
      'Считать только по вертикальному углу: на узком холсте (телефон в портрете) объект режется по бокам.',
      'Подставить `fov` в `sin` целиком, а не его половину.',
      'Вписывать по `boundingBox` по размеру ребра: сфера одинакова с любой стороны, а куб при повороте «вылезает» углами.',
    ],
  },
});

export const smoother = exercise({
  id: 'three-cam-smoother',
  title: '🐞 Сглаживание, которое зависит от частоты кадров',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
// createSmoother(initial, tau) -> { set(v), update(dt), get() } — плавное «догоняние» числа (камера, зум, цель).
//   set(v)      — новая цель; update(dt) — сдвинуть текущее значение к цели и вернуть его (dt — секунды с прошлого кадра);
//   get()       — текущее значение, ничего не двигая.
//   tau         — «постоянная времени» в секундах: за tau секунд остаётся 1/e ≈ 36.8 % расстояния до цели.
//   Главное требование: результат за одну секунду НЕ зависит от того, на сколько кадров её разрезали (30, 60, 144 fps).
//   tau <= 0 — прыгать сразу в цель; dt <= 0 — ничего не двигать.
export function createSmoother(initial, tau) {
  let current = initial;
  let target = initial;
  return {
    set(v) { target = v; },
    update(dt) {
      current += (target - current) * 0.1; // на каждом кадре — десятая часть пути
      return current;
    },
    get() { return current; },
  };
}
`,
  solution: `
export function createSmoother(initial, tau) {
  let current = initial;
  let target = initial;
  return {
    set(v) { target = v; },
    update(dt) {
      if (tau <= 0) current = target;
      else if (dt > 0) current += (target - current) * (1 - Math.exp(-dt / tau));
      return current;
    },
    get() { return current; },
  };
}
`,
  tests: `
const run = (tau, fps, seconds, from = 0, to = 10) => {
  const s = createSmoother(from, tau);
  s.set(to);
  let v = from;
  for (let i = 0; i < Math.round(fps * seconds); i++) v = s.update(1 / fps);
  return v;
};

it('одна секунда даёт один результат на 10, 30, 60 и 144 кадрах в секунду', () => {
  const ref = run(0.25, 60, 1);
  for (const fps of [10, 30, 144, 240]) expect(run(0.25, fps, 1)).toBeCloseTo(ref, 9);
});
it('за tau секунд остаётся 1/e расстояния: от 0 к 10 даёт 6.3212', () => {
  expect(run(0.5, 100, 0.5)).toBeCloseTo(10 * (1 - Math.exp(-1)), 9);
});
it('за пять tau почти доезжает (99.3 %)', () => {
  expect(run(0.2, 60, 1)).toBeGreaterThan(9.9);
});
it('движется к цели в любую сторону и не перелетает', () => {
  const s = createSmoother(10, 0.3);
  s.set(-4);
  let prev = 10;
  for (let i = 0; i < 100; i++) {
    const v = s.update(1 / 60);
    expect(v).toBeLessThanOrEqual(prev);
    expect(v).toBeGreaterThanOrEqual(-4);
    prev = v;
  }
});
it('огромный dt (вкладка была скрыта) не перелетает цель', () => {
  const s = createSmoother(0, 0.2);
  s.set(10);
  const v = s.update(1000);
  expect(v).toBeGreaterThan(9.999999);
  expect(v).toBeLessThanOrEqual(10);
});
it('dt = 0 и отрицательный dt ничего не двигают, get() не двигает вообще', () => {
  const s = createSmoother(3, 0.2);
  s.set(9);
  expect(s.update(0)).toBe(3);
  expect(s.update(-1)).toBe(3);
  expect(s.get()).toBe(3);
  expect(s.get()).toBe(3);
});
it('tau = 0 (и отрицательный) — прыжок сразу в цель', () => {
  for (const tau of [0, -1]) {
    const s = createSmoother(0, tau);
    s.set(7);
    expect(s.update(1 / 60)).toBe(7);
  }
});
it('цель можно менять на лету: догоняем новую от текущего значения', () => {
  const s = createSmoother(0, 0.5);
  s.set(10);
  const mid = s.update(0.5);
  s.set(0);
  const after = s.update(0.5);
  expect(after).toBeCloseTo(mid * Math.exp(-1), 9);
});
`,
  hints: [
    'Запусти заготовку мысленно: за секунду при 60 fps — 60 шагов по 10 %, при 144 fps — 144 шага. Сколько остаётся: `0.9^60` или `0.9^144`? Это разные числа, а нужно одно.',
    'Доля пути за кадр должна зависеть от `dt`: `alpha = 1 − Math.exp(−dt / tau)`. Это «если бы шли по экспоненте без кадров, сколько пройдено за `dt`».',
    'Проверка здравого смысла: за один кадр с `dt = 1` и `tau = 1` остаётся `e^(−1) = 36.8 %`; два кадра по `dt = 0.5` оставят `e^(−0.5) · e^(−0.5) = e^(−1)`, то же самое.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что здесь сломано', text: 'Строка `current += (target − current) · 0.1` на каждом кадре оставляет 90 % расстояния. За секунду при 60 fps остаётся `0.9^60 = 0.18 %`, при 144 fps — `0.9^144 ≈ 0`, при 30 fps — `0.9^30 = 4.2 %`. Один и тот же код на мониторе 144 Гц догоняет цель в разы быстрее, чем на 60 Гц.', code: `// 10 % за кадр — зависит от числа кадров` },
      { title: 'Как должно быть', text: 'Нужно, чтобы результат зависел только от прошедшего времени. Экспоненциальное затухание обладает этим свойством: `e^(−a) · e^(−b) = e^(−(a+b))`, то есть два шага по полсекунды дают тот же результат, что один в секунду. Остаток за `dt` секунд — `e^(−dt/tau)`, пройденная доля — `1 − e^(−dt/tau)`.', code: `const alpha = 1 - Math.exp(-dt / tau);\ncurrent += (target - current) * alpha;` },
      { title: 'Граничные случаи', text: '`tau <= 0` — «мгновенно»: иначе деление на ноль. `dt <= 0` — не двигаем: отрицательный `dt` превратил бы `alpha` в отрицательное число, и значение поехало бы от цели. Огромный `dt` (вкладка была скрыта) даёт `alpha` почти 1: значение встаёт ровно в цель и не перелетает — в этом отличие от `current += (target − current) · dt / tau`, которая при `dt > tau` перелетает.', code: `if (tau <= 0) current = target;\nelse if (dt > 0) current += (target - current) * (1 - Math.exp(-dt / tau));` },
    ],
    mistakes: [
      'Заменить `0.1` на `dt / tau`: на малых `dt` почти то же самое, но при `dt > tau` значение перелетает цель, а результаты при разных fps всё равно слегка расходятся.',
      'Брать `dt` в миллисекундах при `tau` в секундах: сглаживание станет в тысячу раз быстрее.',
      'Забыть, что `OrbitControls.dampingFactor` — как раз такая «доля за вызов `update()`»: его инерция зависит от частоты кадров.',
    ],
  },
});

export const orbitController = exercise({
  id: 'three-cam-orbit',
  title: '🔧 Свой мини-OrbitControls: createOrbit',
  level: 'S',
  env: 'react',
  starter: `
import * as THREE from 'three';

// createOrbit(options) -> orbit — орбитальный контроллер без DOM: считает только числа, камеру не трогает.
//   options: { position: [x, y, z], target: [x, y, z] = [0, 0, 0], damping = 0, minDistance = 0, maxDistance = Infinity,
//              minPolar = 0, maxPolar = Math.PI }
//   orbit.position, orbit.target — THREE.Vector3, актуальные после каждого update().
//
//   orbit.rotate(dTheta, dPhi) — «толчок» вращения: theta и phi изменятся на эти углы (радианы).
//   orbit.dolly(scale)         — зум: расстояние до цели умножается на scale (0.5 — вдвое ближе). Накапливается умножением.
//   orbit.pan(dx, dy)          — сдвиг ЦЕЛИ и камеры вместе на dx вправо и dy вверх (в мировых единицах, относительно взгляда камеры).
//   orbit.update() -> boolean  — применить накопленное и вернуть true, если позиция или цель сдвинулись.
//
//   Что делает update():
//     1. Положение камеры относительно цели переводим в сферические (THREE.Spherical.setFromVector3).
//     2. Толчки: без инерции (damping = 0) применяются целиком и обнуляются. С инерцией (0 < damping ≤ 1) каждый вызов
//        применяет долю damping от остатка толчка (theta, phi и сдвиг цели), а остаток умножается на (1 − damping).
//     3. phi ограничиваем [minPolar, maxPolar], потом spherical.makeSafe() (не доходить до полюсов).
//     4. Зум: radius *= накопленный scale (сразу, без инерции), затем ограничиваем [minDistance, maxDistance].
//     5. position = target + вектор из сферических (Vector3.setFromSpherical).
export function createOrbit(options) {
  const position = new THREE.Vector3(...options.position);
  const target = new THREE.Vector3(...(options.target || [0, 0, 0]));
  return {
    position,
    target,
    rotate(dTheta, dPhi) {},
    dolly(scale) {},
    pan(dx, dy) {},
    update() { return false; },
  };
}
`,
  solution: `
import * as THREE from 'three';

export function createOrbit(options) {
  const o = { damping: 0, minDistance: 0, maxDistance: Infinity, minPolar: 0, maxPolar: Math.PI, ...options };
  const position = new THREE.Vector3(...o.position);
  const target = new THREE.Vector3(...(o.target || [0, 0, 0]));
  let dTheta = 0, dPhi = 0, scale = 1;
  const panOffset = new THREE.Vector3();
  const s = new THREE.Spherical();
  const offset = new THREE.Vector3();
  const before = new THREE.Vector3();
  const beforeTarget = new THREE.Vector3();
  const fwd = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
  const WORLD_UP = new THREE.Vector3(0, 1, 0);

  return {
    position,
    target,
    rotate(t, p) { dTheta += t; dPhi += p; },
    dolly(k) { scale *= k; },
    pan(dx, dy) {
      fwd.copy(target).sub(position).normalize();
      right.crossVectors(fwd, WORLD_UP).normalize();
      up.crossVectors(right, fwd);
      panOffset.addScaledVector(right, dx).addScaledVector(up, dy);
    },
    update() {
      before.copy(position);
      beforeTarget.copy(target);
      offset.copy(position).sub(target);
      s.setFromVector3(offset);
      const f = o.damping > 0 ? Math.min(1, o.damping) : 1;
      s.theta += dTheta * f;
      s.phi += dPhi * f;
      target.addScaledVector(panOffset, f);
      if (o.damping > 0) {
        dTheta *= 1 - f; dPhi *= 1 - f; panOffset.multiplyScalar(1 - f);
      } else {
        dTheta = 0; dPhi = 0; panOffset.set(0, 0, 0);
      }
      s.phi = Math.max(o.minPolar, Math.min(o.maxPolar, s.phi));
      s.makeSafe();
      s.radius = Math.max(o.minDistance, Math.min(o.maxDistance, s.radius * scale));
      scale = 1;
      offset.setFromSpherical(s);
      position.copy(target).add(offset);
      return position.distanceToSquared(before) > 1e-18 || target.distanceToSquared(beforeTarget) > 1e-18;
    },
  };
}
`,
  tests: `
const close = (a, b, d = 6) => expect(a).toBeCloseTo(b, d);
const closeV = (v, arr, d = 6) => arr.forEach((x, i) => close(v.toArray()[i], x, d));
const make = (extra = {}) => createOrbit({ position: [0, 0, 5], ...extra });

it('без толчков update() ничего не двигает и возвращает false', () => {
  const o = make();
  expect(o.update()).toBe(false);
  closeV(o.position, [0, 0, 5]);
  closeV(o.target, [0, 0, 0]);
});
it('вращение по theta на 90°: из (0, 0, 5) в (5, 0, 0), расстояние то же', () => {
  const o = make();
  o.rotate(Math.PI / 2, 0);
  expect(o.update()).toBe(true);
  closeV(o.position, [5, 0, 0]);
  close(o.position.length(), 5);
});
it('вращение по phi: на −45° камера поднимается, высота 5·cos(45°)', () => {
  const o = make();
  o.rotate(0, -Math.PI / 4);
  o.update();
  closeV(o.position, [0, 3.5355339, 3.5355339]);
});
it('без инерции толчок применяется один раз', () => {
  const o = make();
  o.rotate(0.3, 0);
  o.update();
  const p = o.position.clone();
  expect(o.update()).toBe(false);
  closeV(o.position, p.toArray());
});
it('толчки складываются', () => {
  const a = make(), b = make();
  a.rotate(0.1, 0.05); a.rotate(0.1, 0.05); a.update();
  b.rotate(0.2, 0.1); b.update();
  closeV(a.position, b.position.toArray());
});
it('вращение идёт вокруг цели, а не вокруг начала координат', () => {
  const o = createOrbit({ position: [1, 2, 8], target: [1, 2, 3] });
  o.rotate(Math.PI / 2, 0);
  o.update();
  closeV(o.position, [6, 2, 3]);
  closeV(o.target, [1, 2, 3]);
});
it('maxPolar ограничивает наклон вниз; по умолчанию камера не проходит полюс', () => {
  const o = make({ maxPolar: 1.2 });
  o.rotate(0, 10);
  o.update();
  const s = new THREE.Spherical().setFromVector3(o.position);
  close(s.phi, 1.2);
  const top = make();
  top.rotate(0, -10);
  top.update();
  expect(Number.isFinite(top.position.x)).toBe(true);
  expect(top.position.y).toBeGreaterThan(4.99);
  const s2 = new THREE.Spherical().setFromVector3(top.position);
  expect(s2.phi).toBeGreaterThan(0);
});
it('minPolar не пускает выше заданного', () => {
  const o = make({ minPolar: 0.8 });
  o.rotate(0, -10);
  o.update();
  close(new THREE.Spherical().setFromVector3(o.position).phi, 0.8);
});
it('dolly умножает расстояние и ограничивается minDistance / maxDistance', () => {
  const a = make();
  a.dolly(0.5); a.update();
  closeV(a.position, [0, 0, 2.5]);
  const b = make({ minDistance: 1, maxDistance: 20 });
  b.dolly(0.001); b.update();
  close(b.position.length(), 1);
  b.dolly(1000); b.update();
  close(b.position.length(), 20);
});
it('несколько dolly до update перемножаются', () => {
  const o = make();
  o.dolly(0.5); o.dolly(0.5); o.update();
  close(o.position.z, 1.25);
});
it('pan сдвигает цель и камеру вместе: вправо — по +x, вверх — по +y (камера на +z смотрит в −z)', () => {
  const o = make();
  o.pan(1, 0); o.update();
  closeV(o.target, [1, 0, 0]);
  closeV(o.position, [1, 0, 5]);
  o.pan(0, 2); o.update();
  closeV(o.target, [1, 2, 0]);
  closeV(o.position, [1, 2, 5]);
});
it('pan учитывает взгляд камеры: с позиции на +x «вправо» — это −z', () => {
  const o = createOrbit({ position: [5, 0, 0] });
  o.pan(1, 0); o.update();
  closeV(o.target, [0, 0, -1]);
  closeV(o.position, [5, 0, -1]);
});
it('с инерцией за первый update применяется доля damping, а в пределе — весь толчок', () => {
  const o = make({ damping: 0.2 });
  o.rotate(1, 0);
  o.update();
  closeV(o.position, [5 * Math.sin(0.2), 0, 5 * Math.cos(0.2)]);
  for (let i = 0; i < 300; i++) o.update();
  closeV(o.position, [5 * Math.sin(1), 0, 5 * Math.cos(1)]);
});
it('инерция действует и на наклон phi: в пределе весь толчок', () => {
  const o = make({ damping: 0.25 });
  o.rotate(0, -0.5);
  o.update();
  close(new THREE.Spherical().setFromVector3(o.position).phi, Math.PI / 2 - 0.125);
  for (let i = 0; i < 300; i++) o.update();
  close(new THREE.Spherical().setFromVector3(o.position).phi, Math.PI / 2 - 0.5);
});
it('с инерцией update() возвращает true, пока камера едет, и в конце концов false', () => {
  const o = make({ damping: 0.2 });
  o.rotate(0.5, 0);
  expect(o.update()).toBe(true);
  let steps = 1;
  while (o.update()) { steps++; if (steps > 1000) break; }
  expect(steps).toBeGreaterThan(10);
  expect(steps).toBeLessThan(1000);
});
it('инерция действует и на сдвиг цели', () => {
  const o = make({ damping: 0.5 });
  o.pan(1, 0);
  o.update();
  close(o.target.x, 0.5);
  for (let i = 0; i < 100; i++) o.update();
  close(o.target.x, 1);
});
it('зум не затухает: с инерцией применяется сразу целиком', () => {
  const o = make({ damping: 0.2 });
  o.dolly(0.5);
  o.update();
  close(o.position.length(), 2.5);
});
`,
  hints: [
    'Скелет `update()`: `offset = position − target` → `spherical.setFromVector3(offset)` → изменить `theta`, `phi` → ограничить → `makeSafe()` → `radius` → `offset.setFromSpherical(spherical)` → `position = target + offset`.',
    'Инерция: `f = damping` (или 1 без инерции). `spherical.theta += dTheta · f`, затем `dTheta *= 1 − f`. Так остаток уменьшается геометрически, а сумма всех долей даёт в точности исходный толчок: `f + f(1−f) + f(1−f)² + … = 1`.',
    'Для `pan` нужны векторы «вправо» и «вверх» камеры: `forward = normalize(target − position)`, `right = normalize(forward × (0, 1, 0))`, `up = right × forward`. Сдвиг: `right · dx + up · dy`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Состояние — три числа вокруг цели', text: 'Вместо позиции камеры хранится «где она относительно цели»: `radius`, `phi`, `theta`. Вращение — это изменение двух углов, зум — умножение `radius`. Позицию собираем заново в конце `update()` из этих трёх чисел и цели. Поэтому вращение не накапливает ошибку расстояния.', code: `offset.copy(position).sub(target);\ns.setFromVector3(offset);   // radius, phi, theta` },
      { title: 'Толчки и инерция', text: '`rotate` и `pan` ничего не двигают, а копят «толчок» (дельту). `update()` применяет его: без инерции целиком, с инерцией — долю `f` и оставляет `(1 − f)` на следующие вызовы. Сумма геометрического ряда `f · (1 + (1−f) + (1−f)² + …) = 1`: камера в итоге проходит ровно столько, сколько пользователь «провёл» мышью.', code: `s.theta += dTheta * f;\ns.phi += dPhi * f;\ndTheta *= 1 - f;   // остаток на следующие кадры` },
      { title: 'Ограничения', text: '`phi` зажимаем в `[minPolar, maxPolar]` и вызываем `makeSafe()`: он отодвигает `phi` на 0.000001 от полюсов (0 и π), потому что на самом полюсе `theta` теряет смысл и `lookAt` с вектором «вверх» вдоль взгляда даёт переворот. Расстояние — в `[minDistance, maxDistance]`.', code: `s.phi = clamp(s.phi, minPolar, maxPolar);\ns.makeSafe();\ns.radius = clamp(s.radius * scale, minDistance, maxDistance);` },
      { title: 'Сдвиг в плоскости экрана', text: '«Вправо» и «вверх» камеры считаем из взгляда: `forward` — к цели, `right = forward × up_мира`, `up = right × forward`. Сдвигаем и цель, и камеру на один и тот же вектор: тогда расстояние и углы не меняются, меняется только то, на что смотрим.', code: `right.crossVectors(fwd, WORLD_UP).normalize();\nup.crossVectors(right, fwd);\npanOffset.addScaledVector(right, dx).addScaledVector(up, dy);` },
      { title: 'Вернуть «двигалось ли»', text: 'Сравниваем позицию и цель до и после. Если ничего не сдвинулось, `update()` вернёт `false`, и цикл рендера «по требованию» может не рисовать кадр. `OrbitControls` делает ту же проверку и рассылает событие `change` только когда было движение.', code: `return position.distanceToSquared(before) > 1e-18 || target.distanceToSquared(beforeTarget) > 1e-18;` },
    ],
    mistakes: [
      'Хранить позицию как вектор и вращать её кватернионами «на глаз»: к концу сессии расстояние плывёт, а камера «заваливается».',
      'Забыть `makeSafe()`: на полюсе `lookAt` переворачивает картинку.',
      'Применять инерцию к зуму: колесо мыши тогда ведёт себя «резиново». У `OrbitControls` дельта зума применяется сразу.',
      'Смешать порядок: сначала ограничить `phi`, а потом прибавить толчок. Ограничение должно идти последним, иначе камера на кадр «проваливается» за предел.',
    ],
  },
});
