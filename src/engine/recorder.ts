// Холст-самописец для тестов среды `game` (модули 36, 43). Ничего не рисует на экране, а записывает вызовы вместе с
// состоянием контекста; вдобавок ведёт матрицу преобразования, текущий путь (для isPointInPath) и маленький пиксельный
// буфер (fillRect / clearRect / putImageData → getImageData). Поведение сверено с CanvasRenderingContext2D по
// спецификации HTML (раздел «2D context»): см. src/engine/recorder.test.ts.

/** Матрица 2D `[a, b, c, d, e, f]`: x' = a·x + c·y + e, y' = b·x + d·y + f — как у DOMMatrix. */
export type Mat = [number, number, number, number, number, number];

const IDENTITY: Mat = [1, 0, 0, 1, 0, 0];

/** m · n: сначала n, потом m (как у ctx.transform: новая матрица умножается справа). */
function mul(m: Mat, n: Mat): Mat {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

function invert(m: Mat): Mat | null {
  const det = m[0] * m[3] - m[1] * m[2];
  if (!det || !Number.isFinite(det)) return null;
  return [m[3] / det, -m[1] / det, -m[2] / det, m[0] / det, (m[2] * m[5] - m[3] * m[4]) / det, (m[1] * m[4] - m[0] * m[5]) / det];
}

const apply = (m: Mat, x: number, y: number): [number, number] => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

/**
 * Минимальная DOMMatrix для тестов (в Node её нет; в браузере у ученика настоящая). Только 2D: a–f, m11/m12/m21/m22/m41/m42,
 * isIdentity, inverse, multiply, translate, scale, rotate (в градусах, как у настоящей), transformPoint и *Self-варианты.
 */
export class Matrix2D {
  a = 1;
  b = 0;
  c = 0;
  d = 1;
  e = 0;
  f = 0;
  constructor(init?: number[] | string) {
    if (Array.isArray(init)) {
      if (init.length !== 6) throw new TypeError('DOMMatrix: в тестовой среде поддерживается только 2D — массив из 6 чисел');
      [this.a, this.b, this.c, this.d, this.e, this.f] = init;
    } else if (typeof init === 'string' && init.trim() && init.trim() !== 'none') {
      throw new TypeError('DOMMatrix: строку CSS в тестовой среде не разобрать — передай массив [a, b, c, d, e, f]');
    }
  }
  static fromMat(m: Mat) {
    return new Matrix2D([...m]);
  }
  toMat(): Mat {
    return [this.a, this.b, this.c, this.d, this.e, this.f];
  }
  get m11() { return this.a; }
  get m12() { return this.b; }
  get m21() { return this.c; }
  get m22() { return this.d; }
  get m41() { return this.e; }
  get m42() { return this.f; }
  get is2D() { return true; }
  get isIdentity() {
    return this.toMat().every((v, i) => v === IDENTITY[i]);
  }
  private set(m: Mat) {
    [this.a, this.b, this.c, this.d, this.e, this.f] = m;
    return this;
  }
  multiply(other: { a: number; b: number; c: number; d: number; e: number; f: number }) {
    return Matrix2D.fromMat(mul(this.toMat(), [other.a, other.b, other.c, other.d, other.e, other.f]));
  }
  multiplySelf(other: { a: number; b: number; c: number; d: number; e: number; f: number }) {
    return this.set(this.multiply(other).toMat());
  }
  preMultiplySelf(other: { a: number; b: number; c: number; d: number; e: number; f: number }) {
    return this.set(mul([other.a, other.b, other.c, other.d, other.e, other.f], this.toMat()));
  }
  translate(tx = 0, ty = 0) {
    return Matrix2D.fromMat(mul(this.toMat(), [1, 0, 0, 1, tx, ty]));
  }
  translateSelf(tx = 0, ty = 0) {
    return this.set(this.translate(tx, ty).toMat());
  }
  scale(sx = 1, sy = sx) {
    return Matrix2D.fromMat(mul(this.toMat(), [sx, 0, 0, sy, 0, 0]));
  }
  scaleSelf(sx = 1, sy = sx) {
    return this.set(this.scale(sx, sy).toMat());
  }
  /** Угол в градусах (у DOMMatrix так, у ctx.rotate — радианы). */
  rotate(deg = 0) {
    const r = (deg * Math.PI) / 180;
    return Matrix2D.fromMat(mul(this.toMat(), [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]));
  }
  rotateSelf(deg = 0) {
    return this.set(this.rotate(deg).toMat());
  }
  inverse() {
    const inv = invert(this.toMat());
    return inv ? Matrix2D.fromMat(inv) : Matrix2D.fromMat([NaN, NaN, NaN, NaN, NaN, NaN]);
  }
  invertSelf() {
    return this.set(this.inverse().toMat());
  }
  transformPoint(p: { x?: number; y?: number } = {}) {
    const [x, y] = apply(this.toMat(), p.x ?? 0, p.y ?? 0);
    return { x, y, z: 0, w: 1 };
  }
  toString() {
    return `matrix(${this.toMat().join(', ')})`;
  }
}

/** ImageData для тестов: RGBA по 4 байта на пиксель, строки сверху вниз. */
export class ImageData2D {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
  readonly colorSpace = 'srgb';
  constructor(a: number | Uint8ClampedArray, b: number, c?: number) {
    if (typeof a === 'number') {
      if (!(a > 0) || !(b > 0)) throw new RangeError('ImageData: ширина и высота должны быть больше нуля');
      this.width = Math.floor(a);
      this.height = Math.floor(b);
      this.data = new Uint8ClampedArray(this.width * this.height * 4);
    } else {
      if (!(a instanceof Uint8ClampedArray)) throw new TypeError('ImageData: нужен Uint8ClampedArray');
      if (a.length % 4 || !(b > 0) || (a.length / 4) % b) throw new RangeError('ImageData: длина массива не делится на 4 · ширину');
      this.width = b;
      this.height = c ?? a.length / 4 / b;
      if (this.width * this.height * 4 !== a.length) throw new RangeError('ImageData: длина массива не равна 4 · ширина · высота');
      this.data = a;
    }
  }
}

// ---------- Цвет ----------

const NAMED: Record<string, [number, number, number]> = {
  black: [0, 0, 0], white: [255, 255, 255], red: [255, 0, 0], lime: [0, 255, 0], green: [0, 128, 0], blue: [0, 0, 255],
  yellow: [255, 255, 0], cyan: [0, 255, 255], aqua: [0, 255, 255], magenta: [255, 0, 255], fuchsia: [255, 0, 255],
  gray: [128, 128, 128], grey: [128, 128, 128], orange: [255, 165, 0], purple: [128, 0, 128], navy: [0, 0, 128],
  teal: [0, 128, 128], silver: [192, 192, 192], maroon: [128, 0, 0], olive: [128, 128, 0],
};

/** '#f80', '#ff8800', '#ff880080', 'rgb(…)', 'rgba(…)', имя из короткого списка → [r, g, b, a 0..1]; иначе null. */
export function parseColor(input: unknown): [number, number, number, number] | null {
  if (typeof input !== 'string') return null;
  const s = input.trim().toLowerCase();
  if (s === 'transparent') return [0, 0, 0, 0];
  if (NAMED[s]) return [...NAMED[s], 1];
  let m = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(s);
  if (m) {
    let h = m[1];
    if (h.length <= 4) h = [...h].map((ch) => ch + ch).join('');
    const n = (i: number) => parseInt(h.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1];
  }
  m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(s);
  if (m) {
    const alpha = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    return [+m[1], +m[2], +m[3], Math.max(0, Math.min(1, alpha))];
  }
  return null;
}

// Все имена цветов CSS (значения знает только parseColor для короткого списка выше): чтобы addColorStop('gold') не падал
const CSS_NAMES = new Set(
  ('aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue ' +
    'chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey ' +
    'darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray ' +
    'darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen ' +
    'fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki ' +
    'lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen ' +
    'lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime ' +
    'limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue ' +
    'mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive ' +
    'olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum ' +
    'powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue ' +
    'slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke ' +
    'yellow yellowgreen transparent currentcolor').split(' '),
);

/** Похоже ли на цвет CSS: разбирается parseColor, имя из списка CSS или функция (hsl(…), oklch(…), color(…)). */
export function isCssColor(input: unknown): boolean {
  if (typeof input !== 'string') return false;
  const s = input.trim().toLowerCase();
  return parseColor(s) !== null || CSS_NAMES.has(s) || /^(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\(.+\)$/.test(s);
}

// ---------- Градиенты, узоры, картинки ----------

const finite = (method: string, owner: string, args: unknown[], need: number) => {
  if (args.length < need) throw new TypeError(`Failed to execute '${method}' on '${owner}': ${need} arguments required, but only ${args.length} present.`);
  if (args.slice(0, need).some((v) => !Number.isFinite(Number(v)))) throw new TypeError(`Failed to execute '${method}' on '${owner}': The provided double value is non-finite.`);
};

/**
 * CanvasGradient самописца: `kind` ('linear' | 'radial' | 'conic'), `args` — числа из create…Gradient, `stops` —
 * `[offset, color]` в порядке добавления. Ошибки — как в Chrome: offset вне 0…1 → IndexSizeError, не число → TypeError,
 * не цвет → SyntaxError. Цвет градиента в пиксели самописец не рисует (fillRect градиентом — только запись).
 */
export class CanvasGradient2D {
  readonly stops: [number, string][] = [];
  constructor(readonly kind: 'linear' | 'radial' | 'conic', readonly args: number[]) {}
  addColorStop(offset: number, color: string) {
    finite('addColorStop', 'CanvasGradient', [offset, 0], 2);
    if (offset < 0 || offset > 1) {
      throw new DOMException(`Failed to execute 'addColorStop' on 'CanvasGradient': The provided value (${offset}) is outside the range (0.0, 1.0).`, 'IndexSizeError');
    }
    if (!isCssColor(color)) {
      throw new DOMException(`Failed to execute 'addColorStop' on 'CanvasGradient': The value provided ('${color}') could not be parsed as a color.`, 'SyntaxError');
    }
    this.stops.push([Number(offset), String(color)]);
  }
}

/** CanvasPattern самописца: картинка, повтор ('repeat' | 'repeat-x' | 'repeat-y' | 'no-repeat') и своя матрица. */
export class CanvasPattern2D {
  transform: Mat = [...IDENTITY];
  constructor(readonly image: unknown, readonly repetition: string) {}
  setTransform(m?: Partial<Record<'a' | 'b' | 'c' | 'd' | 'e' | 'f', number>>) {
    this.transform = m ? [m.a ?? 1, m.b ?? 0, m.c ?? 0, m.d ?? 1, m.e ?? 0, m.f ?? 0] : [...IDENTITY];
  }
}

/** ImageBitmap самописца: только размеры; close() обнуляет их, как у настоящего. */
export class ImageBitmap2D {
  constructor(public width: number, public height: number) {}
  close() {
    this.width = 0;
    this.height = 0;
  }
}

const IMAGE_TYPES = '(CSSImageValue or HTMLCanvasElement or HTMLImageElement or HTMLVideoElement or ImageBitmap or OffscreenCanvas or SVGImageElement or VideoFrame)';

/**
 * Размер источника картинки для drawImage / createPattern / createImageBitmap. Источник — OffscreenCanvas, ImageBitmap,
 * холст среды или любая подставка `{ width, height }` (в тестах настоящих картинок нет). Не картинка → TypeError,
 * размер 0 → InvalidStateError — как в Chrome.
 */
function imageSize(src: unknown, method: string): [number, number] {
  const s = src as { width?: unknown; height?: unknown } | null;
  if (!s || typeof s !== 'object' || typeof s.width !== 'number' || typeof s.height !== 'number') {
    throw new TypeError(`Failed to execute '${method}' on 'CanvasRenderingContext2D': The provided value is not of type '${IMAGE_TYPES}'.`);
  }
  if (!s.width || !s.height) {
    throw new DOMException(`Failed to execute '${method}' on 'CanvasRenderingContext2D': The image argument has a width or height of 0.`, 'InvalidStateError');
  }
  return [s.width, s.height];
}

/** Как WebIDL `[EnforceRange] unsigned long`: отрицательное и не число → TypeError, дробь отбрасывается. */
function toUnsigned(v: unknown, what: string) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 0xffffffff) throw new TypeError(`Failed to ${what}: Value is outside the 'unsigned long' value range.`);
  return Math.trunc(n);
}

