#!/usr/bin/env node
// #52 실 용도 표지가 문 여는 쪽과 egress_required 를 어떻게 바꾸는지 계산한다. 엔진 코드가 아니라 이 보고서의 그림과 표를 재현하는 계산이다.
// 위상(문 변의 양쪽 face, 통행 깊이, 피난 방향)은 #42 egress.mjs 를 그대로 쓴다(#38 DCEL twin face 와 같은 답).
// 이 파일이 더하는 것은 두 규칙의 초안이다.
//   T1 (egress_required 자동): 피난 방향으로 건너가는 쪽 face 가 피난계단·특별피난계단의 계단실이거나 부속실이면 참
//      (피난방화규칙 제9조 제2항 제1호 바목, 제3호 카목). 그 밖의 문은 사용자 입력(기본 거짓).
//   T2 (ADR-0028 결정 2, D-021 C): egress_required 가 거짓이고, 피난 방향의 건너편 face 가 '복도' 이며, 이쪽 face 가 '거실'·'비거실' 이면
//      문은 피난 방향 대신 이쪽 실 쪽으로 연다. 표지가 없는 실은 예외를 받지 않는다(규칙 E 그대로).
import { egress, OUT } from '../2026-12-11-door-egress/egress.mjs';

export { OUT };
export const USES = ['거실', '비거실', '복도', '계단실', '부속실'];
export const STAIR_GRADES = ['직통', '피난', '특별피난'];
const ROOMS = new Set(['거실', '비거실']);

// tags: { faceId: { use, grade? } }
export function requiredByTag(toward, tags) {
  const t = tags[toward];
  if (!t) return { req: false, why: null };
  if (t.use === '계단실' && t.grade === '피난') return { req: true, why: '제9조②1 바목' };
  if (t.use === '계단실' && t.grade === '특별피난') return { req: true, why: '제9조②3 카목' };
  if (t.use === '부속실') return { req: true, why: '제9조②3 카목' };
  return { req: false, why: null };
}

export function swingWithTags(model, tags, targets = [OUT], { userRequired = {} } = {}) {
  return egress(model, targets).map((e) => {
    const auto = e.openTo === null ? { req: false, why: null } : requiredByTag(e.openTo, tags);
    const required = auto.req || !!userRequired[e.id];
    let openTo = e.openTo, rule = e.openTo === null ? '미정' : 'E';
    if (!required && e.openTo !== null && tags[e.openTo]?.use === '복도' && ROOMS.has(tags[e.from]?.use)) {
      openTo = e.from;
      rule = 'T2';
    }
    const side = openTo === null ? null : openTo === e.left ? 1 : -1;
    return { id: e.id, opening: e.opening, host: e.host, left: e.left, right: e.right, from: e.from, egressTo: e.openTo, openTo, side, rule, egress_required: required, why: auto.why };
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { scene, TAGS } = await import('./scene.mjs');
  console.table(swingWithTags(scene(), {}, ['계단실']));
  console.table(swingWithTags(scene(), TAGS.base, ['계단실']));
}
