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

## 절 순서 (빌더가 이 순서로 만든다)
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

좌표는 실제 단위(m)이고, y축은 위쪽이 +다. 빌더가 화면 좌표로 바꾼다.
