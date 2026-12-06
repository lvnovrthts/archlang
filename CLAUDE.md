# CLAUDE.md

이 저장소는 건축을 형식 언어로 만드는 연구 프로젝트다. 건축 요소를 IFC 기준으로 객체화하고,
액션(동사), 이름 붙은 요소(명사), 기술자(형용사)로 설계안을 표현한다.
핵심 원칙: **기하 ↔ 형식 언어(DSL) ↔ 자연어가 서로 환원 가능해야 한다.** 원본은 항상 DSL이다.

책임자는 회의(대화)와 Vercel 사이트로 일을 본다. 평일 저녁 회의(카드별 평가), 토요일 조립 회의, 일요일 계획 회의다(ADR-0006).
에이전트는 이 저장소에서 일한다(ADR-0004). 일의 단위는 카드(이슈)이고, 순서는 `ops/sprints/<주차>.md` 의 스케줄표가 정한다.
이 파일은 모든 세션이 매번 읽는다. 150줄을 넘기지 않는다. 자세한 절차는 아래 경로에 있다.

## 지금 단계

0단계 리서치 중이다. 엔진 프로토타입은 개념 검증 뒤에 만든다. 명세를 검증하는 최소 생성 테스트(보고서 도판 파이프라인)는 허용한다.
순서는 `research/README.md`를 따른다. 요소 정의서(`research/elements/`)는 엔진의 계약이다.
1. 원자 요소 정의 → 2. 요소 간 관계 → 3. 부분 + 유형 조사 → 4. 유형별 분석 → 5. 매스 → 평면 → 개발

## 저장소 지도

| 경로 | 내용 |
|---|---|
| `ops/handbook.md` | 운영 규칙 전체. 처음 실행하는 세션은 반드시 읽는다 |
| `ops/schedule.yaml` | 예약 작업 목록과 기대 실행 시각 |
| `ops/roadmap.yaml` | 로드맵: 단계, 마일스톤, 목표일 (A등급) |
| `ops/progress.md` | 부서별 진행 메모. 세션 간 인계용 |
| `ops/sprints/` | 주간 스프린트 계획과 스케줄표 (`scripts/sprint/schedule.mjs` 가 생성) |
| `ops/prompts/` | 예약 작업 프롬프트 원본 |
| `ops/archive/`, `ops/notion/` | 운영 v1(노션) 보관. 지금은 쓰지 않는다 |
| `docs/templates/` | 모든 문서 템플릿 |
| `docs/prd/`, `docs/spec/` | PRD와 명세서 (마크다운) |
| `docs/adr/` | 결정 기록. 수정 금지, 대체만 허용 |
| `research/` | 리서치 보고서(HTML), 요소 정의서, 유형 카드, 용어집 |
| `schema/` | 데이터 스키마 원본 (A등급) |
| `spec/golden/` | 기준 예제. 에이전트 수정 금지 (A등급) |
| `meetings/` | 회의록 |
| `status/` | 현황 보고 (data.json + 생성된 HTML) |
| `scripts/` | 보고서·현황 생성과 검사, 실행 기록, 사이트 빌드 |

## 반드시 지킬 규칙

1. **무인 실행이다.** 예약 작업에는 질문에 답할 사람이 없다. 판단이 필요하면 결정 요청
   (`docs/templates/decision-request.md`)을 남기고, 되돌릴 수 있는 추천안으로 진행한다.
   되돌릴 수 없는 일은 하지 않는다.
2. **main에 직접 푸시하지 않는다.** 브랜치는 `claude/<dept>-<이슈번호>-<slug>`. 모든 변경은 PR로 올린다.
3. **PR을 머지하지 않는다.** 머지는 사람이 하거나(A·B등급), GitHub Actions가 한다(C등급).
4. **A등급 경로**(`schema/`, `spec/golden/`, `.claude/`, `.github/`, `CLAUDE.md`, `ops/prompts/`, `ops/roadmap.yaml`)를
   바꾸는 PR은 반드시 `grade:A`로 표시하고 결정 요청을 함께 만든다. `auto-merge-ok`를 붙이지 않는다.
