import { describe, expect, it } from 'vitest';
import { CanvasGradient2D, CanvasPattern2D, canvasGlobals, createImageBitmap2D, createRecorder, ImageData2D, Matrix2D, OffscreenCanvas2D, Path2DRecorder, windingAt } from './recorder';

type Ctx = CanvasRenderingContext2D & ReturnType<typeof createRecorder>;
const make = (w = 20, h = 10) => createRecorder(w, h) as unknown as Ctx;
const round = (m: number[]) => m.map((v) => Math.round(v * 1e6) / 1e6 + 0);

describe('самописец: матрица', () => {
  it('translate · rotate · scale умножаются справа, запись хранит матрицу на момент вызова', () => {
    const ctx = make();
    ctx.translate(100, 50);
    ctx.rotate(Math.PI / 2);
    ctx.scale(2, 3);
    ctx.fillRect(1, 0, 1, 1);
    // x' = a·x + c·y + e: после поворота на 90° ось x смотрит вниз, масштаб 2 по x, 3 по y
    expect(round(ctx.calls.at(-1)!.transform)).toEqual([0, 2, -3, 0, 100, 50]);
    const m = ctx.getTransform();
    expect(m.transformPoint({ x: 1, y: 0 })).toMatchObject({ x: 100, y: 52 });
    expect(round((m.inverse().multiply(m) as unknown as Matrix2D).toMat())).toEqual([1, 0, 0, 1, 0, 0]);
  });

  it('save/restore возвращают матрицу, стиль и lineDash; путь в стек не входит', () => {
    const ctx = make();
    ctx.fillStyle = 'red';
    ctx.setLineDash([4]);
    ctx.save();
    ctx.translate(5, 5);
    ctx.fillStyle = 'blue';
    ctx.setLineDash([1, 2]);
    ctx.moveTo(0, 0);
    ctx.lineTo(10, 0);
    expect(ctx.depth).toBe(1);
    ctx.restore();
    expect(ctx.fillStyle).toBe('red');
    expect(ctx.getLineDash()).toEqual([4, 4]); // нечётный список удваивается
    expect(ctx.getTransform().isIdentity).toBe(true);
    // точки пути записаны с матрицей того момента — после restore они на месте
    expect(ctx.currentPath()[0].points).toEqual([[5, 5], [15, 5]]);
    ctx.restore(); // лишний restore — ничего
    expect(ctx.depth).toBe(0);
  });

  it('setTransform заменяет матрицу (числа и объект), resetTransform — единичная', () => {
    const ctx = make();
    ctx.scale(3, 3);
    ctx.setTransform(1, 0, 0, 1, 7, 8);
    expect((ctx.getTransform() as unknown as Matrix2D).toMat()).toEqual([1, 0, 0, 1, 7, 8]);
    ctx.setTransform(new Matrix2D([2, 0, 0, 2, 0, 0]) as unknown as DOMMatrix);
    expect(ctx.getTransform().a).toBe(2);
    ctx.resetTransform();
    expect(ctx.getTransform().isIdentity).toBe(true);
  });

  it('DOMMatrix: rotate в градусах, translate/scale возвращают новую матрицу', () => {
    const m = new Matrix2D().translate(10, 0).rotate(90);
    expect(m.transformPoint({ x: 1, y: 0 })).toMatchObject({ x: 10, y: 1 });
    expect(new Matrix2D().isIdentity).toBe(true);
  });
});

describe('самописец: поля состояния', () => {
  it('все поля попадают в запись; недопустимые значения молча пропускаются', () => {
    const ctx = make();
    ctx.lineWidth = 0;
    ctx.lineWidth = -3;
    ctx.globalAlpha = 2;
    ctx.lineCap = 'pointy' as CanvasLineCap;
    ctx.font = 'bold 20px serif';
    ctx.textAlign = 'center';
    ctx.globalCompositeOperation = 'lighter';
    ctx.shadowBlur = 8;
    ctx.fillText('hi', 0, 0);
    const c = ctx.calls[0];
    expect(c).toMatchObject({ lineWidth: 1, globalAlpha: 1, lineCap: 'butt', font: 'bold 20px serif', textAlign: 'center', globalCompositeOperation: 'lighter', shadowBlur: 8 });
    expect(ctx.measureText('abc').width).toBe(36); // 0,6 · 20 · 3
  });
});

