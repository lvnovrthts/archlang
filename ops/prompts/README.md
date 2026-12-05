# 예약 작업 프롬프트

예약 작업(claude.ai/code/routines)의 프롬프트 칸에는 아래의 **짧은 부트스트랩 문장만** 넣는다.
실제 지시는 이 폴더의 파일이 원본이라, 지시를 고칠 때 웹에서 예약 작업을 편집할 필요 없이 PR(A등급)로 고친다.

| 작업 | 트리거 | 프롬프트 칸에 넣을 문장 |
|---|---|---|
| intake | 매일 22:07 | `너는 접수 담당이다. 저장소의 ops/prompts/_header.md 와 ops/prompts/intake.md 를 읽고 그대로 수행한다. 작업명은 intake 다.` |
| research | 매일 02:07 | `너는 리서치팀이다. 저장소의 ops/prompts/_header.md 와 ops/prompts/research.md 를 읽고 그대로 수행한다. 작업명은 research 다.` |
| secretary-daily | 매일 17:37 | `너는 비서실이다. 저장소의 ops/prompts/_header.md 와 ops/prompts/secretary-daily.md 를 읽고 그대로 수행한다. 작업명은 secretary-daily 다.` |
| secretary-weekly | 토 10:07 | `너는 비서실이다. 저장소의 ops/prompts/_header.md 와 ops/prompts/secretary-weekly.md 를 읽고 그대로 수행한다. 작업명은 secretary-weekly 다.` |
| review | GitHub: pull_request opened, synchronize (is draft = false) | `너는 리뷰팀이다. 저장소의 ops/prompts/_header.md 와 ops/prompts/review.md 를 읽고 그대로 수행한다. 작업명은 review 다.` |
| dev | 매일 09:07 | `너는 개발팀이다. 저장소의 ops/prompts/_header.md 와 ops/prompts/dev.md 를 읽고 그대로 수행한다. 작업명은 dev 다.` |
| lang | 화·목·토 06:07 | `너는 언어설계팀이다. 저장소의 ops/prompts/_header.md 와 ops/prompts/lang.md 를 읽고 그대로 수행한다. 작업명은 lang 다.` |

모든 예약 작업 공통 설정
- 저장소: 이 저장소 하나
- 환경: `research-ops` (노션 네트워크 시크릿이 있는 환경)
- 커넥터: 전부 끈다
- 모델: `ops/schedule.yaml` 의 model 칸 (사용량 크레딧이 필요한 모델은 고르지 않는다)
