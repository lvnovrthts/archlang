---
id: RES-148-color-viewer
version: 0.1.0
status: draft
owner: research
updated: 2026-12-27
---

# 한 건물 색 뷰어 (시험)

책임자 요청(12-27): "사실 메인 뷰는 색 넣는 거일 거 아냐? 컬러 팔레트 리서치 좀 해봐. 이뻐야 돼 무조건". 결정이 아니라 회의에서 볼 시험판이다.

`index.html` 을 열면 #148 의 5층 건물을 나무, 초화류와 함께 팔레트 일곱과 흑백 선으로 칠해 돌려 본다. 건물 치수는 `../line-viewer/make-model.mjs` 가 만든 `model.js` 그대로다.

## 색의 규칙
1. 팔레트마다 역할이 같다: 바닥, 앞마당, 잔디, 화단, 하늘, 벽, 지붕, 유리, 강조, 그림자, 선, 잎 네 쌍, 주인공 나무, 꽃. 값만 바꾼다(`palettes.js`).
2. 그림자는 회색이 아니라 푸르거나 보랏빛인 색 하나를 모든 면에 곱한다.
3. 선은 검정 대신 팔레트의 가장 어두운 색이다. 나무 선은 건물 선보다 가늘다.
4. 잎은 앞뒤 다섯 겹을 어두운 쪽에서 밝은 쪽으로 칠한다. 멀리 있는 나무는 바탕색에 잠긴다.
5. 강한 색은 주인공 나무 한 그루, 인방, 꽃에만 쓴다.

## 팔레트의 출처
핵심 색은 출처의 값이고, 벽·바닥·잎의 밝은 쪽처럼 사이를 메우는 색은 Claude 가 정했다. 괄호는 출처 색을 그대로 쓴 수다.

| 팔레트 | 출처 | 등급 |
|---|---|---|
| 연못 | MetBrewer `Monet` (6/9) | 원문 확인 (값은 `BlakeRMills/MetBrewer` 의 `R/PaletteCode.R`) |
| 우키요에 | MetBrewer `Hiroshige` (4/10) | 원문 확인 |
| 사막 | MetBrewer `OKeeffe2` (1/7), 나머지는 계열만 따름 | 원문 확인(값), 추정(나머지) |
| 벽지 | MetBrewer `Pillement` (4/6) | 원문 확인 |
| 늦가을 | MetBrewer `Hokusai1` (5/7) | 원문 확인 |
| 푸른 밤 | MetBrewer `Hokusai2` (1/6), 나머지는 계열만 따름 | 원문 확인(값), 추정(나머지) |
| 산호와 이끼 | 와다 산조 배색 사전 166번 (3/3) | 2차 자료 (`mattdesl/dictionary-of-colour-combinations`) |

건축 도면의 배색이 채도를 낮추고 파스텔로 가는 흐름은 Metropolis 의 글 "suppressed or mute coloration", "a pastel picturesque" 로 확인했다(2차 자료, https://metropolismag.com/viewpoints/postdigital-drawing-aesthetic/). 규칙 2~5 는 그려 보며 고른 것이라 추정이다.

## 아직 없는 것
- 화단의 풀과 꽃에는 건물과 나무의 그림자가 덮이지 않는다(땅에는 떨어진다)
- 초화류의 모양과 크기는 어림이다
- 재료의 결, 유리 반사, 사람과 가구
