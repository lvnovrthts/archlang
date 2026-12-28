// #152 비교 도판: 같은 건물, 같은 시점을 재료 넷 × 정도 넷으로 칠해 나란히 놓는다.
// 같은 그림을 재는 데도 쓴다(gen.mjs 가 헤드리스 브라우저에서 window.MEASURE 를 부른다).
const W0 = 560, H0 = 470;
function shot(o) {
  Object.assign(S, { mat: o.mat, lvl: o.lvl, shade: o.shade ?? 1, ink: o.ink ?? 1, sun: 124, skin: 1, seed: 3, near: o.near ?? 0 }); [S.yaw, S.pitch] = VIEW[o.view || 'axon']; setSun(); repaint(); draw(false);
  const src = $('#cv'), k = document.createElement('canvas'); k.width = src.width; k.height = src.height; k.getContext('2d').drawImage(src, 0, 0); return k;
}
const cell = (k, label, sub) => { const f = document.createElement('figure'); f.append(k); if (label) { const c = document.createElement('figcaption'); c.innerHTML = `<b>${label}</b>${sub ? ' · ' + sub : ''}`; f.append(c); } return f; };
// 재기: 화면 전체의 평균 밝기·채도·따뜻함(b), 두 그림의 화소 차이(OKLab ΔE 평균)
const lab = (r, g, b) => { const f = (c) => { c /= 255; return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92; }, R = f(r), G = f(g), B = f(b), l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B), m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B), s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B); return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; };
const pix = (k) => { const d = k.getContext('2d').getImageData(0, 0, k.width, k.height).data, out = new Float32Array(d.length / 4 * 3); for (let i = 0, j = 0; i < d.length; i += 4 * 3, j += 9) { const v = lab(d[i], d[i + 1], d[i + 2]); out[j] = v[0]; out[j + 1] = v[1]; out[j + 2] = v[2]; } return out; }; // 화소 셋에 하나
const meanOf = (p) => { let L = 0, C = 0, b = 0, n = 0; for (let j = 0; j < p.length; j += 9) { L += p[j]; C += Math.hypot(p[j + 1], p[j + 2]); b += p[j + 2]; n++; } return { L: L / n, C: C / n, b: b / n }; };
const diff = (p, q) => { let s = 0, n = 0; for (let j = 0; j < p.length; j += 9) { s += Math.hypot(p[j] - q[j], p[j + 1] - q[j + 1], p[j + 2] - q[j + 2]); n++; } return s / n; };
window.MEASURE = () => {
  const out = { grid: [], ablate: [], pairs: {} }, P = {};
  MATERIALS.forEach((m, mi) => LEVELS.forEach((l, li) => { const p = pix(shot({ mat: mi, lvl: li })); P[mi + '-' + li] = p; out.grid.push({ mat: m.id, lvl: li, ...meanOf(p), wall: paint(m, l).wall }); }));
  // 끄고 켜기: 선만 / 선 + 볕과 그늘 / 선 + 재료색 / 재료색 + 볕과 그늘(선 없음) / 셋 다
  const conds = { lines: { lvl: 0, shade: 0 }, shade: { lvl: 0, shade: 1 }, color: { lvl: 2, shade: 0 }, noline: { lvl: 2, shade: 1, ink: 0 }, all: { lvl: 2, shade: 1 } }, A = {};
  for (const [id, o] of Object.entries(conds)) MATERIALS.forEach((m, mi) => { A[id + mi] = pix(shot({ mat: mi, ...o })); });
  for (const id of Object.keys(conds)) { let s = 0, n = 0; for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) { s += diff(A[id + a], A[id + b]); n++; } out.pairs[id] = s / n; out.ablate.push({ cond: id, fromAll: MATERIALS.map((m, mi) => diff(A[id + mi], A['all' + mi])) }); }
  out.levelPairs = LEVELS.map((l, li) => { let s = 0, n = 0, min = 9, at = ''; for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) { const d = diff(P[a + '-' + li], P[b + '-' + li]); s += d; n++; if (d < min) { min = d; at = MATERIALS[a].id + '/' + MATERIALS[b].id; } } return { lvl: li, mean: s / n, min, at }; });
  return out;
};
window.PLATE = () => {
  const A = $('#gridA'); A.innerHTML = '<div></div>' + LEVELS.map((l) => `<div class="h">${l.name}</div>`).join('');
  MATERIALS.forEach((m, mi) => { const h = document.createElement('div'); h.className = 'h v'; h.textContent = m.name; A.append(h); LEVELS.forEach((l, li) => A.append(cell(shot({ mat: mi, lvl: li })))); });
  // 이름을 가리고: 재료 넷 × (또렷한 재료색, 질감 약간)을 섞은 차례로
  const order = [5, 2, 7, 0, 3, 6, 1, 4], B = $('#gridB'), key = [];
  order.forEach((q, i) => { const mi = q % 4, li = q < 4 ? 2 : 3, k = shot({ mat: mi, lvl: li, near: 1 }); B.append(cell(k, String.fromCharCode(65 + i))); key.push(`${String.fromCharCode(65 + i)} ${MATERIALS[mi].name} (${LEVELS[li].name})`); });
  $('#key').textContent = key.join(' · ');
  const C = $('#gridC'), conds = [['선만', { lvl: 0, shade: 0 }], ['선 + 볕과 그늘', { lvl: 0, shade: 1 }], ['선 + 재료색', { lvl: 2, shade: 0 }], ['재료색 + 볕과 그늘 (선 없음)', { lvl: 2, shade: 1, ink: 0 }], ['셋 다', { lvl: 2, shade: 1 }]];
  C.innerHTML = '<div></div>' + conds.map(([n]) => `<div class="h">${n}</div>`).join('');
  [0, 1].forEach((mi) => { const h = document.createElement('div'); h.className = 'h v'; h.textContent = MATERIALS[mi].name; C.append(h); conds.forEach(([, o]) => C.append(cell(shot({ mat: mi, ...o })))); });
  window.__plate = true;
};
