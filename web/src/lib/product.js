// 제품마다 하나씩 있는 주소의 끝부분. GenRank.com 이 쓰는 이름에서 만들어서 순위가 바뀌어도 주소는 그대로다.
// 영문 이름은 그대로 쓰고, 다른 글자가 섞이면 영문과 숫자만 남긴 뒤 짧은 지문을 붙인다.
export function productId(page) {
  if (/^[a-z0-9-]+$/.test(page)) return page;
  let h = 0x811c9dc5;
  for (const c of page.normalize('NFC')) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  const ascii = page.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return [ascii, h.toString(36).padStart(7, '0')].filter(Boolean).join('-');
}
/** 직원에게 물을 때 문장에 넣는 말. 일본어는 진열대 글자 그대로, 영어는 소문자로 쓴다. */
export const nounOf = (country, item, p, { locals, shelves }) => {
  const own = shelves[`${item.slug}/${p.local}`] ?? shelves[p.local], base = locals[item.slug];
  if (country === 'jp') return (own ?? base).text ?? base.shelf;
  return own ? own.noun ?? own.text.toLowerCase() : base.noun;
};
