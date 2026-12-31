// 영수증 글자 읽기. 사진은 이 기기 밖으로 나가지 않는다.
// 글자 위치 찾기(det)와 글자 읽기(rec) 모델은 PaddleOCR(Apache-2.0), 실행은 ONNX Runtime Web(MIT)
import * as ort from './ort.wasm.bundle.min.mjs?v=2';

let det, rec, chars;
const say = (type, more) => postMessage({type, ...more});

// 스트림을 끝까지 읽어 한 덩어리로 잇는다. Blob은 메모리가 작은 기기에서 실패할 수 있어 쓰지 않는다
async function join(stream, on) {
  const parts = []; let n = 0;
  for (const r = stream.getReader();;) { const {done, value} = await r.read(); if (done) break; parts.push(value); n += value.length; on && on(n); }
  const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out;
}
async function once({url, size}, on) {
  const res = await fetch(url); if (!res.ok) throw new Error(res.status);
  const b = await join(res.body, on); if (b.length < size) throw new Error(`${size} 중 ${b.length}만 받음`); return b;
}
// 중간에 끊기거나 덜 받으면 두 번까지 다시 받는다
async function get(f, on, left = 2) {
  try { return await once(f, on); } catch (e) { if (!left) throw new Error(`${f.url.split('/').pop().split('?')[0]} 받기 실패 (${e.message})`); await new Promise(ok => setTimeout(ok, (3-left)*700)); return get(f, on, left-1); }
}
// 압축된 파일이면 푼다(서버가 미리 풀어 보내기도 한다)
async function unzip(...parts) {
  if (parts[0][0] !== 0x1f || parts[0][1] !== 0x8b) return parts.length === 1 ? parts[0] : join(new ReadableStream({start(c) { parts.forEach(p => c.enqueue(p)); c.close(); }}));
  const z = new DecompressionStream('gzip'), w = z.writable.getWriter();
  const put = (async () => { for (const p of parts) await w.write(p); await w.close(); })(); put.catch(() => {});
  try { return await join(z.readable); } catch (e) { throw new Error('압축 풀기 실패 (' + e.message + ')'); }
}

async function load(cfg) {
  const sizes = cfg.files.map(f => f.size), all = sizes.reduce((a,b) => a+b, 0), got = sizes.map(() => 0);
  const p = await Promise.all(cfg.files.map((f,i) => get(f, n => { got[i] = Math.min(n, sizes[i]); say('load', {part:got.reduce((a,b) => a+b, 0)/all}); })));
  const bufs = [await unzip(p[0]), await unzip(p[1]), await unzip(p[2], p[3])]; // 4MB가 넘는 read는 둘로 나눠 받아 잇는다
  say('load', {part:1}); ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = bufs[0]; ort.env.logLevel = 'error';
  const opt = {executionProviders:['wasm'], graphOptimizationLevel:'all'};
  det = await ort.InferenceSession.create(bufs[1], opt); rec = await ort.InferenceSession.create(bufs[2], opt);
  // 사전 파일의 첫 줄이 '글자 없음' 자리다
  chars = new TextDecoder().decode(p[4]).replace(/\r/g,'').split('\n');
}

const canvas = (w,h) => { const c = new OffscreenCanvas(w,h), x = c.getContext('2d', {willReadFrequently:true}); x.imageSmoothingQuality = 'high'; return [c,x]; };
function tensor(x, w, h, mean, std) {
  const p = x.getImageData(0,0,w,h).data, n = w*h, t = new Float32Array(n*3);
  for (let i = 0, j = 0; i < n; i++, j += 4) { t[i] = (p[j+2]/255 - mean[0])/std[0]; t[n+i] = (p[j+1]/255 - mean[1])/std[1]; t[2*n+i] = (p[j]/255 - mean[2])/std[2]; }
  return new ort.Tensor('float32', t, [1,3,h,w]);
}

