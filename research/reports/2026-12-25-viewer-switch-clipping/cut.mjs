// 자르기와 투영: 보고서 도판(figs.mjs)과 시험 뷰어(viewer.html)가 같은 함수를 쓴다.
// 뷰어에는 gen.mjs 가 이 함수들의 소스를 그대로 넣는다(Function.prototype.toString). 그래서 함수 밖의 이름을 쓰지 않는다.
// 부재: { id, outline: [[x, y]…], z: [아래, 위], tone, group? }  축: x 동쪽 +, y 북쪽 +, z 위 +. 단위 m.

// 부재 하나를 축에 수직인 면 하나로 자른다.
// axis 'z': 높이 c 의 수평면. z0 ≤ c < z1 이면 윤곽 그대로(평면의 절단, EL-X-view 3-0 의 판정).
// axis 'x'|'y': 수직면. 윤곽과 선의 교차 구간마다 [u0, u1] × [z0, z1] 직사각형(u 는 면 위의 가로 좌표).
export function cutPart(p, axis, c) {
  if (axis === 'z') return p.z[0] <= c && c < p.z[1] ? [p.outline.map((q) => [q[0], q[1]])] : [];
  const k = axis === 'x' ? 0 : 1, o = 1 - k, us = [], n = p.outline.length;
  for (let i = 0; i < n; i++) {
    const a = p.outline[i], b = p.outline[(i + 1) % n];
    if ((a[k] <= c) !== (b[k] <= c)) us.push(a[o] + ((c - a[k]) * (b[o] - a[o])) / (b[k] - a[k]));
  }
  us.sort((s, t) => s - t);
  const out = [];
  for (let i = 0; i + 1 < us.length; i += 2) if (us[i + 1] - us[i] > 1e-6) out.push([[us[i], p.z[0]], [us[i + 1], p.z[0]], [us[i + 1], p.z[1]], [us[i], p.z[1]]]);
  return out;
}

// 그리는 종류: 자른 면을 어떻게 채울지 정한다(EL-X-view 3-1 의 role 로 옮겨 적는다).
export function kindOf(p) {
  if (p.tone === 'glass' || p.tone === 'service') return 'opening'; // 창·문: 가는 선, 채움 없음
  if (p.group === 'fur' || p.id === 'CAR') return 'furniture'; // 가구·차: 자르면 가는 선
  if (p.tone === 'ground' || p.id === 'SOIL') return 'ground'; // 땅: 흙 채움
  if (/^T\d$/.test(p.id)) return 'plant';
  if (p.id === 'RD') return 'ground';
  return 'solid'; // 벽·판·기둥·계단: 포셰
}

// 부재의 상자(윤곽의 외접 직사각형 × 높이). 너머 면을 그릴 때 쓴다.
export function boxOf(p) {
  const xs = p.outline.map((q) => q[0]), ys = p.outline.map((q) => q[1]);
  return [Math.min(...xs), Math.min(...ys), p.z[0], Math.max(...xs), Math.max(...ys), p.z[1]];
}

// 상자를 자르는 면의 남기는 쪽으로 줄인다. keep: { axis, c, side: +1(c 보다 큰 쪽) | -1 }. 없으면 null.
export function clipBox(b, keep) {
  if (!keep) return b.slice();
  const k = { x: 0, y: 1, z: 2 }[keep.axis], r = b.slice();
  if (keep.side > 0) r[k] = Math.max(r[k], keep.c); else r[k + 3] = Math.min(r[k + 3], keep.c);
  return r[k + 3] - r[k] > 1e-6 ? r : null;
}
