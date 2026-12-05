// 노션 데이터베이스 구조의 원본. `cli.mjs setup`이 이대로 만든다.
// 속성 이름을 바꾸면 이미 만든 노션 DB와 어긋나므로, 바꿀 때는 A등급 결정이 필요하다.
// 상태 값은 노션의 status 타입 대신 select를 쓴다(필터 규칙이 단순하고 버전 간 동작이 같다).

const select = (...names) => ({ select: { options: names.map((name) => ({ name })) } });

export const DATABASES = {
  review: {
    title: '일간 리뷰',
    icon: '📝',
    titleProp: '제목',
    properties: {
      제목: { title: {} },
      날짜: { date: {} },
      상태: select('작성중', '제출', '접수완료'),
      '접수 확인': { url: {} },
    },
  },
  reports: {
    title: '보고',
    icon: '📮',
    titleProp: '제목',
    properties: {
      제목: { title: {} },
      유형: select('접수확인', '일일', '주간', '일정제안', '장애'),
      날짜: { date: {} },
      실행결과: select('정상', '일부실패', '실패'),
      읽음: { checkbox: {} },
      링크: { url: {} },
    },
  },
  decisions: {
    title: '결정 대기',
    icon: '⚖️',
    titleProp: '제목',
    properties: {
      제목: { title: {} },
      ID: { rich_text: {} },
      등급: select('A', 'B', 'C'),
      부서: select('intake', 'research', 'lang', 'dev', 'review', 'secretary'),
      추천안: { rich_text: {} },
      '되돌릴 수 있음': { checkbox: {} },
      마감: { date: {} },
      상태: select('대기', '승인', '반려', '보류', '만료'),
      이슈: { url: {} },
    },
  },
  oplog: {
    title: '운영 로그',
    icon: '🧾',
    titleProp: '제목',
    properties: {
      제목: { title: {} },
      작업: select('intake', 'research', 'secretary-daily', 'secretary-weekly', 'review', 'dev', 'lang', 'manual'),
      시각: { date: {} },
      단계: select('시작', '끝'),
      결과: select('진행', '성공', '부분', '실패', '미실행'),
      요약: { rich_text: {} },
      세션: { url: {} },
    },
  },
  roadmap: {
    title: '로드맵',
    icon: '🗺️',
    titleProp: '마일스톤',
    properties: {
      마일스톤: { title: {} },
      단계: select('0', '1', '2', '3', '4', '5'),
      목표일: { date: {} },
      상태: select('예정', '진행', '완료', '보류'),
      진행률: { number: { format: 'percent' } },
      메모: { rich_text: {} },
    },
  },
  minutes: {
    title: '회의록',
    icon: '🗂️',
    titleProp: '제목',
    properties: {
      제목: { title: {} },
      날짜: { date: {} },
      경로: { rich_text: {} },
      ADR: { rich_text: {} },
    },
  },
  docs: {
    title: '문서 사본',
    icon: '📚',
    titleProp: '문서명',
    properties: {
      문서명: { title: {} },
      경로: { rich_text: {} },
      버전: { rich_text: {} },
      상태: select('draft', 'review', 'accepted', 'superseded'),
      동기화: { date: {} },
    },
  },
};

export const DB_KEYS = Object.keys(DATABASES);

export function propertyType(dbKey, name) {
  const def = DATABASES[dbKey]?.properties?.[name];
  if (!def) throw new Error(`알 수 없는 속성: ${dbKey}.${name}`);
  return Object.keys(def)[0];
}
