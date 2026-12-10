---
id: RUNBOOK-generation-test-draft
version: 0.1.0
status: draft
owner: research
updated: 2026-12-10
---

# 생성 시험 한 번의 규칙 (runbook 초안)

> 초안이다. 공용 파일 후보: `docs/templates/generation-test.md`. 템플릿으로 올릴지는 D-012 가 정한다(추천: T1~T3 세 번 써 본 뒤).
> 근거: R-2026-12-10-generation-test-typology 4절, 주장 C15~C19, C22. 선례: #17, #29, #31, #32 의 plan.json·figures.mjs.

## 0. 무엇을 하는 시험인가

엔진 없이 요소 정의서와 관계 목록의 칸만으로 한 장면을 데이터(plan.json)로 쓰고, 그 데이터 하나에서 도판을 계산한다.
명세가 값을 정하지 못해 임시로 고른 자리가 **빈칸**이다. 시험의 산출은 그림이 아니라 빈칸과 다음 카드다.

## 1. 시작 전에 정할 것 (카드 본문에 있어야 한다)

| 칸 | 뜻 | 예 |
|---|---|---|
| 유형 | 생성 시험 유형표의 ID (GT 또는 T 번호) | T1 곡선 경로 |
| 새 변수 | 이번 시험이 처음 더하는 것. **하나만** | 경로(O3) |
| 선행 | 이 시험이 쓰는 앞 결과(카드, 정의서 버전) | #31 v0.2, #33 |
| 장면 | 평면 하나 + 단면 하나 이상. 요소 30개 이하 | 원호 띠 매스, 기둥 6, 판 1 |
| 범위 밖 | 이번에 일부러 빼는 것 | 벽·문, 구조 계산 |

## 2. 폴더

```
research/reports/YYYY-MM-DD-<slug>/
  plan.json      # 원본 데이터 (아래 3절)
  figures.mjs    # plan.json 만 읽어 도판 좌표·검사·표시 칸 수를 계산하고 data.json 의 figures 를 채운다
  data.json      # 보고서 (빌더 입력)
  index.html     # 빌더 출력
  decisions.md   # 결정 요청 초안 (있으면)
```

## 3. plan.json 형식

