// 첫 화면 진열대의 단 나누기. 넓은 화면에서는 한 단에 아홉 칸까지 놓고, 남는 묶음끼리 한 단을 나눠 써서 빈칸이 생기지 않게 한다.
export const WIDE = 9;
/** 좁은 화면에서 한 줄에 놓는 수. 마지막 줄이 모자라면 칸이 넓어져서 채운다. */
export const colsOf = (n) => (n % 3 === 0 && n <= 9 ? 3 : n <= 2 ? n : 4);
/** 묶음마다 rows: [{ items, span, order }] 를 붙인다. span 은 아홉 칸 중 차지하는 너비, order 는 놓는 차례. */
export function shelfRows(chapters) {
  const rows = chapters.flatMap((c) => Array.from({ length: Math.ceil(c.items.length / WIDE) }, (_, n) => ({ id: c.id, items: c.items.slice(n * WIDE, (n + 1) * WIDE), span: WIDE, order: 0 })));
  const placed = [];
  for (const r of rows) {
    if (placed.includes(r)) continue;
    placed.push(r);
    const mate = r.items.length < WIDE && rows.find((o) => o !== r && !placed.includes(o) && o.items.length + r.items.length === WIDE);
    if (mate) { placed.push(mate); r.span = r.items.length; mate.span = mate.items.length; }
  }
  placed.forEach((r, n) => { r.order = n; });
  return chapters.map((c) => ({ ...c, cols: colsOf(c.items.length), rows: rows.filter((r) => r.id === c.id).map(({ id, ...r }) => r) }));
}
