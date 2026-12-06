// ops/roadmap.yaml 용 최소 YAML 읽기. 외부 의존성을 두지 않기 위해 이 파일 형식만 지원한다.
// 지원: 주석(#), 최상위 `key: value`, 한 단계 중첩 맵, 맵의 목록(`- key: value` 다음 줄 들여쓴 `key: value`).
// 값: 따옴표 문자열, 숫자, true/false, 그 밖은 문자열.

function scalar(raw) {
  const v = raw.replace(/\s+#.*$/, '').trim();
  if (v === '') return null;
  if (/^".*"$|^'.*'$/.test(v)) return v.slice(1, -1);
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  if (v === 'true') return true;
  if (v === 'false') return false;
  return v;
}

export function parseYaml(text) {
  const root = {};
  let key = null; // 현재 최상위 키
  let item = null; // 현재 목록 항목
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  for (const [i, line] of lines.entries()) {
    if (/^\s*(#.*)?$/.test(line)) continue;
    const indent = line.match(/^ */)[0].length;
    const body = line.trim();
    if (indent === 0) {
      const m = body.match(/^([\w-]+):\s*(.*)$/);
      if (!m) throw new Error(`YAML ${i + 1}행: 최상위 키 형식이 아니다: ${body}`);
      key = m[1];
      item = null;
      const v = scalar(m[2]);
      root[key] = v === null ? undefined : v;
      continue;
    }
    if (!key) throw new Error(`YAML ${i + 1}행: 들여쓰기 위에 키가 없다`);
    const li = body.match(/^-\s+([\w-]+):\s*(.*)$/);
    if (li) {
      if (root[key] === undefined) root[key] = [];
      if (!Array.isArray(root[key])) throw new Error(`YAML ${i + 1}행: ${key} 는 목록이 아니다`);
      item = { [li[1]]: scalar(li[2]) };
      root[key].push(item);
      continue;
    }
    const kv = body.match(/^([\w-]+):\s*(.*)$/);
    if (!kv) throw new Error(`YAML ${i + 1}행: 형식이 아니다: ${body}`);
    if (item && Array.isArray(root[key])) item[kv[1]] = scalar(kv[2]);
    else {
      if (root[key] === undefined) root[key] = {};
      root[key][kv[1]] = scalar(kv[2]);
    }
  }
  return root;
}
