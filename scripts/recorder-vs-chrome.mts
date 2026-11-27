// Сверка холста-самописца (src/engine/recorder.ts) с настоящим CanvasRenderingContext2D в Chrome.
// Каждый опыт — тело функции (ctx, Path2D) → значение; выполняется в Chrome на <canvas> и в Node на самописце.
// Запуск: npx tsx scripts/recorder-vs-chrome.mts
import { chromium } from 'playwright-core';
import { canvasGlobals, createRecorder } from '../src/engine/recorder';

const W = 40, H = 20;
// t(f) → 'ok' или имя ошибки (тексты у Chrome и самописца близки, но сравниваем только имя)
const ERR = `const t = (f) => { try { f(); return 'ok'; } catch (e) { return e.name; } };`;
const cases: Record<string, string> = {
  matrix: `ctx.translate(100, 50); ctx.rotate(Math.PI / 2); ctx.scale(2, 3); const m = ctx.getTransform(); return [m.a, m.b, m.c, m.d, m.e, m.f].map(v => +v.toFixed(6) + 0);`,
  saveRestore: `ctx.fillStyle = '#ff0000'; ctx.setLineDash([4]); ctx.save(); ctx.translate(5, 5); ctx.lineWidth = 7; ctx.setLineDash([1, 2]); ctx.restore(); ctx.restore(); const m = ctx.getTransform(); return [ctx.lineWidth, ctx.getLineDash(), m.e];`,
  invalid: `ctx.lineWidth = 0; ctx.lineWidth = -3; ctx.globalAlpha = 2; ctx.lineCap = 'pointy'; ctx.shadowBlur = -1; ctx.textAlign = 'middle'; return [ctx.lineWidth, ctx.globalAlpha, ctx.lineCap, ctx.shadowBlur, ctx.textAlign];`,
  star: `ctx.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 4 * Math.PI / 5; ctx.lineTo(20 + 9 * Math.cos(a), 10 + 9 * Math.sin(a)); } ctx.closePath(); return [ctx.isPointInPath(20, 10), ctx.isPointInPath(20, 10, 'evenodd'), ctx.isPointInPath(20, 3), ctx.isPointInPath(1, 1)];`,
  arcs: `const r = []; ctx.beginPath(); ctx.moveTo(20, 10); ctx.arc(20, 10, 8, 0, Math.PI / 2); ctx.closePath(); r.push(ctx.isPointInPath(24, 14), ctx.isPointInPath(16, 6)); ctx.beginPath(); ctx.moveTo(20, 10); ctx.arc(20, 10, 8, 0, Math.PI / 2, true); ctx.closePath(); r.push(ctx.isPointInPath(24, 14), ctx.isPointInPath(16, 6)); ctx.beginPath(); ctx.arc(20, 10, 8, 0, 7); r.push(ctx.isPointInPath(14, 10)); ctx.beginPath(); ctx.arc(20, 10, 8, 1, 0, true); r.push(ctx.isPointInPath(20, 16)); return r;`,
  arcTo: `ctx.beginPath(); ctx.moveTo(0, 0); ctx.arcTo(30, 0, 30, 20, 10); ctx.lineTo(30, 20); ctx.lineTo(0, 20); ctx.closePath(); return [ctx.isPointInPath(28, 2), ctx.isPointInPath(22, 2), ctx.isPointInPath(29.5, 12)];`,
  path2d: `const p = new Path2D(); p.rect(0, 0, 10, 10); ctx.translate(15, 0); return [ctx.isPointInPath(p, 17, 5), ctx.isPointInPath(p, 5, 5)];`,
  stroke: `ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(2, 10); ctx.lineTo(38, 10); return [ctx.isPointInStroke(20, 11.9), ctx.isPointInStroke(20, 12.6)];`,
  rectAA: `ctx.fillStyle = '#ff0000'; ctx.fillRect(0.5, 0, 2, 1); return Array.from(ctx.getImageData(0, 0, 4, 1).data);`,
  alpha: `ctx.fillStyle = 'rgb(0, 0, 255)'; ctx.fillRect(0, 0, 2, 1); ctx.globalAlpha = 0.5; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 1, 1); ctx.clearRect(1, 0, 1, 1); return Array.from(ctx.getImageData(-1, 0, 3, 1).data);`,
  scaledRect: `ctx.fillStyle = '#00ff00'; ctx.translate(1.25, 0); ctx.scale(0.5, 1); ctx.fillRect(0, 0, 3, 1); return Array.from(ctx.getImageData(0, 0, 4, 1).data);`,
  put: `const img = ctx.createImageData(2, 1); img.data.set([1, 2, 3, 4, 5, 6, 7, 8]); ctx.globalAlpha = 0.1; ctx.translate(50, 50); ctx.putImageData(img, 1, 0); const d = new ImageData(new Uint8ClampedArray(8).fill(9), 2); ctx.putImageData(d, 0, 0, 1, 0, 1, 1); return Array.from(ctx.getImageData(0, 0, 3, 1).data);`,
  premul: `const img = ctx.createImageData(8, 1); img.data.set([200, 100, 50, 128, 255, 7, 99, 3, 13, 250, 31, 77, 1, 2, 3, 255, 90, 91, 92, 1, 255, 255, 255, 0, 33, 66, 99, 200, 254, 127, 64, 129]); ctx.putImageData(img, 0, 0); return Array.from(ctx.getImageData(0, 0, 8, 1).data);`,
  dashOdd: `ctx.setLineDash([3, 1, 2]); ctx.setLineDash([1, -1]); return ctx.getLineDash();`,
  // Градиенты, узоры, drawImage, OffscreenCanvas (36/03): какие вызовы бросают и что именно (имя ошибки)
  gradients: `${ERR} const g = ctx.createLinearGradient(0, 0, 10, 0); return [t(() => ctx.createLinearGradient(NaN, 0, 1, 0)), t(() => ctx.createLinearGradient(0, 0, 1)), t(() => ctx.createRadialGradient(0, 0, -1, 0, 0, 5)), t(() => ctx.createRadialGradient(0, 0, 1, 0, 0, -5)), t(() => ctx.createConicGradient(0, 5, 5)), t(() => g.addColorStop(1.5, 'red')), t(() => g.addColorStop(-0.1, 'red')), t(() => g.addColorStop(NaN, 'red')), t(() => g.addColorStop(0.5, 'notacolor')), t(() => g.addColorStop(0, 'gold')), t(() => g.addColorStop(1, 'hsl(120 50% 50%)'))];`,
  styles: `const g = ctx.createRadialGradient(5, 5, 0, 5, 5, 5); ctx.fillStyle = g; const r = [ctx.fillStyle === g]; ctx.fillStyle = 'nonsense'; r.push(ctx.fillStyle === g); ctx.fillStyle = {}; r.push(ctx.fillStyle === g); ctx.strokeStyle = ctx.createPattern(new OffscreenCanvas(2, 2), 'repeat'); r.push(ctx.strokeStyle instanceof CanvasPattern); ctx.imageSmoothingEnabled = 0; ctx.imageSmoothingQuality = 'ultra'; r.push(ctx.imageSmoothingEnabled, ctx.imageSmoothingQuality); return r;`,
  patterns: `${ERR} const oc = new OffscreenCanvas(4, 2); return [t(() => ctx.createPattern(oc, 'repeat-x')), t(() => ctx.createPattern(oc, null)), t(() => ctx.createPattern(oc, '')), t(() => ctx.createPattern(oc)), t(() => ctx.createPattern(oc, 'diagonal')), t(() => ctx.createPattern(new OffscreenCanvas(0, 2), 'repeat')), t(() => ctx.createPattern({}, 'repeat'))];`,
  drawImage: `${ERR} const oc = new OffscreenCanvas(4, 2); return [t(() => ctx.drawImage(oc, 0, 0)), t(() => ctx.drawImage(oc, 0, 0, 1)), t(() => ctx.drawImage(oc, 0, 0, 2, 2)), t(() => ctx.drawImage(oc, 0, 0, 2, 2, 0, 0, 4, 4)), t(() => ctx.drawImage(oc, 0, 0, 2, 2, 0, 0)), t(() => ctx.drawImage({}, 0, 0)), t(() => ctx.drawImage(new OffscreenCanvas(0, 2), 0, 0)), t(() => ctx.drawImage(oc, NaN, 0)), t(() => ctx.drawImage(oc))];`,
  offscreen: `${ERR} const oc = new OffscreenCanvas(2.7, 3); const o = oc.getContext('2d'); const r = [oc.width, oc.height, o.canvas === oc, oc.getContext('2d') === o, oc.getContext('webgl'), t(() => new OffscreenCanvas(-1, 2))]; o.fillStyle = '#ff0000'; o.fillRect(0, 0, 2, 3); o.translate(3, 3); o.save(); oc.width = 5; const m = o.getTransform(); r.push(o.fillStyle, m.e, oc.width, oc.height, Array.from(o.getImageData(0, 0, 1, 1).data)); const b = oc.transferToImageBitmap(); r.push(b.width, b.height); b.close(); r.push(b.width); return r;`,
};

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
await page.setContent('<canvas></canvas>');
let bad = 0;
for (const [name, body] of Object.entries(cases)) {
  const real = await page.evaluate(({ body, W, H }) => {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    return new Function('ctx', 'Path2D', 'ImageData', 'OffscreenCanvas', 'CanvasPattern', body)(c.getContext('2d'), Path2D, ImageData, OffscreenCanvas, CanvasPattern);
  }, { body, W, H });
  const g = canvasGlobals();
  const mine = new Function('ctx', 'Path2D', 'ImageData', 'OffscreenCanvas', 'CanvasPattern', body)(createRecorder(W, H), g.Path2D, g.ImageData, g.OffscreenCanvas, g.CanvasPattern);
  const ok = JSON.stringify(real) === JSON.stringify(mine);
  if (!ok) bad++;
  console.log(ok ? '✓' : '✗', name, ok ? '' : `\n   chrome: ${JSON.stringify(real)}\n   мой:    ${JSON.stringify(mine)}`);
}

