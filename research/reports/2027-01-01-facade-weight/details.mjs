// 한 칸 크게(F10, F11). 입면·단면·평면을 같은 축척으로. 단면은 입면과 높이가 맞고, 평면은 입면과 폭·좌우가 맞다.
const P = (points, role = 'cut') => ({ kind: 'polygon', points, role }), L = (points, role = 'beyond') => ({ kind: 'polyline', points, role }), B = (x, y, w, h, role) => P([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], role);
const T = (at, text, anchor = 'start') => ({ kind: 'text', at, text, anchor, size: 's' }), D = (a, b, offset, text) => ({ kind: 'dim', points: [a, b], offset, text });
// ── F10 콜룸바: 벽돌 0.54 × 0.039, 줄눈은 어림 0.021 → 한 켜 0.06. 폭 2.4 m, 높이 2.7 m 토막
const c = 0.06, X = 0.5, Y = 0.45, W = 2.4, nC = 45, bl = 0.56;
const isHole = (k) => k >= 16 && k < 37 && k % 3 === 1;
const gaps = (k) => { const o = []; let x = ((k * 0.37) % 0.8) + 0.1; while (x < W - 0.25) { const w = 0.2 + ((k * 7 + Math.round(x * 10)) % 3) * 0.07; if (x + w < W) o.push([x, w]); x += w + bl; } return o; };
const kE = []; { kE.push(B(X, Y, W, nC * c, 'mass')); for (let k = 1; k < nC; k++) kE.push(L([[X, Y + k * c], [X + W, Y + k * c]], 'note'));
  for (let k = 0; k < nC; k++) { if (isHole(k)) for (const [x, w] of gaps(k)) kE.push(B(X + x, Y + k * c, w, c, 'zone')); else for (let x = ((k * 0.23) % bl); x < W; x += bl) if (x > 0.03) kE.push(L([[X + x, Y + k * c], [X + x, Y + (k + 1) * c]], 'note')); }
  kE.push(D([X, Y + nC * c], [X + W, Y + nC * c], 0.18, '2.4')); }
const kS = []; { const x = 0.6, o = 0.215, i = 0.24, th = 0.6, zH = Y + nC * c; let s0 = 0; const leaf = (a, w, off) => { let st = 0; for (let k = 0; k <= nC; k++) if (k === nC || isHole(k + off)) { if (k > st) kS.push(B(x + a, Y + st * c, w, (k - st) * c, 'cut')); st = k + 1; } };
  kS.push(B(x + o, Y, th - o - i, nC * c, 'space')); leaf(0, o, 0); leaf(th - i, i, 1);
  kS.push(T([x - 0.08, Y + 0.3], '밖', 'end'), T([x + th + 0.08, Y + 0.3], '안'), D([x, zH], [x + th, zH], 0.18, '0.60')); kS.push({ kind: 'arrow', points: [[x - 0.42, Y + 1.72], [x + th + 0.42, Y + 1.72]], role: 'accent' }, T([x + th + 0.12, Y + 1.95], '빛·바람')); }
const kP = []; { const y = 1.2, o = 0.215, i = 0.24, th = 0.6, k = 19; const row = (yy, w, sh) => { let st = 0; const g = gaps(k).map(([x, v]) => [(x + sh) % W, v]).sort((a, b) => a[0] - b[0]); for (const [x, v] of [...g, [W, 0]]) { for (let q = st; q < x - 0.02; q += bl) kP.push(B(X + q, yy, Math.min(bl - 0.02, x - q), w, 'cut')); st = x + v; } };
  kP.push(B(X, y + o, W, th - o - i, 'space')); row(y, o, 0); row(y + th - i, i, 0.3); kP.push(D([X + 0, y + th], [X + 0.54, y + th], 0.18, '벽돌 0.54'), D([X + W, y], [X + W, y + th], -0.18, '0.60'), T([X + 1.1, y - 0.2], '밖'), T([X + 1.6, y + th + 0.2], '안')); }
const hK = Y + nC * c + 0.45;
const F10 = { id: 'F10', view: 'section', units: 'm', wide: true, caption: '콜룸바의 벽 한 토막(폭 2.4 m, 높이 2.7 m)을 크게 본 것. (a) 입면. 납작한 벽돌 켜가 그대로 쌓이다가 세 켜마다 하나씩 벽돌 사이를 띄운다. 파란 것이 숨구멍이다. (b) 단면. 두께 60 cm 안에서 안팎 두 겹이 서로 다른 켜를 비워 빛과 바람은 새고 비는 덜 든다. (c) 숨구멍 켜에서 자른 평면. 벽 두께 60 cm 와 벽돌 54 × 3.9 cm 는 자료에 있다. 자료는 안쪽을 세라믹 블록 겹이라고 적는데, 두 겹의 나뉨·줄눈·숨구멍 간격과 안팎을 엇갈리게 비운 것은 어림이다 [C17, C18, C50].', panels: [
  { title: '입면', width: W + 1, height: hK, shapes: kE }, { title: '단면', width: 2.1, height: hK, shapes: kS }, { title: '평면(숨구멍 켜)', width: W + 1.1, height: hK, shapes: kP }] };
