// #52 시험 장면: 상층 복도형 평면(가상 예). 복도 1, 실 4(북 R1·R2, 남 R3·R4), 계단실 1. 좌표 m, 벽 두께 0.2.
// 형식은 #42 egress.mjs 의 평면 모델: { walls:[{id,path,t,ext}], openings:[{id,host,s,w,kind,door}], spaces:[{id,outline}] }
const box = (id, x0, y0, x1, y1) => ({ id, outline: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] });

// special = true 면 복도와 계단실 사이에 부속실을 둔다(특별피난계단, 제9조②3 가목).
export function scene({ special = false } = {}) {
  const sx = special ? 14.2 : 12; // 계단실 서쪽 벽
  const walls = [
    { id: 'Wn', path: [[0, 9.6], [12, 9.6]], t: 0.2 },
    { id: 'Ws', path: [[0, 0], [12, 0]], t: 0.2 },
    { id: 'Ww', path: [[0, 0], [0, 9.6]], t: 0.2 },
    { id: 'Wcn', path: [[0, 5.6], [12, 5.6]], t: 0.2, ext: false },
    { id: 'Wcs', path: [[0, 4.0], [12, 4.0]], t: 0.2, ext: false },
    { id: 'Wr1', path: [[6, 5.6], [6, 9.6]], t: 0.2, ext: false },
    { id: 'Wr2', path: [[6, 0], [6, 4.0]], t: 0.2, ext: false },
    { id: 'We', path: [[12, 0], [12, 9.6]], t: 0.2 },
    { id: 'Wtn', path: [[sx, 7.6], [sx + 3, 7.6]], t: 0.2 },
    { id: 'Wte', path: [[sx + 3, 7.6], [sx + 3, 2.0]], t: 0.2 },
    { id: 'Wts', path: [[sx + 3, 2.0], [sx, 2.0]], t: 0.2 },
  ];
  const openings = [
    { id: 'O1', host: 'Wcn', s: 4.4, w: 0.9, kind: 'door', door: 'D1' },
    { id: 'O2', host: 'Wcn', s: 7.2, w: 0.9, kind: 'door', door: 'D2' },
    { id: 'O3', host: 'Wcs', s: 1.0, w: 0.9, kind: 'door', door: 'D3' },
    { id: 'O4', host: 'Wcs', s: 10.1, w: 0.9, kind: 'door', door: 'D4' },
    { id: 'O5', host: 'We', s: 4.35, w: 0.9, kind: 'door', door: 'Ds' },
  ];
  const spaces = [
    box('R1', 0, 5.6, 6, 9.6), box('R2', 6, 5.6, 12, 9.6), box('R3', 0, 0, 6, 4.0), box('R4', 6, 0, 12, 4.0),
    box('복도', 0, 4.0, 12, 5.6), box('계단실', sx, 2.0, sx + 3, 7.6),
  ];
  if (special) {
    walls.push({ id: 'Wvn', path: [[12, 6.0], [sx, 6.0]], t: 0.2 }, { id: 'Wvs', path: [[sx, 3.6], [12, 3.6]], t: 0.2 }, { id: 'Wv', path: [[sx, 2.0], [sx, 7.6]], t: 0.2 });
    openings.push({ id: 'O6', host: 'Wv', s: 2.35, w: 0.9, kind: 'door', door: 'Dv' });
    spaces.push(box('부속실', 12, 3.6, sx, 6.0));
  }
  return { walls, openings, spaces };
}

export const TAGS = {
  base: {
    R1: { use: '거실' }, R2: { use: '거실' }, R3: { use: '거실' }, R4: { use: '비거실' },
    복도: { use: '복도' }, 계단실: { use: '계단실', grade: '피난' },
  },
};
TAGS.special = { ...TAGS.base, 계단실: { use: '계단실', grade: '특별피난' }, 부속실: { use: '부속실' } };
TAGS.direct = { ...TAGS.base, 계단실: { use: '계단실', grade: '직통' } };