// Покрытие линии в PixelLineViz (src/components/viz/canvas/pixels.ts) против альфы после настоящего stroke
const { lineCoverage } = await import('../src/components/viz/canvas/pixels');
const lines: [number, number, number, number, number][] = [[8, 1, 8, 9, 1], [8.5, 1, 8.5, 9, 1], [8, 1, 8, 9, 2], [8.5, 1, 8.5, 9, 3], [2, 2, 14, 7, 1], [1.5, 8.5, 13, 1, 2.5]];
for (const [ax, ay, bx, by, lw] of lines) {
  const alpha = await page.evaluate(({ ax, ay, bx, by, lw }) => {
    const c = document.createElement('canvas');
    c.width = 16; c.height = 10;
    const ctx = c.getContext('2d')!;
    ctx.lineWidth = lw;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    return Array.from(ctx.getImageData(0, 0, 16, 10).data.filter((_, i) => i % 4 === 3));
  }, { ax, ay, bx, by, lw });
  const cov = lineCoverage(ax, ay, bx, by, lw);
  const diff = Math.max(...alpha.map((a, i) => Math.abs(a / 255 - cov[i])));
  const ok = diff < 0.12;
  if (!ok) bad++;
  console.log(ok ? '✓' : '✗', `линия (${ax}, ${ay}) → (${bx}, ${by}), толщина ${lw}: наибольшая разница ${(diff * 100).toFixed(1)} %`);
}
await browser.close();
console.log(bad ? `расхождений: ${bad}` : 'всё совпало');
process.exit(bad ? 1 : 0);