const RESIZE = new WeakMap<object, (w: number, h: number) => void>();

/**
 * OffscreenCanvas для тестов: getContext('2d') — самописец того же размера (один и тот же при повторном вызове),
 * другие типы — null. Запись width/height очищает холст и сбрасывает состояние контекста, как в браузере.
 * transferToImageBitmap — ImageBitmap2D того же размера, холст очищается.
 */
export class OffscreenCanvas2D {
  #w: number;
  #h: number;
  #ctx: Recorder | null = null;
  constructor(width: number, height: number) {
    this.#w = toUnsigned(width, "construct 'OffscreenCanvas'");
    this.#h = toUnsigned(height, "construct 'OffscreenCanvas'");
  }
  get width() {
    return this.#w;
  }
  set width(v: number) {
    this.#w = toUnsigned(v, "set the 'width' property on 'OffscreenCanvas'");
    if (this.#ctx) RESIZE.get(this.#ctx)!(this.#w, this.#h);
  }
  get height() {
    return this.#h;
  }
  set height(v: number) {
    this.#h = toUnsigned(v, "set the 'height' property on 'OffscreenCanvas'");
    if (this.#ctx) RESIZE.get(this.#ctx)!(this.#w, this.#h);
  }
  getContext(type: string) {
    if (type !== '2d') return null;
    return (this.#ctx ??= createRecorder(this.#w, this.#h, this));
  }
  transferToImageBitmap() {
    const bitmap = new ImageBitmap2D(this.#w, this.#h);
    if (this.#ctx) RESIZE.get(this.#ctx)!(this.#w, this.#h);
    return bitmap;
  }
  convertToBlob(options: { type?: string } = {}) {
    return Promise.resolve(new Blob([], { type: options.type ?? 'image/png' }));
  }
}

/** createImageBitmap для тестов: промис с ImageBitmap2D размера источника (или вырезки sw × sh). */
export function createImageBitmap2D(src: unknown, ...rest: unknown[]) {
  try {
    const [w, h] = src instanceof ImageData2D ? [src.width, src.height] : imageSize(src, 'createImageBitmap');
    const crop = rest.length >= 4 ? (rest.slice(2, 4) as number[]).map(Math.abs) : [w, h];
    return Promise.resolve(new ImageBitmap2D(crop[0], crop[1]));
  } catch (error) {
    return Promise.reject(error);
  }
}

/** Глобалы, которых нет в Node, но есть у кода ученика в браузере и в воркере: их 2D-версии для тестов и прогона сцен. */
export function canvasGlobals(): Record<string, unknown> {
  return {
    Path2D: Path2DRecorder,
    DOMMatrix: Matrix2D,
    ImageData: ImageData2D,
    OffscreenCanvas: OffscreenCanvas2D,
    ImageBitmap: ImageBitmap2D,
    CanvasGradient: CanvasGradient2D,
    CanvasPattern: CanvasPattern2D,
    createImageBitmap: createImageBitmap2D,
  };
}

// ---------- Путь ----------

/** Подпуть в координатах холста (матрица уже применена): точки и признак замкнутости. */
export interface SubPath {
  points: [number, number][];
  closed: boolean;
}

const SEG = 24; // отрезков на кривую Безье; дуга — по углу, но не меньше 8

/**
 * Построитель пути — общий для ctx и Path2D. `xf` — матрица, которой переводить точки (у ctx — текущая, у Path2D —
 * единичная: его точки переводятся при fill/stroke/isPointInPath).
 */
class PathBuilder {
  subpaths: SubPath[] = [];
  /** Последняя точка в собственных координатах (до матрицы) — нужна arcTo и кривым. */
  last: [number, number] | null = null;
  constructor(private xf: () => Mat) {}

  private cur() {
    return this.subpaths[this.subpaths.length - 1];
  }
  private push(x: number, y: number) {
    this.cur().points.push(apply(this.xf(), x, y));
    this.last = [x, y];
  }
  private ensure(x: number, y: number) {
    if (!this.last || !this.cur()) this.moveTo(x, y);
  }
  begin() {
    this.subpaths = [];
    this.last = null;
  }
  moveTo(x: number, y: number) {
    if (![x, y].every(Number.isFinite)) return;
    this.subpaths.push({ points: [], closed: false });
    this.push(x, y);
  }
  lineTo(x: number, y: number) {
    if (![x, y].every(Number.isFinite)) return;
    if (!this.last) return this.moveTo(x, y);
    this.push(x, y);
  }
  closePath() {
    const sp = this.cur();
    if (!sp || !this.last) return;
    sp.closed = true;
    // По спецификации новый подпуть начинается в первой точке закрытого
    const first = sp.points[0];
    const inv = invert(this.xf()) ?? IDENTITY;
    const [x, y] = apply(inv, first[0], first[1]);
    this.subpaths.push({ points: [first], closed: false });
    this.last = [x, y];
  }
  rect(x: number, y: number, w: number, h: number) {
    if (![x, y, w, h].every(Number.isFinite)) return;
    this.moveTo(x, y);
    this.push(x + w, y);
    this.push(x + w, y + h);
    this.push(x, y + h);
    this.closePath();
  }
  roundRect(x: number, y: number, w: number, h: number, radii: number | number[] | { x: number } = 0) {
    if (![x, y, w, h].every(Number.isFinite)) return;
    const list = (Array.isArray(radii) ? radii : [radii]).map((r) => (typeof r === 'number' ? r : (r?.x ?? 0)));
    if (list.some((r) => r < 0)) throw new RangeError("Failed to execute 'roundRect': radius is negative");
    // 1–4 значения, как border-radius: [все] [лв+пн, пв+лн] [лв, пв+лн, пн] [лв, пв, пн, лн]
    const [tl, tr, br, bl] =
      list.length === 1 ? [list[0], list[0], list[0], list[0]]
      : list.length === 2 ? [list[0], list[1], list[0], list[1]]
      : list.length === 3 ? [list[0], list[1], list[2], list[1]]
      : [list[0], list[1], list[2], list[3]];
    // Слишком большие радиусы уменьшаются пропорционально, чтобы не перекрываться
    const k = Math.min(1, Math.abs(w) / (tl + tr || Infinity), Math.abs(w) / (bl + br || Infinity), Math.abs(h) / (tl + bl || Infinity), Math.abs(h) / (tr + br || Infinity));
    const r = [tl * k, tr * k, br * k, bl * k];
    this.moveTo(x + r[0], y);
    this.arcPoints(x + w - r[1], y + r[1], r[1], -Math.PI / 2, 0);
    this.arcPoints(x + w - r[2], y + h - r[2], r[2], 0, Math.PI / 2);
    this.arcPoints(x + r[3], y + h - r[3], r[3], Math.PI / 2, Math.PI);
    this.arcPoints(x + r[0], y + r[0], r[0], Math.PI, Math.PI * 1.5);
    this.closePath();
  }
  /** Точки дуги от a0 на угол sweep (со знаком), в текущий подпуть. */
  private arcPoints(cx: number, cy: number, r: number, a0: number, a1: number, rx = r, ry = r, rot = 0) {
    const sweep = a1 - a0;
    const n = Math.max(8, Math.ceil((Math.abs(sweep) / (Math.PI * 2)) * 64));
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    for (let i = 0; i <= n; i++) {
      const a = a0 + (sweep * i) / n;
      const px = rx * Math.cos(a);
      const py = ry * Math.sin(a);
      const x = cx + px * cos - py * sin;
      const y = cy + px * sin + py * cos;
      if (i === 0) {
        if (!this.last) this.moveTo(x, y);
        else this.push(x, y);
      } else this.push(x, y);
    }
  }
  /** Угол дуги по правилам спецификации: полный круг, если разница ≥ 2π в сторону обхода, иначе — по модулю 2π. */
  private sweep(a0: number, a1: number, ccw: boolean) {
    const T = Math.PI * 2;
    if (!ccw && a1 - a0 >= T) return T;
    if (ccw && a0 - a1 >= T) return -T;
    let s = (a1 - a0) % T;
    if (!ccw && s < 0) s += T;
    if (ccw && s > 0) s -= T;
    return s;
  }
  arc(cx: number, cy: number, r: number, a0: number, a1: number, ccw = false) {
    if (![cx, cy, r, a0, a1].every(Number.isFinite)) return;
    if (r < 0) throw new DOMException(`Failed to execute 'arc': The radius provided (${r}) is negative.`, 'IndexSizeError');
    this.arcPoints(cx, cy, r, a0, a0 + this.sweep(a0, a1, !!ccw));
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, rot: number, a0: number, a1: number, ccw = false) {
    if (![cx, cy, rx, ry, rot, a0, a1].every(Number.isFinite)) return;
    if (rx < 0 || ry < 0) throw new DOMException("Failed to execute 'ellipse': radius is negative.", 'IndexSizeError');
    this.arcPoints(cx, cy, 0, a0, a0 + this.sweep(a0, a1, !!ccw), rx, ry, rot);
  }
  arcTo(x1: number, y1: number, x2: number, y2: number, r: number) {
    if (![x1, y1, x2, y2, r].every(Number.isFinite)) return;
    if (r < 0) throw new DOMException(`Failed to execute 'arcTo': The radius provided (${r}) is negative.`, 'IndexSizeError');
    this.ensure(x1, y1);
    const [x0, y0] = this.last!;
    const v1x = x0 - x1, v1y = y0 - y1, v2x = x2 - x1, v2y = y2 - y1;
    const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
    const cross = v1x * v2y - v1y * v2x;
    if ((x0 === x1 && y0 === y1) || (x1 === x2 && y1 === y2) || r === 0 || Math.abs(cross) < 1e-12) return this.lineTo(x1, y1);
    const cosT = (v1x * v2x + v1y * v2y) / (l1 * l2);
    const theta = Math.acos(Math.max(-1, Math.min(1, cosT)));
    const d = r / Math.tan(theta / 2);
    const t1: [number, number] = [x1 + (v1x / l1) * d, y1 + (v1y / l1) * d];
    const t2: [number, number] = [x1 + (v2x / l2) * d, y1 + (v2y / l2) * d];
    const bx = v1x / l1 + v2x / l2, by = v1y / l1 + v2y / l2;
    const bl = Math.hypot(bx, by);
    const h = r / Math.sin(theta / 2);
    const cx = x1 + (bx / bl) * h, cy = y1 + (by / bl) * h;
    const a0 = Math.atan2(t1[1] - cy, t1[0] - cx);
    const a1 = Math.atan2(t2[1] - cy, t2[0] - cx);
    this.lineTo(t1[0], t1[1]);
    // Короткая дуга между точками касания: сторона по знаку векторного произведения
    this.arcPoints(cx, cy, r, a0, a0 + this.sweep(a0, a1, cross > 0));
  }
  quadraticCurveTo(cx: number, cy: number, x: number, y: number) {
    if (![cx, cy, x, y].every(Number.isFinite)) return;
    this.ensure(cx, cy);
    const [x0, y0] = this.last!;
    for (let i = 1; i <= SEG; i++) {
      const t = i / SEG, u = 1 - t;
      this.push(u * u * x0 + 2 * u * t * cx + t * t * x, u * u * y0 + 2 * u * t * cy + t * t * y);
    }
  }
  bezierCurveTo(c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number) {
    if (![c1x, c1y, c2x, c2y, x, y].every(Number.isFinite)) return;
    this.ensure(c1x, c1y);
    const [x0, y0] = this.last!;
    for (let i = 1; i <= SEG; i++) {
      const t = i / SEG, u = 1 - t;
      const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
      this.push(a * x0 + b * c1x + c * c2x + d * x, a * y0 + b * c1y + c * c2y + d * y);
    }
  }
  /** Снимок: только подпути, где есть что рисовать (≥ 2 точек; одиночный moveTo и хвост после closePath — нет). */
  snapshot(m: Mat = IDENTITY): SubPath[] {
    return this.subpaths
      .filter((sp) => sp.points.length > 1)
      .map((sp) => ({ closed: sp.closed, points: sp.points.map(([x, y]) => apply(m, x, y)) }));
  }
}

const PATH_METHODS = ['moveTo', 'lineTo', 'closePath', 'rect', 'roundRect', 'arc', 'ellipse', 'arcTo', 'quadraticCurveTo', 'bezierCurveTo'] as const;

// Команды пути добавляются в прототип циклом ниже — здесь их типы
export interface Path2DRecorder {
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  closePath(): void;
  rect(x: number, y: number, w: number, h: number): void;
  roundRect(x: number, y: number, w: number, h: number, radii?: number | number[]): void;
  arc(cx: number, cy: number, r: number, a0: number, a1: number, ccw?: boolean): void;
  ellipse(cx: number, cy: number, rx: number, ry: number, rot: number, a0: number, a1: number, ccw?: boolean): void;
  arcTo(x1: number, y1: number, x2: number, y2: number, r: number): void;
  quadraticCurveTo(cx: number, cy: number, x: number, y: number): void;
  bezierCurveTo(c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number): void;
}

/** Path2D для тестов: те же команды пути; `path.commands` — что вызывали, `path.subpaths()` — точки. */
export class Path2DRecorder {
  readonly commands: { name: string; args: unknown[] }[] = [];
  private builder = new PathBuilder(() => IDENTITY);
  constructor(from?: Path2DRecorder | string) {
    if (typeof from === 'string') throw new TypeError('Path2D: строку SVG в тестовой среде не разобрать — построй путь командами');
    if (from instanceof Path2DRecorder) for (const c of from.commands) (this as unknown as Record<string, (...a: unknown[]) => void>)[c.name](...c.args);
  }
  addPath(other: Path2DRecorder, m?: { a: number; b: number; c: number; d: number; e: number; f: number }) {
    const mat: Mat = m ? [m.a, m.b, m.c, m.d, m.e, m.f] : IDENTITY;
    this.commands.push({ name: 'addPath', args: [other, m] });
    for (const sp of other.subpaths()) {
      this.builder.subpaths.push({ closed: sp.closed, points: sp.points.map(([x, y]) => apply(mat, x, y)) });
    }
    const lastSp = this.builder.subpaths[this.builder.subpaths.length - 1];
    this.builder.last = lastSp ? lastSp.points[lastSp.points.length - 1] : this.builder.last;
  }
  subpaths(m: Mat = IDENTITY) {
    return this.builder.snapshot(m);
  }
}
for (const name of PATH_METHODS) {
  (Path2DRecorder.prototype as unknown as Record<string, unknown>)[name] = function (this: Path2DRecorder, ...args: unknown[]) {
    this.commands.push({ name, args });
    ((this as unknown as { builder: PathBuilder }).builder[name] as (...a: unknown[]) => void)(...args);
  };
}

/** Число обходов пути вокруг точки (луч вправо, знак по направлению ребра); подпути замыкаются неявно. */
export function windingAt(subpaths: SubPath[], x: number, y: number) {
  let w = 0;
  for (const { points } of subpaths) {
    for (let i = 0; i < points.length; i++) {
      const [ax, ay] = points[i];
      const [bx, by] = points[(i + 1) % points.length];
      if (ay <= y) {
        if (by > y && (bx - ax) * (y - ay) - (x - ax) * (by - ay) > 0) w++;
      } else if (by <= y && (bx - ax) * (y - ay) - (x - ax) * (by - ay) < 0) w--;
    }
  }
  return w;
}

function onSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number, tol: number) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy)) <= tol;
}

// ---------- Контекст ----------

const STATE_DEFAULTS = {
  fillStyle: '#000000' as unknown,
  strokeStyle: '#000000' as unknown,
  lineWidth: 1,
  globalAlpha: 1,
  font: '10px sans-serif',
  textAlign: 'start',
  textBaseline: 'alphabetic',
  direction: 'inherit',
  lineCap: 'butt',
  lineJoin: 'miter',
  miterLimit: 10,
  lineDashOffset: 0,
  globalCompositeOperation: 'source-over',
  imageSmoothingEnabled: true,
  imageSmoothingQuality: 'low',
  shadowBlur: 0,
  shadowColor: 'rgba(0, 0, 0, 0)',
  shadowOffsetX: 0,
  shadowOffsetY: 0,
  filter: 'none',
};

type State = typeof STATE_DEFAULTS & { transform: Mat; lineDash: number[] };

/** Запись одного вызова: имя, аргументы и всё состояние контекста в этот момент. */
export interface RecordedCall {
  /** Имя метода: fillRect, arc, fillText… */
  name: string;
  args: unknown[];
  fillStyle: string;
  strokeStyle: string;
  lineWidth: number;
  globalAlpha: number;
  font: string;
  textAlign: string;
  textBaseline: string;
  lineCap: string;
  lineJoin: string;
  globalCompositeOperation: string;
  shadowBlur: number;
  /** Матрица преобразования [a, b, c, d, e, f] в момент вызова. */
  transform: Mat;
  lineDash: number[];
  /** Глубина стека save: 0 — ни одного несбалансированного save. */
  depth: number;
  /** fill / stroke / clip: подпути, которые рисуются (координаты холста, матрица применена). */
  path?: SubPath[];
  [key: string]: unknown;
}

const ENUMS: Partial<Record<keyof typeof STATE_DEFAULTS, string[]>> = {
  textAlign: ['start', 'end', 'left', 'right', 'center'],
  textBaseline: ['top', 'hanging', 'middle', 'alphabetic', 'ideographic', 'bottom'],
  imageSmoothingQuality: ['low', 'medium', 'high'],
  lineCap: ['butt', 'round', 'square'],
  lineJoin: ['round', 'bevel', 'miter'],
  globalCompositeOperation: [
    'source-over', 'source-in', 'source-out', 'source-atop', 'destination-over', 'destination-in', 'destination-out',
    'destination-atop', 'lighter', 'copy', 'xor', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'color-dodge',
    'color-burn', 'hard-light', 'soft-light', 'difference', 'exclusion', 'hue', 'saturation', 'color', 'luminosity',
  ],
};

/** Размер шрифта в px из строки font ('bold 14px sans-serif' → 14). */
const fontPx = (font: string) => {
  const m = /([\d.]+)px/.exec(font);
  return m ? parseFloat(m[1]) : 10;
};

export type Recorder = Record<string, unknown> & {
  calls: RecordedCall[];
  callsOf(name: string): RecordedCall[];
  reset(): void;
  /** Текущий путь (координаты холста). */
  currentPath(): SubPath[];
  /** Пиксели холста: RGBA, width · height · 4. Рисуют в них только fillRect, clearRect и putImageData. */
  pixels: Uint8ClampedArray;
  /** Глубина стека save. */
  readonly depth: number;
};

/**
 * Контекст 2D, который ничего не рисует, а записывает вызовы: `ctx.calls` — массив { name, args, fillStyle, transform, … }.
 * Любой метод, которого нет в настоящем CanvasRenderingContext2D, тоже запишется — тест проверяет нужные имена.
 * `ctx.callsOf('fillRect')` — вызовы одного метода; `ctx.reset()` — очистить запись (состояние и пиксели остаются).
 *
 * Как у настоящего контекста: save/restore — стек всех полей, матрицы и lineDash (путь в стек не входит); матрица
 * умножается справа; недопустимые значения (lineWidth ≤ 0, globalAlpha вне 0..1, неизвестный lineCap) молча
 * игнорируются; isPointInPath — по правилу nonzero/evenodd на точках пути; getImageData видит то, что нарисовали
 * fillRect (сплошным цветом, без поворота — с честным частичным покрытием пикселей), clearRect и putImageData.
 */
export function createRecorder(w0 = 480, h0 = 270, owner?: object): Recorder {
  let width = w0;
  let height = h0;
  const calls: RecordedCall[] = [];
  const fresh = (): State => ({ ...STATE_DEFAULTS, transform: [...IDENTITY], lineDash: [] });
  let state = fresh();
  const stack: State[] = [];
  const canvas = owner ?? { width, height };
  let pixels = new Uint8ClampedArray(width * height * 4);
  const path = new PathBuilder(() => state.transform);

  function record(name: string, args: unknown[], extra: Partial<RecordedCall> = {}) {
    const { transform, lineDash, ...rest } = state;
    calls.push({ name, args, ...(rest as Omit<State, 'transform' | 'lineDash'>), transform: [...transform], lineDash: [...lineDash], depth: stack.length, ...extra } as RecordedCall);
  }

  const setMatrix = (m: Mat) => {
    if (m.every(Number.isFinite)) state.transform = m;
  };

  /** Путь для fill/stroke/clip/isPointIn*: свой (Path2D) или текущий. */
  function pickPath(args: unknown[]): { subpaths: SubPath[]; rest: unknown[] } {
    if (args[0] instanceof Path2DRecorder) return { subpaths: args[0].subpaths(state.transform), rest: args.slice(1) };
    return { subpaths: path.snapshot(), rest: args };
  }

  // Пиксели: прямоугольник с частичным покрытием (как сглаживание у настоящего холста), смешивание source-over
  function paintRect(x: number, y: number, w: number, h: number, color: [number, number, number, number] | 'clear') {
    const m = state.transform;
    if (m[1] !== 0 || m[2] !== 0) return; // поворот и наклон — не рисуем в буфер, только запись
    let [x0, y0] = apply(m, x, y);
    let [x1, y1] = apply(m, x + w, y + h);
    if (x0 > x1) [x0, x1] = [x1, x0];
    if (y0 > y1) [y0, y1] = [y1, y0];
    const op = state.globalCompositeOperation;
    if (color !== 'clear' && op !== 'source-over' && op !== 'copy') return;
    for (let py = Math.max(0, Math.floor(y0)); py < Math.min(height, Math.ceil(y1)); py++) {
      const cy = Math.min(py + 1, y1) - Math.max(py, y0);
      for (let px = Math.max(0, Math.floor(x0)); px < Math.min(width, Math.ceil(x1)); px++) {
        const cover = (Math.min(px + 1, x1) - Math.max(px, x0)) * cy;
        if (cover <= 0) continue;
        const i = (py * width + px) * 4;
        if (color === 'clear') {
          // clearRect не сглаживает: пиксель очищается, если его центр внутри
          if (px + 0.5 >= x0 && px + 0.5 < x1 && py + 0.5 >= y0 && py + 0.5 < y1) pixels.fill(0, i, i + 4);
          continue;
        }
        const sa = color[3] * state.globalAlpha * cover;
        const da = pixels[i + 3] / 255;
        const keep = op === 'copy' ? 0 : da * (1 - sa);
        const oa = sa + keep;
        for (let k = 0; k < 3; k++) pixels[i + k] = oa ? Math.round((color[k] * sa + pixels[i + k] * keep) / oa) : 0;
        pixels[i + 3] = Math.round(oa * 255);
      }
    }
  }

  const own: Record<string, unknown> = {
    canvas,
    calls,
    callsOf: (name: string) => calls.filter((c) => c.name === name),
    reset: () => void (calls.length = 0),
    currentPath: () => path.snapshot(),
    get pixels() {
      return pixels;
    },
    get depth() {
      return stack.length;
    },

    // Состояние
    save: () => {
      stack.push({ ...state, transform: [...state.transform], lineDash: [...state.lineDash] });
      record('save', []);
    },
    restore: () => {
      // restore без парного save ничего не делает
      state = stack.pop() ?? state;
      record('restore', []);
    },
    setLineDash: (segments: number[]) => {
      if (!Array.isArray(segments) || segments.some((v) => !Number.isFinite(v) || v < 0)) return record('setLineDash', [segments]);
      state.lineDash = segments.length % 2 ? [...segments, ...segments] : [...segments];
      record('setLineDash', [segments]);
    },
    getLineDash: () => [...state.lineDash],

    // Матрица
    translate: (x: number, y: number) => {
      setMatrix(mul(state.transform, [1, 0, 0, 1, x, y]));
      record('translate', [x, y]);
    },
    rotate: (a: number) => {
      setMatrix(mul(state.transform, [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]));
      record('rotate', [a]);
    },
    scale: (x: number, y: number) => {
      setMatrix(mul(state.transform, [x, 0, 0, y, 0, 0]));
      record('scale', [x, y]);
    },
    transform: (a: number, b: number, c: number, d: number, e: number, f: number) => {
      setMatrix(mul(state.transform, [a, b, c, d, e, f]));
      record('transform', [a, b, c, d, e, f]);
    },
    setTransform: (...args: unknown[]) => {
      if (args.length === 0) setMatrix([...IDENTITY]);
      else if (typeof args[0] === 'object' && args[0]) {
        const m = args[0] as Partial<Record<'a' | 'b' | 'c' | 'd' | 'e' | 'f', number>>;
        setMatrix([m.a ?? 1, m.b ?? 0, m.c ?? 0, m.d ?? 1, m.e ?? 0, m.f ?? 0]);
      } else setMatrix(args.slice(0, 6) as Mat);
      record('setTransform', args);
    },
    resetTransform: () => {
      state.transform = [...IDENTITY];
      record('resetTransform', []);
    },
    getTransform: () => Matrix2D.fromMat(state.transform),

    // Путь
    beginPath: () => {
      path.begin();
      record('beginPath', []);
    },
    fill: (...args: unknown[]) => record('fill', args, { path: pickPath(args).subpaths }),
    stroke: (...args: unknown[]) => record('stroke', args, { path: pickPath(args).subpaths }),
    clip: (...args: unknown[]) => record('clip', args, { path: pickPath(args).subpaths }),
    isPointInPath: (...args: unknown[]) => {
      const { subpaths, rest } = pickPath(args);
      const [x, y, rule = 'nonzero'] = rest as [number, number, string?];
      if (![x, y].every(Number.isFinite)) return false;
      // точка на границе — внутри (как у браузеров)
      for (const sp of subpaths) {
        for (let i = 0; i < sp.points.length; i++) {
          const a = sp.points[i];
          const b = sp.points[(i + 1) % sp.points.length];
          if (onSegment(x, y, a[0], a[1], b[0], b[1], 1e-9)) return true;
        }
      }
      const w = windingAt(subpaths, x, y);
      return rule === 'evenodd' ? w % 2 !== 0 : w !== 0;
    },
    isPointInStroke: (...args: unknown[]) => {
      const { subpaths, rest } = pickPath(args);
      const [x, y] = rest as [number, number];
      // половина толщины линии в координатах холста (масштаб — средний по осям)
      const m = state.transform;
      const tol = (state.lineWidth / 2) * Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
      return subpaths.some((sp) =>
        sp.points.some((a, i) => {
          if (!sp.closed && i === sp.points.length - 1) return sp.points.length === 1 && Math.hypot(x - a[0], y - a[1]) <= tol;
          const b = sp.points[(i + 1) % sp.points.length];
          return onSegment(x, y, a[0], a[1], b[0], b[1], tol);
        }),
      );
    },

    // Прямоугольники сразу рисуют (и в буфер), путь не трогают
    fillRect: (x: number, y: number, w: number, h: number) => {
      const c = parseColor(state.fillStyle);
      if (c && [x, y, w, h].every(Number.isFinite)) paintRect(x, y, w, h, c);
      record('fillRect', [x, y, w, h]);
    },
    clearRect: (x: number, y: number, w: number, h: number) => {
      if ([x, y, w, h].every(Number.isFinite)) paintRect(x, y, w, h, 'clear');
      record('clearRect', [x, y, w, h]);
    },

    // Текст — ширина приблизительная: 0,6 размера шрифта на символ
    measureText: (text: string) => {
      const size = fontPx(state.font);
      const w = String(text).length * size * 0.6;
      return {
        width: w,
        actualBoundingBoxLeft: 0,
        actualBoundingBoxRight: w,
        actualBoundingBoxAscent: size * 0.72,
        actualBoundingBoxDescent: size * 0.2,
        fontBoundingBoxAscent: size * 0.8,
        fontBoundingBoxDescent: size * 0.2,
      };
    },

    // Градиенты и узоры: объекты для fillStyle / strokeStyle (в пиксели не рисуются, видны в записи)
    createLinearGradient: (...args: number[]) => {
      finite('createLinearGradient', 'CanvasRenderingContext2D', args, 4);
      record('createLinearGradient', args);
      return new CanvasGradient2D('linear', args.slice(0, 4).map(Number));
    },
    createRadialGradient: (...args: number[]) => {
      finite('createRadialGradient', 'CanvasRenderingContext2D', args, 6);
      for (const [i, name] of [[2, 'r0'], [5, 'r1']] as const) {
        if (args[i] < 0) throw new DOMException(`Failed to execute 'createRadialGradient' on 'CanvasRenderingContext2D': The ${name} provided is less than 0.`, 'IndexSizeError');
      }
      record('createRadialGradient', args);
      return new CanvasGradient2D('radial', args.slice(0, 6).map(Number));
    },
    createConicGradient: (...args: number[]) => {
      finite('createConicGradient', 'CanvasRenderingContext2D', args, 3);
      record('createConicGradient', args);
      return new CanvasGradient2D('conic', args.slice(0, 3).map(Number));
    },
    createPattern: (...args: unknown[]) => {
      if (args.length < 2) throw new TypeError(`Failed to execute 'createPattern' on 'CanvasRenderingContext2D': 2 arguments required, but only ${args.length} present.`);
      imageSize(args[0], 'createPattern');
      const repetition = args[1] === null || args[1] === '' ? 'repeat' : String(args[1]);
      if (!['repeat', 'repeat-x', 'repeat-y', 'no-repeat'].includes(repetition)) {
        throw new DOMException(`Failed to execute 'createPattern' on 'CanvasRenderingContext2D': The provided type ('${repetition}') is not one of 'repeat', 'no-repeat', 'repeat-x', or 'repeat-y'.`, 'SyntaxError');
      }
      record('createPattern', args);
      return new CanvasPattern2D(args[0], repetition);
    },

    // Картинки: только запись (пикселей источника у самописца нет) и проверки, как у Chrome
    drawImage: (...args: unknown[]) => {
      if (args.length < 3) throw new TypeError(`Failed to execute 'drawImage' on 'CanvasRenderingContext2D': 3 arguments required, but only ${args.length} present.`);
      if (![3, 5, 9].includes(args.length)) throw new TypeError("Failed to execute 'drawImage' on 'CanvasRenderingContext2D': Overload resolution failed.");
      imageSize(args[0], 'drawImage');
      record('drawImage', args);
    },

    // Пиксели
    createImageData: (a: number | ImageData2D, b?: number) => {
      record('createImageData', [a, b]);
      if (a instanceof ImageData2D) return new ImageData2D(a.width, a.height);
      return new ImageData2D(Math.abs(a), Math.abs(b ?? 0));
    },
    getImageData: (sx: number, sy: number, sw: number, sh: number) => {
      record('getImageData', [sx, sy, sw, sh]);
      if (!sw || !sh) throw new DOMException("Failed to execute 'getImageData': The source width is 0.", 'IndexSizeError');
      const out = new ImageData2D(Math.abs(sw), Math.abs(sh));
      for (let y = 0; y < out.height; y++) {
        for (let x = 0; x < out.width; x++) {
          const gx = sx + x, gy = sy + y;
          if (gx < 0 || gy < 0 || gx >= width || gy >= height) continue; // за краем — прозрачный чёрный
          const from = (gy * width + gx) * 4;
          out.data.set(pixels.subarray(from, from + 4), (y * out.width + x) * 4);
        }
      }
      return out;
    },
    putImageData: (...args: unknown[]) => {
      record('putImageData', args);
      const [img, dx, dy] = args as [ImageData2D, number, number];
      const [dirtyX, dirtyY, dirtyW, dirtyH] = args.length >= 7 ? (args.slice(3, 7) as number[]) : [0, 0, img.width, img.height];
      // putImageData не смотрит на матрицу, globalAlpha и режим наложения — пишет байты как есть
      for (let y = Math.max(0, dirtyY); y < Math.min(img.height, dirtyY + dirtyH); y++) {
        for (let x = Math.max(0, dirtyX); x < Math.min(img.width, dirtyX + dirtyW); x++) {
          const gx = Math.trunc(dx) + x, gy = Math.trunc(dy) + y;
          if (gx < 0 || gy < 0 || gx >= width || gy >= height) continue;
          const from = (y * img.width + x) * 4;
          const to = (gy * width + gx) * 4;
          // Холст хранит цвет, уже умноженный на альфу, в 8 битах: при малой альфе цвет теряет точность (как в Chrome)
          const a = img.data[from + 3];
          for (let k = 0; k < 3; k++) pixels[to + k] = a ? Math.round((Math.round((img.data[from + k] * a) / 255) * 255) / a) : 0;
          pixels[to + 3] = a;
        }
      }
    },
  };
  for (const name of PATH_METHODS) {
    own[name] = (...args: unknown[]) => {
      (path[name] as (...a: unknown[]) => void)(...args);
      record(name, args);
    };
  }

  const proxy = new Proxy(own, {
    get(target, prop) {
      if (typeof prop !== 'string') return undefined;
      if (prop in target) return target[prop];
      if (prop in state && prop !== 'transform' && prop !== 'lineDash') return state[prop as keyof State];
      return (...args: unknown[]) => record(prop, args);
    },
    set(target, prop, value) {
      if (typeof prop !== 'string') return false;
      if (prop === 'canvas' || prop === 'pixels') return true;
      if (prop in state && prop !== 'transform' && prop !== 'lineDash') {
        const key = prop as keyof typeof STATE_DEFAULTS;
        // Недопустимые значения настоящий контекст молча пропускает
        if ((key === 'lineWidth' || key === 'miterLimit') && !(typeof value === 'number' && value > 0 && Number.isFinite(value))) return true;
        if (key === 'globalAlpha' && !(typeof value === 'number' && value >= 0 && value <= 1)) return true;
        if ((key === 'shadowBlur' || key === 'shadowOffsetX' || key === 'shadowOffsetY' || key === 'lineDashOffset') && !Number.isFinite(value)) return true;
        if (key === 'shadowBlur' && value < 0) return true;
        if (ENUMS[key] && !ENUMS[key]!.includes(value)) return true;
        // Стиль — цвет CSS, градиент или узор; остальное (опечатка в цвете, {}) пропускается и стиль не меняется
        if ((key === 'fillStyle' || key === 'strokeStyle') && !(value instanceof CanvasGradient2D || value instanceof CanvasPattern2D || isCssColor(value))) return true;
        if (key === 'imageSmoothingEnabled') value = Boolean(value);
        (state as Record<string, unknown>)[key] = value;
      } else target[prop] = value;
      return true;
    },
  }) as Recorder;
  // Новый размер холста (OffscreenCanvas2D.width = …): чистый буфер, состояние по умолчанию, пустой стек и путь
  RESIZE.set(proxy, (w, h) => {
    width = w;
    height = h;
    pixels = new Uint8ClampedArray(width * height * 4);
    state = fresh();
    stack.length = 0;
    path.begin();
  });
  return proxy;
}
