// #83 예제의 값 고정. 본문과 표의 숫자가 계산과 어긋나면 여기서 걸린다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SOURCE, compute, poche, moveAxis, splitOffice, mergeRooms, diff, counts, OUT } from './example.mjs';

const none = { nodes: [], edges: [] };
const by = (c) => Object.fromEntries(c.rooms.map((r) => [r.id, r]));

test('처음: 방 셋의 넓이, 깊이, 문 여는 쪽, 벽 높이, 요구', () => {
  const c = compute(SOURCE), r = by(c);
  assert.deepEqual([r.S1.area, r.S2.area, r.S3.area], [30, 14.4, 9.6]);
  assert.deepEqual([r.S1.net, r.S2.net, r.S3.net], [28.06, 12.92, 8.58]);
  assert.deepEqual(c.depth, { [OUT]: 0, S1: 1, S2: 2, S3: 2 });
  assert.deepEqual(Object.fromEntries(c.doors.map((d) => [d.id, d.to])), { D1: OUT, D2: 'S1' });
  assert.equal(c.height, 3);
  assert.equal(c.check.length, 7);
  assert.ok(c.check.every((x) => x.ok));
  const n = counts(SOURCE, c).computed;
  assert.deepEqual([n.벽조각, n.양쪽화살표, n.방면, n.이웃쌍], [10, 20, 3, 6]);
});
test('축 2 를 옮기면 원본은 값 하나만 바뀌고 이름·이웃은 그대로, 회의실이 요구에 미달', () => {
  const m = moveAxis(SOURCE, 2, 3.4), a = compute(SOURCE), b = compute(m), r = by(b);
  assert.equal(diff(SOURCE, m).length, 1);
  assert.deepEqual([r.S2.area, r.S3.area, r.S1.net], [10.4, 13.6, 28.16]);
  const pairs = (c) => c.net.adjacency.map((x) => `${x.a}|${x.b}|${x.passable}`);
  assert.deepEqual(pairs(a), pairs(b));
  assert.deepEqual(b.check.filter((x) => !x.ok).map((x) => x.value), [10.4]);
});
test('쪼개기와 합치기: 새 이름, 회의실은 안쪽 사무실하고만 통한다', () => {
  const s = compute({ ...splitOffice(SOURCE), requirement: none });
  assert.deepEqual([by(s).S4.area, by(s).S5.area], [17, 13]);
  assert.deepEqual(s.net.adjacency.filter((x) => x.passable && [x.a, x.b].includes('S2')).map((x) => [x.a, x.b]), [['S2', 'S5']]);
  const m = compute({ ...mergeRooms(SOURCE), requirement: none });
  assert.deepEqual(m.rooms.map((r) => r.id).sort(), ['S1', 'S6']);
  assert.equal(by(m).S6.area, 24);
});
test('평면 절단 윤곽은 구멍 없는 조각이다', () => {
  for (const s of [SOURCE, moveAxis(SOURCE, 2, 3.4)]) for (const l of poche(compute(s))) {
    let a = 0; l.forEach((p, i) => { const q = l[(i + 1) % l.length]; a += p[0] * q[1] - q[0] * p[1]; });
    assert.ok(a > 0);
  }
});
