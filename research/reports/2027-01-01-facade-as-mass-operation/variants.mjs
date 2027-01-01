// #183 같은 근생 매스 하나 × 겉의 조작 열. 매스는 #172 의 B3 압구정 근생(기본 매스: 세 선에 맞춘 네모 + 정북 사선 + 앞마당 주차)을
// #172 remake.mjs 에서 그대로 읽어 고정한다. 바꾸는 것은 남쪽(길) 면의 겉뿐이다. 치수는 예시값(추정)이고 재료·구법은 #138 의 짝 M1~M9 에서 고른다.
import { compare, BUILDINGS } from '../2026-12-31-ordinary-remake/remake.mjs';
import { M, Pz, front, win, bulge, rect, Zt } from './face.mjs';

const C3 = compare(BUILDINGS.find((b) => b.id === 'B3'));
export const B3 = {
  name: C3.rec.b.name, site: C3.rec.b.site, bldg: C3.rec.b.bldg, W: C3.rec.W, D: C3.rec.D,
  storeys: C3.mv.storeys.map((s) => ({ z0: s.z0, z1: s.z1, r: s.parts[0].bot })),
  area: C3.mv.area, fp: C3.mv.fp, bcr: C3.mv.bcr, park: C3.rec.parkNote,
};
const S = B3.storeys, X0 = S[0].r.x0, X1 = S[0].r.x1, Y0 = S[0].r.y0, BAYS = 4, BW = (X1 - X0) / BAYS;
export const GEOM = { X0, X1, Y0, BAYS, BW, H: S.at(-1).z1 };
const floors = S.map((s) => ({ z0: s.z0, z1: s.z1, y1: s.r.y1 }));
const bay = (i) => [X0 + i * BW, X0 + (i + 1) * BW];
const base = (o = {}) => front({ x0: X0, x1: X1, y0: Y0, floors, bays: BAYS, T: o.T ?? 0.3, open: o.open ?? win() });
export const SITE = rect(0, 0, B3.W, B3.D);

