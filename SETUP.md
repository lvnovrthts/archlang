# 설정 안내 (책임자용, 사지방 3~4회)

계정, 비밀값, 결제, 권한에 관한 일만 여기 있다. 나머지는 클로드가 한다.
각 서비스의 메뉴 이름은 바뀔 수 있다. 화면이 다르면 비슷한 이름을 찾고, 막히면 일간 리뷰에 적는다.

## 0. 시작 전 (사지방 없이)

- [ ] **부대 규정 확인**: 사지방에서 GitHub, claude.ai, 노션, Vercel 로그인이 허용되는지. 허용되지 않으면 여기서 멈춘다.
- [ ] **저장소 공개 여부 결정**
  - 공개: 무료로 브랜치 보호와 자동 머지를 쓸 수 있다. 연구 내용과 보고서가 모두에게 보인다.
  - 비공개: GitHub Pro(유료)가 있어야 브랜치 보호와 자동 머지를 쓸 수 있다.
- [ ] **공용 PC 규칙**: 항상 시크릿 창, 비밀번호 저장 안 함, 끝나면 모든 서비스 로그아웃. 2단계 인증 복구 코드는 따로 보관.

## 1회차: GitHub (약 20분)

1. github.com → 오른쪽 위 `+` → **New repository**
   - 이름: `arch-lang` (다른 이름이어도 된다)
   - 공개/비공개: 0단계에서 정한 대로
   - README, .gitignore, 라이선스는 **추가하지 않는다** (빈 저장소여야 한다)
2. **Claude GitHub App 설치**: github.com/apps/claude → Install → 이 저장소만 선택.
   (예약 작업이 GitHub 이벤트로 실행되려면 필요하다.)
3. claude.ai 에서 GitHub가 연결돼 있는지 확인한다: claude.ai/code 를 열고 저장소 목록에 새 저장소가 보이면 된다.
4. 일간 리뷰(또는 클로드 채팅)에 저장소 이름을 남긴다. **클로드가 준비된 파일 전체를 이 저장소에 올린다.**

## 2회차: 노션과 클로드 환경 (약 30분)

### 노션
1. 노션 왼쪽 사이드바에서 새 페이지 **"연구 운영"** 을 만든다(내용은 비워 둔다).
   이 페이지를 **내가** 만들어야 한다. 페이지를 만든 사람이 "책임자"로 기록되고, 승인 문구의 진위를 이걸로 가린다.
2. **내부 커넥션 만들기**: notion.so/my-integrations (개발자 포털로 연결된다) → 새 커넥션
   - 유형: 내부(Internal), 워크스페이스: 내 워크스페이스
   - 기능: 콘텐츠 읽기, 콘텐츠 업데이트, 콘텐츠 삽입 (사용자 정보는 필요 없다)
   - 저장하면 나오는 **토큰을 복사**한다. 이 토큰은 아래 3번에 바로 붙여 넣고, 어디에도 따로 적지 않는다.
3. "연구 운영" 페이지 오른쪽 위 `•••` → **연결(Connections)** → 방금 만든 커넥션 추가.

### 클로드 환경 (claude.ai/code)
4. claude.ai/code → 환경 선택 메뉴 → **환경 추가**. 이름: `research-ops`
   - **네트워크 접근**: Limited, "패키지 매니저 허용" 체크.
     허용 도메인에 리서치용 사이트를 한 줄씩 넣는다(시험 운행 때 늘리거나 줄인다):
     ```
     standards.buildingsmart.org
     *.buildingsmart.org
     www.law.go.kr
     archive.org
     *.archive.org
     gallica.bnf.fr
     *.wikipedia.org
     ```
   - **네트워크 시크릿** → 시크릿 추가 → 유형 Bearer
     - 허용 사이트: `api.notion.com`
     - 헤더: 이름 `Authorization`, 접두사 `Bearer`, 값 = 2번의 노션 토큰
   - **환경 변수**: `NOTION_VERSION=2026-12-01` (비밀값은 여기 넣지 않는다. 환경 변수는 누구나 읽을 수 있다)
   - 저장.
5. 노션 "연구 운영" 페이지의 URL을 복사해 둔다(다음 회차에 쓴다).

## 3회차: 노션 DB 생성, Vercel, 보호 규칙 (약 40분)

### 노션 DB 자동 생성
1. claude.ai/code 에서 새 세션: 저장소 `arch-lang`, 환경 `research-ops`.
2. 첫 메시지(그대로 붙여 넣는다, URL만 바꾼다):
   ```
   SETUP.md 3회차를 진행해.
   1) node ops/notion/cli.mjs setup --root <연구 운영 페이지 URL>
   2) node ops/notion/cli.mjs selftest 결과를 보여줘
   3) node scripts/labels.mjs 로 라벨을 만들고, node scripts/seed-issues.mjs 로 첫 이슈를 만들어
   4) ops/notion/ids.json 을 grade:C PR로 올려
   ```
