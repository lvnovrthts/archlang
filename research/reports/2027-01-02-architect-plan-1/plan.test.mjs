// #202 그림에 들어간 평면 열여섯 장의 문과 가구가 실제로 쓸 수 있게 놓였는지, 검사가 틀린 배치를 잡는지 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { model, check } from './plan.mjs';
import { VARIANTS } from './variants.mjs';
import { CASEPLANS } from './caseplans.mjs';

test('같은 집 일곱 갈래와 사례 아홉 채는 모두 통과한다', () => {
  for (const m of [...VARIANTS, ...CASEPLANS]) {
    const r = check(m);
    assert.ok(r.ok, `${m.id} ${m.title}: ${r.bad.join(' | ')}`);
    assert.ok(r.doors >= 2 && r.furn >= 4, `${m.id}: 문 ${r.doors}, 가구 ${r.furn}`);
  }
});

// 4 × 4 m 방 하나, 남쪽 벽에 문
const box = (o = {}) => {
  const M = model('T', '시험', 4, 4);
  M.room('방', [0, 0, 4, 4]).rect(0, 0, 4, 4).door(1.0, 0, { w: o.w ?? 0.85, hinge: -1, swing: 1 });
  return M;
};

test('문 폭이 0.8~0.9 m 밖이면 잡는다', () => {
  const M = box({ w: 1.0 });
  M.f('bed', 1.8, 1.8, 2.0, 1.5, 'S');
  assert.ok(check(M.m).bad.some((b) => b.startsWith('문 폭')));
});
test('문 열림 반경에 가구가 있으면 잡는다', () => {
  const M = box();
  M.f('wardrobe', 0.6, 0.15, 1.2, 0.6, 'N');
  assert.ok(check(M.m).bad.some((b) => b.includes('열림이 옷장')));
});
test('침대 옆 통로가 0.9 m 보다 좁으면 잡는다', () => {
  const M = box();
  M.f('bed', 1.8, 0.9, 2.0, 1.5, 'S'); // 침대 앞에서 남쪽 벽 면까지 0.775 m
  const r = check(M.m);
  assert.ok(r.bad.some((b) => b.includes('침대') && (b.includes('좁다') || b.includes('닿지'))), r.bad.join(' | '));
});
test('가구가 실제 치수 범위 밖이면 잡는다', () => {
  const M = box();
  M.f('bed', 2.0, 1.8, 1.8, 0.8, 'S');
  assert.ok(check(M.m).bad.some((b) => b.includes('치수 범위 밖')));
});
test('문에서 가구 앞까지 0.9 m 길이 막히면 잡는다', () => {
  const M = box();
  M.f('shelf', 0.15, 1.5, 3.7, 0.4, 'N').f('desk', 1.5, 3.2, 1.2, 0.6, 'S');
  assert.ok(check(M.m).bad.some((b) => b.includes('책상') && b.includes('닿지')));
});
