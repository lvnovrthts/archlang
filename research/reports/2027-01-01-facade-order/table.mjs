// 여덟 장(#187~#194)이 똑같이 쓰는 표. 칸 이름은 카드 본문 그대로이고 바꾸지 않는다.
export const COLS = ['건물', '해', '자리', '쓰임', '규모', '큰 매스', '태도(주된 것, 함께 읽히는 것)', '시작', '조작 1', '조작 2', '조작 3', '조작 4', '조작마다 까닭', '놓인 자리(면·층·칸·창)', '깊이(m)', '되풀이와 변화', '재료·구법', '맞춘 선(층, 기둥, 방)', '출처·등급'];
export const ATTITUDES = ['정갈한 질서', '스크린', '무거움', '투명', '볼륨', '표면의 통제와 변형', '평면과 이어진 공간', '구조의 표현'];
// CASES 한 줄 = { who, name, year, place, use, size, mass, att, also: [], start, ops: [{ name, how, why }...(1~4)], where, depth, repeat, material, lines, src }
// ops.name 은 #171 사전 이름을 먼저 쓰고, 없으면 새 이름 뒤에 '*' 를 붙인다. how 는 그 건물에서 한 일. 모르는 칸은 ''(표에는 '—').
// 근거 번호는 칸 안에 [C3] 처럼 단다. why 가 우리 짐작이면 '(추정)' 을 붙인다.
export function check(CASES) {
  const P = []; const need = (c, m) => c || P.push(m);
  need(CASES.length === 27, `27채가 아니다: ${CASES.length}`);
  for (const c of CASES) { need(ATTITUDES.includes(c.att), `${c.name}: 태도 ${c.att}`); for (const a of c.also ?? []) need(ATTITUDES.includes(a) && a !== c.att, `${c.name}: 함께 ${a}`); need(c.ops.length >= 1 && c.ops.length <= 4, `${c.name}: 조작 수`); for (const o of c.ops) need(o.name && o.how && o.why, `${c.name}: 조작 ${o.name} 의 how/why`); need(/\[C/.test(c.src), `${c.name}: 출처·등급`); }
  if (P.length) throw new Error(P.join('\n'));
}
const op = (o) => (o ? `**${o.name}** ${o.how}` : '');
export const cells = (c) => [c.name, String(c.year), c.place, c.use, c.size, c.mass, `**${c.att}**${c.also?.length ? ` / ${c.also.join(', ')}` : ''}`, c.start, op(c.ops[0]), op(c.ops[1]), op(c.ops[2]), op(c.ops[3]), c.ops.map((o, i) => `${i + 1}. ${o.why}`).join(' '), c.where, c.depth, c.repeat, c.material, c.lines, c.src].map((v) => v || '—');
// 한 곳의 세 채를 세로로 읽는 표(휴대폰에서 읽히게 건물이 열, 칸 이름이 행)
export function whoTable(CASES, who, caption) { const L = CASES.filter((c) => c.who === who).map(cells); return { table: { caption, head: [COLS[0], ...L.map((l) => l[0])], rows: COLS.slice(1).map((k, i) => [k, ...L.map((l) => l[i + 1])]) } }; }
// 27채를 한눈에: 건물 / 태도 / 조작 차례 / 깊이
export const overview = (CASES, caption) => ({ table: { caption, head: ['누구', '건물(해)', '태도', '조작 차례', '깊이(m)'], rows: CASES.map((c) => [c.who, `${c.name} (${c.year})`, cells(c)[6], c.ops.map((o) => o.name).join(' → '), c.depth || '—']) } });
