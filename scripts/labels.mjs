#!/usr/bin/env node
// ops/handbook.md 4절의 라벨을 저장소에 만든다. 이미 있으면 색과 설명만 맞춘다.
// 클라우드 세션에서: node scripts/labels.mjs
import { ghApi, ghList } from './gh.mjs';

export const LABELS = [
  ['dept:research', 'c5def5', '리서치팀'],
  ['dept:lang', 'c5def5', '언어설계팀'],
  ['dept:dev', 'c5def5', '개발팀'],
  ['dept:review', 'c5def5', '리뷰팀'],
  ['dept:secretary', 'c5def5', '비서실'],
  ['grade:A', 'b60205', '형식 언어·스키마·기준 예제·하네스. 사람 승인 후 사람이 머지'],
  ['grade:B', 'fbca04', '보이는 기능. 사람 QA 후 사람이 머지'],
  ['grade:C', '0e8a16', '내부·문서·리서치. 리뷰 통과 시 자동 머지'],
  ['st:ready', 'ededed', '가져갈 수 있음'],
  ['st:doing', '1d76db', '작업 중'],
  ['st:review', '5319e7', 'PR 리뷰 중'],
  ['st:decision', 'd93f0b', '결정 대기'],
  ['st:blocked', '000000', '막힘'],
  ['eval:redo', 'd93f0b', '저녁 회의 평가: 다시 (고치면 뗀다)'],
  ['P0', 'b60205', '장애'],
  ['P1', 'd93f0b', '이번 주'],
  ['P2', 'fbca04', '이번 달'],
  ['P3', 'c2e0c6', '언젠가'],
  ['needs-human-qa', 'fef2c0', '책임자 Vercel QA 필요'],
  ['auto-merge-ok', '0e8a16', '리뷰팀만 붙인다. C등급 자동 머지 허용'],
  ['incident', 'b60205', '장애 보고'],
  ['ops-log', 'ededed', '운영 로그 이슈 (scripts/runlog.mjs)'],
  ['ms:M1', 'd4c5f9', '원자 요소 목록 확정'],
  ['ms:M2', 'd4c5f9', '요소 정의서와 표현 규칙표'],
  ['ms:M3', 'd4c5f9', '관계 목록과 기준 예제 초안'],
  ['ms:M4', 'd4c5f9', '유형 목록과 유형 카드 양식'],
  ['ms:M5', 'd4c5f9', '첫 유형 분석 완료'],
  ['ms:M6', 'd4c5f9', '매스·평면 리서치 완료'],
  ['ms:M7', 'd4c5f9', '첫 유형 자동화 PoC'],
];

if (import.meta.url === `file://${process.argv[1]}`) {
  const existing = new Map(ghList('repos/{owner}/{repo}/labels').map((l) => [l.name, l]));
  for (const [name, color, description] of LABELS) {
    if (existing.has(name)) {
      ghApi('PATCH', `repos/{owner}/{repo}/labels/${encodeURIComponent(name)}`, { color, description });
      console.log(`갱신: ${name}`);
    } else {
      ghApi('POST', 'repos/{owner}/{repo}/labels', { name, color, description });
      console.log(`생성: ${name}`);
    }
  }
}
