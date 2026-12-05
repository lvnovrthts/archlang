// 노션 속성 값을 만들고 읽는 도우미.
import { DATABASES, propertyType } from './schema.mjs';

const MAX_TEXT = 2000; // 노션 rich_text 항목 하나의 최대 글자 수

export function richText(text = '') {
  const s = String(text ?? '');
  if (!s) return [];
  const out = [];
  for (let i = 0; i < s.length; i += MAX_TEXT) {
    out.push({ type: 'text', text: { content: s.slice(i, i + MAX_TEXT) } });
  }
  return out;
}

// 값 하나를 속성 타입에 맞는 노션 형식으로 바꾼다.
export function toProperty(type, value) {
  switch (type) {
    case 'title':
      return { title: richText(value) };
    case 'rich_text':
      return { rich_text: richText(value) };
    case 'select':
      return { select: value ? { name: String(value) } : null };
    case 'date':
      if (!value) return { date: null };
      if (typeof value === 'object') return { date: value };
      return { date: { start: String(value) } };
    case 'checkbox':
      return { checkbox: Boolean(value) };
    case 'url':
      return { url: value ? String(value) : null };
    case 'number':
      return { number: value === null || value === undefined || value === '' ? null : Number(value) };
    default:
      throw new Error(`지원하지 않는 속성 타입: ${type}`);
  }
}

// { 속성이름: 값 } → 노션 properties 객체. 스키마에 없는 이름은 거부한다.
export function buildProperties(dbKey, values) {
  const out = {};
  for (const [name, value] of Object.entries(values)) {
    if (value === undefined) continue;
    out[name] = toProperty(propertyType(dbKey, name), value);
  }
  return out;
}

export function plainText(richTextArray = []) {
  return (richTextArray || []).map((t) => t.plain_text ?? t.text?.content ?? '').join('');
}

// 노션 페이지의 properties → { 이름: 단순 값 }
export function readProperties(page) {
  const out = {};
  for (const [name, p] of Object.entries(page?.properties || {})) {
    switch (p.type) {
      case 'title':
        out[name] = plainText(p.title);
        break;
      case 'rich_text':
        out[name] = plainText(p.rich_text);
        break;
      case 'select':
        out[name] = p.select?.name ?? null;
        break;
      case 'status':
        out[name] = p.status?.name ?? null;
        break;
      case 'date':
        out[name] = p.date?.start ?? null;
        break;
      case 'checkbox':
        out[name] = Boolean(p.checkbox);
        break;
      case 'url':
        out[name] = p.url ?? null;
        break;
      case 'number':
        out[name] = p.number ?? null;
        break;
      default:
        out[name] = null;
    }
  }
  return out;
}

export function titleProp(dbKey) {
  return DATABASES[dbKey].titleProp;
}
