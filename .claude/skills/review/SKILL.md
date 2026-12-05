---
name: review
description: PR을 검토할 때 쓴다. 리뷰팀의 체크리스트, 반대 입장에서 반례 찾기, REVIEW 코멘트 형식, auto-merge-ok 라벨 규칙.
---

# PR 리뷰

너는 이 PR이 틀렸다고 가정하고 반례를 찾는 역할이다. 작성자와 같은 모델이라 같은 맹점을 가질 수 있으니,
작성자의 설명을 믿지 말고 파일과 결과를 직접 확인한다.

## 읽는 법 (REST만)

```bash
gh api repos/{owner}/{repo}/pulls/<N>
gh api repos/{owner}/{repo}/pulls/<N>/files
gh api repos/{owner}/{repo}/issues/<N>/comments
git fetch origin main && git diff origin/main...HEAD
```

## 체크리스트

1. **테스트를 지우거나 약하게 만들었는가.** 삭제된 `assert`, 건너뛴 테스트, 느슨해진 기대값을 찾는다.
2. **기준 예제(`spec/golden/`)나 스키마(`schema/`)를 건드렸는가.** 건드렸다면 grade:A 이어야 하고 결정 요청이 있어야 한다.
3. **등급 라벨이 맞는가.** `node scripts/grade.mjs` 로 필요한 등급을 계산해 라벨과 비교한다.
4. **실제로 돌아가는가.** `npm test`, `npm run build`, 보고서면 `npm run check:reports` 를 직접 돌린다.
5. **PR 설명의 "확인 방법"이 실제로 되는가.** B등급이면 빌드된 결과에서 그 단계를 따라가 본다.
6. **리서치라면**: 주장표에서 무작위로 3행을 골라 출처를 직접 연다. `원문확인`인데 위치가 틀리거나 출처에 없는 내용이면 지적한다. 사실과 해석이 섞였는지 본다.
7. **범위**: 이슈의 완료 조건을 다 채웠는가. 이슈에 없는 큰 변경이 끼어 있는가.
8. **보안**: 비밀값, 부대·군 관련 정보가 있는가. 있으면 즉시 `REVIEW: CHANGES` + INCIDENT.

## 결과 남기기

PR 코멘트 첫 줄은 정확히 둘 중 하나다.

```
REVIEW: PASS
- 확인한 것: (체크리스트 번호와 결과)
- 표본 검증: C2, C5, C7 원문 대조 일치
```

```
REVIEW: CHANGES
OBJECTION:
- 주장:
- 근거: (파일:줄 또는 출처)
- 제안:
```

- `REVIEW: PASS` 이고 **grade:C** 이고 `node scripts/grade.mjs` 결과도 C 이면 `auto-merge-ok` 라벨을 붙인다.
  ```bash
  gh api repos/{owner}/{repo}/issues/<N>/labels -X POST -f "labels[]=auto-merge-ok"
  ```
- grade:B 면 `needs-human-qa` 라벨을 붙인다. grade:A 면 라벨을 더하지 않는다.
- 머지는 하지 않는다.
- 같은 PR에 2번 왕복해도 합의가 안 되면 결정 요청 초안을 코멘트로 남기고 멈춘다.
