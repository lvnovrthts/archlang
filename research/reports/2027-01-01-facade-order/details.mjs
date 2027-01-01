// 한 칸 크게(F10, F11). 입면·단면·평면이 같은 축척. 입면과 단면은 층 높이가 가로로 맞고, 입면과 평면은 폭과 좌우가 같다.
const R = (x0, y0, x1, y1, role, label, labelAt) => ({ kind: 'polygon', points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], role, ...(label ? { label, labelAt } : {}) });
const L = (pts, role) => ({ kind: 'polyline', points: pts, role });
const T = (at, text, anchor = 'middle') => ({ kind: 'text', at, text, size: 's', anchor });
const D = (a, b, offset, text) => ({ kind: 'dim', points: [a, b], offset, text });
const at = (l, dx, dy) => l.map((s) => ({ ...s, ...(s.points ? { points: s.points.map(([x, y]) => [+(x + dx).toFixed(3), +(y + dy).toFixed(3)]) } : {}), ...(s.at ? { at: [+(s.at[0] + dx).toFixed(3), +(s.at[1] + dy).toFixed(3)] } : {}), ...(s.labelAt ? { labelAt: [s.labelAt[0] + dx, s.labelAt[1] + dy] } : {}) }));
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));

// F10 페더스톤: 3 m 칸, 벽돌 네 장 폭 기둥, GRC 선대 11 cm, 인방 오목 10 cm, 그림자 줄 2 cm
const B = 0.9, S = 3, W = B + S, H = 3.8, g = 0.02, mu = 0.11, zl = 3.05, zs = 3.6; // 칸 폭 2.1
const x0 = B, x1 = S, xm = (x0 + x1) / 2;
const leaf = (a, b) => [R(a, 0.12, b, zl - g, 'beyond'), R(a + 0.06, 0.18, b - 0.06, zl - g - 0.06, 'opening')];
const scal = range(7, (i) => { const w = (x1 - x0) / 7, c = x0 + w * (i + 0.5); return L([...range(9, (k) => { const t = Math.PI - (k * Math.PI) / 8; return [+(c + (w / 2) * Math.cos(t)).toFixed(3), +(zl + 0.12 + 0.3 * Math.sin(t)).toFixed(3)]; })], 'beyond'); });
const elev10 = [
  R(0, 0, B, H, 'mass'), R(S, 0, W, H, 'mass'), ...range(12, (k) => L([[0, 0.3 * (k + 1)], [B, 0.3 * (k + 1)]], 'note')), ...range(12, (k) => L([[S, 0.3 * (k + 1)], [W, 0.3 * (k + 1)]], 'note')),
  R(x0, 0, x1, 0.12, 'mass'), ...leaf(x0 + g, xm - mu / 2 - g), ...leaf(xm + mu / 2 + g, x1 - g), R(xm - mu / 2, 0.12, xm + mu / 2, zl, 'mass'),
  R(x0, zl, x1, zs, 'mass'), ...scal, R(0, zs, W, H, 'mass'), D([B / 2, H], [B / 2 + S, H], 0.35, '3 m'), D([0, 0], [B, 0], -0.3, '벽돌 네 장'), D([xm - mu / 2, 0], [xm + mu / 2, 0], -0.3, '11 cm'),
];
const sec10 = [ // 바깥이 왼쪽. x = 0 이 벽돌 기둥 앞면
  R(0, 0.12, 0.3, zl, 'beyond'), R(0.02, zl, 0.3, zs, 'cut'), R(-0.05, zs, 0.3, H, 'cut'), R(0.02, 0, 0.3, 0.12, 'cut'), R(0.02, zl + 0.05, 0.12, zl + 0.42, 'space'), R(0.24, 0.12, 0.28, zl, 'opening'),
  R(0.3, H - 0.32, 2, H, 'cut'), R(0.3, -0.32, 2, 0, 'cut'), R(0.02, -0.55, 0.3, 0, 'cut'), L([[0.3, 0], [0.3, 0]], 'note'), D([0.02, H], [0.12, H], 0.35, '10 cm'), T([1.15, 1.9], '안'), T([-0.35, 1.9], '밖'),
];
const plan10 = [ // 바깥이 아래. y = 0 이 벽돌 기둥 앞면
  R(0, 0, B, 0.3, 'cut'), R(S, 0, W, 0.3, 'cut'), R(xm - mu / 2, 0.02, xm + mu / 2, 0.3, 'cut'), R(x0 + g, 0.16, xm - mu / 2 - g, 0.24, 'opening'), R(xm + mu / 2 + g, 0.16, x1 - g, 0.24, 'opening'),
  L([[x0, 0.02], [xm, 0.02], [x1, 0.02]], 'beyond'), T([xm, 0.85], '안'), T([xm, -0.35], '밖'), D([B / 2, 0.3], [B / 2 + S, 0.3], 1, '3 m'), D([x1 - g, 0.02], [x1, 0.02], -0.55, '2 cm'),
];
const PH = H + 1.6, py = 0.8;
const F10 = {
  id: 'F10', view: 'elevation', units: 'm', wide: true,
  caption: '페더스톤 빌딩의 한 칸(한 층 × 3 m). (a) 입면 (b) 단면 (c) 평면. 벽돌 네 장 폭의 기둥이 3 m 마다 서고, 그 사이에 창 둘과 11 cm 선대가 들어간다. 창틀과 기둥 사이에는 2 cm 그림자 줄을, 인방에는 10 cm 깊이의 오목한 골을 둔다 [C5, C6]. 같은 평면 안에서 2, 10, 11 cm 만으로 층이 갈린다. 치수를 적은 것만 자료의 수이고 층 높이, 창이 물린 깊이, 골의 수는 어림이다.',
  panels: [
    { title: '입면', width: W + 0.8, height: PH, shapes: at(elev10, 0.4, py) },
    { title: '단면', width: W + 0.8, height: PH, shapes: at(sec10, 1.6, py) },
    { title: '평면', width: W + 0.8, height: PH, shapes: at(plan10, 0.4, py + 1.2) },
  ],
};

