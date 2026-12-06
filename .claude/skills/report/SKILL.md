---
name: report
description: 리서치 보고서(HTML)를 만들 때 쓴다. data.json 작성, 주장표와 등급, SVG 폴리곤 도판, 빌드와 검사, 요소 정의서·유형 카드 작성 규칙.
---

# 리서치 보고서 작성

보고서는 `research/reports/YYYY-MM-DD-<slug>/data.json` 을 쓰고 빌더로 `index.html` 을 생성한다.
HTML을 손으로 쓰거나 고치지 않는다. 형식 전체는 `docs/templates/research-report.md`.
예시: `research/reports/2026-12-05-pipeline-sample/data.json`.

## 순서

1. 질문을 1~3개로 좁힌다. 이슈의 질문을 그대로 쓴다.
2. 자료를 모은다. 우선순위: 원전·표준·법령 원문 > 논문 > 해설·백과 > 기억.
   - 원문을 직접 열어 확인했으면 `원문확인`(위치 필수: 쪽, 도판 번호, 절, 조항).
   - 해설서나 2차 문헌으로만 확인했으면 `2차자료`.
   - 기억이나 추론이면 `추정`. 추정은 숨기지 말고 그대로 표시한다.
   - 접속이 막힌 사이트는 우회하지 않는다. "접속 불가"를 한계에 적는다.
3. 주장을 한 문장씩 쪼개 주장표에 넣는다. 한 행에 주장 하나.
   - 인용은 25단어 이하, 꼭 필요할 때만. 출처마다 인용은 하나까지.
4. 사실과 해석을 나눈다. "뒤랑은 이렇게 썼다"는 사실(claims), "그래서 이것은 분할 액션이다"는 해석(interpretation).
5. 도판을 데이터로 만든다. 좌표는 m 단위, y축 위쪽이 +.
   - role: cut(절단) / beyond(너머) / hidden(숨은선) / axis(축) / grid(격자) / space(공간) / opening(개구부) / note(주석)
   - 원본 도판이나 인터넷 도면을 그대로 옮기지 않는다. 분석 결과를 우리 폴리곤으로 다시 그린다.
   - 라벨이 선과 겹치면 `labelAt` 으로 옮긴다.
6. 빌드와 검사:
   ```bash
   node scripts/report/build.mjs research/reports/<폴더>
   node scripts/report/check-report.mjs research/reports/<폴더>
   npm run build   # 사이트 목록에 들어가는지 확인
   ```
7. 요약은 5줄 이하. 저녁 회의의 현황 보고가 PR과 미리보기 링크로 이 보고서를 보여준다.

## 요소 정의서, 유형 카드

- 요소: `research/elements/EL-<IFC클래스>-<slug>.md` (템플릿 `docs/templates/element-definition.md`)
- 유형: `research/types/TY-<용도코드>-<형식>.md` (템플릿 `docs/templates/type-card.md`)
- 정의서와 카드의 근거는 같은 PR의 보고서 주장 ID로 연결한다 (예: "근거: R-2026-12-08-wall C3").

## 하지 말 것

- 형식 언어나 스키마를 결정하지 않는다. 쟁점은 결정 요청 초안으로 남긴다.
- 출처 없는 주장을 `원문확인`으로 표시하지 않는다.
- 저작권이 있는 책의 긴 문단을 옮기지 않는다.
- 부대·군 관련 정보를 쓰지 않는다.
