// #75 보고서 계산의 시험. node --test 가 찾는다. 엔진 시험이 아니라 보고서 본문 서술을 지키는 시험이다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { swingT2p, widthCheck, passThrough } from './rules.mjs';
import { swingWithTags } from '../2026-12-13-space-use-tags/tags.mjs';
import { lobbyScene, hallScene, LOBBY_TAGS, HALL_TAGS } from './scene.mjs';

const by = (res) => Object.fromEntries(res.map((r) => [r.id, r]));
const LOBBY_ROOM_DOORS = ['D1', 'D2', 'D3', 'Dw'];

test('통행 공간이 복도 하나면 T2′ 는 #52 의 T2 와 같다', () => {
  const L = lobbyScene();
  const a = swingT2p(L, LOBBY_TAGS.t52, undefined, { passage: new Set(['복도']) }).map((r) => [r.id, r.openTo, r.egress_required]);
  const b = swingWithTags(L, LOBBY_TAGS.t52).map((r) => [r.id, r.openTo, r.egress_required]);
  assert.deepEqual(a, b);
  const H = hallScene();
  assert.deepEqual(
    swingT2p(H, HALL_TAGS.t52, ['계단실'], { passage: new Set(['복도']) }).map((r) => [r.id, r.openTo, r.egress_required]),
    swingWithTags(H, HALL_TAGS.t52, ['계단실']).map((r) => [r.id, r.openTo, r.egress_required]),
  );
});

test('로비형: 로비를 비거실로 두면 로비 쪽 실 문이 로비로, 홀로 두면 실 쪽으로 연다', () => {
  const L = lobbyScene();
  const r52 = by(swingT2p(L, LOBBY_TAGS.t52)), rB = by(swingT2p(L, LOBBY_TAGS.B));
  for (const k of LOBBY_ROOM_DOORS) {
    assert.equal(r52[k].openTo, 'L');
    assert.equal(rB[k].openTo, rB[k].from);
    assert.equal(rB[k].rule, 'T2′');
  }
  // 통행 ↔ 통행, 통행 → 외부 문은 피난 방향 그대로
  assert.equal(rB.Dc.openTo, 'L');
  assert.equal(rB.Dm.openTo, '외부');
  // 복도 쪽 실 문은 두 표지 모두 T2
  for (const k of ['D4', 'D5']) assert.equal(rB[k].rule, 'T2');
});

test('로비를 복도로 적어도(A안) 문은 B안과 같다', () => {
  const L = lobbyScene();
  const a = swingT2p(L, LOBBY_TAGS.A).map((r) => [r.id, r.openTo]);
  const b = swingT2p(L, LOBBY_TAGS.B).map((r) => [r.id, r.openTo]);
  assert.deepEqual(a, b);
});

test('홀형 상층: 계단실 문은 T1 로 법정·피난 방향, 나머지는 실 쪽', () => {
  const r = by(swingT2p(hallScene(), HALL_TAGS.B, ['계단실']));
  assert.equal(r.Ds.egress_required, true);
  assert.equal(r.Ds.openTo, '계단실');
  for (const k of ['D1', 'D2', 'D3', 'D4', 'Dw']) assert.equal(r[k].openTo, r[k].from);
});

test('복도 너비 검사: 인접 읽기는 양옆(1.5 요구)으로 실패, 문 읽기는 기타(1.2)로 통과', () => {
  const L = lobbyScene();
  const [adj] = widthCheck(L, LOBBY_TAGS.B, { reading: 'adj' });
  const [door] = widthCheck(L, LOBBY_TAGS.B, { reading: 'door' });
  assert.equal(adj.clear, 1.4);
  assert.equal(adj.hab, 207);
  assert.deepEqual([adj.both, adj.required, adj.ok], [true, 1.5, false]);
  assert.deepEqual([door.both, door.required, door.ok], [false, 1.2, true]);
  // 홀은 검사 대상이 아니다
  assert.equal(widthCheck(L, LOBBY_TAGS.B).length, 1);
  // A안이면 로비도 복도로 검사된다
  assert.deepEqual(widthCheck(L, LOBBY_TAGS.A).map((x) => x.id).sort(), ['C', 'L']);
  // 연면적 200㎡ 이하면 검사하지 않는다(영 제48조①)
  assert.equal(widthCheck(L, LOBBY_TAGS.B, { grossArea: 200 })[0].ok, null);
  // 복도 폭을 1.8 로 넓히면 두 읽기 모두 통과
  assert.ok(widthCheck(lobbyScene({ cw: 1.8 }), LOBBY_TAGS.B, { reading: 'adj' })[0].ok);
});

test('비거실인데 피난 경로가 지나가는 실(알림 후보)은 로비와 홀이다', () => {
  assert.deepEqual(passThrough(lobbyScene(), LOBBY_TAGS.t52), ['L']);
  assert.deepEqual(passThrough(hallScene(), HALL_TAGS.t52, ['계단실']), ['H']);
});