// 사진의 한 부분(sx,sy,sw,sh)을 scale 배로 줄여 글자 상자를 찾는다. 상자는 원본 좌표의 {cx,cy,w,h,a}
async function find(img, [sx,sy,sw,sh], scale) {
  const w = Math.max(32, Math.round(sw*scale/32)*32), h = Math.max(32, Math.round(sh*scale/32)*32), [,x] = canvas(w,h);
  x.fillStyle = '#fff'; x.fillRect(0,0,w,h); x.drawImage(img, sx,sy,sw,sh, 0,0,w,h);
  const out = await det.run({[det.inputNames[0]]:tensor(x, w, h, [.485,.456,.406], [.229,.224,.225])}), map = out[det.outputNames[0]].data;
  const seen = new Uint8Array(w*h), st = new Int32Array(w*h), boxes = [], kx = sw/w, ky = sh/h;
  for (let s = 0; s < w*h; s++) {
    if (seen[s] || map[s] < .3) continue;
    let top = 0, n = 0, sum = 0; const rowL = new Map(), rowR = new Map(); st[top++] = s; seen[s] = 1;
    while (top) {
      const p = st[--top], px = p % w, py = (p-px)/w; n++; sum += map[p];
      if (!(rowL.get(py) <= px)) rowL.set(py, px); if (!(rowR.get(py) >= px)) rowR.set(py, px);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const qx = px+dx, qy = py+dy; if (qx < 0 || qy < 0 || qx >= w || qy >= h) continue; const q = qy*w+qx; if (!seen[q] && map[q] >= .3) { seen[q] = 1; st[top++] = q; } }
    }
    if (n < 12 || sum/n < .5) continue;
    const pts = []; for (const [y,l] of rowL) { pts.push([l*kx, y*ky], [(rowR.get(y)+1)*kx, y*ky], [l*kx, (y+1)*ky], [(rowR.get(y)+1)*kx, (y+1)*ky]); }
    const b = minRect(pts), d = b.w*b.h*1.6/(2*(b.w+b.h)); b.w += 2*d; b.h += 2*d; b.cx += sx; b.cy += sy; boxes.push(b);
  }
  return boxes;
}
// 점들을 감싸는 가장 작은 기울어진 네모
function minRect(pts) {
  pts.sort((a,b) => a[0]-b[0] || a[1]-b[1]); const cr = (o,a,b) => (a[0]-o[0])*(b[1]-o[1]) - (a[1]-o[1])*(b[0]-o[0]);
  const half = ps => { const h = []; for (const p of ps) { while (h.length > 1 && cr(h.at(-2), h.at(-1), p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  const hull = [...half(pts), ...half(pts.slice().reverse())]; let best;
  hull.forEach((p,i) => {
    const q = hull[(i+1) % hull.length]; let a = Math.atan2(q[1]-p[1], q[0]-p[0]); a -= Math.round(a/(Math.PI/2))*Math.PI/2;
    const c = Math.cos(a), s = Math.sin(a); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x,y] of hull) { const u = x*c+y*s, v = y*c-x*s; x0 = Math.min(x0,u); x1 = Math.max(x1,u); y0 = Math.min(y0,v); y1 = Math.max(y1,v); }
    const area = (x1-x0)*(y1-y0); if (!best || area < best.area) { const u = (x0+x1)/2, v = (y0+y1)/2; best = {area, cx:u*c-v*s, cy:u*s+v*c, w:x1-x0, h:y1-y0, a}; }
  });
  return best;
}
const median = a => a.length ? a.slice().sort((x,y) => x-y)[a.length >> 1] : 0;

async function read(img, b) {
  const H = 48, W = Math.max(48, Math.min(1600, Math.ceil(b.w*H/b.h/8)*8)), [,x] = canvas(W,H);
  x.setTransform(1,0,0,1,W/2,H/2); x.scale(W/b.w, H/b.h); x.rotate(-b.a); x.translate(-b.cx,-b.cy);
  // 필요한 부분만 잘라 그린다
  const r = Math.hypot(b.w,b.h)/2+4, sx = Math.max(0, b.cx-r), sy = Math.max(0, b.cy-r), sw = Math.min(img.width-sx, 2*r), sh = Math.min(img.height-sy, 2*r);
  x.drawImage(img, sx,sy,sw,sh, sx,sy,sw,sh); x.setTransform(1,0,0,1,0,0);
  const out = await rec.run({[rec.inputNames[0]]:tensor(x, W, H, [.5,.5,.5], [.5,.5,.5])}), o = out[rec.outputNames[0]], [,T,C] = o.dims, d = o.data;
  let last = 0, s = '', c = 0, n = 0;
  for (let t = 0; t < T; t++) { let m = 0, v = -1; for (let i = 0, k = t*C; i < C; i++) if (d[k+i] > v) { v = d[k+i]; m = i; } if (m && m !== last) { s += chars[m] ?? ''; c += v; n++; } last = m; }
  return {s:s.trim(), c:n ? c/n : 0};
}

// 기울기를 바로잡은 좌표에서 같은 높이에 있는 상자끼리 한 줄로 묶는다
function lines(bs) {
  const a = median(bs.filter(b => b.w > b.h*4).map(b => b.a)), c = Math.cos(a), s = Math.sin(a), h = median(bs.map(b => b.h));
  const it = bs.map(b => ({...b, x:b.cx*c+b.cy*s, y:b.cy*c-b.cx*s})).sort((p,q) => p.y-q.y), out = [];
  for (const b of it) {
    // 원근 때문에 줄이 휘므로 바로 왼쪽이나 오른쪽 이웃과 높이를 견준다
    let best, d0 = 1e9; for (const l of out.slice(-6)) { const near = l.reduce((m,k) => Math.abs(k.x-b.x) < Math.abs(m.x-b.x) ? k : m), dy = Math.abs(b.y - near.y - (b.x-near.x)*Math.tan((near.w > b.w ? near.a : b.a)-a)); if (dy < Math.min(h, b.h, near.h)*.55 && dy < d0 && !l.some(k => Math.abs(k.x-b.x) < (k.w+b.w)*.35)) { best = l; d0 = dy; } }
    best ? best.push(b) : out.push([b]);
  }
  return out.map(l => l.sort((p,q) => p.x-q.x)).sort((p,q) => p[0].y-q[0].y);
}

// 사진을 돌린다. q는 시계 방향 90도의 배수
function turn(img, q) { const f = q % 2, [c,x] = canvas(f ? img.height : img.width, f ? img.width : img.height); x.translate(c.width/2, c.height/2); x.rotate(q*Math.PI/2); x.drawImage(img, -img.width/2, -img.height/2); return c; }
const STOP = /합계|총액|결제금액|면세물품|과세물품|부가세|면세품목|과세품목/;

async function boxesOf(img) {
  const W = img.width, H = img.height, s1 = Math.min(1, 1024/Math.max(W,H)); let bs = await find(img, [0,0,W,H], s1);
  if (!bs.length) return bs;
  // 글자가 있는 곳만 크게 다시 본다: 글자 높이가 28픽셀쯤 되게
  const hh = median(bs.map(b => Math.min(b.w,b.h)))*s1, r = b => Math.hypot(b.w,b.h)/2, m = 20/s1;
  const x0 = Math.max(0, Math.min(...bs.map(b => b.cx-r(b)))-m), y0 = Math.max(0, Math.min(...bs.map(b => b.cy-r(b)))-m), x1 = Math.min(W, Math.max(...bs.map(b => b.cx+r(b)))+m), y1 = Math.min(H, Math.max(...bs.map(b => b.cy+r(b)))+m);
  const s2 = Math.min(1.5, s1*28/hh, Math.sqrt(2.6e6/((x1-x0)*(y1-y0))));
  return s2 > s1*1.15 ? find(img, [x0,y0,x1-x0,y1-y0], s2) : bs;
}
async function run(blob) {
  let img = await createImageBitmap(blob); const t0 = performance.now(), big = img.width*img.height/12e6;
  if (big > 1) { const k = 1/Math.sqrt(big), [c,x] = canvas(Math.round(img.width*k), Math.round(img.height*k)); x.drawImage(img, 0,0,c.width,c.height); img.close(); img = c; }
  let bs = await boxesOf(img), turned = 0; say('step', {step:'find', part:1});
  // 옆으로 누운 사진: 긴 상자가 대부분 세로로 서 있다
  const long = bs.filter(b => Math.max(b.w,b.h) > 3*Math.min(b.w,b.h));
  if (long.filter(b => b.h > b.w).length > long.length*.6) { img = turn(img, 1); turned = 1; bs = await boxesOf(img); }
  // 거꾸로 찍힌 사진: 긴 줄 몇 개를 양쪽으로 읽어 보고 더 또렷한 쪽을 고른다
  const pick = bs.filter(b => b.w > b.h*4).sort((a,b) => b.w-a.w).slice(0,3); let up = 0; for (const b of pick) up += (await read(img, b)).c;
  if (up < pick.length*.88) { let down = 0; for (const b of pick) down += (await read(img, {...b, a:b.a+Math.PI})).c; if (down > up + pick.length*.06) { img = turn(img, 2); turned += 2; bs = await boxesOf(img); } }
  const t1 = performance.now(), mh = median(bs.map(b => b.h)); bs = bs.filter(b => b.h > mh*.35 && b.w > mh*.3);
  const a = median(bs.filter(b => b.w > b.h*4).map(b => b.a)); bs.forEach(b => { if (b.w < b.h*1.2 || Math.abs(b.a-a) > .35) b.a = a; });
  const res = []; let n = 0, priced = 0;
  for (const l of lines(bs)) {
    const row = []; for (const b of l) { const t = await read(img, b); n++; say('step', {step:'read', part:n/bs.length}); if (t.s && t.c > .4) row.push({s:t.s, c:+t.c.toFixed(3), x:Math.round(b.x), y:Math.round(b.y), w:Math.round(b.w), h:Math.round(b.h)}); }
    if (!row.length) continue; res.push(row);
    const flat = row.map(t => t.s).join('').replace(/\s/g,''); if (/\d,\d{3}/.test(flat)) priced++;
    if (priced > 2 && STOP.test(flat)) break; // 상품 목록이 끝났다. 그 아래 카드 정보는 읽지 않는다
  }
  return {lines:res, boxes:bs.length, read:n, turned, w:img.width, h:img.height, ms:[Math.round(t1-t0), Math.round(performance.now()-t1)]};
}
onmessage = async ({data}) => {
  try { if (data.type === 'load') { await load(data.cfg); say('ready'); } else if (data.type === 'run') say('done', {result:await run(data.blob)}); }
  catch (e) { say('error', {message:(det ? '' : '준비: ') + String(e && e.message || e)}); }
};
