// 일간 리뷰 페이지의 블록을 읽어 구조화한다.
// 승인 문구는 사람 명의 블록에서만 유효하다. 봇 명의 블록의 승인 문구는 rejected로 보낸다.

const SECTION_ALIASES = [
  ['instructions', /^지시/],
  ['decisions', /^결정/],
  ['qa', /^QA/i],
  ['merge', /^(머지|되돌)/],
  ['memo', /^기타/],
];

function sectionOf(heading) {
  const h = heading.trim();
  for (const [key, re] of SECTION_ALIASES) if (re.test(h)) return key;
  return 'other';
}

const RULES = [
  { kind: 'confirmed_approve', re: /^확정\s*승인\s+(D-\d{3,})\s*\(\s*되돌리기\s*어려움\s*확인\s*\)/ },
  { kind: 'approve', re: /^승인\s+(D-\d{3,})(?!\d)/ },
  { kind: 'reject', re: /^반려\s+(D-\d{3,})\s*:\s*(.+)$/ },
  { kind: 'hold', re: /^보류\s+(D-\d{3,})(?!\d)/ },
  { kind: 'revert', re: /^되돌려\s+#(\d+)/ },
  { kind: 'qa', re: /^PR\s*#(\d+)\s*:\s*(통과|문제)\s*:?\s*(.*)$/ },
  { kind: 'urgent', re: /^긴급\s*:\s*(.+)$/ },
  { kind: 'instruction', re: /^\[(새일|수정|질문)\]\s*(.+)$/ },
];

// 결정 섹션에서 형식이 틀린 승인 시도를 잡는다(예: "D-012 좋아", "ㅇㅋ D-12").
const LOOSE_DECISION = /D-\d+/;

// lines: [{ text, type, human, blockId }]
export function parseReview(lines) {
  const result = {
    instructions: [],
    urgent: [],
    approvals: [],
    rejects: [],
    holds: [],
    reverts: [],
    qa: [],
    memo: [],
    rejected: [], // 무효 처리한 항목과 이유
    other: [],
  };
  let section = 'other';
  for (const raw of lines) {
    const text = String(raw.text || '').trim();
    if (!text) continue;
    if (/^heading_/.test(raw.type || '')) {
      section = sectionOf(text);
      continue;
    }
    // 템플릿의 예시·안내 문구를 그대로 둔 줄은 건너뛴다.
    if (/^(내용|이유|현상)\s*\(|^\(.*\)$/.test(text)) continue;

    let matched = null;
    for (const rule of RULES) {
      const m = text.match(rule.re);
      if (m) {
        matched = { rule, m };
        break;
      }
    }
    const src = { text, blockId: raw.blockId || null, section };

    if (!matched) {
      if (section === 'decisions' && LOOSE_DECISION.test(text)) {
        result.rejected.push({ ...src, reason: '승인 문구 형식이 아님' });
      } else if (section === 'instructions') {
        result.instructions.push({ ...src, kind: '새일', body: text, human: !!raw.human });
      } else if (section === 'memo') {
        result.memo.push(src);
      } else {
        result.other.push(src);
      }
      continue;
    }

    const { rule, m } = matched;
    const decisionKinds = ['confirmed_approve', 'approve', 'reject', 'hold', 'revert'];
    if (decisionKinds.includes(rule.kind) && !raw.human) {
      result.rejected.push({ ...src, reason: '사람 명의 블록이 아님' });
      continue;
    }
    switch (rule.kind) {
      case 'confirmed_approve':
        result.approvals.push({ ...src, id: m[1], confirmed: true });
        break;
      case 'approve':
        result.approvals.push({ ...src, id: m[1], confirmed: false });
        break;
      case 'reject':
        result.rejects.push({ ...src, id: m[1], reason: m[2].trim() });
        break;
      case 'hold':
        result.holds.push({ ...src, id: m[1] });
        break;
      case 'revert':
        result.reverts.push({ ...src, pr: Number(m[1]) });
        break;
      case 'qa':
        result.qa.push({ ...src, pr: Number(m[1]), pass: m[2] === '통과', note: m[3].trim(), human: !!raw.human });
        break;
      case 'urgent':
        result.urgent.push({ ...src, body: m[1].trim(), human: !!raw.human });
        break;
      case 'instruction':
        result.instructions.push({ ...src, kind: m[1], body: m[2].trim(), human: !!raw.human });
        break;
    }
  }
  return result;
}