// 안마다: solids(), 그리고 잴 것 — 닫힌 바닥을 더하거나 뺀 것(enc: [{ k, poly, sign }]), 바깥 바닥(out: [{ k, poly, kind }]), 땅에 비친 돌출(proj: [poly])
export const VARIANTS = [
  { id: 0, key: '기본', name: '기본 매스', op: '—', d: 0.15, at: '창', rep: '모두', chg: '같게', mat: 'M6 외단열 미장', like: '#172 B3',
    note: '보통 창(칸마다 2.1 × 1.9 m, 1층은 가게 창)이 0.15 m 물려 있다(#138 의 창 깊이 0.05~0.19 m)',
    solids: () => base(), enc: [], out: [], proj: [] },
  { id: 1, key: '돋우기', name: '띠와 벽기둥 돋우기', op: '띠·벽기둥 돋우기', d: -0.2, at: '층선·칸선', rep: '모두', chg: '같게', mat: 'M9 PC 판', like: '페더스톤(#187), 임 비르흐(#187)',
    note: '층선마다 높이 0.3 m 띠, 칸선마다 폭 0.4 m 벽기둥을 0.2 m 내민다',
    solids: () => [...base(), ...Zt([...S.map((s) => M(X0, Y0 - 0.2, X1, Y0, s.z1 - 0.3, s.z1, { sep: true })), ...Array.from({ length: BAYS + 1 }, (_, i) => { const x = Math.min(X1 - 0.4, Math.max(X0, X0 + i * BW - 0.2)); return M(x, Y0 - 0.2, x + 0.4, Y0, 0, S.at(-1).z1 - 0.3, { sep: true }); })])],
    enc: [], out: [], proj: [rect(X0, Y0 - 0.2, X1, Y0)] },
  { id: 2, key: '물리기', name: '창 깊이 물리기', op: '창 물리기', d: 0.7, at: '창', rep: '모두', chg: '같게', mat: 'M2 치장 벽돌', like: '리히티링(#187), 시몬스 홀(#191)',
    note: '앞 켜를 0.8 m 로 두껍게 하고 창을 0.7 m 물린다. 바깥 선은 그대로',
    solids: () => base({ T: 0.8, open: win({ d: 0.7, tone: 'zone' }) }), enc: [], out: [], proj: [] },
  { id: 3, key: '로지아', name: '칸 파기(로지아)', op: '칸 파기', d: 1.8, at: '칸', rep: '2~4층 칸의 절반', chg: '번갈아', mat: 'M1 노출 콘크리트', like: '알카세르 두 살(#189), 플레이스 원(#191)',
    note: '2~4층에서 칸을 바둑판으로 하나 걸러 1.8 m 판다. 판 칸은 바깥 바닥이 된다',
    solids: () => base({ T: 2.0, open: (k, i, bx0, bx1, z0, z1) => (k > 0 && (k + i) % 2 === 0 ? { u0: bx0 + 0.2, u1: bx1 - 0.2, v0: z0, v1: z1 - 0.35, d: 1.8, tone: 'zone' } : win()(k, i, bx0, bx1, z0)) }),
    enc: [1, 2, 3].flatMap((k) => [0, 1, 2, 3].filter((i) => (k + i) % 2 === 0).map((i) => ({ k, poly: rect(bay(i)[0] + 0.2, Y0, bay(i)[1] - 0.2, Y0 + 1.8), sign: -1 }))),
    out: [1, 2, 3].flatMap((k) => [0, 1, 2, 3].filter((i) => (k + i) % 2 === 0).map((i) => ({ k, poly: rect(bay(i)[0] + 0.2, Y0, bay(i)[1] - 0.2, Y0 + 1.8), kind: '로지아' }))), proj: [] },
  { id: 4, key: '돌출창', name: '돌출창 밀어 내밀기', op: '창 내밀기', d: -0.6, at: '창', rep: '2~4층 칸마다', chg: '조금씩(층마다 옆으로 0.45 m)', mat: 'M4 금속 판', like: '미라(#192), 8 스프루스(#191)',
    note: '창대 0.5 m 위에서 2.1 × 2.4 m 창을 0.6 m 내밀고, 층마다 동쪽으로 0.45 m 민다',
    solids: () => [...base(), ...Zt([1, 2, 3].flatMap((k) => [0, 1, 2, 3].map((i) => { const c = (bay(i)[0] + bay(i)[1]) / 2 + (k - 2) * 0.45; return M(c - 1.05, Y0 - 0.6, c + 1.05, Y0, S[k].z0 + 0.5, S[k].z0 + 2.9); })))],
    enc: [], out: [], proj: [1, 2, 3].flatMap((k) => [0, 1, 2, 3].map((i) => { const c = (bay(i)[0] + bay(i)[1]) / 2 + (k - 2) * 0.45; return rect(c - 1.05, Y0 - 0.6, c + 1.05, Y0); })) },
  { id: 5, key: '랜턴', name: '두 층 창 부풀리기', op: '창 부풀리기', d: -0.9, at: '창(두 층)', rep: '2~3층 칸마다', chg: '같게', mat: 'M2 치장 벽돌 + 유리', like: '랜턴 하우스(#191)',
    note: '2~3층을 한 칸으로 묶고, 창을 단면에서 0.9 m 부풀린다',
    solids: () => [...base({ open: (k, i, bx0, bx1, z0) => (k === 1 || k === 2 ? { u0: bx0 + 0.45, u1: bx1 - 0.45, v0: k === 1 ? z0 + 0.4 : z0, v1: k === 1 ? z0 + 3.6 : z0 + 3.2, d: 0.3, tone: 'zone' } : win()(k, i, bx0, bx1, z0)) }),
      ...[0, 1, 2, 3].map((i) => bulge(bay(i)[0] + 0.45, bay(i)[1] - 0.45, Y0, S[1].z0 + 0.4, S[2].z0 + 3.2, 0.9))],
    enc: [], out: [], proj: [0, 1, 2, 3].map((i) => rect(bay(i)[0] + 0.45, Y0 - 0.9, bay(i)[1] - 0.45, Y0)) },
  { id: 6, key: '흩은 발코니', name: '발코니 흩어 내밀기', op: '바닥판 내밀기', d: -1.5, at: '층 × 칸', rep: '층마다 둘', chg: '흩어서', mat: 'M6 외단열 미장 + 화분', like: '보스코 베르티칼레(#193)',
    note: '2~4층에 칸 폭 바닥판을 1.5 m 내밀고 바깥 끝에 화분(높이 0.9 m)을 둔다. 자리는 층마다 다르다',
    pick: [[0, 2], [1, 3], [0, 3]],
    solids() { return [...base(), ...Zt(this.pick.flatMap((is, j) => is.flatMap((i) => { const [a, b] = bay(i), z = S[j + 1].z0; return [M(a + 0.15, Y0 - 1.5, b - 0.15, Y0, z - 0.25, z), M(a + 0.15, Y0 - 1.5, b - 0.15, Y0 - 1.1, z, z + 0.9)]; })))]; },
    get enc() { return []; }, get out() { return this.pick.flatMap((is, j) => is.map((i) => ({ k: j + 1, poly: rect(bay(i)[0] + 0.15, Y0 - 1.5, bay(i)[1] - 0.15, Y0), kind: '발코니' }))); },
    get proj() { return this.pick.flat().map((i) => rect(bay(i)[0] + 0.15, Y0 - 1.5, bay(i)[1] - 0.15, Y0)); } },
  { id: 7, key: '굽이 발코니', name: '발코니 깊이 굽이치기', op: '바닥판 내밀기', d: '−0.4~−2.2', at: '층', rep: '2~4층, 지붕 끝', chg: '조금씩(층마다 물결을 민다)', mat: 'M1 노출 콘크리트', like: '아쿠아(#192)',
    note: '바닥판을 면 전체에 내밀되 깊이를 0.4~2.2 m 사이 물결로 바꾸고, 층마다 물결의 자리를 민다',
    wave: (k) => { const n = 28; return [...Array.from({ length: n + 1 }, (_, j) => { const x = X0 + ((X1 - X0) * j) / n; return [x, Y0 - (1.3 + 0.9 * Math.sin((2 * Math.PI * (x - X0)) / 9.5 + k * 1.3))]; }), [X1, Y0], [X0, Y0]].map(([x, y]) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]); },
    solids() { return [...base(), ...Zt([1, 2, 3, 4].map((k) => { const z = k < 4 ? S[k].z0 : S[3].z1; return Pz(this.wave(k), z - 0.25, z); }))]; },
    get enc() { return []; }, get out() { return [1, 2, 3].map((k) => ({ k, poly: this.wave(k), kind: '발코니' })); }, get proj() { return [1, 2, 3, 4].map((k) => this.wave(k)); } },
  { id: 8, key: '루버', name: '루버 겹 세우기', op: '겹 세우기', d: 'D 0.9', at: '면(2~4층)', rep: '가로 살', chg: '조금씩(위로 촘촘히)', mat: 'M5 커튼월 + 금속 살', like: '쾰른 오벌 오피스·GSW(#188)',
    note: '2~4층 앞 0.9 m 에 가로 살(깊이 0.3 m)을 세운다. 살 간격은 2층 0.9 m 에서 4층 0.4 m 로 줄어든다',
    slats() { const zs = []; let z = S[1].z0 + 0.6; while (z < S[3].z1 - 0.1) { zs.push(z); z += 0.9 - (0.5 * (z - S[1].z0)) / (S[3].z1 - S[1].z0); } return zs; },
    solids() { const y = Y0 - 0.9; return [...base({ open: (k, i, bx0, bx1, z0) => (k > 0 ? { u0: bx0 + 0.3, u1: bx1 - 0.3, v0: z0 + 0.3, v1: z0 + 3.3, d: 0.15 } : win()(k, i, bx0, bx1, z0)) }), ...Zt([...this.slats().map((z) => M(X0, y - 0.3, X1, y, z, z + 0.06)), ...Array.from({ length: BAYS + 1 }, (_, i) => { const x = Math.min(X1 - 0.12, X0 + i * BW); return M(x, y - 0.3, x + 0.12, Y0, S[1].z0, S[3].z1); })])]; },
    enc: [], out: [], proj: [rect(X0, Y0 - 1.2, X1, Y0)] },
  { id: 9, key: '겹방', name: '겨울정원 겹방 두르기', op: '겹방 두르기', d: -2.4, at: '면(2~4층)', rep: '층마다', chg: '같게', mat: 'M5 커튼월(폴리카보네이트 미닫이)', like: '그랑 파르크(#190)',
    note: '2~4층 앞에 깊이 2.4 m 의 닫힌 겹(겨울정원)을 덧대고 1층 앞은 기둥 넷으로 받친다',
    solids: () => [...base(), ...Zt([1, 2, 3].map((k) => M(X0, Y0 - 2.4, X1, Y0, S[k].z0, S[k].z1, { sep: true }))), ...[0, 1, 2, 3].map((i) => { const x = X0 + 0.4 + i * ((X1 - X0 - 1.1) / 3); return M(x, Y0 - 2.4, x + 0.3, Y0 - 2.1, 0, S[1].z0); })],
    enc: [1, 2, 3].map((k) => ({ k, poly: rect(X0, Y0 - 2.4, X1, Y0), sign: 1 })), out: [], proj: [rect(X0, Y0 - 2.4, X1, Y0)] },
  { id: 10, key: '캐노피', name: '1층 캐노피 한 번', op: '판 내밀기', d: -3.0, at: '층(1층 위)', rep: '한 번', chg: '—', mat: 'M3 석재 판 + 강판 캐노피', like: '리콜라 공장(#188)의 지붕 내밈',
    note: '1층 위에 두께 0.3 m 판을 3.0 m 내민다. 한 번뿐이다',
    solids: () => [...base(), ...Zt([M(X0, Y0 - 3.0, X1, Y0, S[0].z1 - 0.35, S[0].z1 - 0.05)])], enc: [], out: [], proj: [rect(X0, Y0 - 3.0, X1, Y0)] },
];
