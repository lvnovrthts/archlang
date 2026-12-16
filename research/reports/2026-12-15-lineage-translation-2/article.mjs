// 보고서 글(아티클 형식). gen.mjs 가 계산 결과를 넣어 data.json 을 만든다.
export function article({ A1, A2, E1, E2, SX, row, rankTop, nameOf, ROWS }) {
  const cnt = (v) => ROWS.filter((r) => r.v === v).length;
  const nG = cnt('그대로'), nW = cnt('우회'), nX = cnt('못 옮김');
  const tb = rankTop(SX.before), ta = rankTop(SX.after);
  const out = row(SX.before, '외부').RRA, out2 = row(SX.after, '외부').RRA;
  const E2c = E2[2], E2d = E2[3];
  const table1 = {
    caption: `표 1. 번역표: 체계 × 규칙 × 우리 액션 순서 × 판정 × 빠진 것(#54 표 1 과 같은 열과 기준). 행 ID(A1, E3 …)는 결정 요청이 근거로 가리키는 번호다. 그대로 ${nG} · 우회 ${nW} · 못 옮김 ${nX}`,
    head: ['체계', '규칙(원문과 쪽)', '우리 액션 순서', '판정', '빠진 것'],
    rows: ROWS.map((r) => [`${r.id} ${r.sys}`, r.rule, r.our, r.v, r.v === '그대로' ? '-' : r.v === '우회' ? `장치: ${r.miss}` : r.miss]),
  };
  const ids = (sx) => sx.rows.map((r) => r.id).filter((x) => x !== '외부');
  const table2 = {
    caption: `표 2. 그림 2 평면의 깊이·통합도(results.json 의 syntax). 뿌리 = 외부. 통행 = 문·트임만, 인접 = 벽을 나누는 모든 쌍. 전 k = ${SX.before.k}, 후 k = ${SX.after.k}(외부 포함). RRA 가 작을수록 통합`,
    head: ['실', '이름', '전: 깊이', '전: RRA', '후: 깊이', '후: MD', '후: RRA', '후(인접): 깊이', '후(인접): RRA'],
    rows: ['외부', ...new Set([...ids(SX.before), ...ids(SX.after)])].sort((a, b) => (a === '외부' ? -1 : b === '외부' ? 1 : Number(a.slice(1)) - Number(b.slice(1)))).map((id) => {
      const b = SX.before.rows.find((r) => r.id === id), a = SX.after.rows.find((r) => r.id === id), j = SX.adj.rows.find((r) => r.id === id);
      return [id, nameOf[id] ?? '', b ? String(b.depthFromOut) : '-', b ? b.RRA.toFixed(3) : '-', a ? String(a.depthFromOut) : '-', a ? a.MD.toFixed(2) : '-', a ? a.RRA.toFixed(3) : '-', j ? String(j.depthFromOut) : '-', j ? j.RRA.toFixed(3) : '-'];
    }),
  };
  const table3 = {
    caption: '표 3. #12 결정 1~3 과 12-13 회의가 #55 로 미룬 두 건의 다시 제안. 근거 열은 표 1 의 행 ID(그리고 #54 표 1 의 행). 자세한 선택지는 decisions.md',
    head: ['결정', '#12 원안(12-08)', '다시 제안', '근거 행'],
    rows: [
      ['#12 결정 1 핵의 정렬 (= D-033 확정)', 'A: 핵이 국소 질서를 데리고 다님', "A′ 확정 + 보완 둘: ref 는 액션 기록에서 앞선 요소만 가리킨다(순환 금지), ref 대상에 '두 변의 교점' 을 더한다", 'E2(그대로), E3(우회), E6(못 옮김), #54 D2·K2'],
      ['#12 결정 2 패턴의 자리', 'A: 패턴 = 이름 붙은 복합 액션', 'A 수정: 패턴 = 생성 복합 액션 + 결과 불변식(기술자 검사). D-038 유형과 같은 꼴. 맥락 = 적용 조건 술어, 연결 = 다음 조건 라벨', 'A1·A2·A3·A4·A7'],
      ['#12 결정 3 조건 품사 (가장 중요)', '추천 없음(근거만)', 'B 수정: 넷째 품사를 두지 않는다. 입력은 요구 그래프·대지 명사, 상태는 라벨, 계산값은 기술자, 거는 조건은 액션 적용 조건 칸의 기술자 술어', 'A1·A3·A5·H3·H4·H5, #54 P3'],
      ['D-039 요구 그래프', 'A: 노드 = 실, 변 = 통행·인접·분리', 'A 확정 + 보완: 뿌리 노드(외부)와 깊이 범위·통합 순서 제약을 더한다', 'H3·H4·H5, A4'],
      ['D-033 {ref, d} 판 밖으로', "A′ 방향(확정은 #55)", '확정(= #12 결정 1 다시 제안)', 'E2·E3·E6'],
    ],
  };
  return {
    id: 'R-2026-12-15-lineage-translation-2',
    title: '계보 v2 번역 시험 II: 알렉산더 패턴·아이젠만 변형·힐리어 기술자, #12 결정 1~3 다시 제안',
    date: '2026-12-15', dept: 'research', issue: 55,
    summary: [
      `관계·변형·배치에서 출발하는 세 체계의 규칙 열아홉 행을 지금 DSL 로 옮겼다. 그대로 ${nG}, 우회 ${nW}, 못 옮김 ${nX}. 기하를 만드는 해법·이동·회전·투과 그래프는 모두 그대로 옮겨지고, 손실은 적용 조건·참조·기술자에 몰린다.`,
      `패턴 159(두 면 채광)는 합치기 + 창 뚫기로, 112(현관 전이)는 쪼개기 + 문 옮기기로, 아이젠만 이동은 축 교점 참조의 꼭짓점 옮기기로, 회전·겹침은 회전 격자 + 올리기로 스크립트 생성했다. 덮기의 잘린 벽 끝 ${E2d.coordEnds}개는 좌표로만 남는다.`,
      `힐리어 깊이·통합도를 DCEL 통행 그래프에서 계산했다. 현관 전이로 홀 깊이 1 → 2, 외부 RRA ${out} → ${out2}. 인접 그래프로 재면 깊이 구조가 사라지고, 문을 어긋나게 둔 시선 변화는 두 그래프 모두 못 본다.`,
      '#12 결정 1 = A′({ref, d}) 확정 + 순환 금지·교점 참조, 결정 2 = 패턴은 복합 액션 + 결과 불변식, 결정 3 = 넷째 품사 없이 적용 조건의 기술자 술어(가장 중요). D-039 는 깊이 칸을 더해 확정을 권한다.',
      '주장 41개: 원문확인 21 / 2차자료 14 / 추정 6. 패턴 159 는 원문 페이지를, 112 와 힐리어 공식은 2차 자료로 확인했다. The Social Logic of Space 원문은 열지 못했다.',
    ],
    abstract: `#12 는 다섯 형식 체계를 단위·결합·통제로 비교했고, #54 는 그 가운데 질서에서 출발하는 셋(뒤랑, 팔라디오 문법, 프레리 문법)을 지금의 DSL 로 옮겨 보았다. 이 보고서는 나머지 셋, 곧 관계에서 출발하는 알렉산더의 패턴, 변형에서 출발하는 아이젠만의 연산, 배치에서 출발하는 힐리어의 공간 구문론을 같은 판정 기준으로 옮긴다. 패턴 둘(159 두 면 채광, 112 입구 전이)을 이름 붙은 복합 액션으로, 변형 둘(이동, 회전·겹침)을 축 교점 참조·국소 편집·올리기로 적어 단계별로 스크립트 생성했고, 힐리어의 깊이와 통합도를 DCEL 의 통행 그래프에서 실제로 계산해 평면에 칠했다. 결론은 셋이다. 첫째, 기하는 다 옮겨진다. 못 옮기는 것은 #54 와 같은 세 갈래, 곧 언제 거는가(적용 조건 술어), 무엇에 맞춰 놓였나(참조), 결과를 무엇으로 재나(기술자)이고, 이번에 '변과 변의 교점 참조' 와 '요구 그래프의 깊이 칸' 이 더해졌다. 둘째, 힐리어의 값은 통행 그래프에서 결정적으로 계산되는 기술자이고, 요구 그래프와 같은 모양이라 바로 대조된다. 셋째, 그래서 #12 결정 3(조건 품사)은 새 품사 없이 '적용 조건 칸의 기술자 술어' 로 닫을 수 있고, 결정 1 은 D-033 A′ 로, 결정 2 는 D-038 과 같은 꼴(복합 액션 + 결과 불변식)로 닫힌다.`,
    questions: [
      '관계·변형·배치에서 출발하는 세 체계를 지금의 DSL 로 옮기면 어디까지 옮겨지나: 알렉산더 패턴 2개(두 면 채광, 현관 전이)를 이름 붙은 복합 액션으로, 아이젠만 변형 2개(이동, 회전·겹침)를 공간 연산(#47 국소 편집, ADR-0012 올리기)으로.',
      '힐리어의 깊이·통합도를 인접 그래프(DCEL face 인접)에서 실제로 계산해 기술자로 붙이면 무엇이 필요한가.',
      '번역 결과에 근거해 #12 결정 1~3(핵의 정렬, 패턴의 자리, 조건 품사)을 다시 제안하면 무엇이 되나.',
    ],
    sections: [
      {
        title: '무엇을 옮기는가',
        body: [
          '이 보고서는 #54 의 짝이다. 판정은 #54 와 같은 세 값이다. **그대로 옮겨짐**은 우리 액션 몇 개의 순서로 같은 결과와 같은 통제가 적히는 것, **우회해서 옮겨짐**은 결과는 같지만 다른 장치(스크립트 계산, 시험용 표기, 전체 다시 계산)를 빌려야 하는 것, **못 옮김**은 결과를 만들 수는 있어도 규칙의 조건이나 기준을 원본에 적을 칸이 없는 것이다. 못 옮김 행마다 빠진 칸의 이름을 적는다 [C35].',
          '옮기는 데 쓰는 우리 어휘는 12-14 회의까지의 결정이다. 액션은 적용 조건, 탐색할 공간, 결과, 다음 액션에 남기는 조건 칸을 갖고, 라벨은 액션이 붙이고 지우는 상태다 [C34]. 벽의 끝은 축 교점 이름, 경로 좌표, 점 가운데 하나로 적는다 [C30]. 격자는 원점과 회전을 갖고, 두 번째 격자를 겹치는 것은 질서 변형 액션이다 [C31]. 올리기는 덮기와 교차 두 방식이 있다 [C32]. 요구는 요구 그래프로 적는 방향이고(D-039 A), 판의 {ref, d} 꼴을 판 밖으로 넓히는 방향(D-033 A′)도 정해졌다 [C33].',
          '우리 DSL 에는 아직 글자 문법이 없다. 그래서 원본은 #38·#54 스크립트와 같은 JSON(꼭짓점, 벽, 개구부, 실 ID·기준점)으로 적고, 패턴은 아래처럼 액션 정의의 칸에 맞춘 시험용 표기로 적는다. 이 표기는 제안이 아니라 번역을 보이기 위한 것이다.',
          { note: '두 면 채광(실 S) := 복합 액션 { 적용 조건: 바깥면(S) < 2 · 해법: 합치기(S, 이웃 T, 바깥면(S∪T) ≥ 2) → 뚫기(창, 바깥 면마다) · 결과 검사: 빛면(S) ≥ 2 · 다음 조건: 라벨 "창가 자리(180)", "깊은 창틀(223)" }  /  입구 전이(앞문 F, 실 S) := 복합 액션 { 적용 조건: 깊이(S) = 1 이고 F 가 S 로 바로 열림 · 해법: 쪼개기(S → 현관 + S′) → 뚫기(안문) → 문 옮기기(두 문 축 어긋남 ≥ 문 폭) · 결과 검사: 깊이(S′) = 깊이(S) + 1 · 다음 조건: 라벨 "현관 방(130)" }' },
        ],
      },
      {
        title: '알렉산더 159: 두 면 채광은 합치기와 뚫기로 옮겨진다',
        body: [
          '패턴 159 의 문제는 사람들이 두 면에서 빛이 드는 방으로 모이고 한 면만 밝은 방은 비워 둔다는 관찰이다 [C1]. 해법은 각 방이 적어도 두 면에 바깥 공간을 갖게 놓고 그 벽에 창을 내는 것이다 [C2]. 이 패턴은 107 날개 모양의 빛을 완성하고, 180 창가 자리·223 깊은 창틀 같은 작은 패턴으로 이어진다 [C3]. 두 면이 불가능한 깊은 방에는 높은 천장, 흰 벽, 큰 창이라는 차선이 따로 적혀 있다 [C4].',
          { figure: 'F1' },
          '해법은 그대로 옮겨진다. 3×2 칸 평면에서 바깥 면이 하나뿐인 가운데 두 실을 합치면 남북 두 면을 갖는 실이 되고, 바깥 면마다 창을 내면 모든 실이 두 방향에서 빛을 받는다(그림 1). 합치기는 국소 편집 한 번이고 다시 계산한 결과와 같다 [C36]. 우리 말로 바꾸면 패턴의 해법 부분은 이미 있는 액션(합치기, 뚫기)의 순서다.',
          '옮겨지지 않는 것은 패턴의 앞과 뒤다. 앞은 "바깥 면이 둘 미만인 방" 이라는 적용 조건인데, 이것을 적을 술어 문법이 없어 스크립트가 실을 골랐다. 뒤는 "모든 방이 두 방향에서 빛을 받는가" 라는 결과 검사인데, 이 값(채광 면 수)은 DCEL 의 바깥 인접과 창 위치에서 계산되지만 정의서에 그런 기술자 칸이 없다 [C36]. 다음 패턴으로 이어지는 연결은 라벨로 남길 수 있지만 패턴 사이의 참조 그래프는 원본에 없다 [C9, C34].',
        ],
      },
      {
        title: '알렉산더 112: 현관 전이는 깊이를 한 단계 더한다',
        body: [
          '패턴 112 의 문제는 거리와 집 안 사이에 부드러운 전이가 있는 집이 거리로 바로 열리는 집보다 고요하다는 것이다 [C5]. 해법은 거리와 앞문 사이에 전이 공간을 만들고, 바닥 마감과 높이의 변화, 문(gateway), 그리고 무엇보다 시선의 변화로 그 공간을 표시하는 것이다 [C6]. 이 패턴은 110 주 출입구 같은 큰 패턴을 완성하고 130 현관 방, 134 선(禪) 풍경으로 이어진다 [C7].',
          { figure: 'F2' },
          '전이 공간을 만드는 기하는 그대로 옮겨진다. 홀 S2 를 벽 하나로 현관 S10 과 홀 S11 로 쪼개고 안문을 뚫으면 된다(그림 2 b). 쪼개기는 국소 편집 한 번이고, 두 실 모두 새 ID 와 부모 S2 를 받는다 [C37]. 이 변화는 힐리어 값으로 바로 읽힌다. 홀의 통행 깊이가 1 에서 2 로 늘어난다 [C40].',
          '시선의 변화는 우회해서만, 바닥의 변화는 옮겨지지 않는다. 두 문의 자리(s)를 옮겨 문 축을 2.2m 어긋나게 하면 길이 꺾이지만, 통행 그래프는 바뀌지 않아 깊이·통합도가 이 차이를 보지 못한다(그림 2 c) [C37]. 그래서 어긋남은 스크립트가 따로 쟀다. 바닥 마감과 높이 차는 실 단위로 적을 칸을 찾지 못했다 [C41].',
        ],
      },
      {
        title: '아이젠만 이동: 축 교점 참조가 이미 이동을 옮긴다',
        body: [
          'House IV 는 입방 볼륨, 수직 면, 9칸 격자에서 출발해 이동, 회전, 압축, 신장 네 규칙을 단계적으로 적용한다 [C10, C11]. House II 에서는 격자와 면이 미끄러지고, 주택 연작의 변형은 집마다 중심이 다르다(이동은 II, 회전은 III) [C12, C13]. 확인한 자료에는 이동 거리나 회전각을 규칙으로 정한 곳이 없다 [C17].',
          { figure: 'F3' },
          '축을 옮기는 이동은 그대로 옮겨진다. 벽 끝을 축 교점 이름으로 적어 두면 축 x2 를 옮길 때 벽이 따라오고, 이것은 꼭짓점 넷을 옮기는 국소 편집 한 번이며 위상과 다시 계산한 결과가 모두 같다(그림 3 b) [C30, C38]. 우리 말로 바꾸면 아이젠만의 "격자 이동이 곧 기둥·벽의 이동" 은 질서 → 실체 통제가 이미 하는 일이다.',
          '면만 축에서 벗어나는 이동은 {ref, d} 를 빌려야 옮겨진다. 벽 Y2 를 축에서 0.6 옮긴 뒤 축을 다시 옮기면, 끝을 {ref: 축, d: 0.6} 로 적은 벽은 거리를 지키며 따라가고 좌표로 적은 벽은 제자리에 남아 거리가 1.2 가 된다(그림 3 d) [C38]. 벽 정의서의 경로 좌표 {path, s, d} 가 축을 경로로 받는지는 정해져 있지 않으므로, 이 행은 D-033 A′ 꼴을 빌린 우회다 [C30, C33].',
        ],
      },
      {
        title: '아이젠만 회전·겹침: 회전은 옮겨지고, 덮기는 교점 참조가 없다',
        body: [
          '아이젠만의 글은 바탕과 형상이 수직으로 쌓이는 **겹쳐 얹기**(superimposition)와 안정된 바탕 없이 수평으로 겹치는 **겹침**(superposition)을 구분한다 [C16]. 변형의 과정은 표지와 흔적으로 결과에 드러나게 한다 [C15]. House III 은 두 볼륨 가운데 하나를 45° 돌린 구성으로 기억하지만 원문으로 확인하지 못했다 [C14].',
          { figure: 'F4' },
          '회전은 그대로 옮겨진다. 격자 정의서에 회전 칸이 있어 45° 돌린 G2 를 놓고 그 축 교점에 벽 끝을 걸면 된다(그림 4 b) [C31]. 교차 방식의 올리기는 우회해서만 옮겨진다. 두 벽 체계를 다 남기면 평면화가 교점을 만들어 face 가 17개가 되지만(모서리 조각 넷 포함), 이것은 전체 다시 계산으로만 되고 #47 국소 편집으로 벽을 가로지르는 변을 넣으면 오류다 [C39]. 부모 기록도 스크립트가 기준점 포함으로 매겼다 [C32, C39].',
          `덮기 방식의 올리기는 못 옮긴다. G2 안의 G1 벽을 지우면 볼륨 하나가 남아 결과는 맞지만, 잘린 벽 끝 ${E2d.coordEnds}개는 G2 변과 G1 벽의 교점인데 원본에는 좌표로만 적힌다 [C39]. 벽 끝의 세 꼴(축 교점, 경로 좌표, 점)에 "두 변의 교점" 이 없어서다 [C30]. 회전각을 바꾸면 이 끝들은 따라가지 않는다. 흔적은 액션 기록(ADR-0003 7항)에 이전 자리로 남지만 결과에 남는 요소나 기술자는 없다 [C15, C34].`,
        ],
      },
      {
        title: '힐리어: 깊이와 통합도는 통행 그래프의 기술자다',
        body: [
          '힐리어에게 건물은 칸의 인접 배열에 **투과**(permeability), 곧 어디서 어디로 지나갈 수 있는가의 패턴이 더해진 것이다 [C18]. **깊이**는 한 공간에서 다른 공간까지 거치는 단계 수이고, **정당화 그래프**는 뿌리(보통 바깥, carrier)를 아래에 두고 깊이마다 한 줄로 그린 그래프다 [C19, C26]. 단위 공간은 모든 사람이 서로를 알아볼 수 있는 **볼록 공간**이다 [C20].',
          '통합도는 평균 깊이를 정규화한 값이다. 노드가 k 개일 때 한 노드의 평균 깊이는 MD = TD/(k − 1), 상대 비대칭은 RA = 2(MD − 1)/(k − 2), 크기 효과를 지운 RRA 는 RA 를 다이아몬드 그래프의 값 D_k 로 나눈 것이다 [C22~C24]. 이 수학은 Hillier & Hanson(1984)의 108~114쪽에 있다고 인용된다 [C25]. D_k 의 닫힌 식과 "통합도 = 1/RRA" 관행은 기억에 의존했다 [C27, C28].',
          { figure: 'F5' },
          `우리 평면에서 이 값은 결정적으로 계산된다. 그림 2 (c) 평면의 DCEL 인접 쌍 가운데 문·트임이 있는 것만 이으면 통행 그래프(노드 ${SX.after.k}, 변 ${SX.after.E}, 고리 ${SX.after.rings})가 되고, 외부에서 너비 우선으로 깊이를 잰다 [C40]. 벽을 나누기만 하면 잇는 인접 그래프로 재면 바깥 벽에 닿은 실이 모두 깊이 1 이 되어 구조가 사라진다(그림 5 c) [C40]. 그래서 깊이 기술자는 통행 그래프 위에 정의해야 하고, 뿌리(외부)를 규약으로 정해야 한다.`,
          { figure: 'F6' },
          `현관 전이는 통합도의 지도를 바꾼다. 전에는 가장 통합된 실이 ${tb.id}(${nameOf[tb.id]}, RRA ${tb.RRA})였고, 후에도 ${ta.id}(${nameOf[ta.id]}, RRA ${ta.RRA})가 가장 통합되지만 외부의 RRA 는 ${out} → ${out2} 로 커져 집 전체가 거리에서 한 겹 멀어진다(그림 6, 표 2) [C40]. 우리 말로 바꾸면 패턴 112 의 "고요함" 은 외부의 통합도 감소라는 숫자로 검사할 수 있다.`,
          { table: table2 },
          '힐리어의 유전형, 곧 용도 라벨 공간들의 통합도 순서가 사례에 걸쳐 되풀이된다는 생각은 기억에 의존한 것이다 [C29]. 이것을 요구로 적으려면 요구 그래프에 "홀은 외부에서 깊이 2", "거실의 RRA 가 침실보다 작다" 같은 칸이 있어야 하는데 D-039 A 의 변(통행·인접·분리)에는 그런 칸이 없다 [C33]. 장(field)을 제한하는 법칙이라는 힐리어의 관점은 우리 말로 탐색할 공간을 줄이는 적용 조건에 가깝다 [C21].',
        ],
      },
      {
        title: '번역표',
        body: [
          `아래 표가 이 보고서의 중심이다. 행마다 원 규칙, 우리 액션 순서, 판정, 빠진 것을 적었다. 열아홉 행 가운데 그대로 ${nG}, 우회 ${nW}, 못 옮김 ${nX} 이다 [C1~C41].`,
          { table: table1 },
          { figure: 'F7' },
          '못 옮김 넷의 빠진 칸은 다음과 같다. A1 액션 적용 조건의 술어(기술자 + 비교), A6 실 사이 바닥 높이 차·마감 칸, E6 벽 끝의 "두 변의 교점" 참조, H5 요구 그래프의 깊이 범위·통합 순서 칸. #54 의 넷(베이 맞춤, 부분 정의 형식, 적용 조건 술어, 실체 면 참조)과 겹치는 것은 적용 조건 술어 하나이고, 참조는 #54 의 실체 면 참조가 이번에 교점 참조로 넓어졌다 [C35].',
          '우회 아홉은 세 장치에 기대고 있다. 스크립트가 계산한 기술자(A3, H3, H4), 시험용 {ref, d}(E3), 전체 다시 계산(E5)과 그 밖의 기록(라벨 A7, 액션 기록 E7, 문 s A5, 볼록 face H1)이다. 앞의 둘은 결정으로 칸이 생기면 그대로 옮겨짐으로 바뀐다. 전체 다시 계산은 겹치기 카드(#49)의 몫이다.',
        ],
      },
      {
        title: '#12 결정 1~3 다시 제안',
        body: [
          '번역표의 행을 근거로 #12 결정 1~3 과, 12-13 회의가 이 카드와 함께 확정하기로 한 D-033·D-039 를 다시 제안한다(표 3, decisions.md). 가장 중요한 것은 결정 3 이다. 이번 카드와 #54 를 합쳐 적용 조건이 걸린 행(A1, #54 P3)이 못 옮김이고, 기술자가 걸린 행(A3, A5, H3, H4)이 모두 우회라서, 결정 3 이 닫혀야 결정 2 의 패턴 형식과 D-039 의 깊이 칸이 자리를 얻는다 [C34, C35].',
          { table: table3 },
          '결정 1 은 D-033 A′ 를 확정하는 것으로 닫힌다. 축 교점 참조(E2)가 이미 같은 꼴로 그대로 옮겨지고, 축에서 벗어난 면(E3)과 프레리 벽난로(#54 K2)는 {ref, d} 로 옮겨지며, 덮기(E6)는 ref 대상에 교점이 더해져야 옮겨진다 [C33, C38, C39]. 순환은 ref 가 액션 기록에서 앞선 요소만 가리키게 하면 생기지 않는다. 이것은 우리 해석이고 엔진에서 확인할 일이다.',
          '결정 2 는 원안 A 를 D-038 의 유형과 같은 꼴로 고친다. 패턴의 해법은 이미 있는 액션의 순서이고(A2, A4), 맥락은 적용 조건, 결과는 기술자 검사, 연결은 다음 조건 라벨이 맡는다(A1, A3, A7) [C8, C33, C34]. 그래서 패턴은 새 품사도 새 명사도 아니다.',
          '결정 3 은 넷째 품사 없이 닫는다. 입력은 요구 그래프·대지 같은 명사, 상태는 라벨, 계산값은 기술자이고, 남는 "언제 거는가" 는 액션 적용 조건 칸에 기술자 술어(예: 바깥면(S) < 2, 깊이(S) = 1)로 적는다 [C34]. D-039 는 확정하되 뿌리 노드(외부)와 깊이 범위·통합 순서 칸을 더한다(H5) [C33, C40].',
        ],
      },
    ],
    conclusion: [
      `기하는 다 옮겨진다. 패턴의 해법, 축 이동, 격자 회전, 투과 그래프는 이미 있는 액션과 정의서 칸으로 그대로 적혔다. 그래서 우리에게 관계·변형·배치 체계의 번역은 액션을 늘리는 일이 아니라, 원본에 조건·참조·기술자 칸을 여는 일이다.`,
      `힐리어의 깊이와 통합도는 DCEL 통행 그래프에서 결정적으로 계산되는 기술자다. 현관 전이 하나로 홀 깊이 1 → 2, 외부 RRA ${out} → ${out2} 가 됐다. 그래서 우리에게 이 값은 요구 그래프(D-039)와 같은 모양으로 대조되는 첫 기술자 후보이고, 인접 그래프가 아니라 통행 그래프 위에, 외부를 뿌리로 정의해야 한다.`,
      '#12 결정 1~3 은 새 품사 없이 닫을 수 있다. 결정 1 = D-033 A′ + 순환 금지·교점 참조, 결정 2 = 복합 액션 + 결과 불변식, 결정 3 = 적용 조건의 기술자 술어. 남은 일: 적용 조건 술어 v0 를 패턴 159·112 와 팔라디오 대칭 조건으로 시험하고, 덮기의 잘린 벽 끝을 교점 참조로 적어 회전각을 바꿔 본다.',
    ],
    method: '저장소 자료와 웹 자료를 함께 썼다. 패턴 159 는 Center for Environmental Structure 의 patternlanguage.com 견본 페이지(책 본문)를 열어 확인했고, 112 는 제3자 요약 사이트로만 확인했다. 힐리어 공식은 Campos & Fong(2003, 4차 공간 구문론 심포지엄)과 Hillier & Vaughan, 버펄로 대학 강의 페이지에서 2차로 확인했고, The Social Logic of Space(1984)는 열지 못했다. 아이젠만과 Space is the Machine 은 #11·#12 보고서의 주장을 재인용했고 등급은 원 보고서를 따랐다. 우리 쪽 어휘는 ADR-0003·0012·0031·0034 와 벽·격자 정의서를 읽었다. 생성 시험은 calc.mjs(node ESM, 외부 의존성 없음)가 #38 dcel.mjs 의 build() 와 #47 edits.mjs 의 Local·innerPoint 를 가져와 돌린다. 단계마다 DSL 원본을 고쳐 face·인접을 다시 계산하고, 쪼개기·합치기·꼭짓점 옮기기는 국소 편집으로도 돌려 맞췄다. 깊이는 통행 그래프(문·트임이 있는 인접 쌍)에서 외부를 뿌리로 너비 우선으로, 통합도는 모든 노드에서 MD → RA → RRA 로 계산했다. 결과는 results.json 이다. 실행: node gen.mjs && node ../../../scripts/report/build.mjs .',
    sources: [
      { id: 'S1', title: 'R-2026-12-08-formal-lineage: 형식 분석 계보 비교표 (#12, 저장소 research/reports/2026-12-08-formal-lineage/, data.json·decisions.md). Space is the Machine Part Three 원문 확인 포함', kind: '내부 보고서' },
      { id: 'S2', title: 'R-2026-12-13-lineage-translation-1: 계보 v2 번역 시험 I (#54, 저장소 research/reports/2026-12-13-lineage-translation-1/, 표 1·decisions.md)', kind: '내부 보고서' },
      { id: 'S3', title: 'R-2026-12-07-eisenman-formal-analysis: 아이젠만의 형식 분석 (#11, 저장소 research/reports/2026-12-07-eisenman-formal-analysis/)', kind: '내부 보고서' },
      { id: 'S4', title: 'C. Alexander 외 (1977) A Pattern Language, 패턴 159 "Light on Two Sides of Every Room" 본문 견본 페이지 (patternlanguage.com)', url: 'https://www.patternlanguage.com/apl/aplsample/apl159/apl159.htm', kind: '원전' },
      { id: 'S5', title: 'urbigenous.net "pattern 112" (A Pattern Language 112 Entrance Transition 요약, 제3자 사이트)', url: 'https://urbigenous.net/a-pattern-language/pattern-112.html', kind: '해설' },
      { id: 'S6', title: 'M. B. de Arruda Campos, P. S. P. Fong (2003) A proposed methodology to normalise total depth values when applying the visibility graph analysis, 4th International Space Syntax Symposium, paper 35', url: 'https://www.spacesyntax.net/symposia-archive/SSS4/fullpapers/35Campos-Fongpaper.pdf', kind: '논문' },
      { id: 'S7', title: 'B. Hillier, L. Vaughan, The City as One Thing (UCL Discovery 공개본, 연도 표기 없음)', url: 'https://discovery-pp.ucl.ac.uk/3272/1/3272.pdf', kind: '논문' },
      { id: 'S8', title: 'University at Buffalo 건축과 강의 페이지 "Space syntax" (감마 분석 해설)', url: 'https://www.acsu.buffalo.edu/~arced/arch&society/organiz/syntax.htm', kind: '해설' },
      { id: 'S9', title: '저장소 ADR (docs/adr/ADR-0003, 0012, 0031, 0034. 0031·0034 는 proposed)', kind: '내부 결정' },
      { id: 'S10', title: '요소 정의서 (research/elements/EL-IfcWall-wall.md, EL-X-grid.md)', kind: '내부 명세' },
      { id: 'S11', title: '이 보고서의 생성 스크립트와 결과 (calc.mjs, gen.mjs, results.json)', url: 'https://github.com/lvnovrthts/archlang/tree/claude/research-55-lineage-translation-2/research/reports/2026-12-15-lineage-translation-2', kind: '해설' },
      { id: 'S12', title: '작성자의 추론과 기억 (검증 필요)', kind: '추정' },
      { id: 'S13', title: 'B. Hillier, J. Hanson (1984) The Social Logic of Space, Cambridge University Press — 이번 실행에서 열지 못함(공개 사본 없음)', kind: '원전' },
    ],
    claims: [
      { id: 'C1', claim: '패턴 159 의 문제 진술은 사람들이 고를 수 있으면 두 면에서 빛이 드는 방으로 가고, 한 면만 밝은 방은 쓰지 않는다는 것이다.', source: 'S4', locator: '패턴 159 본문, 굵은 문제 진술', quote: 'When they have a choice, people will always gravitate to those rooms which have light on two sides', grade: '원문확인', verifier: 'research (이번 실행)' },
      { id: 'C2', claim: '패턴 159 의 해법은 각 방이 적어도 두 면에 바깥 공간을 갖도록 놓고 그 바깥 벽에 창을 내 여러 방향에서 빛이 들게 하는 것이다.', source: 'S4', locator: '패턴 159 본문, Therefore 문단', quote: 'Locate each room so that it has outdoor space outside it on at least two sides', grade: '원문확인', verifier: 'research (이번 실행)' },
      { id: 'C3', claim: '패턴 159 는 107 날개 모양의 빛(Wings of Light)을 완성하고 106·109·116 을 바탕으로 하며, 180·192·209·221·223·238 로 이어진다.', source: 'S4', locator: '패턴 159 본문, 첫 문단과 끝 문단', quote: '', grade: '원문확인', verifier: 'research (이번 실행)' },
      { id: 'C4', claim: '패턴 159 는 두 면이 불가능한 깊은 방에 높은 천장, 흰 벽, 큰 창과 깊은 창틀을 차선으로 들고, 깊이 약 8피트 이하의 방은 나란한 두 창으로도 된다고 쓴다.', source: 'S4', locator: '패턴 159 본문, 해법 앞 문단', quote: '', grade: '원문확인', verifier: 'research (이번 실행)' },
      { id: 'C5', claim: '패턴 112 의 문제는 거리와 집 안 사이에 부드러운 전이가 있는 집이 거리로 바로 열리는 집보다 고요하다는 것이다.', source: 'S5', locator: '112 요약, Conflict', quote: '', grade: '2차자료', verifier: 'research (이번 실행)' },
      { id: 'C6', claim: '패턴 112 의 해법은 거리와 앞문 사이에 전이 공간을 만들고, 바닥면과 높이의 변화, 문(gateway), 무엇보다 시선의 변화로 표시하는 것이다.', source: 'S5', locator: '112 요약, Resolution', quote: 'above all with a change of view', grade: '2차자료', verifier: 'research (이번 실행)' },
      { id: 'C7', claim: '패턴 112 는 53·102·110·111 을 완성하고 130·134·135·173·174 로 이어진다.', source: 'S5', locator: '112 요약, opening·closing context', quote: '', grade: '2차자료', verifier: 'research (이번 실행)' },
      { id: 'C8', claim: '알렉산더의 패턴은 이름, 맥락, 문제(힘의 충돌), 해법, 다른 패턴 참조를 갖는다.', source: 'S1', locator: 'R-2026-12-08-formal-lineage C24 (Wikipedia Pattern language)', quote: '', grade: '2차자료', verifier: 'research (#12 확인, 재인용)' },
      { id: 'C9', claim: '패턴은 참조로 더 작은 규모의 패턴을 가리키고 그 연결은 방향 그래프를 이룬다.', source: 'S1', locator: 'R-2026-12-08-formal-lineage C26', quote: '', grade: '2차자료', verifier: 'research (#12 확인, 재인용)' },
      { id: 'C10', claim: 'House IV 의 출발 요소는 입방 볼륨, 수직 면, 공간적 9칸 격자 셋이다.', source: 'S3', locator: 'R-2026-12-07-eisenman-formal-analysis C11 (House IV 프로젝트 설명문)', quote: '', grade: '원문확인', verifier: 'research (#11 확인, 재인용)' },
      { id: 'C11', claim: 'House IV 는 그 요소들에 이동, 회전, 압축, 신장 네 규칙을 적용했다.', source: 'S3', locator: 'R-2026-12-07-eisenman-formal-analysis C12 (House IV 프로젝트 설명문)', quote: '', grade: '원문확인', verifier: 'research (#11 확인, 재인용)' },
      { id: 'C12', claim: 'House II 는 미끄러진 격자와 면으로 된 형태이고, 기둥 격자가 한 번의 변위와 회전으로 조작된다고 읽힌다.', source: 'S3', locator: 'R-2026-12-07-eisenman-formal-analysis C20, C21', quote: '', grade: '2차자료', verifier: 'research (#11 확인, 재인용)' },
      { id: 'C13', claim: '주택 연작의 변형은 집마다 중심이 다르다: 이동(House II), 회전(House III), 연속(House IV, VI), 반전(House VI).', source: 'S3', locator: 'R-2026-12-07-eisenman-formal-analysis C22 (Kormoss p.33)', quote: '', grade: '2차자료', verifier: 'research (#11 확인, 재인용)' },
      { id: 'C14', claim: 'House III 은 두 볼륨 가운데 하나를 다른 하나에 대해 45° 돌린 구성이다.', source: 'S3', locator: 'R-2026-12-07-eisenman-formal-analysis C36 (기억). 이번 실행에서 CCA House III 기록을 열었으나 회전 서술은 없었다', quote: '', grade: '추정', verifier: 'research' },
      { id: 'C15', claim: '아이젠만은 변형의 과정을 굴절·색·재료 같은 표지로 결과에 드러내고, 다이어그램의 흔적(trace)의 건축을 말한다.', source: 'S3', locator: 'R-2026-12-07-eisenman-formal-analysis C24, C32', quote: '', grade: '2차자료', verifier: 'research (#11 확인, 재인용)' },
      { id: 'C16', claim: '아이젠만의 글은 겹쳐 얹기(superimposition, 바탕-형상의 수직 층)와 겹침(superposition, 바탕 없는 수평 층)을 구분한다.', source: 'S3', locator: 'R-2026-12-07-eisenman-formal-analysis C31 (Diagram Diaries pp.29–30 전사본)', quote: '', grade: '2차자료', verifier: 'research (#11 확인, 재인용)' },
      { id: 'C17', claim: '확인한 아이젠만 자료 어디에도 이동 거리·회전각 같은 수치 매개변수를 규칙으로 정한 곳은 없다.', source: 'S3', locator: 'R-2026-12-07-eisenman-formal-analysis C37 (부정 결과)', quote: '', grade: '추정', verifier: 'research' },
      { id: 'C18', claim: '힐리어는 칸의 인접 배열(a-complex)에 투과 패턴(p-complex)이 만들어져야 건물이 된다고 쓴다.', source: 'S1', locator: 'R-2026-12-08-formal-lineage C34 (Space is the Machine 8장 p.218)', quote: '', grade: '원문확인', verifier: 'research (#12 확인, 재인용)' },
      { id: 'C19', claim: '깊이는 각 공간에서 다른 모든 공간까지의 위상적 깊이이고, 정당화 그래프는 뿌리 공간에서의 깊이 단계를 위로 정렬해 그린다.', source: 'S1', locator: 'R-2026-12-08-formal-lineage C36 (Space is the Machine 8장 pp.222–225)', quote: '', grade: '원문확인', verifier: 'research (#12 확인, 재인용)' },
      { id: 'C20', claim: '힐리어는 그 안의 모든 사람이 서로를 알아볼 수 있는 것은 볼록 공간에서뿐이라고 쓴다.', source: 'S1', locator: 'R-2026-12-08-formal-lineage C41 (Space is the Machine 8장 p.249)', quote: '', grade: '원문확인', verifier: 'research (#12 확인, 재인용)' },
      { id: 'C21', claim: '힐리어가 찾는 법칙은 조합 가능성 자체가 아니라 가능성의 장을 제한하고 구조화하는 법칙이다.', source: 'S1', locator: 'R-2026-12-08-formal-lineage C37 (Space is the Machine 8장 p.221)', quote: '', grade: '원문확인', verifier: 'research (#12 확인, 재인용)' },
      { id: 'C22', claim: '평균 깊이는 MD = TD/(N − 1) 이다(TD = 총 깊이, N = 체계의 공간 수).', source: 'S6', locator: '2절 Methodology, pp.35.3–35.4', quote: '', grade: '2차자료', verifier: 'research (이번 실행)' },
      { id: 'C23', claim: '상대 비대칭은 RA = 2(MD − 1)/(N − 2) 이다.', source: 'S6', locator: '2절 Methodology, pp.35.3–35.4', quote: '', grade: '2차자료', verifier: 'research (이번 실행)' },
      { id: 'C24', claim: 'RRA = RA/D_k 이고, D 값은 k 공간 다이아몬드 그래프의 RA 로 Hillier & Hanson 1984 의 표(p.112)에서 가져온다.', source: 'S6', locator: '2절, "Ibid, p.112", "Ibid:133"', quote: '', grade: '2차자료', verifier: 'research (이번 실행)' },
      { id: 'C25', claim: '통합도 측도의 수학은 Hillier & Hanson 1984 의 108~114쪽에 있다.', source: 'S7', locator: '주 2', quote: '', grade: '2차자료', verifier: 'research (이번 실행)' },
      { id: 'C26', claim: '감마 분석에서 깊이는 carrier(바깥) 또는 기준점에서 그 공간까지의 단계 수이고, 정당화 그래프는 carrier 를 맨 아래에 두고 단계마다 한 줄로 놓는다.', source: 'S8', locator: '"depth", "justified graph" 항목', quote: '', grade: '2차자료', verifier: 'research (이번 실행)' },
      { id: 'C27', claim: 'D_k 는 닫힌 식 2{k[log2((k + 2)/3) − 1] + 1}/((k − 1)(k − 2)) 로 계산된다.', source: 'S12', locator: '기억. 원 표(H&H 1984 p.112)와 대조하지 않음', quote: '', grade: '추정', verifier: 'research' },
      { id: 'C28', claim: '통합도는 RRA 의 역수로 쓰는 것이 관행이고, RRA 가 작을수록 통합된 공간이다.', source: 'S12', locator: '기억. S6 은 "역수를 취하기 전 값" 이라고만 씀', quote: '', grade: '추정', verifier: 'research' },
      { id: 'C29', claim: '공간 구문론의 유전형(genotype)은 용도 라벨 공간들의 통합도 순서(불평등)가 여러 사례에 걸쳐 되풀이되는 것을 가리킨다.', source: 'S12', locator: '기억(Hillier, Hanson, Graham 1987 계열로 기억)', quote: '', grade: '추정', verifier: 'research' },
      { id: 'C30', claim: '벽 정의서는 끝을 방향 없는 두 꼭짓점으로 두고, 꼭짓점을 축 교점 이름, 경로 좌표 {path, s, d}, 점 [x, y] 가운데 하나로 적는다.', source: 'S10', locator: 'EL-IfcWall-wall.md 3절 ends 행', quote: '', grade: '원문확인', verifier: 'research (이번 실행)' },
      { id: 'C31', claim: '격자 정의서는 원점과 회전(−180~180°) 칸을 갖고, 두 번째 격자를 겹치는 것을 질서 변형 액션으로 둔다.', source: 'S10', locator: 'EL-X-grid.md 속성표 origin·rotation, 생성 액션 표', quote: '', grade: '원문확인', verifier: 'research (이번 실행)' },
      { id: 'C32', claim: 'ADR-0012 는 올리기를 새 공간을 기존 공간 위에 올리는 연산으로 두고, 덮기(위가 이김)와 교차(겹친 부분이 새 공간) 두 매개변수를 정한다.', source: 'S9', locator: 'ADR-0012 결정 2', quote: '', grade: '원문확인', verifier: 'research (이번 실행)' },
      { id: 'C33', claim: 'ADR-0034 초안은 요구를 요구 그래프(노드 = 실, 변 = 통행·인접·분리)로 적고(D-039 A), {ref, d} 꼴을 판 밖 배치로 넓히는 방향(D-033 A′)을 정하되 확정은 #55 결과와 함께 한다.', source: 'S9', locator: 'ADR-0034 결정 2·3 (proposed)', quote: '', grade: '원문확인', verifier: 'research (이번 실행)' },
      { id: 'C34', claim: 'ADR-0003 은 액션을 적용 조건, 탐색할 공간, 국소 기준, 탐색 예산, 시드, 결과, 다음 액션에 남기는 조건으로 정의하고, ADR-0012 는 라벨을 액션만 붙이고 지우는 상태로 둔다.', source: 'S9', locator: 'ADR-0003 결정 4, ADR-0012 결정 5', quote: '', grade: '원문확인', verifier: 'research (이번 실행)' },
      { id: 'C35', claim: '#54 번역표의 못 옮김 넷은 뒤랑 개구부(베이 맞춤), 뒤랑 부분(부분 정의 형식), 팔라디오 방 배치(적용 조건 술어), 프레리 정렬(실체 면 참조)이다.', source: 'S2', locator: 'data.json 표 1', quote: '', grade: '원문확인', verifier: 'research (이번 실행)' },
      { id: 'C36', claim: '패턴 159 시험에서 3×2 평면의 가운데 두 실만 바깥 면이 하나이고, 합치기(국소 편집 결과 = 다시 계산) 뒤 창 10개를 내면 모든 실의 빛 방향 수가 2 가 된다.', source: 'S11', locator: 'results.json pattern159', quote: '', grade: '원문확인', verifier: 'research (스크립트 확인)' },
      { id: 'C37', claim: '패턴 112 시험에서 쪼개기의 국소 편집 결과가 다시 계산한 것과 같고, 문 자리를 옮겨 두 문 축을 2.2m 어긋나게 해도 통행 그래프는 바뀌지 않는다.', source: 'S11', locator: 'results.json pattern112', quote: '', grade: '원문확인', verifier: 'research (스크립트 확인)' },
      { id: 'C38', claim: '9칸 격자에서 축 x2 를 옮기면 꼭짓점 4개 옮기기로 위상이 그대로이고 다시 계산한 결과와 같으며, 축 y2 를 옮기면 {ref, d} 벽은 거리 0.6 을 지키고 좌표 벽은 거리 1.2 가 된다.', source: 'S11', locator: 'results.json eisenmanShift', quote: '', grade: '원문확인', verifier: 'research (스크립트 확인)' },
      { id: 'C39', claim: '45° 격자를 겹치면 교차에서 face 17(0.21㎡ 조각 4 포함), 덮기에서 face 9 와 볼륨 36㎡ 가 되고, 덮기의 잘린 벽 끝 8개는 좌표로만 적히며, #47 Local 에 벽을 가로지르는 변을 넣으면 오류다.', source: 'S11', locator: 'results.json eisenmanRotate', quote: '', grade: '원문확인', verifier: 'research (스크립트 확인)' },
      { id: 'C40', claim: '현관 전이 전후 통행 그래프에서 홀의 깊이는 1 → 2, 외부의 RRA 는 0.818 → 1.055 가 되고, 인접 그래프에서는 바깥 벽에 닿은 실이 모두 깊이 1 이다.', source: 'S11', locator: 'results.json syntax', quote: '', grade: '원문확인', verifier: 'research (스크립트 확인)' },
      { id: 'C41', claim: '지금 정의서에는 실 사이 바닥 높이 차와 바닥 마감을 실 단위로 적는 칸이 없다.', source: 'S12', locator: '추론. 실·슬래브 정의서 v0.5 를 이번 실행에서 다시 대조하지 않음', quote: '', grade: '추정', verifier: 'research' },
    ],
    limitations: [
      'A Pattern Language 본문은 159 만 원 페이지로 확인했다. 112 는 제3자 요약(2차)이고, 패턴 번호와 연결도 그 요약을 따랐다. 책 전체는 열지 못했다.',
      'The Social Logic of Space(1984)는 열지 못했다. MD·RA·RRA 는 2차 논문으로 확인했고, D_k 의 닫힌 식과 통합도 = 1/RRA 관행, 유전형 서술은 추정이다. D_k 를 원 표와 대조하면 RRA 값이 조금 바뀔 수 있다(순위는 k 가 같으면 바뀌지 않는다).',
      '아이젠만은 #11 보고서의 확인 결과를 재인용했다. House III 의 45° 회전은 추정이고, 시험의 회전각·간격은 예시다.',
      '시험 평면은 3×2·3×3 직교 평면뿐이고 모든 face 가 볼록하다. ㄱ자·원호 실의 볼록 분해, 시각 그래프(VGA), 축선도(axial map)는 다루지 않았다. 빛 방향 수는 바깥 변의 법선 방향으로만 셌다(방위·크기 무시).',
      '{ref, d}, 패턴 표기, 깊이·통합도 기술자는 시험용이며 스키마 제안이 아니다. 결정은 decisions.md 초안으로만 남겼다. 범위 밖: 유형학·기능 분석 계보(#56, #65~#67).',
    ],
    next: [
      '적용 조건 술어 v0: 기술자 술어(바깥면, 깊이, 통합도, 대칭)를 액션 적용 조건 칸에 적는 문법을 패턴 159·112 와 팔라디오 방 배치(#54 P3)로 시험한다(결정 3 이 승인되면).',
      '덮기 경계의 교점 참조: 겹치기(#49) 결과의 잘린 벽 끝을 "두 변의 교점" 참조로 적고, 회전각을 바꿔 따라가는지와 ref 순환 금지 규칙을 시험한다(결정 1 이 승인되면).',
    ],
  };
}
