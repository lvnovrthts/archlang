---
id: CASE-VIEWER-SKETCH
version: 0.1.0
status: draft
owner: research
updated: 2026-12-25
---

# 도면처럼 읽히는 뷰어 스케치와 자라는 나무 (12-25 회의)

회의에서 바로 만든 시험판이다. #131·#132 의 출발점이고 `scripts/report/viewer3d.mjs` 는 고치지 않았다.
세션: https://claude.ai/code/session_012YfDud3Qp4fGcz2E9edoTK · 보기: https://claude.ai/artifact/41UrxYjSA2XH3nukfqBhuD

- `index.html`: 부재의 방향·깊이·종류를 그림 한 장에 적고 경계를 찾아 선을 긋는다. 그림자, 해치, 배색 셋, 나뭇잎 토글.
- `tree.js`: 수관 꼴 안에 뿌린 점을 향해 가지가 자라는 방식(space colonization, Runions 외 2007, 기억으로 적은 출처라 확인 필요). 수고·수관폭·지하고·꼴·씨앗만 주면 되고, 씨앗이 같으면 같은 나무다.
- 나무 하나에 데스크톱 헤드리스 Chrome 에서 약 1~23 ms. 휴대폰에서는 재지 않았다. 나무를 많이 심을 때는 몇 그루만 만들어 돌려 쓰는 방식이 필요하다.
