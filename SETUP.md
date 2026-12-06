# 설정 안내 (운영 v2, 책임자용)

운영 v2(ADR-0004)는 노션을 쓰지 않는다. 대부분 **휴대폰 브라우저**로 할 수 있다.
화면이 좁으면 브라우저 메뉴의 "데스크톱 사이트 보기"를 켠다. 메뉴 이름은 바뀔 수 있다. 막히면 저녁 회의에서 말한다.
(v1 노션 설정 안내는 `ops/archive/SETUP-v1-notion.md`)

## 완료된 것
- [x] GitHub 저장소 `lvnovrthts/archlang` (공개, SHA-1, 라이선스 없음)
- [x] Claude GitHub App 설치
- [x] 첫 커밋과 자동 검사(ci) 통과
- [x] 운영 v2 PR 머지 (#1)
- [x] Vercel 연결: https://archlang.vercel.app/ (GitHub 로그인 대신 별도 이메일 계정으로 가입, 저장소는 lvnovrthts 그대로)

## 휴대폰으로 할 일

### Vercel 메모
- 사이트: https://archlang.vercel.app/ . main 머지마다 다시 배포되고, PR마다 미리보기 주소가 생긴다.
- 주의: Vercel 화면의 "Clone"(새 저장소 만들기)은 쓰지 않는다. 기존 저장소는 Import로만 가져온다.
- 저장소가 공개라 배포 보호(로그인)는 켜지 않아도 된다. 무료(Hobby) 요금제는 비상업 용도다.

### 1. Claude 프로젝트 (5분)
1. claude.ai → **프로젝트** → 새 프로젝트 `archlang`
2. 프로젝트 지침에 아래를 붙여 넣는다:
   ```
   이 프로젝트의 대화는 archlang 회의다. 저장소는 lvnovrthts/archlang 이고, 규칙의 원본은 저장소다.
   대화가 시작되면 archlang-session 스킬로 저장소를 연결하고, 저장소의 meetings 스킬대로 현황 보고(HTML)를 만들어 보여준다.
   회의가 끝나면 회의록과 다음 날 이슈를 PR 하나로 올린다. 머지는 내가 한다.
   부대·군 관련 정보는 어디에도 쓰지 않는다.
   ```
3. 프로젝트 지식 파일은 넣지 않는다(매 대화마다 읽혀 사용량을 먹고, 저장소와 어긋난다).
4. 개인 스킬 `archlang-session` 을 저장한다(계획 대화에서 보낸 카드). (완료)

## 클로드가 할 일 (PR 머지 후)
- [ ] 라벨 만들기 `node scripts/labels.mjs`
- [ ] 시드 이슈 만들기 `node scripts/seed-issues.mjs`
- [ ] 운영 로그 이슈 만들기 `node scripts/runlog.mjs setup 성공 "운영 로그 시작"`
- [ ] 예약 작업 `archlang · 리서치 · 매일 02:07` 만들기(`ops/prompts/README.md` 의 문장), 한 번 시험 실행
  - 실행 중 승인을 기다리다 멈추면, 작업 설정에서 자동 승인을 켠다(책임자, 휴대폰에서 안 되면 사지방)

## 첫 저녁 회의
프로젝트에서 새 대화를 열고 "archlang 저녁 회의 시작"이라고 쓴다. 확인할 것:
- [ ] 현황 보고 HTML 파일이 대화에 오고, 휴대폰에서 열린다
- [ ] 밤사이 실행 표에 리서치 시험 실행이 세션 링크와 함께 있다
- [ ] 리서치 PR에 Vercel 미리보기 링크가 달린다
- [ ] 회의 끝에 회의록 PR이 생긴다
- [ ] 프로젝트 안의 대화에서도 저장소 연결과 파일 작업이 된다
- [ ] 예약 작업 세션의 제목이 어떻게 붙는지 (기대지 않지만 확인)

## 사지방에서 할 일 (나중에, 20분)
1. 저장소 Settings → General → Pull Requests: **Allow auto-merge**, Allow squash merging, Automatically delete head branches 체크
2. Settings → Rules → **Rulesets** → New branch ruleset
   - 이름 main, Active, 대상 Default branch
   - Restrict deletions, Block force pushes
   - **Require a pull request before merging**, 필요한 승인 수 **0** (에이전트 PR은 내 명의라 내가 승인할 수 없다. 내가 머지하는 것으로 통제한다)
   - **Require status checks to pass**: `ci`, `grade-guard`
   - 참고: 공개 저장소의 `pull_request_target` 은 2026-12-02부터 기본 차단이라 워크플로에서 쓰지 않는다. 이벤트 정책은 바꾸지 않는다.
3. 공용 PC 규칙: 시크릿 창, 비밀번호 저장 안 함, 끝나면 로그아웃. 2단계 인증 복구 코드는 따로 보관.

C등급 자동 머지는 리뷰팀을 켤 때(`ops/schedule.yaml`) 의미가 생긴다. 그 전까지는 모든 PR을 책임자가 머지한다.