describe('самописец: путь', () => {
  it('fill и stroke получают снимок пути; без beginPath старые фигуры остаются в пути', () => {
    const ctx = make();
    ctx.rect(0, 0, 2, 2);
    ctx.stroke();
    ctx.rect(5, 0, 2, 2);
    ctx.stroke();
    expect(ctx.callsOf('stroke').map((c) => c.path!.length)).toEqual([1, 2]);
  });

  it('isPointInPath: nonzero и evenodd на звезде, дуга, Path2D с матрицей', () => {
    const ctx = make(200, 200);
    // Пятиконечная звезда одним контуром: центр обходится дважды
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5;
      ctx.lineTo(100 + 80 * Math.cos(a), 100 + 80 * Math.sin(a));
    }
    ctx.closePath();
    expect(windingAt(ctx.currentPath(), 100, 100)).toBe(2);
    expect(ctx.isPointInPath(100, 100)).toBe(true);
    expect(ctx.isPointInPath(100, 100, 'evenodd')).toBe(false);
    expect(ctx.isPointInPath(100, 30)).toBe(true); // верхний луч
    expect(ctx.isPointInPath(5, 5)).toBe(false);

    ctx.beginPath();
    ctx.arc(50, 50, 10, 0, Math.PI * 2);
    expect(ctx.isPointInPath(58, 50)).toBe(true);
    expect(ctx.isPointInPath(61, 50)).toBe(false);

    const p = new Path2DRecorder();
    p.rect(0, 0, 10, 10);
    ctx.translate(100, 0);
    expect(ctx.isPointInPath(p as unknown as Path2D, 105, 5)).toBe(true);
    expect(ctx.isPointInPath(p as unknown as Path2D, 5, 5)).toBe(false);
  });

  it('arc: полный круг при разнице ≥ 2π, иначе по модулю; против часовой — в другую сторону', () => {
    const ctx = make(100, 100);
    ctx.beginPath();
    ctx.moveTo(50, 50);
    ctx.arc(50, 50, 20, 0, Math.PI / 2); // четверть: от (70, 50) к (50, 70) через правый нижний угол
    ctx.closePath();
    expect(ctx.isPointInPath(60, 60)).toBe(true);
    expect(ctx.isPointInPath(40, 40)).toBe(false);
    ctx.beginPath();
    ctx.moveTo(50, 50);
    ctx.arc(50, 50, 20, 0, Math.PI / 2, true); // три четверти — другая сторона
    ctx.closePath();
    expect(ctx.isPointInPath(60, 60)).toBe(false);
    expect(ctx.isPointInPath(40, 40)).toBe(true);
  });

  it('arcTo скругляет угол: дуга касается обеих сторон', () => {
    const ctx = make(100, 100);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arcTo(50, 0, 50, 50, 20);
    const pts = ctx.currentPath()[0].points;
    expect(round(pts[1])).toEqual([30, 0]); // точка касания на первой стороне: 50 − 20
    expect(round(pts.at(-1)!)).toEqual([50, 20]); // и на второй
  });

  it('isPointInStroke: в пределах половины толщины', () => {
    const ctx = make(100, 100);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(10, 10);
    ctx.lineTo(90, 10);
    expect(ctx.isPointInStroke(50, 12)).toBe(true);
    expect(ctx.isPointInStroke(50, 12.5)).toBe(false);
  });
});

describe('самописец: пиксели', () => {
  it('fillRect с частичным покрытием: край на 0,5 даёт половину альфы', () => {
    const ctx = make(4, 1);
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(0.5, 0, 2, 1);
    const d = ctx.getImageData(0, 0, 4, 1).data;
    expect([...d]).toEqual([255, 0, 0, 128, 255, 0, 0, 255, 255, 0, 0, 128, 0, 0, 0, 0]);
  });

  it('globalAlpha и наложение source-over; clearRect; за краем — прозрачный', () => {
    const ctx = make(2, 1);
    ctx.fillStyle = 'rgb(0, 0, 255)';
    ctx.fillRect(0, 0, 2, 1);
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 1, 1);
    ctx.clearRect(1, 0, 1, 1);
    expect([...ctx.getImageData(-1, 0, 3, 1).data]).toEqual([0, 0, 0, 0, 128, 128, 255, 255, 0, 0, 0, 0]);
  });

  it('putImageData пишет байты как есть (без матрицы и альфы), с прямоугольником «грязи»', () => {
    const ctx = make(3, 1);
    const img = ctx.createImageData(2, 1);
    img.data.set([1, 2, 3, 255, 5, 6, 7, 255]);
    ctx.globalAlpha = 0.1;
    ctx.translate(50, 50);
    ctx.putImageData(img, 1, 0);
    expect([...ctx.getImageData(0, 0, 3, 1).data]).toEqual([0, 0, 0, 0, 1, 2, 3, 255, 5, 6, 7, 255]);
    ctx.putImageData(new ImageData2D(new Uint8ClampedArray(8).fill(9), 2) as unknown as ImageData, 0, 0, 1, 0, 1, 1);
    expect([...ctx.getImageData(0, 0, 3, 1).data]).toEqual([0, 0, 0, 0, 0, 0, 0, 9, 5, 6, 7, 255]);
    // ↑ цвет 9 при альфе 9 пропал: холст хранит r·a/255 в 8 битах (premultiplied), 9·9/255 ≈ 0,3 → 0 — как в Chrome
  });

  it('Uint8ClampedArray зажимает значения', () => {
    const img = new ImageData2D(1, 1);
    img.data[0] = 300;
    img.data[1] = -5;
    img.data[2] = 1.5;
    expect([...img.data]).toEqual([255, 0, 2, 0]);
  });
});

