// #175 생성기 v2 시험. node --test
// 만든 길(앞 좌표의 네모·자르기)과 따로, 0.25 m 격자로 다시 재서 원칙을 지켰는지 본다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate, check, LOTS, sunDist, sunHmax, parkPlan, OPS, RULE } from './gen2.mjs';

const RES = LOTS.map((l) => generate(l));

test('일조 거리: 10 m 이하 1.5, 10~17 m 5, 17 m 초과 h/2 (옛 기준은 10 m 초과 h/2)', () => {
  assert.equal(sunDist(9.9), 1.5); assert.equal(sunDist(13.7), 5); assert.equal(sunDist(17), 5); assert.equal(sunDist(20.3), 10.15);
  assert.equal(sunDist(13.7, 'old'), 6.85); assert.equal(sunHmax(6), 17); assert.equal(sunHmax(6, 'old'), 12);
});

test('주차: 5대 이하는 두 대씩 앞뒤로, 6~8대는 한 줄', () => {
  assert.equal(parkPlan(4, 13).cols, 2); assert.ok(parkPlan(4, 13).tandem);
  assert.equal(parkPlan(6, 20).cols, 6); assert.ok(!parkPlan(6, 20).tandem);
  assert.ok(!parkPlan(9, 40).fits);
});

test('땅 넷 모두 "네모 그대로" 안이 나온다(조작 없는 안도 온전한 답)', () => {
  for (const r of RES) assert.ok(r.schemes.some((s) => s.id === 'plain'), r.lot.name);
});

test('모든 안: 건폐 60%·용적 200% 이하, 띄움·일조를 어긴 칸 없음, 땅 밖 없음', () => {
  for (const r of RES) for (const c of check(r)) {
    const tag = `${r.lot.name} ${c.id}`;
    assert.ok(c.bcr <= 60 + 0.5, `${tag} 건폐 ${c.bcr}`);
    assert.ok(c.far <= 200 + 1e-6, `${tag} 용적 ${c.far}`);
    assert.equal(c.setBad, 0, `${tag} 띄움`); assert.equal(c.sunBad, 0, `${tag} 일조`); assert.equal(c.outside, 0, `${tag} 땅 밖`);
  }
});

test('모든 안: 차는 필요한 대수만큼, 덩어리와 겹치지 않고 땅 안에', () => {
  for (const r of RES) for (const c of check(r)) {
    const tag = `${r.lot.name} ${c.id}`;
    assert.ok(c.cars >= c.need, `${tag} 차 ${c.cars}/${c.need}`);
    assert.equal(c.carHit, 0, `${tag} 차와 덩어리`); assert.equal(c.carOut, 0, `${tag} 차가 땅 밖`);
  }
});

test('1층 비움은 네모의 앞 띄움선과 옆선에 맞춘다(하늘 마당은 같은 선으로 위까지)', () => {
  for (const r of RES) for (const s of r.schemes) {
    if (s.id === 'court') continue;
    assert.ok(Math.abs(s.vr.v0 - s.rect.v0) < 1e-6, `${r.lot.name} ${s.id} 앞선`);
    assert.ok(Math.abs(s.vr.a - s.rect.L) < 1e-6 || Math.abs(s.vr.b - s.rect.R) < 1e-6 || s.id === 'twin' || s.id === 'core' || s.id === 'bays', `${r.lot.name} ${s.id} 옆선`);
  }
});

test('조작마다 한 안이거나, 내지 않은 까닭이 있다', () => {
  for (const r of RES) {
    assert.equal(r.schemes.length + r.skipped.length, OPS.length, r.lot.name);
    for (const k of r.skipped) assert.ok(k.why.length > 5, `${r.lot.name} ${k.id}`);
  }
});

test('마당집은 10 m 를 넘지 않는다, 볕 계단은 남쪽 도로에서만', () => {
  for (const r of RES) for (const s of r.schemes) {
    if (s.id === 'court') assert.ok(s.h <= 10 + 1e-6);
    if (s.id === 'terrace') assert.ok(r.ctx.faceSouth);
  }
  assert.equal(RULE.perCar, 134);
});
