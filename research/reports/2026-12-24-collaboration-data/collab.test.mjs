// #113 동시 편집 시험의 보고서 수치를 지킨다(표 2, 그림 2~4). node --test 로 돈다. 펼치기 시간(그림 7b)은 기계마다 달라 지키지 않는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runAll } from './collab.mjs';

const R = runAll({ withTiming: false });
const get = (c, m, o = 'AB') => R.rows.find((r) => r.case === c && r.method === m && r.order === o);
const x = (c, m, o) => get(c, m, o).result.w5x;

test('기준: #105 편집 장면 13줄, W5 x 6.0, 두 사람의 자리 5.0 / 7.5', () => {
  assert.equal(R.base.lines, 13);
  assert.equal(R.base.w5x, 6);
  assert.deepEqual(R.targets, { A: 5, B: 7.5 });
  assert.equal(R.rows.length, 30); // 세 경우 × 다섯 방식 × 두 순서
});

test('그림 2·3, 표 2: 같은 벽 동시 끌기의 W5 자리 (A 먼저 / B 먼저)', () => {
  const want = { 가: [6.5, 6.5], 나: [7.5, 5], 다: [5, 5], 라: [7.5, 7.5], 마: [5, 7.5] };
  for (const [m, [ab, ba]] of Object.entries(want)) {
    assert.equal(x('K1', m, 'AB'), ab, `${m} AB`);
    assert.equal(x('K1', m, 'BA'), ba, `${m} BA`);
  }
  assert.deepEqual(get('K1', '가').intent, { A: false, B: false }); // Δ 를 그대로 붙이면 누구의 뜻도 아니다
  assert.deepEqual(get('K1', '가').result.spaces.map((s) => s.area), [39, 21]);
});

test('그림 2: 진 쪽의 뜻이 남는 자리 (덮임·충돌 목록·없앰·거절)', () => {
  assert.equal(get('K1', '나').kept[0].값, 5);
  assert.equal(get('K1', '라').kept[0].남는곳, '충돌 목록');
  assert.equal(get('K1', '라', 'BA').kept[0].who, 'A'); // 받은 순서와 상관없이 같은 쪽이 진다
  assert.equal(get('K1', '다').refused[0].who, 'B');
  assert.equal(get('K1', '마').refused[0].who, 'B');
  assert.equal(get('K1', '마', 'BA').refused[0].who, 'A');
  assert.equal(get('K1', '마').lines, 14);
});

test('표 2: OT 는 두 사이트 기록의 줄이 달라도 펼친 결과가 모두 같다(수렴)', () => {
  const ot = R.rows.filter((r) => r.method === '다');
  assert.equal(ot.length, 6);
  for (const r of ot) assert.equal(r.sites.converge, true, `${r.case} ${r.order}`);
  assert.notEqual(get('K1', '다').sites.A.length, get('K1', '다').sites.B.length);
});

test('표 2: 다른 칸은 다섯 방식 × 두 순서 모두 두 편집을 살린다', () => {
  for (const r of R.rows.filter((q) => q.case === 'K2')) {
    assert.equal(r.result.w5x, 5, `${r.method} ${r.order}`);
    assert.equal(r.result.spaces.find((s) => s.id === 'S2').name, '서재');
    assert.equal(r.refused.length, 0);
  }
});

test('그림 4: 지우기 + 문 옮기기는 수렴하지만, 문은 대개 사라지고 차이는 보류·알림이다', () => {
  for (const m of ['가', '나', '라']) assert.deepEqual(get('K3', m, 'AB').result.held, [15], m);
  assert.deepEqual(get('K3', '라', 'BA').result.held, [15]);
  for (const m of ['가', '나', '다']) assert.ok(get('K3', m, 'BA').result.alerts.some((a) => /숙주와 함께 지움/.test(a)), m);
  assert.equal(get('K3', '다').refused[0].who, 'B');
  const lockB = get('K3', '마', 'BA');
  assert.equal(lockB.result.w5x, 6);
  assert.equal(lockB.result.openings.find((o) => o.id === 'O1').s, 3.5);
  const s3 = R.rows.filter((r) => r.case === 'K3' && r.result.w5x === null);
  assert.equal(s3.length, 9);
  for (const r of s3) assert.deepEqual(r.result.spaces.map((s) => [s.id, s.area]), [['S3', 60]]);
});