describe('самописец: градиенты, узоры, картинки (36/03)', () => {
  const g = canvasGlobals() as { OffscreenCanvas: typeof OffscreenCanvas2D; createImageBitmap: typeof createImageBitmap2D };
  const errName = (f: () => unknown) => {
    try {
      f();
      return 'ok';
    } catch (e) {
      return (e as Error).name;
    }
  };

  it('градиент помнит вид, числа и точки; ошибки — как в Chrome', () => {
    const ctx = make();
    const lin = ctx.createLinearGradient(0, 0, 100, 0) as unknown as CanvasGradient2D;
    lin.addColorStop(0, 'gold');
    lin.addColorStop(1, '#00f');
    expect([lin.kind, lin.args, lin.stops]).toEqual(['linear', [0, 0, 100, 0], [[0, 'gold'], [1, '#00f']]]);
    expect((ctx.createConicGradient(Math.PI, 5, 5) as unknown as CanvasGradient2D).kind).toBe('conic');
    expect(errName(() => ctx.createRadialGradient(0, 0, -1, 0, 0, 5))).toBe('IndexSizeError');
    expect(errName(() => ctx.createLinearGradient(NaN, 0, 1, 0))).toBe('TypeError');
    expect(errName(() => lin.addColorStop(1.5, 'red'))).toBe('IndexSizeError');
    expect(errName(() => lin.addColorStop(0.5, 'notacolor'))).toBe('SyntaxError');
  });

  it('fillStyle принимает градиент и узор, неверное значение пропускает; запись хранит объект', () => {
    const ctx = make();
    const grad = ctx.createLinearGradient(0, 0, 10, 0);
    ctx.fillStyle = grad;
    ctx.fillStyle = 'nonsense';
    ctx.fillStyle = {} as string;
    ctx.fillRect(0, 0, 4, 4);
    expect(ctx.calls.at(-1)!.fillStyle).toBe(grad);
    // градиент в пиксели не рисуется: буфер пуст
    expect(Math.max(...ctx.pixels)).toBe(0);
    const pat = ctx.createPattern(new g.OffscreenCanvas(2, 2) as unknown as OffscreenCanvas, null) as unknown as CanvasPattern2D;
    expect(pat.repetition).toBe('repeat');
    expect(errName(() => ctx.createPattern(new g.OffscreenCanvas(2, 0) as unknown as OffscreenCanvas, 'repeat'))).toBe('InvalidStateError');
    expect(errName(() => ctx.createPattern(new g.OffscreenCanvas(2, 2) as unknown as OffscreenCanvas, 'diagonal'))).toBe('SyntaxError');
  });

  it('drawImage: 3, 5 и 9 аргументов, источник — OffscreenCanvas или подставка { width, height }', () => {
    const ctx = make();
    const sheet = { width: 64, height: 16 } as unknown as CanvasImageSource;
    ctx.drawImage(sheet, 16, 0, 16, 16, 10, 20, 32, 32);
    expect(ctx.callsOf('drawImage')[0].args.slice(1)).toEqual([16, 0, 16, 16, 10, 20, 32, 32]);
    expect(errName(() => (ctx.drawImage as (...a: unknown[]) => void)(sheet, 0, 0, 1))).toBe('TypeError');
    expect(errName(() => ctx.drawImage({} as CanvasImageSource, 0, 0))).toBe('TypeError');
  });

  it('OffscreenCanvas: один контекст, новый размер чистит холст и состояние; createImageBitmap — размер вырезки', async () => {
    const oc = new g.OffscreenCanvas(2.7, 3);
    const o = oc.getContext('2d') as unknown as Ctx;
    expect([oc.width, oc.getContext('2d') === (o as unknown), o.canvas === (oc as unknown), oc.getContext('webgl')]).toEqual([2, true, true, null]);
    o.fillStyle = '#ff0000';
    o.fillRect(0, 0, 2, 3);
    o.translate(3, 3);
    oc.width = 5;
    expect([o.fillStyle, o.getTransform().e, [...o.getImageData(0, 0, 1, 1).data]]).toEqual(['#000000', 0, [0, 0, 0, 0]]);
    expect(o.pixels.length).toBe(5 * 3 * 4);
    const bmp = await g.createImageBitmap(oc, 0, 0, 4, 1);
    expect([bmp.width, bmp.height]).toEqual([4, 1]);
  });
});
