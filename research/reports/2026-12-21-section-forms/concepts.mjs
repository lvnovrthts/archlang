// #101 단면 형식·개념 목록 v0. 개념 i 의 근거는 주장 C(i). seat = 원자 / 관계 / 부분(우리 판단).
// draw() 는 같은 축척 시험 단면(폭 24, 높이 18, GL y 4). tags = 그 단면에서 찾아야 할 형식(겹침 표 이름)
import { GL, H, S, R, W, C, G, O, V, Z, Tx, A, rect, flat, vw, ground, box, wave, r3 } from './sec.mjs';

const rail = (x, y) => W([[x, y], [x, y + 1.1]], { t: 0.08, rail: true });
const roofglass = (x0, x1, y) => O([[x0, y + 0.5], [x1, y + 0.5]], { roof: true });
const cols = (xs, y0, y1) => xs.map((x) => C(x, y0, y1));

export const GROUPS = [
  ['쌓기와 높이', 'F2'], ['비우기와 빛', 'F3'], ['어긋나기와 끼우기', 'F4'], ['땅과 만남', 'F5'], ['기울이기', 'F7'], ['휘기와 접기', 'F8'],
];
// [이름, 영문, 정의(우리 말), 묶음, seat, 출처, 위치, 인용, 등급, 단면, tags]
export const CONCEPTS = [
  // 쌓기와 높이
  ['압출', 'extrusion', '평면을 쓰임에 맞는 높이까지 그대로 밀어 올린 단면. 층이 하나다', 0, '원자', 'S1', 'Extrusion 항', '', '2차자료',
    () => [ground(), ...box(2, 22, 1, { h: 8 }), V(rect(2.15, GL, 21.85, GL + 7.7))], []],
  ['그대로 쌓기', 'stack', '같은 바닥판을 바로 위에 거듭 놓은 단면', 0, '관계', 'S1', 'Stack 항', '', '2차자료',
    () => [ground(), ...box(2, 22, 4)], ['쌓기']],
  ['층고 위계', 'storey-height hierarchy', '한 층(흔히 주 층)의 높이를 다른 층보다 눈에 띄게 높게 둔 단면', 0, '관계', 'S91', '작성자 정의(피아노 노빌레의 일반화)', '', '추정',
    () => { const ys = [GL, GL + 3.2, GL + 8, GL + 11.2]; return [ground(), ...ys.map((y) => flat(2, 22, y)), R([[2, GL + 14.2], [22, GL + 14.2]].map(([x, y]) => [x, y - 0.4])), vw(2, GL, GL + 13.8), vw(22, GL, GL + 13.8), Z(rect(2.15, GL + 3.2, 21.85, GL + 7.7))]; }, ['쌓기']],
  ['이중 층고', 'double height', '실 하나가 두 층 높이를 차지하고 그 자리의 바닥판이 비어 있는 단면', 0, '원자', 'S91', '작성자 정의', '', '추정',
    () => [ground(), flat(2, 22, GL), flat(2, 12, GL + H), flat(2, 22, GL + 2 * H), R([[2, GL + 3 * H], [22, GL + 3 * H]]), vw(2, GL, GL + 3 * H), vw(22, GL, GL + 3 * H), rail(12, GL + H), Z(rect(12, GL, 21.85, GL + 2 * H - 0.3))], []],
  ['메자닌', 'mezzanine', '천장 높은 두 층 사이의 낮은 칸. 아래층 일부 위에 발코니처럼 걸친 층', 0, '부분', 'S19', 'scope note', 'Low-ceilinged spaces between two stories with higher ceilings', '2차자료',
    () => [ground(), flat(2, 22, GL), flat(2, 9, GL + 3.5), rail(9, GL + 3.5), R([[2, GL + 7.5], [22, GL + 7.5]]), vw(2, GL, GL + 7.5), vw(22, GL, GL + 7.5), Z(rect(2.15, GL + 3.5, 9, GL + 7.2))], []],
  ['기단과 탑', 'podium and tower', '넓은 아랫단 위에 좁은 몸통을 얹은 단면', 0, '관계', 'S80', 'axes.mjs 단면 축 값', '', '원문확인',
    () => [ground(0, 24), ...box(1, 23, 2, { roof: false }), flat(1, 23, GL + 2 * H), vw(1, GL, GL + 2 * H), vw(23, GL, GL + 2 * H), ...box(8, 16, 2, { y0: GL + 2 * H, h: 3 })], []],
  ['물러남', 'setback / stepped', '위로 갈수록 여러 번 줄어드는 단면. 줄어든 자리가 테라스가 된다', 0, '관계', 'S2', 'p.16 Vertical Shear Sections(소바주의 계단꼴 집)', '', '원문확인',
    () => { const xs = [22, 19, 16, 13]; const out = [ground()]; xs.forEach((x1, i) => { out.push(flat(2, i ? xs[i - 1] : x1, GL + i * H), vw(x1, GL + i * H, GL + (i + 1) * H)); }); out.push(R([[2, GL + 4 * H], [13, GL + 4 * H]]), vw(2, GL, GL + 4 * H)); return out; }, ['물러남']],
  ['내밈', 'overhang', '위로 갈수록 바닥이 밖으로 커지는 단면', 0, '관계', 'S80', 'axes.mjs 단면 축 값', '', '원문확인',
    () => { const xs = [13, 16, 19, 22]; const out = [ground()]; xs.forEach((x1, i) => { out.push(flat(2, x1, GL + i * H), vw(x1, GL + i * H, GL + (i + 1) * H)); }); out.push(R([[2, GL + 4 * H], [22, GL + 4 * H]]), vw(2, GL, GL + 4 * H)); return out; }, ['내밈']],
  ['큰 칸 얹기', 'heavy top', '기둥 없는 큰 칸(체육관 등)을 맨 위에 얹고 아래층이 이를 받치는 단면', 0, '관계', 'S15', '본문(체육관 위치)', 'set the double-height gym directly on top of this volume', '2차자료',
    () => [ground(), ...box(2, 22, 3, { h: 3, roof: false }), flat(2, 22, GL + 9), R([[2, GL + 14], [22, GL + 14]]), vw(2, GL + 9, GL + 14), vw(22, GL + 9, GL + 14), Z(rect(2.15, GL + 9, 21.85, GL + 13.7))], ['쌓기']],
  // 비우기와 빛
  ['구멍', 'hole', '바닥판을 뚫어 위아래 실을 잇는 단면. 크기와 수는 자유다', 1, '원자', 'S1', 'Hole 항', '', '2차자료',
    () => [ground(), flat(2, 22, GL), flat(2, 10, GL + H), flat(13, 22, GL + H), flat(2, 22, GL + 2 * H), R([[2, GL + 3 * H], [22, GL + 3 * H]]), vw(2, GL, GL + 3 * H), vw(22, GL, GL + 3 * H), Z(rect(10, GL, 13, GL + 2 * H - 0.3))], []],
  ['아트리움', 'atrium', '여러 층을 뚫고 위에서 빛이 드는 건물 안의 칸', 1, '부분', 'S21', 'scope note', 'Use for many-storied, skylit spaces in or between high-rise buildings, common since 1960.', '2차자료',
    () => { const out = [ground(), flat(2, 22, GL)]; for (let i = 1; i < 4; i++) out.push(flat(2, 8, GL + i * H), flat(16, 22, GL + i * H), rail(8, GL + i * H), rail(16, GL + i * H)); out.push(R([[2, GL + 4 * H], [8, GL + 4 * H]]), R([[16, GL + 4 * H], [22, GL + 4 * H]]), roofglass(8, 16, GL + 4 * H - 0.5), vw(2, GL, GL + 4 * H), vw(22, GL, GL + 4 * H), Z(rect(8, GL, 16, GL + 4 * H))); return out; }, ['쌓기', '보이드', '지붕 채광']],
  ['라이트웰', 'light well', '깊은 몸통에 빛과 공기를 들이려고 모든 층과 지붕을 같은 자리에서 뚫은 좁은 칸', 1, '부분', 'S89', '개념 목록(라이트웰)', '', '원문확인',
    () => { const out = [ground(), flat(2, 22, GL)]; for (let i = 1; i <= 4; i++) { const k = i === 4 ? R : flat; out.push(i === 4 ? R([[2, GL + i * H], [11, GL + i * H]]) : flat(2, 11, GL + i * H), i === 4 ? R([[13, GL + i * H], [22, GL + i * H]]) : flat(13, 22, GL + i * H)); } out.push(vw(2, GL, GL + 4 * H), vw(22, GL, GL + 4 * H), Z(rect(11, GL, 13, GL + 4 * H))); return out; }, ['쌓기', '보이드']],
  ['갤러리', 'gallery', '아래 큰 칸을 내려다보는 위층의 띠 칸', 1, '관계', 'S89', '개념 목록(위층 갤러리)', '', '원문확인',
    () => [ground(), flat(2, 22, GL), flat(2, 7, GL + H), rail(7, GL + H), R([[2, GL + 2.2 * H], [22, GL + 2.2 * H]]), vw(2, GL, GL + 2.2 * H), vw(22, GL, GL + 2.2 * H), A([[6, GL + H + 1.6], [13, GL + 1.2]])], []],
  ['고측창', 'clerestory', '옆 지붕보다 솟은 벽의 윗부분에 창을 내어 가운데 높은 칸에 빛을 들이는 단면', 1, '부분', 'S20', 'scope note', 'Upper zones of walls rising above adjacent roofs and pierced by windows', '2차자료',
    () => [ground(), flat(2, 22, GL), R([[2, GL + 4.5], [8, GL + 4.5]]), R([[16, GL + 4.5], [22, GL + 4.5]]), R([[8, GL + 8.5], [16, GL + 8.5]]), vw(2, GL, GL + 4.5), vw(22, GL, GL + 4.5), ...cols([8, 16], GL, GL + 4.5), vw(8, GL + 4.5, GL + 5.6), vw(8, GL + 7.4, GL + 8.5), vw(16, GL + 4.5, GL + 5.6), vw(16, GL + 7.4, GL + 8.5), O([[8, GL + 5.6], [8, GL + 7.4]], { roof: true }), O([[16, GL + 5.6], [16, GL + 7.4]], { roof: true }), Z(rect(8, GL, 16, GL + 8.2))], ['지붕 채광']],
  ['톱날 지붕', 'saw-tooth roof', '양쪽 기울기가 다른 마루를 되풀이하고 가파른 면에 유리를 낸 지붕', 1, '부분', 'S22', '첫 문장', 'a roof comprising a series of ridges with dual pitches either side', '2차자료',
    () => { const out = [ground(), flat(2, 22, GL), vw(2, GL, GL + 5), vw(22, GL, GL + 5)]; for (let x = 2; x < 22; x += 5) { out.push(R([[x, GL + 5], [x + 4.4, GL + 7.4]]), O([[x + 5, GL + 5], [x + 5, GL + 7.4]], { roof: true })); } return out; }, ['지붕 채광']],
  ['천창', 'skylight', '지붕판을 뚫고 유리를 덮어 위에서 빛을 들이는 단면', 1, '원자', 'S91', '작성자 정의', '', '추정',
    () => [ground(), flat(2, 22, GL), R([[2, GL + 5], [10, GL + 5]]), R([[14, GL + 5], [22, GL + 5]]), roofglass(10, 14, GL + 5), vw(2, GL, GL + 5), vw(22, GL, GL + 5)], ['지붕 채광']],
  // 어긋나기와 끼우기
  ['스킵 플로어', 'split level', '바닥 높이를 반 층씩 엇갈리게 두고 반 층 계단으로 잇는 단면', 2, '부분', 'S18', '첫 문장', 'a style of house in which the floor levels are staggered', '2차자료',
    () => { const out = [ground()]; for (let i = 0; i < 4; i++) out.push(flat(2, 11, GL + i * 3)); for (let i = 0; i < 3; i++) out.push(flat(13, 22, GL + 1.5 + i * 3)); out.push(R([[2, GL + 12], [11, GL + 12]]), R([[13, GL + 10.5], [22, GL + 10.5]]), vw(2, GL, GL + 12), vw(22, GL + 1.5, GL + 10.5), W([[22, GL], [22, GL + 1.5]])); for (let i = 0; i < 7; i++) { const y = GL + i * 1.5; out.push(A([[i % 2 ? 13 : 11, y + 0.05], [i % 2 ? 11 : 13, y + 1.45]], { role: 'beyond' })); } return out; }, ['스킵 플로어']],
  ['어긋남', 'shear', '건물을 가로나 세로로 갈라 양쪽 단면을 다르게 두는 꼴. 세로로 가르면 양쪽 층고가 다르다', 2, '관계', 'S2', 'p.16 Vertical Shear Sections', 'A horizontal shear maintains continuity in plan and some of the logic of extruded floor plates', '원문확인',
    () => { const out = [ground()]; for (let i = 0; i < 4; i++) out.push(flat(2, 12, GL + i * 3.5)); for (let i = 0; i < 3; i++) out.push(flat(12, 22, GL + i * 4.667 * 1)); out.push(R([[2, GL + 14], [12, GL + 14]]), R([[12, GL + 14], [22, GL + 14]].map(([x, y]) => [x, y])), vw(2, GL, GL + 14), vw(22, GL, GL + 14), Z(rect(11.9, GL, 12.1, GL + 14))); return out.map((e) => (e.k === 'S' && e.p[0][0] === 12 ? { ...e, p: e.p.map(([x, y]) => [x, r3(y)]) } : e)); }, []],
  ['단 내림', 'sunken floor', '한 실 안에서 바닥 일부를 몇 단 낮춘 단면', 2, '원자', 'S81', '속성 표 top_offset(-0.3~0.3)', '', '원문확인',
    () => [ground(), flat(2, 8, GL), flat(8, 16, GL - 0.3, { offset: -0.3 }), flat(16, 22, GL), R([[2, GL + 4], [22, GL + 4]]), vw(2, GL, GL + 4), vw(22, GL, GL + 4), Z(rect(8, GL - 0.3, 16, GL))], []],
  ['방 안의 방', 'nest', '읽히는 부피 여럿이 서로 끼고 겹쳐 단면의 차이를 만드는 꼴', 2, '관계', 'S1', 'Nest 항', '', '2차자료',
    () => [ground(), flat(2, 22, GL), R([[2, GL + 8], [22, GL + 8]]), vw(2, GL, GL + 8), vw(22, GL, GL + 8), flat(9, 17, GL + 3), R([[9, GL + 5.6], [17, GL + 5.6]]), vw(9, GL + 3, GL + 5.6), vw(17, GL + 3, GL + 5.6), ...cols([9, 17], GL, GL + 3), Z(rect(9.15, GL + 3, 16.85, GL + 5.3))], []],
  // 땅과 만남
  ['필로티', 'pilotis', '격자 기둥으로 건물을 땅에서 들어 올려 1층을 비운 단면', 3, '부분', 'S17', '1. Pilotis', '', '2차자료',
    () => [ground(), ...cols([2, 7, 12, 17, 22], GL, GL + H), flat(10, 13, GL), vw(10, GL, GL + H), vw(13, GL, GL + H), ...box(2, 22, 3, { y0: GL + H }), Z(rect(2, GL, 22, GL + H - 0.3))], ['필로티', '쌓기']],
  ['선큰', 'sunken court', '땅을 지하층 바닥 높이까지 파 내려 하늘에 연 바깥 칸', 3, '부분', 'S91', '작성자 정의', '', '추정',
    () => [G([[0, GL], [14, GL], [14, GL - H], [21, GL - H], [21, GL], [24, GL]]), flat(2, 21, GL - H), R([[2, GL], [14, GL]]), flat(2, 14, GL), vw(2, GL - H, GL + 2 * H), vw(14, GL, GL + 2 * H), vw(21, GL - H, GL), ...[R([[2, GL + 2 * H], [14, GL + 2 * H]]), flat(2, 14, GL + H)], O([[14, GL - H + 0.2], [14, GL - 0.2]]), Z(rect(14, GL - H, 21, GL))], ['선큰']],
  ['반지하', 'semi-basement', '1층 바닥을 땅보다 반 층쯤 낮춰 벽 윗부분으로 빛을 들이는 단면', 3, '관계', 'S91', '작성자 정의', '', '추정',
    () => [ground(), flat(2, 22, GL - 1.6), ...box(2, 22, 3, { y0: GL - 1.6 + 3.2, h: 3.2 }), vw(2, GL - 1.6, GL + 1.6), vw(22, GL - 1.6, GL + 1.6), O([[22, GL + 0.3], [22, GL + 1.3]]), Z(rect(2.15, GL - 1.6, 21.85, GL))], ['쌓기']],
  ['땅이 된 지붕', 'roof as ground', '지붕을 땅까지 기울여 내려 사람이 걷는 바깥 바닥으로 쓰는 단면', 3, '부분', 'S12', '본문(전망 데크)', 'the observation deck doubling as a fully accessible public plaza', '2차자료',
    () => [ground(), flat(4.5, 19.5, GL), S([[0, GL], [9.5, GL + 3.2], [14.5, GL + 3.2], [24, GL]], { roofwalk: true }), Z([[4.5, GL], [9.5, GL + 2.9], [14.5, GL + 2.9], [19.5, GL]])], ['이어진 경사', '경사 바닥']],
  // 기울이기
  ['경사 바닥', 'incline', '사람이 쓰는 바닥판의 각도를 바꿔 평면을 단면 쪽으로 기울이는 꼴', 4, '원자', 'S1', 'Incline 항', 'The manipulation of the angle of an occupiable horizontal plane', '2차자료',
    () => [ground(), flat(2, 22, GL), S([[2, GL + 3.5], [22, GL + 4.5]]), R([[2, GL + 8], [22, GL + 8]]), vw(2, GL, GL + 8), vw(22, GL, GL + 8)], ['경사 바닥']],
  ['램프', 'ramp', '두 높이를 계단 없이 잇는 기운 바닥. 우리 목록에서는 부분이다', 4, '부분', 'S84', '결정 5(원자가 아닌 것)', '', '원문확인',
    () => [ground(), S([[2, GL], [20, GL + 1.5]]), S([[20, GL + 1.5], [22, GL + 1.5]]), S([[2, GL + 3], [20, GL + 1.5]], { beyond: true }), flat(2, 22, GL + 3), vw(22, GL, GL + 6), vw(1.5, GL, GL + 6), R([[1.5, GL + 6], [22, GL + 6]])], ['경사 바닥']],
  ['이어진 경사', 'continuous ramp', '빈 칸을 두르며 오르는 경사판 하나가 층을 끊지 않고 전시실을 잇는 단면', 4, '부분', 'S5', '본문(나선 길)', 'a series of ramps cuts through the structure, creating a spiral route through the building', '원문확인',
    () => { const g = {}; const out = [ground()]; for (let i = 0; i < 4; i++) { const y = GL + i * 3; out.push(i % 2 ? S([[22, y], [14, y + 1.5]], { g }) : S([[2, y], [10, y + 1.5]], { g })); } out.push(R([[2, GL + 13], [22, GL + 13]]), vw(2, GL, GL + 13), vw(22, GL, GL + 13), Z(rect(10, GL, 14, GL + 12.7))); return out; }, ['이어진 경사', '경사 바닥']],
  ['객석 경사', 'raked floor', '객석 바닥을 무대 쪽으로 기울이거나 단을 두어 시선을 트는 단면', 4, '부분', 'S7', '프로젝트 설명', '', '원문확인',
    () => [ground(), flat(2, 8, GL), S([[8, GL], [22, GL + 4.6]]), R([[2, GL + 9], [22, GL + 9]]), vw(2, GL, GL + 9), vw(22, GL, GL + 9), A([[16, GL + 4.2], [5, GL + 1.6]])], ['경사 바닥']],
  ['기울어진 벽', 'inclined wall', '수직이 아닌 벽이 단면의 윤곽을 만드는 꼴. 파랑의 사선 기능이 대표다', 4, '원자', 'S14', 'Work 절', 'a spatial theory based on the continuity of the inclined plane', '2차자료',
    () => { const out = [ground()]; for (let i = 0; i < 4; i++) { const y = GL + i * H; out.push(flat(4 - (y - GL) * 0.2, 20 - (y - GL) * 0.15, y)); } out.push(R([[4 - 14 * 0.2, GL + 14], [20 - 14 * 0.15, GL + 14]]), W([[4, GL], [4 - 14 * 0.2, GL + 14]]), W([[20, GL], [20 - 14 * 0.15, GL + 14]])); return out; }, ['기울어진 벽']],
  ['경사 지붕', 'pitched roof', '맨 위층을 기운 판 둘로 덮은 단면. 지붕은 우리 목록에서 부분이다', 4, '부분', 'S84', '결정 5(원자가 아닌 것)', '', '원문확인',
    () => [ground(), ...box(3, 21, 2, { roof: false }), flat(3, 21, GL + 2 * H), R([[1.5, GL + 2 * H - 0.5], [12, GL + 2 * H + 5.5]]), R([[12, GL + 2 * H + 5.5], [22.5, GL + 2 * H - 0.5]])], []],
  // 휘기와 접기
  ['물결 바닥', 'undulating floor', '바닥판과 지붕이 함께 언덕과 골로 휘어 한 층 안의 구역을 가르는 단면', 5, '원자', 'S9', '건물 설명', 'Its innovative architecture comprises gentle slopes and terraces that undulate around a series of internal patios', '원문확인',
    () => { const f = wave(0.5, 23.5, GL + 1.4, 1.4, 1, 48, -Math.PI / 2); return [ground(), S(f), R(f.map(([x, y]) => [x, r3(y + 3.6)])), ...cols([12], GL, GL + 2.6), Z([...f.filter(([x]) => x >= 6 && x <= 18).map(([x, y]) => [x, y - 0.3]), [18, GL], [6, GL]])]; }, ['물결 바닥']],
  ['물결 벽', 'undulating wall', '아래 끝은 곧고 위 끝이 물결치는 벽. 단면마다 기운 각도가 달라지는 곡면이다', 5, '원자', 'S23', '본문과 사진 설명', 'possessing undulating walls with astonishing weight-bearing capabilities', '2차자료',
    () => [ground(), flat(3, 21, GL), W([[3, GL], [1.8, GL + 7]], { surface: true }), W([[21, GL], [21.9, GL + 7]], { surface: true }), R(wave(1.8, 21.9, GL + 7.6, 0.6, 1.5, 36), {}), W([[3, GL], [3.9, GL + 7]], { ghost: true, surface: true }), W([[21, GL], [19.9, GL + 7]], { ghost: true, surface: true })], ['기울어진 벽']],
  ['접힌 바닥', 'folded floor', '층을 쌓는 대신 바닥판을 접어 위층에 이어 한 줄기 길로 만드는 단면', 5, '부분', 'S6', '프로젝트 설명', 'floor planes are manipulated to connect', '원문확인',
    () => { const g = {}; return [ground(), S([[2, GL], [7, GL], [17.5, GL + H], [22, GL + H]], { g }), S([[2, GL + H], [5, GL + H], [15.5, GL + 2 * H], [22, GL + 2 * H]], { g }), S([[2, GL + 2 * H], [8, GL + 2 * H], [18.5, GL + 3 * H], [22, GL + 3 * H]], { g }), R([[2, GL + 4 * H], [22, GL + 4 * H]]), vw(2, GL, GL + 4 * H), vw(22, GL, GL + 4 * H)]; }, ['이어진 경사', '경사 바닥']],
  ['동굴 껍질', 'cave shell', '바닥·벽·천장을 가르지 않는 닫힌 곡면 하나가 실을 두르는 단면', 5, '원자', 'S16', '본문', 'a cloud-like exterior and a cavernous interior', '2차자료',
    () => { const n = 72, outer = [], inner = []; for (let i = 0; i <= n; i++) { const a = (2 * Math.PI * i) / n, rr = 1 + 0.12 * Math.sin(3 * a) + 0.07 * Math.cos(5 * a); outer.push([r3(12 + 10 * rr * Math.cos(a)), r3(GL + 5.5 + 5.5 * rr * Math.sin(a))]); inner.push([r3(12 + (10 * rr - 0.6) * Math.cos(a)), r3(GL + 5.5 + (5.5 * rr - 0.6) * Math.sin(a))]); } const base = Math.min(...outer.map(([, y]) => y)), up = GL - base; return [ground(), { k: 'K', outer: outer.map(([x, y]) => [x, r3(y + up)]), inner: inner.map(([x, y]) => [x, r3(y + up)]), shell: true }]; }, []],
];
export const FLAT = CONCEPTS.map(([n, en, d, gi, seat, src, loc, quote, grade, draw, tags], i) => ({ n, en, d, g: GROUPS[gi][0], fig: GROUPS[gi][1], seat, src, loc, quote, grade, draw, tags, c: `C${i + 1}` }));
