#!/usr/bin/env node
// #183 생성: 여덟 장의 표(cases8.json) → 겉의 조작 사전 v0(dict.mjs) → 셈, 같은 매스 × 겉의 조작 열(variants.mjs) → 잰 값(measure.mjs),
// 그림(figs.mjs), 글(article.mjs) → data.json, 그리고 휴대폰에서 고르는 화면 pick.html(pick.mjs).
// 사용: node research/reports/2027-01-01-facade-as-mass-operation/gen.mjs && node scripts/report/build.mjs research/reports/2027-01-01-facade-as-mass-operation
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { C8, tally, ENTRIES, OUTSIDE } from './dict.mjs';
import { ALLM } from './measure.mjs';
import { figures } from './figs.mjs';
import { SOURCES, claimsOf, article } from './article.mjs';
import { pickHtml } from './pick.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const t = tally();
if (t.unmapped.length) throw new Error(`옮기지 못한 이름: ${t.unmapped.join(', ')}`);
// "되풀이와 변화" 칸을 낱말로 가른다(추정: 우리 규칙)
const repOf = (s = '') => (!s ? '빈칸' : /없음/.test(s) ? '한 번' : /번갈아|짝|바둑판|섞/.test(s) ? '번갈아' : /조금씩|갈수록|멀어질수록|흐른|번진|벌어진|녹아/.test(s) ? '조금씩'
  : /제각각|다르다|다 다르|흩|고르지 않|하나도 같지|비정형/.test(s) ? '흩어서' : /끊|만 다르|빠진|에서만|만 바뀐|만 높/.test(s) ? '같게+끊기/한 곳' : /같|끝까지|고르|되풀이|모두/.test(s) ? '같게' : '기타');
const rep = {}; for (const c of C8.rows) { const k = repOf(c.repeat); rep[k] = (rep[k] ?? 0) + 1; }
const M = ALLM();
const n = {}, cards = {};
for (const k of [...ENTRIES.map((e) => e.id), ...Object.keys(OUTSIDE)]) { n[k] = t.per[k]?.houses.size ?? 0; cards[k] = [...(t.per[k]?.cards ?? [])].sort().map((c) => `#${c}`).join(' '); }
const T = { ...t, n, cards, rep, M, m0: M[0], depthN: C8.rows.filter((c) => /\d/.test(c.depth || '')).length };

const claims = claimsOf(T);
const cl = { six: {} };
for (const c of claims) { if (c.key.startsWith('six.')) cl.six[c.key.slice(4)] = c.id; cl[c.key] = c.id; }
cl.depthN = T.depthN;
const F = figures(cl);
const A = article(T, cl);
const g = claims.reduce((a, c) => ({ ...a, [c.grade]: (a[c.grade] ?? 0) + 1 }), {});

