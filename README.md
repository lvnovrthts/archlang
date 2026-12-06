# archlang

건축을 형식 언어로 만드는 연구 프로젝트다. 건축 요소를 IFC 기준으로 객체화하고,
액션(동사)과 이름 붙은 요소(명사), 기술자(형용사)로 설계안을 표현한다.
목표는 기하, 형식 언어, 자연어가 서로 환원되는 웹 BIM 프로덕트다.

- 사이트: https://archlang.vercel.app/ (현황 `/status/`, 리서치 `/reports/`)
- 운영 방식: `ops/handbook.md` (v2: 저녁 회의 + Vercel 대시보드, ADR-0004)
- 처음 설정: `SETUP.md`
- 리서치 로드맵: `research/README.md`
- 결정 기록: `docs/adr/INDEX.md`

## 명령

```bash
npm test                 # 모든 테스트
npm run build            # Vercel에 올라갈 사이트(dist/) 빌드
npm run check:reports    # 리서치 보고서 검사
npm run check:status     # 현황 보고 검사
npm run status:daily     # 현황 보고 생성 (GitHub에서 수집)
node scripts/runlog.mjs  # 실행 기록
```

외부 의존성이 없다. Node 22 이상이면 설치 없이 돈다.
