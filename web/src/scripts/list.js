// 담은 것은 이 휴대폰에만 저장한다.
const KEY = 'list-v2';
export function read() {
  try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v.filter((x) => x && x.local && x.slug && x.country) : []; } catch { return []; }
}
export function write(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch { return false; }
}
/** 나라, 품목, 이름이 모두 같아야 같은 것이다. 같은 브랜드도 품목이 다르면 따로 담는다. */
export const same = (a) => (b) => a.country === b.country && a.slug === b.slug && a.local === b.local;
/** 담은 것에 직원의 답을 적어 둔다. 담지 않은 것이면 아무 일도 하지 않는다. */
export function note(entry, reply) {
  const list = read(), at = list.findIndex(same(entry));
  if (at < 0) return;
  list[at] = { ...list[at], reply }; write(list); dispatchEvent(new Event('list-change'));
}
/** 담아 둔 것(from)이 없어서 대신 보여준 것(entry)을 직원이 있다고 하면 바로 뒤에 끼워 넣는다. */
export function addAfter(from, entry, reply) {
  const list = read(), at = list.findIndex(same(from));
  if (at < 0 || list.some(same(entry))) return false;
  list.splice(at + 1, 0, { ...entry, done: false, reply });
  if (!write(list)) return false;
  dispatchEvent(new Event('list-change')); return true;
}
export const has = (entry) => read().some(same(entry));
export function toggle(entry) {
  const list = read();
  const at = list.findIndex(same(entry));
  if (at >= 0) list.splice(at, 1); else list.push({ ...entry, done: false });
  return { ok: write(list), saved: at < 0 };
}

/* 지난번에 본 품목. 이것도 이 휴대폰에만 남는다. */
const SEEN = 'seen-v1';
export function recent() { try { const v = JSON.parse(localStorage.getItem(SEEN)); return Array.isArray(v) ? v : []; } catch { return []; } }
export function remember(entry) {
  try { localStorage.setItem(SEEN, JSON.stringify([entry, ...recent().filter((x) => x.slug !== entry.slug || x.country !== entry.country)].slice(0, 12))); } catch {}
}