3. selftest 의 모든 단계가 `ok: true` 인지 본다. 특히 **"봇 명의로 기록되는지"** 가 통과해야 한다.
   실패하면 결과를 일간 리뷰에 그대로 붙여 넣는다.
4. PR을 GitHub에서 머지한다(휴대폰 GitHub 앱으로도 된다).

### 일간 리뷰 템플릿 (노션)
5. 노션 "일간 리뷰" DB → `새로 만들기` 옆 ▾ → **새 템플릿**
   - 템플릿 이름: 일간 리뷰
   - 본문: 저장소의 `docs/templates/daily-review.md` 에서 `---` 사이의 내용을 붙여 넣는다
   - 속성: 상태 = 작성중, 날짜 = 오늘(템플릿에서 "오늘"을 고를 수 있으면)
   - 기본 템플릿으로 지정
   - 매일 페이지는 **내가 이 템플릿으로 만든다.** (클로드가 만든 페이지의 승인 문구는 무효로 처리된다.)

### Vercel
6. vercel.com → GitHub로 가입·로그인 → **Add New → Project** → `arch-lang` 가져오기
   - Framework: Other. 빌드 설정은 저장소의 `vercel.json` 을 따르므로 건드리지 않는다.
   - Deploy.
7. 프로젝트 Settings → **Deployment Protection** → Vercel Authentication 켜기(선택).
   - 켜면 공용 PC에서 볼 때마다 Vercel 로그인이 필요하다. 저장소를 공개로 했다면 꺼도 된다.
8. 배포 주소를 일간 리뷰에 남긴다(비서실이 보고서 링크에 쓴다).

### GitHub 보호 규칙 (3회차 PR이 한 번 돈 뒤에 한다)
9. 저장소 Settings → General → Pull Requests
   - **Allow auto-merge** 체크
   - Allow squash merging 체크
   - Automatically delete head branches 체크
10. Settings → Rules → **Rulesets** → New branch ruleset
    - 이름: main, 상태: Active, 대상: Default branch
    - Restrict deletions, Block force pushes 체크
    - **Require a pull request before merging** 체크, 필요한 승인 수 **0**
      (에이전트의 PR은 내 명의라 내가 승인할 수 없다. 승인 대신 내가 직접 머지하는 것으로 통제한다.)
    - **Require status checks to pass** 체크 → `ci`, `grade-guard` 추가
    - Bypass 목록은 비워 둔다.

## 4회차: 예약 작업 (약 30분)

claude.ai/code/routines → **New task** 를 작업마다 반복한다. 처음에는 세 개만 만든다.

| 이름 | 트리거 | 프롬프트 칸 |
|---|---|---|
| intake | 매일 22:07 | `ops/prompts/README.md` 표의 문장 |
| research | 매일 02:07 | 〃 |
| secretary-daily | 매일 17:37 | 〃 |

각 작업의 공통 설정
- 저장소: `arch-lang`
- 환경: `research-ops`
- 모델: intake·secretary 는 Sonnet, research 는 Opus (사용량 크레딧이 필요한 모델은 고르지 않는다)
- 고급 설정 → **커넥터: 전부 제거**
- 시각은 한국 시간으로 입력한다. 정각을 피해 07분, 37분에 둔다.

만든 뒤 각각 **Run now** 로 한 번씩 돌려 본다. 순서: secretary-daily → research → intake.

## 시험 운행 첫날 확인할 것

- [ ] 노션 운영 로그에 세 작업의 시작·끝 기록이 있다
- [ ] 노션에 쓴 글이 봇 명의로 남는다 (selftest 통과)
- [ ] 리서치팀이 웹 자료를 읽을 수 있다 (보고서의 "한계"에 접속 불가가 많으면 허용 도메인을 늘린다)
- [ ] 일일 보고가 노션 보고 DB에 생긴다
- [ ] 일간 리뷰에 `[새일]` 한 줄을 쓰고 '제출'하면, 22:07 이후 GitHub 이슈와 접수 확인이 생긴다
- [ ] Vercel 미리보기 링크가 PR에 달린다
- [ ] (확인용) 노션에서 Vercel 보고서 링크를 임베드로 붙이면 보이는지. 안 보이면 링크로 충분하다
- [ ] 예약 작업 실행 후 휴대폰 알림이 오는지 (오지 않는다고 가정하고 설계했다)

## 2주 뒤 확장

`ops/schedule.yaml` 의 phase 순서대로: 2주차 secretary-weekly → 3주차 review(GitHub 트리거) → 4주차 dev → 5주차 lang.
각 단계는 앞 단계가 2주 연속 안정적일 때만 켠다. 측정 기준은 계획 문서의 시험 운행 표를 따른다.
