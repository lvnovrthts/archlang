// 색의 역할은 모두 같고 값만 다르다.
// ground 바닥, pave 앞마당, lawn 잔디, soil 화단, sky 하늘 위·아래, shade 그림자(곱하기), greens 잎 네 가지(어두움 → 밝음 짝), star 주인공 나무
//
// 기준은 '연못' 하나다. 온도감은 역할마다의 밝기와 채도, 그리고 "볕 드는 면은 따뜻하고 그늘·유리·선은 차갑다"는 짝이다.
// 형제 팔레트는 밝기와 채도를 연못에서 그대로 가져오고 색상(hue)만 바꾼다.
const POND = { id: 'monet', name: '연못', from: 'MetBrewer Monet', ground: '#e9e4dc', pave: '#f5f1ea', lawn: '#c3d3c1', soil: '#8fa893', sky: ['#c2cae3', '#f3e6e6'], wall: '#f7efe9', roof: '#e6d5d3', glass: '#7d87b2', accent: '#c399a2', shade: '#b1b6cf', ink: '#363d5c', trunk: '#9f6e71', greens: [['#4e6d58', '#7fa68f'], ['#5d8272', '#a3c7b5'], ['#6d8f70', '#b9cfa9'], ['#41625c', '#749e89']], star: ['#b0808c', '#e8c3c9'], plume: '#efe0d6', flowers: ['#d58a9b', '#8b85bb', '#5d6aa3', '#f0d9a6'], cone: '#8a5560' };
const lin = (c) => (c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92), gam = (c) => (c > 0.0031308 ? 1.055 * c ** (1 / 2.4) - 0.055 : 12.92 * c);
function toLch(h) { const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255)), l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b), A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s; return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(A, B), Math.atan2(B, A) * 180 / Math.PI]; }
function toHex(L, C, H) { for (let c = C; ; c *= 0.96) { const a = c * Math.cos(H * Math.PI / 180), b = c * Math.sin(H * Math.PI / 180), l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3, v = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]; if (c < 0.002 || v.every((x) => x > -0.001 && x < 1.001)) return '#' + v.map((x) => Math.round(gam(Math.max(0, Math.min(1, x))) * 255).toString(16).padStart(2, '0')).join(''); } }
// h: 바꿀 색상. leaf 는 잎 색상을 돌리는 각도. tune 은 밝기를 옮기는 함수(저녁)
function sibling(id, name, h, tune = (L) => L) {
  const p = { id, name, from: '연못' }, at = (hex, H, add = 0) => { const [L, C, H0] = toLch(hex); return toHex(tune(L), C, H === undefined ? H0 + add : H); };
  for (const k of ['ground', 'pave', 'wall']) p[k] = at(POND[k], h.paper); for (const k of ['lawn', 'soil']) p[k] = at(POND[k], undefined, h.leaf); p.sky = [at(POND.sky[0], h.cool), at(POND.sky[1], h.dusk)];
  p.roof = at(POND.roof, h.roof); p.accent = at(POND.accent, h.accent); for (const k of ['glass', 'shade', 'ink']) p[k] = at(POND[k], h.cool); p.trunk = at(POND.trunk, h.trunk); p.plume = at(POND.plume, h.paper); p.cone = at(POND.cone, h.flowers[0]);
  p.greens = POND.greens.map((g) => g.map((x) => at(x, undefined, h.leaf))); p.star = h.star.length === 1 ? POND.star.map((x) => at(x, h.star[0])) : h.star; p.flowers = POND.flowers.map((x, i) => at(x, h.flowers[i])); return p;
}
const PALETTES = [
  POND,
  sibling('apricot', '살구', { paper: 72, cool: 268, dusk: 55, roof: 52, accent: 42, trunk: 40, leaf: -14, star: [48], flowers: [38, 300, 270, 88] }),
  sibling('citron', '유자', { paper: 88, cool: 258, dusk: 88, roof: 86, accent: 78, trunk: 55, leaf: -8, star: ['#bfa15c', '#eddba6'], flowers: [70, 270, 255, 95] }),
  sibling('willow', '버들', { paper: 98, cool: 245, dusk: 110, roof: 118, accent: 165, trunk: 65, leaf: -4, star: ['#8fa869', '#d3deaa'], flowers: [20, 245, 250, 100] }),
  sibling('hydrangea', '수국', { paper: 65, cool: 280, dusk: 340, roof: 310, accent: 300, trunk: 350, leaf: 8, star: [302], flowers: [330, 285, 270, 85] }),
  sibling('blossom', '흰 꽃', { paper: 78, cool: 262, dusk: 60, roof: 245, accent: 245, trunk: 30, leaf: 4, star: ['#cfc6cf', '#faf4f1'], flowers: [10, 275, 262, 92] }),
  sibling('evening', '연못의 저녁', { paper: 285, cool: 275, dusk: 10, roof: 330, accent: 4, trunk: 350, leaf: 12, star: [2], flowers: [5, 289, 273, 87] }, (L) => 0.13 + 0.57 * L),
  { id: 'mono', name: '흑백 선', from: '', mono: true, ground: '#ffffff', pave: '#ffffff', lawn: '#ffffff', soil: '#ffffff', sky: ['#ffffff', '#ffffff'], wall: '#ffffff', roof: '#ffffff', glass: '#ffffff', accent: '#ffffff', shade: '#ffffff', ink: '#191a19', trunk: '#ffffff', greens: [['#ffffff', '#ffffff']], star: ['#ffffff', '#ffffff'], plume: '#ffffff', flowers: ['#ffffff'], cone: '#ffffff' },
];
// 손으로 맞춘 것: 살구는 벽에도 색을 올려 본다. 저녁은 어두워지며 탁해지는 회색에 보랏빛을 조금 더하고 창에 불을 켠다
Object.assign(PALETTES.find((p) => p.id === 'apricot'), { wall: toHex(0.905, 0.036, 52) });
Object.assign(PALETTES.find((p) => p.id === 'evening'), { glass: '#f0d9a6', plume: '#d9cdd2', ground: toHex(0.53, 0.05, 280), pave: toHex(0.6, 0.048, 282), wall: toHex(0.74, 0.036, 300), roof: toHex(0.64, 0.045, 330), shade: '#9398c2', star: ['#8b5f76', '#d0a0b2'], sky: [toHex(0.45, 0.07, 276), toHex(0.76, 0.05, 15)] });
