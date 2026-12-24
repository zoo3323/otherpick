// 줄들을 화면 높이에 맞게 쪽으로 나눈다. 화면 없이도 돈다.
/**
 * rows: [{ top, bottom }] 위에서부터 놓인 줄의 자리, room: 한 쪽에 들어가는 높이
 * 돌려주는 것: [[줄 번호...], ...]. 쪽마다 줄 수를 되도록 같게 해서 마지막 쪽만 텅 비지 않게 한다.
 */
export function pagesOf(rows, room) {
  if (!rows.length) return [[]];
  const tall = (a, b) => rows[b].bottom - rows[a].top, all = rows.map((_, n) => n);
  if (tall(0, rows.length - 1) <= room + 1) return [all];
  const tight = [[0]];
  for (const n of all.slice(1)) { const last = tight.at(-1); if (tall(last[0], n) <= room + 1) last.push(n); else tight.push([n]); }
  const count = tight.length, even = [];
  for (let at = 0, left = rows.length, p = count; p > 0; p--) { const size = Math.ceil(left / p); even.push(all.slice(at, at + size)); at += size; left -= size; }
  return even.every((p) => p.length && tall(p[0], p.at(-1)) <= room + 1) ? even : tight;
}
