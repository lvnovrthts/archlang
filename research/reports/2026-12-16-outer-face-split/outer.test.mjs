// #69 시험: 여섯째 국소 편집(바깥 face 쪼개기)과 그 역(떼어내기)이 전체 재계산과 같은가. 실행: node --test (저장소 npm test 가 함께 집는다)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prairie, prairieWithLocal47, site, court, Local6with47Remove, grid, e3, compare54 } from './edits.mjs';

const allSame = (chain) => chain.states.every((s) => s.cmp.all);

test('#47 Local 은 프레리 팔 덧붙이기에서 오류를 낸다(#54 그림 3 의 장면)', () => {
  assert.match(prairieWithLocal47() ?? '', /유계 face 를 두 유계 face 로 쪼개는 경우만/);
});

test('프레리 덧붙이기: 팔 넷 + 트임 + 모서리 넷, 모든 상태에서 국소 = 전체(face·면적·인접·ID)', () => {
  const P = prairie();
  assert.equal(P.states.length, 1 + 4 + 1 + 4 + 1);
  for (const s of P.states) assert.ok(s.cmp.all, `${s.title}: ${JSON.stringify({ f: s.cmp.faces, a: s.cmp.areas, adj: s.cmp.adjacency, id: s.cmp.ids })}`);
  const last = P.states.at(-1);
  assert.equal(last.local.faces.length, 9);
  const splits = P.states.flatMap((s) => s.events ?? []).filter((e) => e === 'splitOuter').length;
  assert.equal(splits, 8);
  // 계보: 새 실 여덟은 부모가 없고(외부에서 떼어냄), 거실 S1 은 ID 를 지킨다
  assert.equal(P.lineage.length, 8);
  assert.ok(P.lineage.every((l) => l.from.length === 0 && l.to.length === 1));
  assert.ok(last.local.faces.some((f) => f.space === 'S1'));
});

test('프레리 마지막 평면은 #54 K4(전체 재계산)와 face·ID 가 같다', () => {
  const P = prairie();
  const r = compare54(P.states.at(-1));
  assert.ok(r.sameFaces);
  assert.ok(r.sameIds);
});

test('덧붙이기 한 번이 고치는 half-edge 는 평면 크기와 상관없다(프레리 팔 9, 격자 12실에서도 끝 둘 나누기 포함 17)', () => {
  const P = prairie(), Gd = grid();
  const arms = P.states.slice(1, 5).map((s) => s.touched.he);
  assert.deepEqual(arms, [9, 9, 9, 9]);
  assert.ok(allSame(Gd));
  assert.equal(Gd.states[1].touched.he, 17);
  assert.ok(Gd.states[1].touched.totalHe >= 70);
});

test('대지 face 의 구멍 둘레를 쪼개면: 대지 기록 Y0 는 ID 유지, 기준점이 새 방에 들어가면 알림, 고치면 전체와 같다', () => {
  const A = site(false), B = site(true);
  const a = A.states[1], b = B.states[1];
  assert.ok(a.cmp.faces && a.cmp.areas);
  assert.equal(a.cmp.ids, false); // 고치지 않으면 전체 재계산은 새 방을 '충돌(Y0·S2)', 대지를 '이름 없음'으로 낸다
  assert.ok(a.full.faces.some((f) => f.space === '충돌(Y0·S2)'));
  assert.ok(a.notes.some((n) => n.startsWith('알림: Y0')));
  assert.ok(b.cmp.all);
  assert.ok(b.local.faces.some((f) => f.space === 'Y0'));
  assert.deepEqual(B.lineage[0].from, ['Y0']);
});

test('중정 닫기: 무한 face 에 있던 정자 둘레가 새 중정 face 의 구멍으로 옮겨 가고, 다시 열면(떼어내기) 처음과 같다', () => {
  const C = court();
  assert.ok(allSame(C));
  const closed = C.states[1].local.faces.find((f) => f.space === 'S5');
  assert.equal(closed.holes.length, 1);
  assert.deepEqual(C.states[2].local.faces.map((f) => f.space).sort(), C.states[0].local.faces.map((f) => f.space).sort());
});

test('#47 removeEdge 그대로 떼어내면 무한 face F0 가 지워진다(Local6 이 고친 이유)', () => {
  const C = court(Local6with47Remove);
  assert.equal(C.states[2].error, '무한 face F0 가 지워짐');
});

test('되풀이: 유계 face 쪼개기는 Local6 에서도 #47 과 같다(둘 다 새 ID, 부모 = 옛 ID)', () => {
  const E = e3();
  assert.ok(allSame(E));
  assert.deepEqual(E.lineage[0], { op: '가상 경계 VB1 긋기', from: ['S0'], to: ['S1', 'S2'], why: 'face 쪼개기' });
});
