// #152 반쯤 사실적인 색. 재료의 실제 색 → 연못의 온도감에 맞춘 화면 색.
// 바탕(땅, 하늘, 그림자, 선, 나무, 꽃)은 연못 그대로 두고 건물의 벽, 인방, 줄눈만 재료가 정한다.
//
// 재료의 실제 색(real)은 사진·견본에서 기억으로 고른 대표값이라 등급은 '추정'이다(보고서 부록 A).
// 두께(th)와 창 깊이(rec)는 #138 표 1 의 M2 M1 M4 M8. 줄눈은 같은 표의 단위.
const MATERIALS = [
  { id: 'brick', name: '벽돌', real: '#8e4b3b', trim: '#bdb8ae', mortar: '#cfc9bd', th: 0.44, rec: 0.19, joint: 'brick', from: 'M2 치장 벽돌 공간쌓기' },
  { id: 'concrete', name: '콘크리트', real: '#aaa8a2', trim: '#aaa8a2', th: 0.31, rec: 0.15, joint: 'form', from: 'M1 노출 콘크리트' },
  { id: 'metal', name: '금속 판', real: '#83898f', trim: '#6a7076', th: 0.36, rec: 0.12, joint: 'panel', from: 'M4 금속 판' },
  { id: 'timber', name: '나무', real: '#b88a5c', trim: '#9a6d45', th: 0.20, rec: 0.07, joint: 'board', from: 'M8 목재 사이딩' },
];
// 사실적인 정도. kL: 종이 밝기에서 재료 밝기로 옮기는 몫. kC: 재료 채도를 남기는 몫. tex: 줄눈·결
const LEVELS = [
  { id: 0, name: '거의 흑백', kL: 0.20, kC: 0.06, tex: false },
  { id: 1, name: '옅은 재료색', kL: 0.40, kC: 0.35, tex: false },
  { id: 2, name: '또렷한 재료색', kL: 0.65, kC: 0.65, tex: false },
  { id: 3, name: '질감 약간', kL: 0.65, kC: 0.65, tex: true },
];
// #161 다듬기: 지붕을 연못의 '볕 드는 면' 띠(밝기 0.92~0.96, 채도 0.010~0.012, 따뜻한 쪽) 안으로 올린다. 예전 값(밝기 0.90, 채도 0.008)은 땅보다 어둡고 차가워 볕 받는 지붕이 그늘처럼 읽혔다
const RULE = { paper: POND.wall, warm: 0.008, warmH: 70, cap: 0.065, roof: toHex(0.935, 0.011, 74), roofOld: toHex(0.9, 0.008, 80) };
const toLab = (hex) => { const [L, C, H] = toLch(hex); return [L, C * Math.cos(H * Math.PI / 180), C * Math.sin(H * Math.PI / 180)]; };
const fromLab = (L, a, b) => toHex(L, Math.hypot(a, b), Math.atan2(b, a) * 180 / Math.PI);
// 규칙: 밝기는 종이와 재료 사이, 색은 재료의 a·b 를 kC 만큼 남기고 종이의 따뜻함을 (1 - kC) 만큼 더한 뒤 채도 상한으로 자른다
function screenColor(real, lv, dL = 0) {
  const P = toLab(RULE.paper), R = toLab(real), L = P[0] + (R[0] - P[0]) * lv.kL + dL;
  const w = RULE.warm * (1 - lv.kC); let a = R[1] * lv.kC + w * Math.cos(RULE.warmH * Math.PI / 180), b = R[2] * lv.kC + w * Math.sin(RULE.warmH * Math.PI / 180); const c = Math.hypot(a, b); if (c > RULE.cap) { a *= RULE.cap / c; b *= RULE.cap / c; }
  return fromLab(L, a, b);
}
function paint(m, lv) {
  const C = Object.assign({}, POND, { id: m.id + '-' + lv.id, name: m.name + ' · ' + lv.name, mat: m, lvl: lv });
  C.wall = screenColor(m.real, lv); C.roof = RULE.roof; C.accent = screenColor(m.trim, lv, m.trim === m.real ? -0.05 : 0);
  C.joint = m.joint === 'brick' ? screenColor(m.mortar, lv, 0.03) : screenColor(m.real, lv, -0.16); return C;
}
// #161 흑백: 연못 뷰어(#148)의 '흑백 선' 팔레트를 그대로 쓰고 재료는 두께·창 깊이·줄눈 모양만 남긴다. 줄눈은 옅은 회색 선
function paintMono(m, lv) { const M = PALETTES.find((p) => p.id === 'mono'); return Object.assign({}, M, { id: m.id + '-' + lv.id + '-mono', name: m.name + ' · 흑백', mat: m, lvl: lv, joint: '#a3a49f' }); }
// 비교용: 끈 것 (선만, 그림자 없이 등)
const ABLATE = { lines: '선만', shade: '선 + 볕과 그늘', color: '선 + 재료색', all: '셋 다' };
