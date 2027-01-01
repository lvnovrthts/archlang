# 리서치 보고서 템플릿 (HTML)

보고서는 손으로 HTML을 쓰지 않는다. `data.json`을 쓰고 공용 빌더로 생성한다.

## 폴더
```
research/reports/YYYY-MM-DD-<slug>/
  data.json      # 원본. 아래 형식
  index.html     # node scripts/report/build.mjs <폴더> 로 생성
```

## 생성과 검사
```bash
node scripts/report/build.mjs research/reports/YYYY-MM-DD-<slug>
node scripts/report/check-report.mjs research/reports/YYYY-MM-DD-<slug>
```

## 형식: 아티클 (12-07 회의부터 새 보고서는 이 형식)
`abstract` 가 있으면 빌더가 아티클 형식으로 만든다. 논문·리포트처럼 읽히는 글이고, 근거는 아래 부록으로 몬다.
견본: `research/reports/2026-12-07-stiny-shape-grammar/data.json`.

1. 제목, 초록(`abstract`: 한 문단. 무엇을 읽었고 결론이 무엇인지)
2. 이 보고서가 답하는 질문(`questions`)
3. 본문 절(`sections`, 2개 이상): 절마다 `title` 과 `body`. body 는 아래 블록의 배열이다
   - 문자열 = 문단. 문장 끝에 근거 번호를 `[C3]`, `[C3, C5]`, `[C21~C23]` 처럼 단다. 도판은 `[F2]`. `**굵게**` 는 처음 나온 용어에 쓴다
   - `{ "figure": "F1" }` 도판을 그 자리에 놓는다. 모든 도판은 본문 어딘가에 놓여야 한다
   - `{ "table": { "caption": "...", "head": [...], "rows": [[...]] } }` 비교표
   - `{ "note": "..." }` 정리·정의 상자, `{ "list": [...] }` 목록, `{ "h3": "..." }` 소제목
4. 결론(`conclusion`: 문단 배열)
5. 부록 A 근거(주장표), 부록 B 방법과 한계·다음 질문, 부록 C 출처 (빌더가 `claims`, `method`, `limitations`, `next`, `sources` 로 만든다)

`summary`(5줄 이하)는 그대로 쓴다. 회의 보고와 사이트 목록이 읽는다. 아티클 형식에서 `interpretation` 은 쓰지 않는다(해석은 본문 문단으로).

검사(아티클 형식): 절 2개 이상, 결론 있음, **도판 4개 이상**, 모든 도판이 본문에 놓임, 절마다 근거 표시 하나 이상, 본문의 `[C?]`·`[F?]` 가 실제로 있음, 숨은선(`hidden`) 없음.

## 옛 형식 (12-07 이전 보고서)
`abstract` 가 없으면 아래 순서로 만든다. 새 보고서에는 쓰지 않는다.
1. 요약 (5줄 이하)
2. 질문 (이 보고서가 답하려는 것)
3. 방법과 자료
4. 사실 (주장표)
5. 해석 (사실과 분리)
6. 도판 (SVG, 데이터에서 생성)
7. 한계
8. 다음 질문

## data.json 형식
```json
{
  "id": "R-2026-12-08-wall-definition",
  "title": "보고서 제목",
  "date": "2026-12-08",
  "dept": "research",
  "issue": 12,
  "summary": ["한 줄", "..."],
  "questions": ["..."],
  "method": "어떤 자료를 어떻게 봤는지",
  "sources": [
    { "id": "S1", "title": "자료명", "url": "https://...", "kind": "원전|논문|표준|해설|도면" }
  ],
  "claims": [
    {
      "id": "C1",
      "claim": "주장 한 문장",
      "source": "S1",
      "locator": "쪽, 도판 번호, 절",
      "quote": "25단어 이하 짧은 인용 (없으면 빈 문자열)",
      "grade": "원문확인|2차자료|추정",
      "verifier": "검증한 주체 (없으면 빈 문자열)"
    }
  ],
  "interpretation": ["우리 해석. 사실과 분리"],
  "figures": [
    {
      "id": "F1",
      "caption": "도판 설명",
      "view": "plan|section|elevation|axon",
      "width": 12, "height": 8,
      "units": "m",
      "shapes": [
        { "kind": "polygon", "points": [[0,0],[12,0],[12,0.3],[0,0.3]], "role": "cut", "label": "벽" },
        { "kind": "polyline", "points": [[0,4],[12,4]], "role": "axis" }
      ]
    }
  ],
  "limitations": ["..."],
  "next": ["다음 질문"]
}
```

