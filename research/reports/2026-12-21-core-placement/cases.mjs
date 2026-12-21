// 지어진 건물 13동. 첫째 매김(A)은 출처 글을 읽고 손으로 준 값, 둘째 매김(B)은 아래 폴리곤에 judgeB 를 건 값이다.
// 폴리곤은 출처의 서술(모양, 코어 자리)을 따라 다시 그린 단순화이고, 치수는 어림한 예시다. 도면을 옮기지 않았다.
import { rect, ngon, arm } from './core.mjs';

const tri = (c, s, rot = Math.PI / 2) => ngon(c, s / Math.sqrt(3), 3, rot);
const Y = (len, w) => [90, 210, 330].map((a) => arm([0, 0], a, len, w));
const hub = (w) => ngon([0, 0], (w / 2) / Math.cos(Math.PI / 6) + 0.01, 6, Math.PI / 6);

// A: { value, junction, where(글이 말한 자리), cite }
export const CASES = [
  {
    id: 'lake', name: '레이크 포인트 타워', city: '시카고', use: '주거', shape: 'Y(날개 셋)',
    A: { value: '가운데', junction: true, text: '세 날개 가운데의 삼각 코어(폭 18 m, 승강기 아홉, 계단 셋)', cite: 'C30' },
    plan: { depth: 18, floor: [...Y(32, 18), hub(18)], cores: [{ poly: tri([0, 0], 18, -Math.PI / 2) }], junctions: [[0, 0]] },
  },
  {
    id: 'burj', name: '부르즈 할리파', city: '두바이', use: '복합', shape: 'Y(날개 셋)',
    A: { value: '가운데', junction: true, text: '세 날개가 버티는 육각 가운데 코어', cite: 'C29' },
    plan: { depth: 20, floor: [...Y(38, 20), hub(20)], cores: [{ poly: ngon([0, 0], 9, 6, Math.PI / 6) }], junctions: [[0, 0]] },
  },
  {
    id: 'highpoint', name: '하이포인트 I', city: '런던', use: '주거', shape: '겹십자(십자 둘)',
    A: { value: '나눠 놓기', junction: true, text: '계단실마다 네 방위로 네 세대, 안쪽 홀 양끝에 승강기와 계단', cite: 'C31' },
    plan: { depth: 9, floor: [rect(-4.5, -14, 4.5, 14), rect(-14, -4.5, 14, 4.5), rect(21.5, -14, 30.5, 14), rect(12, -4.5, 40, 4.5)], cores: [{ poly: rect(-2.5, -2.5, 2.5, 2.5) }, { poly: rect(23.5, -2.5, 28.5, 2.5) }], junctions: [[0, 0], [26, 0]] },
  },
  {
    id: 'trellick', name: '트렐릭 타워', city: '런던', use: '주거', shape: 'ㄱ자(판 + 낮은 날개)',
    A: { value: '바깥', junction: true, text: 'ㄱ자 동의 모서리에 반쯤 떨어진 35층 설비탑, 세 층마다 이어짐', cite: 'C32' },
    plan: { depth: 13, floor: [rect(0, 0, 60, 13), rect(0, -25, 13, 0)], cores: [{ poly: rect(-12, 2, -4, 11) }], links: [rect(-4, 5, 0, 8)], junctions: [[6.5, 6.5]] },
  },
  {
    id: 'lloyds', name: '로이즈 빌딩', city: '런던', use: '사무', shape: '네모 + 가운데 아트리움',
    A: { value: '바깥', junction: false, text: '둘레에 바람개비처럼 내민 위성 탑 여섯(계단·승강기·화장실·덕트)', cite: 'C33' },
    plan: { depth: 11, floor: [rect(0, 0, 54, 36)], holes: [rect(18, 9, 36, 27)], cores: [rect(54, 4, 61, 11), rect(54, 25, 61, 32), rect(40, 36, 47, 43), rect(7, 36, 14, 43), rect(-7, 18, 0, 25), rect(25, -7, 32, 0)].map((poly) => ({ poly })), junctions: [] },
  },
  {
    id: 'inland', name: '인랜드 스틸 빌딩', city: '시카고', use: '사무', shape: '긴 판',
    A: { value: '바깥', junction: false, text: '창 없는 25층 설비탑을 옆에 붙여 승강기·계단·화장실을 모음, 사무 바닥은 기둥 없음', cite: 'C34' },
    plan: { depth: 18, floor: [rect(0, 0, 54, 18)], cores: [{ poly: rect(54, 2, 64, 16) }], junctions: [] },
  },
  {
    id: 'hsbc', name: 'HSBC 본점', city: '홍콩', use: '사무', shape: '긴 판(층마다 물러남)',
    A: { value: '양끝', junction: false, text: '가운데 코어의 것을 모두 빼서 양옆에 드러냄', cite: 'C35' },
    plan: { depth: 33, floor: [rect(0, 0, 55, 33)], cores: [{ poly: rect(-8, 0, 0, 33) }, { poly: rect(55, 0, 63, 33) }], junctions: [] },
  },
  {
    id: 'mesiniaga', name: '메나라 메시니아가', city: '수방자야', use: '사무', shape: '둥근 점',
    A: { value: '가장자리', junction: false, text: '코어를 대략 동쪽에 두어 더운 쪽의 열 완충으로 씀', cite: 'C24' },
    plan: { depth: 20, floor: [ngon([0, 0], 20, 24)], cores: [{ poly: rect(12, -6, 19.6, 6) }], junctions: [] },
  },
  {
    id: 'komtar', name: '콤타르', city: '조지타운', use: '사무', shape: '둥근 점',
    A: { value: '가운데', junction: false, text: '가운데 서비스 코어', cite: 'C25' },
    plan: { depth: 22, floor: [ngon([0, 0], 22, 12)], cores: [{ poly: rect(-7, -7, 7, 7) }], junctions: [] },
  },
  {
    id: 'w57', name: '111 웨스트 57번가', city: '뉴욕', use: '주거', shape: '아주 가는 판',
    A: { value: '가장자리', junction: false, text: '초고층 주거 27동 가운데 가장자리 코어 둘의 하나', cite: 'C8' },
    plan: { depth: 18, floor: [rect(0, 0, 18, 42)], cores: [{ poly: rect(4, 34, 14, 42) }], junctions: [] },
  },
  {
    id: 'w53', name: '53 웨스트 53', city: '뉴욕', use: '주거', shape: '가는 점',
    A: { value: '가장자리', junction: false, text: '초고층 주거 27동 가운데 가장자리 코어 둘의 하나', cite: 'C8' },
    plan: { depth: 20, floor: [rect(0, 0, 20, 34)], cores: [{ poly: rect(0, 12, 8, 24) }], junctions: [] },
  },
  {
    id: 'commerz', name: '코메르츠방크 타워', city: '프랑크푸르트', use: '사무', shape: '세모 + 가운데 아트리움',
    A: { value: '나눠 놓기', junction: true, text: '세 날개가 둘씩 만나는 세 모서리에 코어(모서리 자리는 추정)', cite: 'C37' },
    plan: { depth: 17, floor: [ngon([0, 0], 34.6, 3, Math.PI / 2)], holes: [ngon([0, 0], 10, 3, Math.PI / 2)], cores: [0, 1, 2].map((i) => { const t = Math.PI / 2 + (2 * Math.PI * i) / 3; return { poly: ngon([24 * Math.cos(t), 24 * Math.sin(t)], 6, 4, t + Math.PI / 4) }; }), junctions: [0, 1, 2].map((i) => { const t = Math.PI / 2 + (2 * Math.PI * i) / 3; return [24 * Math.cos(t), 24 * Math.sin(t)]; }) },
  },
  {
    id: 'larkin', name: '라킨 빌딩', city: '버펄로', use: '사무', shape: '네모 + 가운데 빛 마당',
    A: { value: '나눠 놓기', junction: false, text: '네 모서리의 네모난 탑(계단이 든 것은 추정)', cite: 'C38' },
    plan: { depth: 12, floor: [rect(0, 0, 40, 30)], holes: [rect(10, 9, 30, 21)], cores: [rect(-4, -4, 4, 4), rect(36, -4, 44, 4), rect(36, 26, 44, 34), rect(-4, 26, 4, 34)].map((poly) => ({ poly })), junctions: [] },
  },
];

