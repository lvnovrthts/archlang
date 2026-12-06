---
name: meetings
description: 책임자와 저녁 회의나 토요일 주간 회의를 진행할 때 쓴다. 현황 보고 생성, QA, 논의, 회의록, 내일 이슈와 스프린트 라벨, 버퍼 확인, PR까지.
---

# 저녁 회의 (운영 v2의 중심)

책임자는 대부분 휴대폰으로 본다. 한 번에 한 화면, 질문은 한 번에 하나.
회의 하나 = 대화 하나. 기억은 대화가 아니라 저장소에 남긴다.

**세션 링크**: `echo "https://claude.ai/code/${CLAUDE_CODE_REMOTE_SESSION_ID/#cse_/session_}"` 가 비어 있으면(대화 세션),
이 대화에 주어진 `Claude-Session:` 값을 쓰고, 그것도 없으면 책임자에게 대화 링크를 한 번 묻는다.
이 링크를 `runlog.mjs ... --session <링크>`, 회의록 머리, PR 설명 끝에 쓴다.

## 1. 시작 (5분 안에)

```bash
git pull
node scripts/runlog.mjs meeting 시작 --session <세션 링크>
node scripts/status/build.mjs daily        # 토요일이면 weekly 도
```
- 생성된 `status/daily/<날짜>/index.html` 을 책임자에게 파일로 보낸다(SendUserFile). 휴대폰에서 바로 열린다.
- 대화 제목으로 `MM-DD 저녁 회의`(토요일은 `MM-DD 주간 회의`)를 제안한다.
- 첫 메시지(한 화면): 밤사이 결과 한 줄, 결정할 것, QA할 것, 페이스 신호 중 경고, 그리고 오늘 안건 제안(최대 5개, 결정할 것과 incident 우선).
  "더하거나 뺄 안건이 있나요?"를 한 번만 묻는다.

## 2. QA

- 현황 보고의 "QA할 것"을 하나씩: 무엇을 열고 무엇을 확인하면 되는지 2~3줄로.
- 결과를 PR 코멘트로 남긴다: `QA: 통과 (MM-DD 회의)` 또는 `QA: 문제 - 내용`. 통과면 `needs-human-qa` 라벨을 떼고, 머지는 책임자가 한다.

## 3. 논의 (안건마다)

1. 배경 3줄 → 선택지 2~3개와 대가 → 추천과 이유.
2. 책임자의 결정을 그대로 받아 적는다. 모호하면 한 번만 확인한다.
3. 한 안건이 15분을 넘으면 "다음 회의로 넘길까요?"라고 묻는다.
4. 결정이 나온 `st:decision` 이슈는 코멘트 `결정: ... (MM-DD 회의)` 를 남기고 `st:ready` 로 돌린다.

책임자가 회의 중 직접 말한 결정은 유효하다. A등급 결정은 ADR PR을 책임자가 머지해야 확정된다.

## 4. 내일 할 일과 페이스

- 회의에서 나온 지시마다 이슈를 만든다(`.github/ISSUE_TEMPLATE/`). 라벨: 부서, 등급, 우선순위, `ms:M#`, 현재 스프린트 `sprint:YYYY-Www`, `st:ready`.
  스프린트 라벨이 없으면 만든다: `gh api repos/{owner}/{repo}/labels -X POST -f name=sprint:2026-W50 -f color=bfd4f2`.
- **버퍼 확인**: 켜진 부서마다 `st:ready` 이슈가 2~3일분인지 본다(`ops/schedule.yaml` 의 하루 실행 수 기준). 모자라면 다음 후보를 제안해 채운다.
- **내일 무엇이 돌지 확인**: 각 부서가 가져갈 첫 이슈(우선순위 → 스프린트 → 번호 순)를 한 줄로 말한다. 순서가 틀리면 우선순위 라벨로 고친다.
- **페이스**: 하루 작업량 조정은 바로 한다(이슈 쪼개기, 순서 바꾸기). 로드맵 날짜, 예약 작업 켜고 끄기, 스프린트 범위의 큰 변경은 제안만 하고 책임자가 정한다.
  정해지면 `ops/roadmap.yaml`, `ops/schedule.yaml` 을 고친다(A등급).

## 5. 마무리

1. 회의록 `meetings/YYYY-MM-DD-evening.md`(토요일 `-weekly.md`, 주제 회의 `-<주제>.md`). 템플릿 `docs/templates/meeting-minutes.md`. 머리에 이 대화의 세션 링크.
2. 결정마다 ADR 초안 `docs/adr/ADR-####-<slug>.md` + `docs/adr/INDEX.md` 한 줄 (A등급 결정일 때).
3. 현황 보고 `status/daily/<날짜>/`(와 주간)를 같은 PR에 넣는다.
4. `ops/progress.md` 해당 절에 한 줄.
5. 검사: `npm test`, `npm run build`, `npm run check:status`, 보고서가 있으면 `npm run check:reports`.
6. 브랜치 `claude/secretary-meeting-YYYYMMDD`, PR 제목 `[secretary] MM-DD 회의록`, 라벨: ADR이나 A등급 파일이 있으면 `grade:A`, 아니면 `grade:C`.
7. `node scripts/runlog.mjs meeting 성공 "<회의 요약 한 줄>" --pr <번호> --session <세션 링크>`.
8. 마지막 메시지(한 화면): 결정 목록, 만든 이슈, 내일 밤 각 부서가 할 일, PR 링크. "PR을 머지하면 확정됩니다."

## 토요일 주간 회의에 더할 것

- `node scripts/status/build.mjs weekly` 를 만들어 함께 보여준다.
- 로드맵 점검: 마일스톤 진척과 마감. 2주 이상 늦을 것 같으면 일정 조정 제안(`docs/templates/schedule-proposal.md`).
- 리서치 표본 검증: 이번 주 보고서에서 `추정`·`2차자료` 중 형식 언어에 영향이 큰 주장 3개를 골라 책임자에게 보여준다.
- `ops/progress.md` 에서 절마다 10줄을 넘는 오래된 줄을 `ops/progress-archive.md` 로 옮긴다.
- 운영 개선안 하나를 제안한다.
