// 그림 8: 무지개떡 기록(LOG + EDIT)을 3D 부재로 펼친다(12-24 회의에서 더함). 기록 줄 번호가 from·to 가 된다.
// 기둥 0.6 m, 벽 0.2 m, 판 0.25 m, 외피 0.2 m 는 그리기용 시험값이다. 주거 층 복도(y 6.2~8.0)는 벽을 터 둔다.
import { LOG, EDIT, replay, fnAt } from './mix.mjs';

const rect = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]];
const inset = (v, max, h) => Math.min(Math.max(v, h), max - h);
const TONE = { 상업: 'a', 업무: 'b', 주거: 'c' };

export function F8() {
  const all = [...LOG, ...EDIT], st = replay(LOG), end = replay(all);
  const [, , W, D] = st.rect, SL = 0.25;
  const by = (k, id) => all.find((l) => l.인자[k] === id);
  const n = (k, id) => by(k, id).n, spans = (a, f) => f >= a.층[0] && f <= a.층[1];
  const mass = LOG.find((l) => l.동사 === '덩어리 놓기').n, paint = EDIT.at(-1).n;
  const T1 = by('판', 'T1'), C1 = by('코어', 'C1'), C2 = by('코어', 'C2');
  const uses = (a) => a.쓰는.map((u) => st.fn[u].use).join(', ');
  const parts = [];
  const put = (id, label, info, outline, z, tone, floor, from, more = {}) => parts.push({ id, label, info, outline, z: z.map((v) => Math.round(v * 1000) / 1000), tone, floor, from, ...more });
  for (const fl of st.floors) {
    const f = fl.n, z0 = fl.z, z1 = fl.z + fl.h, top = z1 - (f === T1.인자.층[1] ? T1.인자.두께 : SL);
    // 층 바닥: 용도를 정하기 전 → 정한 뒤 → 바꾼 뒤. 전이 판 위층 바닥은 T1 이 대신한다
    const u0 = fnAt(st, f), u1 = fnAt(end, f), fnLine = n('범위', u0.id), changed = u0.use !== u1.use;
    const last = f === T1.인자.층[1] + 1 ? T1.n - 1 : undefined, info = `층고 ${fl.h} m, 바닥 높이 ${fl.z} m`;
    put(`${f}층`, `${f}층`, info, rect(0, 0, W, D), [z0 - SL, z0], 'slab', f, mass, { to: fnLine - 1 });
    put(`${f}층`, `${f}층 ${u0.use}`, info, rect(0, 0, W, D), [z0 - SL, z0], TONE[u0.use], f, fnLine, { to: changed ? paint - 1 : last });
    if (changed) put(`${f}층`, `${f}층 ${u1.use}`, `${info}. ${paint}번 줄에서 ${u0.use} → ${u1.use}`, rect(0, 0, W, D), [z0 - SL, z0], TONE[u1.use], f, paint);
    const g1 = by('질서', 'G1'), g2 = by('질서', 'G2');
    if (spans(g1.인자, f)) for (let x = 0; x <= W; x += g1.인자.간격[0]) for (let y = 0; y <= D; y += g1.인자.간격[1]) {
      const c = [C1, C2].find((k) => x >= k.인자.윤곽[0] && x <= k.인자.윤곽[2] && y >= k.인자.윤곽[1] && y <= k.인자.윤곽[3]);
      const X = inset(x, W, 0.35), Y = inset(y, D, 0.35);
      put('G1', '기둥 격자 G1', `${g1.n}번 줄. 8 m 간격, 쓰는 용도: ${uses(g1.인자)}`, rect(X - 0.3, Y - 0.3, X + 0.3, Y + 0.3), [z0, top], 'column', f, g1.n, c ? { to: c.n - 1 } : {});
    }
    if (spans(g2.인자, f)) for (let x = 0; x <= W; x += g2.인자.간격[0]) {
      const X = inset(x, W, 0.1), cut = x <= C1.인자.윤곽[2] ? [C1.인자.윤곽[1], C1.인자.윤곽[3]] : x === W ? null : [6.2, 8];
      for (const [a, b] of cut ? [[0, cut[0]], [cut[1], D]] : [[0, D]]) put('G2', '벽 줄 G2', `${g2.n}번 줄. 4 m 간격, 쓰는 용도: ${uses(g2.인자)}`, rect(X - 0.1, a, X + 0.1, b), [z0, top], 'wall', f, g2.n);
    }
    if (f === T1.인자.층[1]) put('T1', '전이 판 T1', `${T1.n}번 줄. 위의 벽 줄을 아래 기둥으로 넘긴다`, rect(0, 0, W, D), [z1 - T1.인자.두께, z1], 'slab', f + 1, T1.n); // 4층 바닥으로 센다: 3층까지 자르면 안이 보인다
    for (const l of [C1, C2, by('설비', 'S1')]) if (spans(l.인자, f)) {
      const [a, b, c, d] = l.인자.윤곽, id = l.인자.코어 || l.인자.설비, late = id === 'C2' && f === EDIT[0].인자.층;
      const name = id === 'S1' ? '주거 샤프트 S1' : `${uses(l.인자).includes('주거') ? '주거' : '업무'} 코어 ${id}`;
      const base = `${l.n}번 줄. 쓰는 용도: ${uses(l.인자)}`, o = rect(a + 0.02, b + 0.02, c - 0.02, d - 0.02), t = id === 'S1' ? 'service' : 'core';
      put(id, name, base, o, [z0, top], t, f, l.n, late ? { to: paint - 1 } : {});
      if (late) put(id, name, `${base}. 바꾼 뒤 3층 주거도 이 코어를 쓴다`, o, [z0, top], 'accent', f, paint);
    }
    const x1 = by('설비', 'X1'); if (spans(x1.인자, f)) put('X1', '천장 설비 띠 X1', `${x1.n}번 줄. 쓰는 용도: ${uses(x1.인자)}`, rect(5.6, 3, 19.9, 4.2), [top - 0.45, top - 0.05], 'service', f, x1.n);
    for (const [id, x] of [['D1', 3], ['D3', 12], ['D2', 21]]) { const l = by('출입구', id); if (l.인자.층 === f) put(id, `${uses(l.인자)} 출입구 ${id}`, `${l.n}번 줄`, rect(x - 0.9, -0.35, x + 0.9, 0.05), [z0, z0 + 2.4], 'column', f, l.n); }
    for (const id of ['E1', 'E2']) { const l = by('형식', id); if (!spans(l.인자, f)) continue;
      const i = `${l.n}번 줄. ${l.인자.값}, 쓰는 용도: ${uses(l.인자)}`;
      for (const r of [rect(-0.2, -0.2, W + 0.2, 0), rect(-0.2, D, W + 0.2, D + 0.2), rect(-0.2, 0, 0, D), rect(W, 0, W + 0.2, D)]) {
        if (id === 'E2') put(id, `외피 ${id}`, i, r, [z0 - SL, z0 + 0.9], 'slab', f, l.n, { group: 'skin' });
        put(id, `외피 ${id}`, i, r, [id === 'E2' ? z0 + 0.9 : z0, z1 - SL], 'glass', f, l.n, { group: 'skin' });
      } }
  }
  const say = (l) => { const a = l.인자, id = a.덩어리 && !a.범위 ? a.덩어리 : a.범위 || a.질서 || a.판 || a.코어 || a.설비 || a.출입구 || a.형식 || a.대상;
    const fl = Array.isArray(a.층) ? (a.층[0] === a.층[1] ? `${a.층[0]}층` : `${a.층[0]}~${a.층[1]}층`) : a.층 ? `${a.층}층` : ''; return [l.동사, id, a.용도 || a.값 || a.종류 || '', fl].filter(Boolean).join(' '); };
  return {
    id: 'F8', view: 'model', wide: true,
    caption: '무지개떡 시험 건물을 기록 줄 순서대로 쌓은 3D 모델. 위 막대를 밀면 줄이 하나씩 붙고, 아래 막대로 위층부터 잘라 안을 본다. 마지막 두 줄에서 3층이 주거로 바뀌면 그 층의 업무 코어 C2 가 빨갛게 된다. 주거가 업무 코어를 물려받아 쓰는 자리다 [C42]. 주거 층의 벽은 가운데 복도 자리를 터서 그렸다(그림 4 (c) 는 벽이 복도를 막고 있어 고쳐야 한다).',
    model: {
      view: [2.55, 0.42], // 북동쪽에서 본다. C2 가 보이는 자리
      legend: Object.entries(TONE).map(([label, tone]) => ({ tone, label })), groups: [{ id: 'skin', label: '외피', on: false }],
      steps: all.filter((l) => l.n >= mass).map((l) => ({ n: l.n, text: say(l) })), parts,
    },
  };
}
