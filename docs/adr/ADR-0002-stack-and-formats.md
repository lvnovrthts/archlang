---
id: ADR-0002
version: 1.0.0
status: accepted
owner: secretary
updated: 2026-12-05
---

# ADR-0002 구현 환경과 문서 형식

## 맥락
웹에서 사람이 개입할 수 있는 BIM 프로덕트를 목표로 한다. 클라우드 세션에서 개발하고 Vercel로 확인한다.

## 결정
- 구현 환경은 웹, TypeScript. 렌더링은 three.js. 필요하면 나중에 WASM이나 백엔드 CUDA 연산을 붙인다.
- 당장은 프로토타입을 만들지 않고 리서치를 먼저 한다(`research/README.md`의 단계).
- 보고서는 항상 HTML이며, 다이어그램은 데이터에서 스크립트로 생성한 SVG 폴리곤이다.
- PRD와 명세서는 마크다운이다.
- 스키마 원본은 저장소(`schema/`)에 기계가 읽는 형식으로 둔다. 노션 PRD는 사본이다.

## 고려한 대안
- Python 우선: 웹 프로덕트와 three.js 렌더링을 고려해 TypeScript로 통일했다.
- Rhino/Grasshopper: 클라우드 세션에서 돌릴 수 없다.

## 결과
- 리서치 보고서의 다이어그램이 곧 요소 데이터의 기하 검증이 된다.
- 노션은 HTML을 그대로 보여주기 어려워, 보고서는 Vercel로 배포하고 노션에는 요약과 링크를 둔다.
