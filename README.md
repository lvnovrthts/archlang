# arch-lang

건축을 형식 언어로 만드는 연구 프로젝트다. 건축 요소를 IFC 기준으로 객체화하고,
액션(동사)과 이름 붙은 요소(명사), 기술자(형용사)로 설계안을 표현한다.
목표는 기하, 형식 언어, 자연어가 서로 환원되는 웹 BIM 프로덕트다.

- 운영 방식: `ops/handbook.md`
- 처음 설정: `SETUP.md`
- 리서치 로드맵: `research/README.md`
- 결정 기록: `docs/adr/INDEX.md`

## 명령

```bash
npm test                 # 모든 테스트
npm run build            # Vercel에 올라갈 사이트(dist/) 빌드
npm run check:reports    # 리서치 보고서 검사
node ops/notion/cli.mjs help
```

외부 의존성이 없다. Node 22 이상이면 설치 없이 돈다.