// 규칙과 사례의 대조. 사례마다 걸리는 규칙만 적는다: [규칙 ID, 맞음/어긋남/해당 없음, 까닭, 까닭 근거 등급]
export const AGAINST = {
  lake: [['R1', '맞음', '세 날개가 만나는 점에 코어', ''], ['R3', '어긋남', '계단 셋이 한 코어(폭 18 m)에 모였다. 한국 규칙(대각선의 1/3)을 대면 모자란다. 미국 1968년 건물이라 그 규칙이 걸리지 않는다', '추정']],
  burj: [['R1', '맞음', '날개가 가운데 코어를 버틴다는 설계 설명과 같다', ''], ['R3', '어긋남', '가운데 코어 하나에 계단이 모였다. 다른 나라 법이라 한국 규칙이 걸리지 않는다', '추정']],
  highpoint: [['R1', '맞음', '십자마다 네 팔이 만나는 점에 계단실', ''], ['R5', '맞음', '십자 둘에 코어 둘', '']],
  trellick: [['R2', '맞음', 'ㄱ자의 모서리에 코어. 다만 몸통 밖에 떼어 놓아 바깥 값이다', ''], ['R4', '해당 없음', '향은 출처에 없다', '']],
  lloyds: [['R5', '어긋남', '바닥이 네모에 가까운데 가운데 코어가 아니다. 가운데는 아트리움이 차지했고 설비는 밖으로 냈다. 까닭은 출처에 없다', '추정']],
  inland: [['R5', '맞음', '긴 판의 한 끝(밖)에 코어', '']],
  hsbc: [['R5', '맞음', '긴 판의 양끝에 코어', '']],
  mesiniaga: [['R4', '맞음', '더운 쪽(동쪽)에 코어', ''], ['R5', '어긋남', '둥근 점인데 가운데 코어가 아니다. 기후 규칙이 바닥 모양 규칙을 이겼다', '원문확인']],
  komtar: [['R4', '어긋남', '더운 기후인데 가운데 코어. 출처는 가운데 코어가 냉방 부하를 늘린다고만 적고 설계 까닭은 적지 않았다', '추정'], ['R5', '맞음', '둥근 점에 가운데 코어', '']],
  w57: [['R5', '어긋남', '가는 판인데 끝이나 나눔이 아니라 한쪽 가장자리. 바닥이 좁아 가운데 코어를 둘 수 없었을 것이다', '추정']],
  w53: [['R5', '어긋남', '점에 가까운데 가장자리 코어. 출처는 가장자리 코어의 약점(긴 동선, 피난 거리)만 적는다', '추정']],
  commerz: [['R1', '어긋남', '세 날개가 둘러싼 가운데를 코어가 아니라 아트리움이 차지했다. 날개가 둘씩 만나는 세 모서리에 코어를 두었다(모서리 자리는 추정). 가운데 빈 칸은 빛과 하늘 정원을 위한 것으로 설명된다', '2차자료'], ['R2', '맞음', '날개가 꺾이는 모서리마다 코어', '']],
  larkin: [['R1', '해당 없음', '날개 접합부가 아니라 네모의 볼록 모서리', ''], ['R5', '어긋남', '네모에 가까운데 코어를 네 모서리로 흩었다. 가운데는 빛 마당이다. 까닭은 출처에 없다', '추정']],
};
