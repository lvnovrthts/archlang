// 마크다운 ↔ 노션 블록 변환.
// 기본 경로는 노션의 markdown 파라미터(Create a page)다. 이 변환기는 그 경로가 실패할 때의 대체 경로이고,
// 블록을 읽어 텍스트로 바꿀 때도 쓴다. 지원 범위는 보고서에 필요한 만큼만이다.

const MAX_TEXT = 2000;

// **굵게**, `코드`, [글자](링크) 를 노션 rich_text로 바꾼다.
export function inline(text) {
  const out = [];
  const re = /(\*\*([^*]+)\*\*)|(`([^`]+)`)|(\[([^\]]+)\]\(([^)\s]+)\))/g;
  let last = 0;
  let m;
  const push = (content, extra = {}) => {
    for (let i = 0; i < content.length; i += MAX_TEXT) {
      const piece = content.slice(i, i + MAX_TEXT);
      const t = { type: 'text', text: { content: piece } };
      if (extra.link) t.text.link = { url: extra.link };
      if (extra.bold || extra.code) t.annotations = { bold: !!extra.bold, code: !!extra.code };
      out.push(t);
    }
  };
  while ((m = re.exec(text))) {
    if (m.index > last) push(text.slice(last, m.index));
    if (m[2] !== undefined) push(m[2], { bold: true });
    else if (m[4] !== undefined) push(m[4], { code: true });
    else if (m[6] !== undefined) push(m[6], { link: m[7] });
    last = re.lastIndex;
  }
  if (last < text.length) push(text.slice(last));
  return out;
}

const block = (type, text, extra = {}) => ({ object: 'block', type, [type]: { rich_text: inline(text), ...extra } });

function tableBlock(rows) {
  const parse = (line) =>
    line
      .trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((c) => c.trim());
  const body = rows.filter((r) => !/^\s*\|?\s*:?-{2,}/.test(r));
  const cells = body.map(parse);
  const width = Math.max(...cells.map((c) => c.length));
  return {
    object: 'block',
    type: 'table',
    table: {
      table_width: width,
      has_column_header: rows.length > 1 && /^\s*\|?\s*:?-{2,}/.test(rows[1] || ''),
      has_row_header: false,
      children: cells.map((c) => ({
        object: 'block',
        type: 'table_row',
        table_row: { cells: Array.from({ length: width }, (_, i) => inline(c[i] ?? '')) },
      })),
    },
  };
}

export function stripFrontMatter(md) {
  return String(md).replace(/^---\n[\s\S]*?\n---\n?/, '');
}

export function frontMatter(md) {
  const m = String(md).match(/^---\n([\s\S]*?)\n---/);
  if (!m) return {};
  const out = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^([A-Za-z_][\w-]*):\s*(.*?)\s*(#.*)?$/);
    if (kv) out[kv[1]] = kv[2].replace(/^["']|["']$/g, '');
  }
  return out;
}

export function markdownToBlocks(md) {
  const lines = stripFrontMatter(md).replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let para = [];
  const flush = () => {
    if (para.length) blocks.push(block('paragraph', para.join('\n')));
    para = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^```/.test(line)) {
      flush();
      const code = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]);
      const content = code.join('\n');
      blocks.push({
        object: 'block',
        type: 'code',
        code: { language: 'plain text', rich_text: [{ type: 'text', text: { content: content.slice(0, MAX_TEXT) } }] },
      });
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(line)) {
      flush();
      const rows = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) rows.push(lines[i++]);
      i--;
      blocks.push(tableBlock(rows));
      continue;
    }
    let m;
    if ((m = line.match(/^(#{1,3})\s+(.*)$/))) {
      flush();
      blocks.push(block(`heading_${m[1].length}`, m[2]));
    } else if ((m = line.match(/^\s*[-*]\s+\[( |x|X)\]\s+(.*)$/))) {
      flush();
      blocks.push(block('to_do', m[2], { checked: m[1].toLowerCase() === 'x' }));
    } else if ((m = line.match(/^\s*[-*]\s+(.*)$/))) {
      flush();
      blocks.push(block('bulleted_list_item', m[1]));
    } else if ((m = line.match(/^\s*\d+[.)]\s+(.*)$/))) {
      flush();
      blocks.push(block('numbered_list_item', m[1]));
    } else if ((m = line.match(/^>\s?(.*)$/))) {
      flush();
      blocks.push(block('quote', m[1]));
    } else if (/^\s*(---|\*\*\*)\s*$/.test(line)) {
      flush();
      blocks.push({ object: 'block', type: 'divider', divider: {} });
    } else if (line.trim() === '') {
      flush();
    } else {
      para.push(line);
    }
  }
  flush();
  return blocks;
}

// 노션 블록 하나의 텍스트. 표 행은 셀을 ' | '로 잇는다.
export function blockText(b) {
  const body = b?.[b.type];
  if (!body) return '';
  if (b.type === 'table_row') return body.cells.map((c) => c.map((t) => t.plain_text ?? t.text?.content ?? '').join('')).join(' | ');
  const rt = body.rich_text || body.text || [];
  return rt.map((t) => t.plain_text ?? t.text?.content ?? '').join('');
}

export function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}