최상위 칸 (★ 는 #29 형식에 새로 더하는 칸):

| 칸 | 내용 |
|---|---|
| id, version, status, owner, updated, issue | 메타데이터 |
| ★ test | `{ type: "T1", new_variable: "O3 경로", depends: ["#31", "#33"], definitions_commit: "<해시>" }` |
| based_on | 앞 plan.json 경로(있으면) |
| note | 단위(m), 좌표계(x 동 +, y 북 +, z 위 +), 표시 칸의 뜻 |
| hypothesis | 작업 가설 목록 `[{ id: "H-31-2", title, status }]` (회의 결정 전 값) |
| elements | 요소 목록. 매개변수는 `{ v, src, gap?, temp?, hyp? }` |
| relations | `{ rel, subj, obj, params, src, gap?, derived? }`. 이름은 관계 목록(ADR-0014) |
| views | `{ id, kind: plan|section|elevation, ... }`. 절단 높이·절단선 등 |
| ★ orders | 질서 요소(축·격자·레벨과 후보 O1~O6). 후보면 `candidate: true` |
| ★ dsl_check | `[{ line: "<#27 견본 한 줄>", data: "<옮긴 자리 id.칸>", status: "옮김|일부|못 옮김", gap? }]` |
| gaps | 빈칸 장부 (4절) |
| ★ checks | `[{ name: "S1 안목 면적", expected, got, pass }]` (figures.mjs 가 채움) |
| ★ metrics | `{ gap_cells, temp_cells, hyp_cells, new_gaps, again_gaps }` (figures.mjs 가 채움) |

값을 고르는 순서 (#17 1절 그대로):
1. 정의서 기본값이 있으면 쓴다. `src` 에 "정의서 파일 §칸".
2. 기본값 없는 필수 칸은 입력한다. `src: "입력"`.
3. 명세가 규칙을 주지 않으면 임시 값을 고르고 `temp` 와 `gap` 을 단다.
4. 회의 결정 전 결정 요청의 추천안을 쓰면 `hyp` 를 단다.

## 4. 빈칸 번호와 장부

- 번호는 **전역 일련번호**: G1, G2, … 마지막 번호는 가장 최근 생성 시험의 장부(또는 공용 장부, D-012a)에서 찾는다.
- 다시 만난 빈칸은 **같은 번호**에 `again: true`. 닫힌 빈칸이 다시 열리면 같은 번호에 `reopened: true` 와 이유.
- 병렬 시험이 있으면(같은 날 두 카드) D-012a 가 정할 때까지 임시 번호 `G<이슈>-<n>` 을 쓰고, 결과 코멘트에 "전역 번호 필요"라고 적는다.
- 빈칸 항목:

```json
{
  "id": "G20",
  "again": false,
  "cls": "기본값 | 관계 | 원자·질서 | 뷰",
  "shape": true,
  "title": "기둥을 경로 위 (s, d) 에 놓을 칸이 없다",
  "where": "EL-IfcColumn-column §4 at (축 이름 2개뿐)",
  "temp": "at = { path: P1, s: 1.4, d: -3 }",
  "options": ["a) at 를 교점|경로|점 중 하나로", "b) 경로 위 기둥은 정렬 관계에만", "c) 새 칸 placement"],
  "this_test": "기둥 6개 모두 임시 값",
  "next": "정의서 개정 카드 | 관계 카드 | 조립 회의 안건 | 다음 유형 시험",
  "status": "open"
}
```

- `cls` 는 12-09 회의의 세 무리(기본값, 관계 모델, 원자 목록) + 뷰. 무리가 곧 다음 처리처다.
- `shape` 는 이 빈칸이 그림의 모양을 바꾸는가. 모양을 바꾸는 빈칸을 먼저 닫는다.

## 5. 순서 (한 번의 실행 안)

1. 질서를 놓는다(축·격자·레벨·후보 질서). 도판 1: 질서만.
2. 실체를 놓는다(기둥 → 보 → 슬래브 → 벽 → 개구부 → 채움 → 실). 도판 2: 실체를 놓는 순서.
3. 관계를 적는다. 파생(인접, 통행 가능)은 `derived: true` 로 계산만 한다.
4. 뷰를 정하고 평면·단면을 계산한다. 도판 3·4: 완성 평면, 단면.
5. 검사: figures.mjs 가 면적·인접·높이를 다시 계산하고, 가능하면 **기하 정답**(경계 행과 따로 축 윤곽·기하에서 계산)과 맞춘다(#32 방식). 결과는 `checks`.
6. 빈칸 정리: 장부를 채우고, 빈칸 자리를 도판 위에 표시한다(도판 5). `dsl_check` 를 채운다.
7. 개선점: 다음 카드 후보 최대 2개, 결정 요청 초안. `metrics` 를 앞 시험과 나란히 적는다.

90분을 넘길 것 같으면 6까지 커밋하고 `HANDOFF:` 를 남긴다.

## 6. 개선점 → 다음 카드 후보

- 최대 2개. 하나는 보통 "같은 무리의 빈칸을 묶어 닫는 카드", 다른 하나는 "다음 유형 시험".
- 형식은 이슈 형식 그대로: 제목 `[research] ...`, 질문, 가져올 것(체크리스트), 선행, **닫을 빈칸 번호**.
- 이슈는 만들지 않는다. 결과 코멘트의 "다음 카드 후보"에 적고, 회의나 버퍼 규칙이 고른다.

## 7. 보고서와 완료 점검

- 보고서는 아티클 형식, 도판 4장 이상(질서 → 실체 → 완성 평면·단면 → 빈칸 표시).
- 요약 첫 줄: "그려진다/안 그려진다", 둘째 줄: 새 빈칸 수와 다시 만난 수, 셋째 줄: 가장 큰 발견.
- [ ] plan.json 의 모든 임시 값에 gap, 모든 가설 값에 hyp
- [ ] figures.mjs 가 plan.json 만 읽는다(손 좌표 없음)
- [ ] checks 모두 pass, 아니면 그 자체가 빈칸
- [ ] 장부: 새 빈칸·다시 만난 빈칸·닫힌 빈칸이 구분됨
- [ ] metrics 를 앞 시험과 비교한 표
- [ ] 다음 카드 후보 ≤ 2, 각각 닫을 빈칸 번호
- [ ] `node scripts/report/build.mjs`, `check-report.mjs`, `npm test`, `npm run build`
