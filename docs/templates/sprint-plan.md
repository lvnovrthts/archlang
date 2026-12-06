---
id: SPRINT-YYYY-Www
version: 1.0.0
status: draft | accepted
owner: secretary
updated: YYYY-MM-DD
---

# 스프린트 YYYY-Www

파일 경로: `ops/sprints/YYYY-Www.md` (ISO 주차, 월~일). 사이트 `/plan/` 의 주간 스프린트 카드에 그대로 보인다.
이슈 목록은 `sprint:YYYY-Www` 라벨에서 자동으로 붙으므로 여기에 다시 적지 않는다.
일요일 계획 회의에서 다음 주 것을 만들고, 책임자가 회의록 PR을 머지하면 `accepted` 가 된다.

## 목표
- (이번 주가 끝나면 무엇이 되어 있어야 하는가. 한두 줄)

## 마일스톤과 연결
- M#: (이번 주 일이 어떤 마일스톤을 얼마나 앞당기는가)

## 일간 목표
한 줄에 하루. 형식 `- 월 12/7: 목표`. 계획 회의가 초안을 쓰고, 평일 저녁 회의가 다음 날 것을 고친다. 사이트 `/plan/` 맨 위에 그날 카드와 함께 보인다.
- 월 M/D: 

## 스케줄표
<!-- schedule:start -->
<!-- schedule:end -->

표는 손으로 쓰지 않는다. `node scripts/sprint/schedule.mjs YYYY-Www --write` 가 이슈(카드)의 우선순위와 "## 선행" 줄,
`ops/schedule.yaml` 의 실행 시각과 parallel 로 채운다. 평일 저녁 회의는 `--from <내일>` 로 남은 날만 다시 짠다.

## 토요일 조립 회의에서 볼 것
- (이번 주 결과를 합쳐 볼 때 확인할 것)

## 위험과 의존
- (막힐 수 있는 것, 결정이 필요한 것)