// F11 콜렌베르크: 벽 36 cm = 콘크리트 22 + 단열 10 + 안쪽 미장 4
const w = 8.2, h = 3, wl = 5.2, a = 0.45, sill = 0.75, wh = 1.85, off = w - wl - a, t = [0.22, 0.32, 0.36], P = 3.6;
const pane = (u, z, role) => [R(u, z, u + wl, z + wh, role)];
const elev11 = [R(0, -0.9, w, h + 0.9, 'mass'), ...pane(a, sill, 'opening'), L([[a + wl / 2, sill], [a + wl / 2, sill + wh]], 'opening'), L([[off, h + 0.9], [off, h + sill], [off + wl, h + sill], [off + wl, h + 0.9]], 'beyond'), L([[off, -0.9], [off, sill + wh - h], [off + wl, sill + wh - h], [off + wl, -0.9]], 'beyond'),
  L([[-0.3, 0], [w + 0.3, 0]], 'axis'), L([[-0.3, h], [w + 0.3, h]], 'axis'), { kind: 'arrow', points: [[a + 0.1, h + 0.35], [off - 0.1, h + 0.35]], role: 'accent' }];
const wallS = (z0, z1) => [R(0, z0, t[0], z1, 'cut'), R(t[0], z0, t[1], z1, 'space'), R(t[1], z0, t[2], z1, 'cut')];
const sec11 = [...wallS(-0.9, sill), ...wallS(sill + wh, h + 0.9), R(0, sill, t[2], sill + wh, 'beyond'), R(0.12, sill, 0.18, sill + wh, 'opening'), R(t[0], -0.22, 3.2, 0, 'cut'), R(t[0], h - 0.22, 3.2, h, 'cut'), L([[-0.3, 0], [0, 0]], 'axis'), L([[-0.3, h], [0, h]], 'axis'), D([0, h + 0.9], [t[2], h + 0.9], 0.3, '36 cm'), T([1.8, 1.6], '안'), T([-0.5, 1.6], '밖')];
const wallP = (u0, u1) => [R(u0, 0, u1, t[0], 'cut'), R(u0 + (u0 ? 0 : t[0]), t[0], u1 - (u1 === w ? 0 : 0), t[1], 'space'), R(u0 + (u0 ? 0 : t[1]), t[1], u1, t[2], 'cut')];
const plan11 = [R(0, 0, a, t[0], 'cut'), R(0, t[0], t[0], P, 'cut'), R(t[0], t[0], a, t[1], 'space'), R(t[0], t[1], t[1], P, 'space'), R(t[1], t[1], a, t[2], 'cut'), R(t[1], t[2], t[2], P, 'cut'), ...wallP(a + wl, w), R(a, 0, a + wl, t[2], 'beyond'), R(a, 0.12, a + wl, 0.18, 'opening'), T([w / 2, 1.8], '방'), T([w / 2, -0.4], '길')];
const F11 = {
  id: 'F11', view: 'elevation', units: 'm', wide: true,
  caption: '콜렌베르크 사무소의 한 층 × 한 면. (a) 입면 (b) 단면 (c) 평면. 벽은 바깥부터 콘크리트 22 cm, 단열 10 cm, 안쪽 미장 4 cm 로 36 cm 뿐이고, 창 말고는 아무것도 덧대지 않는다 [C21, C22]. 위아래 층의 같은 창은 옆으로 밀려 있다(화살표). 벽 두께만 자료의 수이고 창 크기, 층 높이, 창이 앉은 자리는 어림이다.',
  panels: [
    { title: '입면', width: w + 0.8, height: h + 3, shapes: at(elev11, 0.4, 1.2) },
    { title: '단면', width: w + 0.8, height: h + 3, shapes: at(sec11, 3, 1.2) },
    { title: '평면', width: w + 0.8, height: h + 3, shapes: at(plan11, 0.4, 1.2) },
  ],
};
export const DETAILS = [F10, F11];
