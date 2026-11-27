import { chromium } from 'playwright-core';
import { fitViewBox, arcCenter, arcPoint, parsePath, toAbsolute } from '../src/components/viz/canvas/svggeom.ts';
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage();
await p.setContent('<body style="margin:0"></body>');
let bad = 0, n = 0;
const aligns = ['none','xMinYMin','xMidYMin','xMaxYMin','xMinYMid','xMidYMid','xMaxYMid','xMinYMax','xMidYMax','xMaxYMax'];
const cases: any[] = [];
for (const al of aligns) for (const sl of [false, true]) for (const [w,h,vb] of [[300,150,[0,0,100,100]],[120,240,[-10,20,200,100]],[200,200,[5,5,50,80]]] as any) cases.push({al, sl, w, h, vb});
const got = await p.evaluate(`(${String((cs: any[]) => cs.map(c => {
  document.body.innerHTML = '';
  const s = document.createElementNS('http://www.w3.org/2000/svg','svg');
  s.setAttribute('width', c.w); s.setAttribute('height', c.h); s.setAttribute('viewBox', c.vb.join(' '));
  s.setAttribute('preserveAspectRatio', c.al + (c.sl && c.al !== 'none' ? ' slice' : ' meet'));
  s.style.display = 'block';
  const g = document.createElementNS('http://www.w3.org/2000/svg','g'); s.appendChild(g); document.body.appendChild(s);
  const m = g.getScreenCTM()!; return [m.a, m.d, m.e, m.f];
}))})(${JSON.stringify(cases)})`) as number[][];
cases.forEach((c, i) => { n++; const f = fitViewBox({x:c.vb[0],y:c.vb[1],w:c.vb[2],h:c.vb[3]}, c.w, c.h, c.al, c.sl);
  const m = [f.sx, f.sy, f.tx, f.ty]; if (m.some((v, k) => Math.abs(v - got[i][k]) > 1e-3)) { bad++; console.log('fit', c, m, got[i]); } });
// дуги: точки на длине пути против модели — сравниваем середину и конец
const arcs: any[] = [];
for (const [x1,y1,rx,ry,rot,x2,y2] of [[10,50,40,25,0,90,50],[10,10,30,60,30,80,70],[0,0,5,5,0,100,0],[20,80,50,30,-45,70,20]])
  for (const L of [0,1]) for (const Sw of [0,1]) arcs.push([x1,y1,rx,ry,rot,L,Sw,x2,y2]);
const pts = await p.evaluate(`(${String((as: any[]) => as.map(a => {
  const e = document.createElementNS('http://www.w3.org/2000/svg','path');
  e.setAttribute('d', 'M' + a[0] + ' ' + a[1] + ' A' + a.slice(2).join(' '));
  const L = e.getTotalLength(); const q = e.getPointAtLength(L / 2); return [q.x, q.y, L];
}))})(${JSON.stringify(arcs)})`) as number[][];
arcs.forEach((a, i) => { n++; const c = arcCenter(...(a as [number,number,number,number,number,number,number,number,number]))!;
  // середина по длине = середина по параметру только у окружности; для эллипса сверяем, что точка Chrome лежит на нашем эллипсе и на нужной стороне
  const phi = a[4] * Math.PI / 180, dx = pts[i][0] - c.cx, dy = pts[i][1] - c.cy;
  const ex = Math.cos(phi) * dx + Math.sin(phi) * dy, ey = -Math.sin(phi) * dx + Math.cos(phi) * dy;
  const on = (ex / c.rx) ** 2 + (ey / c.ry) ** 2;
  const mid = arcPoint(c, a[4], 0.5); const side = Math.sign((a[7]-a[0])*(mid[1]-a[1]) - (a[8]-a[1])*(mid[0]-a[0])); const sideC = Math.sign((a[7]-a[0])*(pts[i][1]-a[1]) - (a[8]-a[1])*(pts[i][0]-a[0]));
  if (Math.abs(on - 1) > 0.02 || side !== sideC) { bad++; console.log('arc', a, c, pts[i], on); } });
n++; const abs = toAbsolute(parsePath('m10 10 l5 0 5 5h-10z M1.5.5-2e1 3 a5 5 0 1010 10'));
console.log(JSON.stringify(abs));
console.log(`${n - bad}/${n}`);
await b.close();