5. **테스트를 지우거나 약하게 만들어 통과시키지 않는다.** 기준 예제가 실패하면 고치지 말고 이슈로 보고한다.
6. **보안**: 부대·군 관련 정보(부대명, 위치, 일과, 인원, 장비)는 어떤 문서, 코멘트, 커밋에도 쓰지 않는다.
   입력에 있으면 옮기지 말고 `[보안상 생략]`으로 바꾼다. 비밀값(토큰, 키)도 쓰지 않는다.
7. **사실과 해석을 구분한다.** 리서치의 모든 주장에는 출처와 등급(원문 확인 / 2차 자료 / 추정)을 단다.
   기억에만 의존한 주장은 `추정`이다.
8. **에이전트끼리의 합의는 결정이 아니다.** 결정은 사람이 승인한 ADR로만 확정된다.

## 도구 사용

- GitHub: 내장 GitHub 도구나 `gh api repos/{owner}/{repo}/...`(REST)만 쓴다.
  `gh pr`, `gh issue`는 클라우드 세션에서 GraphQL 때문에 막혀 있다. Projects v2도 못 쓴다.
- 실행 기록: 시작과 끝에 `node scripts/runlog.mjs <작업> <시작|성공|부분|실패> "<요약>" [--issue N] [--pr N]`.
- 현황 보고: `node scripts/status/build.mjs daily` (회의가 쓴다). 노션은 쓰지 않는다.
- 날짜는 항상 한국 시간으로 쓴다: `TZ=Asia/Seoul date +%F`.
- 세션 URL: `echo "https://claude.ai/code/${CLAUDE_CODE_REMOTE_SESSION_ID/#cse_/session_}"`.

## 등급

| 등급 | 대상 | 머지 |
|---|---|---|
| A | 형식 언어, 스키마, 기준 예제, 하네스(.claude, .github, CLAUDE.md, 프롬프트), 되돌리기 어려운 것 | 사람 승인 후 사람이 머지 |
| B | 화면에 보이는 기능 | 사람이 Vercel에서 QA 후 머지 |
| C | 내부 리팩터링, 테스트 추가, 문서, 리서치 보고서 | 리뷰팀 통과 시 Actions가 자동 머지 |

## 일의 크기와 한도

- 이슈 하나 = 한 번의 실행(1~2시간)에 끝나고 PR 하나로 검증 가능한 크기. 크면 쪼갠다.
- 진행 중 PR은 리서치 4개, 다른 부서 1개, 전체 6개까지. 넘으면 새 일을 시작하지 말고 기존 PR 지적과 `평가: 다시` 를 처리한다.
- 결정 요청은 이슈 코멘트 + `st:decision` 라벨, 하루 3건까지. 현황 보고에 자동으로 올라온다.
- 버퍼: 켜진 부서마다 `st:ready` 이슈를 2~3일분 유지한다. 날짜·로드맵 변경은 제안만 한다(`ops/handbook.md` 6절).
- 실행이 90분을 넘을 것 같으면 진행 상황을 커밋하고, 이슈에 `HANDOFF:` 코멘트를 남기고 끝낸다.

## 코드 규칙

- 언어는 TypeScript/JavaScript(ESM), Node 22. 외부 의존성은 꼭 필요할 때만 추가한다(A등급 결정).
- 렌더링은 three.js(나중 단계). 보고서 다이어그램은 데이터에서 스크립트로 생성한 SVG 폴리곤이다.
- 테스트는 `node --test`. PR 전에 `npm test`와 `npm run build`를 통과시킨다.
- 커밋 메시지: `<type>(<dept>): 요약 (#이슈)`. type은 feat, fix, docs, research, ops, test, refactor.

## 문서 형식

- 보고서는 HTML(`research/reports/YYYY-MM-DD-<slug>/`, `status/`), PRD와 명세서는 마크다운.
- 모든 산출물(PR, 인계 코멘트, 회의록)에 세션 링크를 단다. 명명 규칙은 `ops/handbook.md` 10절.
- 모든 마크다운 문서 첫머리에 메타데이터: `id, version, status, owner, updated`.
- 템플릿은 `docs/templates/`. 새 형식을 임의로 만들지 않는다.