// ── F11 카하 그라나다: 3 × 3 × 3 m 격자 한 칸과 이웃 반 칸. 살 두께 0.7(어림)
const m = 3, f = 0.7, ex = 0.6, X0 = 0.9, Y0 = 0.8, eW = m + f + 2 * ex, h = 2.3;
const cE = [B(X0, Y0, eW, eW, 'mass')]; for (const [x, w] of [[0, ex], [ex + f, h], [ex + f + h + f, ex]]) for (const [y, v] of [[0, ex], [ex + f, h], [ex + f + h + f, ex]]) { cE.push(B(X0 + x, Y0 + y, w, v, 'space')); const r = [[x, y], [x + w, y], [x + w, y + v], [x, y + v], [x, y]]; cE.push(L(r.map(([a, b]) => [X0 + a, Y0 + b]))); }
{ const a = X0 + ex + f, b = Y0 + ex + f, d = 0.12; cE.push(L([[a + h / 2, b], [a + h / 2, b + h]], 'opening'), D([X0 + ex + f / 2, Y0 + eW], [X0 + ex + f / 2 + m, Y0 + eW], 0.3, '3.0'), D([X0, Y0 + ex + f / 2], [X0, Y0 + ex + f / 2 + m], 0.35, '3.0')); }
const cS = [], sx = 1.4, sD = 3, inn = 1.6; for (const y of [ex, ex + f + h]) cS.push(B(sx, Y0 + y, sD + inn, f, 'cut')); cS.push(L([[sx, Y0 + ex + f], [sx, Y0 + ex + f + h]]), B(sx + sD - 0.1, Y0 + ex + f, 0.1, h, 'opening'));
cS.push({ kind: 'arrow', points: [[sx - 1.1, Y0 + ex + f + h + 1.0], [sx + 1.55, Y0 + ex + f]], role: 'accent' }, T([sx - 1.3, Y0 + ex + f + h + 1.15], '높은 해'), T([sx + sD - 0.25, Y0 + ex + f + 1.7], '유리', 'end'), D([sx, Y0 + ex], [sx + sD, Y0 + ex], -0.3, '3.0'), T([sx + sD + 0.3, Y0 + ex + f + 1], '사무실'));
const cP = [], py = 1.0; for (const x of [ex, ex + f + h]) cP.push(B(X0 + x, py, f, sD, 'cut')); cP.push(B(X0 + ex + f, py + sD - 0.1, h, 0.1, 'opening'), B(X0, py + sD - 0.1, ex, 0.1, 'opening'), B(X0 + eW - ex, py + sD - 0.1, ex, 0.1, 'opening'), L([[X0, py], [X0 + ex, py]]), L([[X0 + ex + f, py], [X0 + ex + f + h, py]]), L([[X0 + eW - ex, py], [X0 + eW, py]]), T([X0 + ex + f + 0.3, py + sD + 0.4], '사무실'), T([X0 + ex + f + 0.55, py - 0.5], '밖'), D([X0 + ex, py], [X0 + ex, py + sD], 0.35, '3.0'));
const hC = Y0 + eW + 0.7;
const F11 = { id: 'F11', view: 'section', units: 'm', wide: true, caption: '카하 그라나다의 남쪽 면 한 칸(3 × 3 m)과 이웃 반 칸을 크게 본 것. (a) 입면. 콘크리트 살과 빈 칸뿐이고 유리는 뒤로 물러난다. (b) 단면. 유리가 격자 한 칸만큼 들어가, 높은 해는 바닥 판에서 멈춘다. (c) 평면. 세로 살도 같은 깊이라 옆에서 드는 해도 막는다. 3 × 3 × 3 m 격자와 차양 노릇은 자료에 있다. 유리가 꼭 3 m 물렸다는 말은 자료에 없어 격자에서 미룬 것이고, 살 두께 0.7 m 도 어림이다 [C36, C37, C50].', panels: [{ title: '입면', width: eW + 1.3, height: hC, shapes: cE }, { title: '단면', width: sx + sD + inn + 0.3, height: hC, shapes: cS }, { title: '평면', width: eW + 1.3, height: hC, shapes: cP }] };
export const DETAILS = [F10, F11];
