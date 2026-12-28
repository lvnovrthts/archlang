// #149 답 매기는 쪽에 주는 글. 형식 이름과 원래 보고서(#97~#101)의 액션 문장만 준다. #136 의 칸·계산·답 파일은 주지 않는다.
import { BRANCHES } from '../2026-12-25-form-overlap-merge/merge.mjs';
import { ORDER } from './split.mjs';

export const gloss = Object.fromEntries(BRANCHES.flatMap((B) => (B.M.SENTENCES || []).map(([f, s]) => [`${B.key}:${f}`, s])));
const forms = [...new Set(ORDER.flatMap((p) => p.pair))].sort();

export function buildPrompt() {
  const L = [];
  L.push('너는 건축 형식 조합을 판정하는 사람이다. 파일이나 도구 없이, 아래 글과 너의 건축 지식만으로 답한다.');
  L.push('형식은 평면·단면·입면·매스 네 갈래의 설계 수법이다. 이름 뒤의 문장은 그 형식을 만드는 액션 문장이다(없으면 이름만).');
  L.push('');
  L.push('## 형식');
  for (const f of forms) L.push(`- ${f}${gloss[f] ? ` — ${gloss[f]}` : ''}`);
  L.push('');
  L.push('## 판정 규칙');
  L.push('짝마다 두 형식을 "같은 대상"(같은 면, 같은 층 범위, 같은 동 또는 같은 동 묶음)에 함께 건다고 보고 네 값 가운데 하나를 준다.');
  L.push('- 가능: 같은 대상에서 둘 다 읽힌다. 지어진 예가 있거나, 서로 건드리는 성질이 없다.');
  L.push('- 조건부: 그대로는 부딪치지만 같은 대상 안에서 자리·크기·켜·치수를 바꾸면 둘 다 선다. 그 바꿈(풀이)을 적는다.');
  L.push('- 불가: 같은 대상에서 두 형식이 한 성질에 서로 다른 값을 요구함을 보일 수 있다(성질 모순). 대상을 나누어야만 선다. 드물거나 어색한 것은 불가가 아니다.');
  L.push('- 미정: 모순의 증명도, 지어진 예도, 풀이도 없다.');
  L.push('근거 종류는 넷 가운데 하나: 성질 모순 / 풀이 / 지어진 예 / 손 읽기.');
  L.push('');
  L.push('## 짝');
  ORDER.forEach((p, i) => L.push(`${i + 1}. ${p.pair[0]} × ${p.pair[1]}`));
  L.push('');
  L.push('## 출력');
  L.push('JSON 배열 하나만 출력한다. 다른 글은 쓰지 않는다. 원소마다:');
  L.push('{"n": 번호, "range": "판정한 대상(예: 같은 면 같은 층)", "value": "가능|조건부|불가|미정", "basis": "성질 모순|풀이|지어진 예|손 읽기", "why": "한 문장", "fix": "조건부일 때 풀이, 아니면 빈 문자열", "example": "지어진 예가 있으면 이름(연도), 없으면 빈 문자열"}');
  return L.join('\n');
}
if (import.meta.url === `file://${process.argv[1]}`) process.stdout.write(buildPrompt());
