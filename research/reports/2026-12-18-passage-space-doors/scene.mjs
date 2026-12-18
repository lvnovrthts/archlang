// #75 시험 장면 둘(가상 예). 좌표 m, 벽 두께 0.2. 형식은 #42 egress.mjs 의 평면 모델:
//   { walls:[{id,path,t,ext}], openings:[{id,host,s,w,kind,door}], spaces:[{id,outline}] }
// 벽 경로 위 개구부는 s(경로 시작에서 m) ~ s+w 이다. 실 윤곽은 벽 중심선이다.
const box = (id, x0, y0, x1, y1) => ({ id, outline: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] });
const door = (id, host, s, w = 0.9) => ({ id: `O_${id}`, host, s, w, kind: 'door', door: id });

// 장면 L: 1층 로비형(피난층, 목표 face = 외부). 로비 L 가운데, 서쪽 실 R1·R2, 동쪽 실 R3·화장실 WC,
// 북쪽 동서 복도 C(중심선 폭 cw) 너머 실 R4·R5. 주출입구 Dm 은 로비 남쪽 바깥벽.
export function lobbyScene({ cw = 1.6 } = {}) {
  const yc = 8, yn = 8 + cw, top = 15.4;
  const walls = [
    { id: 'Ws', path: [[0, 0], [20, 0]], t: 0.2 },
    { id: 'We', path: [[20, 0], [20, top]], t: 0.2 },
    { id: 'Wn', path: [[20, top], [0, top]], t: 0.2 },
    { id: 'Ww', path: [[0, top], [0, 0]], t: 0.2 },
    { id: 'Wx7', path: [[7, 0], [7, yc]], t: 0.2, ext: false },
    { id: 'Wy4', path: [[0, 4], [7, 4]], t: 0.2, ext: false },
    { id: 'Wx13', path: [[13, 0], [13, yc]], t: 0.2, ext: false },
    { id: 'Wy5', path: [[13, 5], [20, 5]], t: 0.2, ext: false },
    { id: 'Wc', path: [[0, yc], [20, yc]], t: 0.2, ext: false },
    { id: 'Wcn', path: [[0, yn], [20, yn]], t: 0.2, ext: false },
    { id: 'Wx10', path: [[10, yn], [10, top]], t: 0.2, ext: false },
  ];
  const openings = [
    door('Dm', 'Ws', 9.4, 1.2),
    door('D1', 'Wx7', 1.6), door('D2', 'Wx7', 5.6),
    door('D3', 'Wx13', 2.0), door('Dw', 'Wx13', 6.2),
    door('Dc', 'Wc', 9.55),
    door('D4', 'Wcn', 4.0), door('D5', 'Wcn', 15.0),
  ];
  const spaces = [
    box('R1', 0, 0, 7, 4), box('R2', 0, 4, 7, yc), box('L', 7, 0, 13, yc),
    box('R3', 13, 0, 20, 5), box('WC', 13, 5, 20, yc),
    box('C', 0, yc, 20, yn), box('R4', 0, yn, 10, top), box('R5', 10, yn, 20, top),
  ];
  return { walls, openings, spaces, size: [20, top] };
}

// 장면 H: 상층 홀형(목표 face = 계단실). 가운데 홀 H(6×6), 서쪽 R1, 동쪽 R2·R3, 북쪽 R4,
// 남쪽 계단실(피난계단)과 화장실 WC. 엘리베이터는 이 장면에 넣지 않는다.
export function hallScene() {
  const walls = [
    { id: 'Ws', path: [[0, 0], [16, 0]], t: 0.2 },
    { id: 'We', path: [[16, 0], [16, 12]], t: 0.2 },
    { id: 'Wn', path: [[16, 12], [0, 12]], t: 0.2 },
    { id: 'Ww', path: [[0, 12], [0, 0]], t: 0.2 },
    { id: 'Wx5', path: [[5, 0], [5, 12]], t: 0.2, ext: false },
    { id: 'Wx11', path: [[11, 0], [11, 12]], t: 0.2, ext: false },
    { id: 'Wy3', path: [[5, 3], [11, 3]], t: 0.2, ext: false },
    { id: 'Wx8', path: [[8, 0], [8, 3]], t: 0.2, ext: false },
    { id: 'Wy9', path: [[5, 9], [11, 9]], t: 0.2, ext: false },
    { id: 'Wy6', path: [[11, 6], [16, 6]], t: 0.2, ext: false },
  ];
  const openings = [
    door('D1', 'Wx5', 5.5), door('D2', 'Wx11', 4.0), door('D3', 'Wx11', 7.2),
    door('D4', 'Wy9', 2.5), door('Ds', 'Wy3', 1.0), door('Dw', 'Wy3', 4.0),
  ];
  const spaces = [
    box('R1', 0, 0, 5, 12), box('H', 5, 3, 11, 9), box('R2', 11, 0, 16, 6), box('R3', 11, 6, 16, 12),
    box('R4', 5, 9, 11, 12), box('계단실', 5, 0, 8, 3), box('WC', 8, 0, 11, 3),
  ];
  return { walls, openings, spaces, size: [16, 12] };
}

const rooms = (ids, use) => Object.fromEntries(ids.map((k) => [k, { use }]));
// 표지 세 벌. 52 = #52 다섯 값만(로비·홀은 비거실), A = 로비를 복도로, B = 여섯째 값 '홀'.
export const LOBBY_TAGS = {
  t52: { ...rooms(['R1', 'R2', 'R3', 'R4', 'R5'], '거실'), WC: { use: '비거실' }, L: { use: '비거실' }, C: { use: '복도' } },
};
LOBBY_TAGS.A = { ...LOBBY_TAGS.t52, L: { use: '복도' } };
LOBBY_TAGS.B = { ...LOBBY_TAGS.t52, L: { use: '홀' } };

export const HALL_TAGS = {
  t52: { ...rooms(['R1', 'R2', 'R3', 'R4'], '거실'), WC: { use: '비거실' }, H: { use: '비거실' }, 계단실: { use: '계단실', grade: '피난' } },
};
HALL_TAGS.B = { ...HALL_TAGS.t52, H: { use: '홀' } };