### 자리 표 (01-01 회의)
액션이나 조작을 다루는 보고서는 층위와 상관없이 본문 `table` 로 자리 표를 둔다: 받는 자리 · 하는 일 · 내놓는 자리 · 말. 적는 법은 `.claude/skills/report/SKILL.md` 의 "자리 표".

### 도판 (아티클 형식)
- 한 장짜리: `width`, `height`, `shapes`. 여러 칸: `panels: [{ "title", "width", "height", "shapes" }]` (칸마다 같은 축척, (a)(b)(c) 제목). `"flow": true` 면 칸 사이에 → 를 그린다. `"wide": true` 면 넓은 화면에서 본문보다 넓게.
- `view`: plan / section / elevation / axon / diagram. diagram 은 축척 막대가 없다(개념도, 대응도, 그래프).
- 도형 `kind`
  | kind | 필드 | 쓰임 |
  |---|---|---|
  | `polygon`, `polyline` | `points`, `role`, `label`, `labelAt` | 벽, 공간, 선 |
  | `circle` | `at`, `r`(m), `role` | 기둥, 점 영역 |
  | `text` | `at`, `text`, `size`(s/l), `anchor`, `role` | 그림 위 글자. 이름은 그림에, 설명은 캡션에 |
  | `dot` | `at`, `text`, `role` | 라벨 점, 원점, 그래프 노드 |
  | `arrow` | `points`, `text`, `textAt`, `role` | 순서, 이동, 대응, 통제 방향 |
  | `dim` | `points`(2점), `offset`(m), `text` | 치수선. text 를 비우면 길이를 m 로 적는다 |
- 캡션은 그림 하나로 읽히게: 무엇을 보여 주는지 → (a)(b)(c) 각각 → 근거 번호. "치수는 예시"는 빌더가 붙인다.

### 3D 뷰어 도판 (아티클 형식, ADR-0064)
`{ "id", "view": "model", "caption", "wide": true, "model": { … } }`. 도판 4개에는 세지 않는다. three.js 를 인터넷에서 받으므로 본문은 뷰어 없이도 읽혀야 한다.
| `model` 칸 | 필드 | 쓰임 |
|---|---|---|
| `parts` (필수) | `id`, `label`, `info`, `outline`(점 [x, y] 3개 이상, m), `z`([아래, 위], m), `tone`, `floor`, `from`, `to`, `group` | 윤곽을 위로 올린 부재. 같은 요소의 여러 조각은 같은 `id` 를 쓰면 함께 골라진다. `floor` 는 층 자르기, `from`·`to` 는 보이는 기록 줄(끝 포함) |
| `steps` | `[{ "n", "text" }]` | 기록 줄 막대. 처음에는 마지막 줄을 보인다 |
| `groups` | `[{ "id", "label", "on" }]` | 외피처럼 켜고 끄는 묶음 |
| `legend` | `[{ "tone", "label" }]` | 왼쪽 위 색 설명 |
| `view` | `[방위각, 내려보는 각]` 라디안 | 처음 시점. 0 은 y 가 작은 쪽(남쪽)에서 본 것 |

`tone`: a·b·c·d(용도), slab, wall, column, core, glass, service, accent(강조·문제), ghost(이전 상태), ground. 경사면·구멍·곡면은 아직 못 그린다(#128).

### 도형의 role (선 종류와 채움을 정한다)
| role | 뜻 | 표현 |
|---|---|---|
| `cut` | 절단된 요소 | 굵은 실선 + 채움 |
| `beyond` | 절단면 너머 보이는 요소 | 가는 실선 |
| `hidden` | 가려진 요소 | 가는 점선 |
| `axis` | 축, 중심선 | 일점쇄선 |
| `grid` | 격자 | 아주 가는 선 |
| `space` | 공간(실) | 옅은 채움, 선 없음 |
| `opening` | 개구부 | 가는 실선 |
| `note` | 주석용 보조선 | 가는 선 |
| `mass` | 매스, 블록, 다이어그램의 상자 | 회색 채움 + 선 |
| `zone` | 강조할 영역(바뀐 공간, 새로 생긴 것) | 파란 옅은 채움 + 파란 선 |
| `ghost` | 이전 상태, 지운 것, 흔적 | 아주 옅은 선 |
| `accent` | 강조할 선(규칙의 대상, 움직인 것) | 파란 굵은 선 |

`hidden` 은 옛 보고서용이다. 12-07 회의(D-002): 가려진 것은 그리지 않고 보이는 부분만 그린다. 지운 것·이전 상태는 `ghost` 로.

좌표는 실제 단위(m)이고, y축은 위쪽이 +다. 빌더가 화면 좌표로 바꾼다.
