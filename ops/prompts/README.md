# 예약 작업 프롬프트

예약 작업(claude.ai/code/routines)의 프롬프트 칸에는 아래의 **짧은 부트스트랩 문장만** 넣는다.
실제 지시는 이 폴더의 파일이 원본이라, 지시를 고칠 때 웹에서 예약 작업을 편집하지 않고 PR(A등급)로 고친다.
첫 줄을 `[archlang/<부서>] ...` 로 시작하는 것은 자동으로 붙는 세션 제목을 알아보기 쉽게 하려는 것이다(보장은 없다).

| 예약 작업 이름 | 트리거 | 상태 | 프롬프트 칸에 넣을 문장 |
|---|---|---|---|
| archlang · 리서치 · 매일 02:07 | 매일 02:07 | 켜짐 | `[archlang/research] 야간 리서치. 저장소의 ops/prompts/_header.md 와 ops/prompts/research.md 를 읽고 그대로 수행한다. 작업명은 research 다.` |
| archlang · 리뷰 · PR 열릴 때 | GitHub: pull_request opened, synchronize (is draft = false) | 나중 | `[archlang/review] PR 리뷰. 저장소의 ops/prompts/_header.md 와 ops/prompts/review.md 를 읽고 그대로 수행한다. 작업명은 review 다.` |
| archlang · 개발 · 매일 09:07 | 매일 09:07 | 나중 | `[archlang/dev] 개발. 저장소의 ops/prompts/_header.md 와 ops/prompts/dev.md 를 읽고 그대로 수행한다. 작업명은 dev 다.` |
| archlang · 언어설계 · 화목토 06:07 | 화·목·토 06:07 | 나중 | `[archlang/lang] 언어 설계. 저장소의 ops/prompts/_header.md 와 ops/prompts/lang.md 를 읽고 그대로 수행한다. 작업명은 lang 다.` |

모든 예약 작업 공통 설정
- 저장소: `lvnovrthts/archlang` 하나
- 커넥터: 전부 끈다
- 모델: `ops/schedule.yaml` 의 model 칸 (사용량 크레딧이 필요한 모델은 고르지 않는다)
- 작업을 켜거나 끄면 `ops/schedule.yaml` 의 `enabled` 도 같이 고친다(현황 보고가 미실행을 판단하는 기준이다).

운영 v1(노션)의 접수 담당·비서실 프롬프트는 `ops/archive/prompts/` 에 있다.