const data = {
  id: 'R-2027-01-01-facade-as-mass-operation',
  title: '입면도 매스 조작이다: 겉의 조작 사전 v0 와 평범한 근생에 입혀 보기',
  date: '2027-01-01', dept: 'research', issue: 183,
  summary: [
    `입면 여덟 장(#187~#194) 216채의 조작 이름 ${T.names}개를 겉의 조작 열둘과 사전 밖 여섯 칸으로 모두 옮겼다. 열둘 가운데 열은 #171 의 동사(뚫기, 파내기, 내밀기, 덧붙이기, 감싸기 …)에 대상과 자리를 붙이면 적힌다. 모자란 동사는 겹방 두르기, 조각 돌리기 둘.`,
    '매스 조작과 갈리는 것은 동사가 아니라 네 칸: 자리(면·층·칸·창), 깊이 d(물림 +, 내밈 −), 되풀이, 변화(같게·번갈아·조금씩·흩어서·끊기). 깊이 1.5 m 를 넘거나 층마다 조금씩·흩어서 바뀌면 꼴이 바뀐 것으로 읽힌다(가설).',
    `#172 의 B3 근생 매스를 고정하고 겉만 바꾼 열 안 + 고르는 화면 pick.html. 일조·이격은 안 바뀌고, 닫힌 바닥은 로지아(−)와 겹방(+)만 바뀐다. B3 건폐율이 이미 ${T.m0.bcrWall}% 라 내민 판을 건축면적에 넣으면 대부분 60% 를 넘는다. 법령 원문(law.go.kr)은 접속 불가로 미확인.`,
    '책임자가 든 여섯 곳은 모두 같은 칸으로 적힌다. 보에리와 진 갱은 같은 바닥판 내밀기에 변화 값만 다르다. 깊이 수가 있는 곳은 셋뿐.',
    `도판 ${Object.keys(F).length}장, 주장 ${claims.length}개: 원문확인 ${g['원문확인'] ?? 0} / 2차자료 ${g['2차자료'] ?? 0} / 추정 ${g['추정'] ?? 0}. 결정 요청 셋(가장 중요: 겉의 조작을 새 사전이 아니라 #171 동사 + 다섯 칸으로).`,
  ],
  abstract: A.abstract,
  questions: A.questions,
  method: `입면 여덟 장의 카드 브랜치에서 cases.mjs 를 읽어 cases8.json 으로 옮겼다(snap.mjs, 새 사례는 모으지 않음). 조작 이름 ${T.names}개를 하나씩 읽어 dict.mjs 의 대응표로 열두 항목과 여섯 칸에 넣고 채 수를 셌다. "깊이(m)" 칸의 수는 손으로 옮겨 깊이 사다리를 만들었고, "되풀이와 변화" 칸은 낱말 규칙으로 갈랐다(추정). 매스는 #172 의 remake.mjs 에서 B3 를 그대로 불러 고정하고, 남쪽 면에만 겉의 조작을 하나씩 준 열 안을 #171 의 등각 도구(보이는 면만)로 그렸다. 넓이는 0.05 m 격자로 셌다. 책임자가 든 여섯 곳은 여덟 장의 표 줄을 같은 칸으로 다시 적었다. 건축법 시행령 제119조는 국가법령정보센터가 막혀 열지 못했다.`,
  sources: SOURCES,
  claims: claims.map(({ key, ...c }) => c),
  sections: A.sections,
  conclusion: A.conclusion,
  figures: Object.values(F),
  limitations: [
    '새 사례를 모으지 않았다. 여덟 장의 표가 가진 오류와 어림(깊이, 까닭의 추정)을 그대로 물려받는다. 여덟 장 모두 사진과 견주지 못했다고 적었다.',
    '134개 이름을 열두 항목으로 옮긴 대응(dict.mjs)은 작성자의 읽기다. 같은 이름이 건물마다 다른 일을 가리키는 경우(예: 파내기가 덩어리 크기와 칸 크기에 모두 쓰임)는 이름 기준으로 한 곳에만 넣었다.',
    '법령 확인: 국가법령정보센터(law.go.kr)가 이 세션의 네트워크 설정에서 막혀(접속 불가) 건축법 시행령 제119조(건축면적·바닥면적 산정)의 원문을 열지 못했다. 발코니·처마·캐노피가 건축면적·바닥면적에 드는 기준은 "미확인"으로 비웠다. 우회하지 않았다.',
    '용도지역을 몰라 건폐율 한계 60% 는 가정이다. 정북 사선은 #172 와 같이 옛 기준을 썼다.',
    '열 안의 치수와 재료는 예시값이다. 재료는 그림에 색이나 무늬로 나오지 않는다(등각 도구가 면의 기울기로만 칠한다). 그래서 얕은 안(돋우기, 물린 창)은 실제보다 심심해 보인다.',
    '깊이의 세 띠(0.3 m, 1.5 m)와 "꼴이 바뀐 것으로 읽히는 문턱"은 그림과 표에서 끌어낸 가설이다. 책임자의 평가(pick.html)로 확인해야 한다.',
    '3D 뷰어 도판은 넣지 않았다(선택). 곡면(굽이 발코니, 부푼 창)은 지금 뷰어가 그리지 못한다(#128).',
  ],
  next: [
    '다음 카드 후보 1: 겉의 조작 엮기 — 같은 B3 에 겉의 조작 둘을 엮을 때(예: 칸 파기 + 겹 세우기) 이어받는 자리와 깊이가 어떻게 맞물리나. #182 의 "같은 자리 이어받음" 규칙을 겉에서 시험한다. 확인: 책임자가 pick.html 에서 고른 안 둘을 엮은 그림에서 "지저분하다/정돈됐다"를 가른다.',
    '다음 카드 후보 2: 발코니·처마·캐노피·겹방의 건축면적·바닥면적 셈 — 건축법 시행령 제119조와 해석 사례를 원문으로 확인하고, 겉의 조작마다 "땅에 비친 넓이" 셈 규칙을 적는다. 확인: 표 7 의 "법의 건축면적" 칸이 채워지고 60% 땅에서 되는 안과 안 되는 안이 갈린다.',
  ],
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
writeFileSync(join(DIR, 'pick.html'), pickHtml());
console.log(`도판 ${data.figures.length}, 주장 ${claims.length}`, g);
