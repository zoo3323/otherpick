// 사진에서 읽은 글자를 AI 추천 제품과 맞춘다. 서버(functions/api/shelf.js), 목록 만들기(scripts/build-shelf.mjs), 시험이 함께 쓴다.
// 원칙: 확실하지 않으면 맞다고 하지 않는다. 종류를 가르는 말(향, 맛, 번호)이 하나라도 안 읽히면 다른 제품으로 본다.

const SMALL = { ァ: 'ア', ィ: 'イ', ゥ: 'ウ', ェ: 'エ', ォ: 'オ', ッ: 'ツ', ャ: 'ヤ', ュ: 'ユ', ョ: 'ヨ', ヮ: 'ワ' };
const plain = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFKC').toUpperCase();

/** 전각·반각, 대소문자, 띄어쓰기, 악센트, 히라가나·가타카나 차이를 없앤다. */
export function norm(s) {
  return [...plain(s).replace(/[^\p{L}\p{N}ー]/gu, '')]
    .map((c) => { const k = c >= 'ぁ' && c <= 'ゖ' ? String.fromCharCode(c.charCodeAt(0) + 0x60) : c; return SMALL[k] ?? k; }).join('');
}
/** 로마자와 숫자는 낱말로 끊어 본다. "BE" 가 "BEAUTY" 안에서 맞지 않게 한다. */
export const words = (s) => plain(s).replace(/['’]/g, '').split(/[^A-Z0-9.+]+/).map((w) => w.replace(/^\.+|\.+$/g, '')).filter(Boolean);

/** 찾을 말 하나를 미리 풀어 둔다. w 는 로마자와 숫자로만 된 말의 낱말. */
export const term = (say) => { const f = norm(say); return /^[A-Z0-9]+$/.test(f) ? { f, w: words(say) } : { f }; };
/** 이름 규칙을 찾기 좋은 모양으로 바꾼다. 서버가 요청마다 같은 일을 하지 않게 목록을 만들 때 한 번만 한다. */
export const prepare = ({ must, not = [], ...rest }) => ({ ...rest, must: must.map((g) => g.map(term)), not: not.map(term) });

/** 한 글자까지 다르게 읽은 것을 봐준다. 긴 가나·한자 이름에만 쓴다. */
function almost(a, t) {
  let same = 0;
  for (const c of a) if (t.includes(c)) same++;
  if (same < a.length - 1) return false;
  let prev = new Array(t.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= t.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === t[j - 1] ? 0 : 1));
    prev = cur;
  }
  return Math.min(...prev) <= 1;
}
/** 읽은 글자 안에 이 말이 있나 */
function says(r, { f, w }) {
  if (!f) return false;
  if (w) {
    if (r.words.some((_, i) => w.every((x, n) => r.words[i + n] === x))) return true;
    return f.length >= 5 && r.flat.includes(f); // 띄어쓰기 차이. 짧은 말은 우연히 겹쳐서 봐주지 않는다.
  }
  return r.flat.includes(f) || (f.length >= 8 && !/[A-Z0-9]/.test(f) && almost(f, r.flat));
}
const deepest = (r, group) => group.reduce((n, g) => (g.f.length > n && says(r, g) ? g.f.length : n), 0);

const ORDER = { product: 2, line: 1, brand: 0 };
const better = (a, b) => ORDER[b.c.kind] - ORDER[a.c.kind] || b.depth - a.depth || (a.c.rank ?? 9) - (b.c.rank ?? 9) || b.c.n - a.c.n;
/**
 * 읽은 글자 하나를 목록과 맞춘다. 품목마다 가장 자세히 맞은 것 하나씩만 돌려준다.
 * tier: hit(그 제품), near(이름은 같은데 종류가 다름), brand(추천받은 브랜드)
 */
export function matchText(text, catalog) {
  // 일본어 사이에 낀 로마자는 이어진 말이 아니다: "KIRIN 午後の紅茶 Lemon Tea" 는 KIRIN LEMON 이 아니다.
  const r = { text, flat: norm(text), words: words(String(text).replace(/[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}ー]+/gu, ' 0JP0 ')) }, found = [];
  if (r.flat.length < 2) return [];
  for (const c of catalog) {
    const first = deepest(r, c.must[0]);
    if (!first) continue;
    let depth = first, all = true;
    for (let i = 1; i < c.must.length; i++) { const d = deepest(r, c.must[i]); if (!d) { all = false; break; } depth += d; }
    if (c.loose && (!all || !sameType(r, c))) continue;
    // 영어 목록에는 "Monster Energy"처럼 이름만 추천된 것이 많다. 다른 종류가 읽히면 그 브랜드의 다른 제품이라고만 말한다.
    const other = all && (c.loose ? c.kind !== 'brand' && moreWords(r, c) : c.not.some((n) => says(r, n)));
    if (all && !other) found.push({ c, depth, tier: c.kind === 'brand' ? 'brand' : 'hit' });
    else if ((c.lead || c.loose) && first >= 3) found.push({ c, depth: first, tier: c.loose && keyWords(c.local).length <= 2 ? 'brand' : 'near' });
  }
  const best = new Map();
  for (const tier of ['hit', 'near', 'brand']) for (const x of found.filter((y) => y.tier === tier).sort(better)) if (!best.has(x.c.item)) best.set(x.c.item, x);
  const list = [...best.values()], top = ['hit', 'near', 'brand'].find((tier) => list.some((x) => x.tier === tier)), same = list.filter((x) => x.tier === top), depth = Math.max(...same.map((x) => x.depth));
  return same.filter((x) => x.depth === depth).sort(better).slice(0, 5).map(({ c, tier }) => ({ c, tier }));
}

/* 영어 이름은 손으로 정리한 규칙이 없어서 낱말로 맞춘다 */
const COMMON = new Set('THE A AN AND OF FOR WITH IN ON TO BY NO NEW ORIGINAL CLASSIC PACK COUNT CT OZ FL ML G KG LB CLEANSER CLEANSING FACE FACIAL WASH CREAM CREME LOTION SERUM TONER SHAMPOO CONDITIONER BODY HAND SKIN MOISTURIZER MOISTURIZING SUNSCREEN LIP BALM MASK SPRAY OIL GEL SOAP TOOTHPASTE TOOTHBRUSH MOUTHWASH PAPER TOWELS TOWEL TOILET TISSUE DISH DETERGENT LAUNDRY COFFEE TEA WATER BEER WHISKY WHISKEY BOURBON WINE ENERGY DRINK DRINKS BBQ BARBECUE BARBEQUE SODA JUICE MILK YOGURT CHEESE BREAD CEREAL SAUCE CHIPS SNACK SNACKS COOKIES CRACKERS CHOCOLATE CANDY BAR BARS ICE NOODLES RAMEN SOUP RICE PEN PENS NOTEBOOK PLANNER BOOK SET KIT GAME TOY TOYS DOLL FIGURE DIAPERS WIPES PADS BABY FOOD KNIFE PAN SKILLET MUG CUP BOWL PLATE PLATES CONTAINERS STORAGE BRAND PRODUCTS COMPANY'.split(' '));
export const keyWords = (name) => { const w = words(name), key = w.filter((x) => !COMMON.has(x)); return key.length ? key : w; };
/** 제품 이름에 없는 말이 더 읽혔으면 다른 종류일 수 있다 */
const moreWords = (r, c) => { const mine = words(c.local); return r.words.some((w) => !COMMON.has(w) && !/^\d/.test(w) && !mine.includes(w)); };
/** 세안제와 토너처럼 물건의 종류가 서로 다르게 적혀 있으면 다른 제품이다 */
const TYPES = [['CLEANSER', 'WASH', 'CLEANSING'], ['TONER'], ['SERUM'], ['CREAM', 'LOTION', 'MOISTURIZER', 'MOISTURIZING'], ['MASK'], ['SUNSCREEN'], ['SHAMPOO'], ['CONDITIONER'], ['TOOTHPASTE'], ['TOOTHBRUSH'], ['MOUTHWASH'], ['TOILET'], ['TOWELS', 'TOWEL'], ['DISH'], ['LAUNDRY'], ['WIPES'], ['DIAPERS'], ['BODY']];
const typesOf = (w) => TYPES.filter((t) => t.some((x) => w.includes(x)));
const sameType = (r, c) => { const a = typesOf(r.words), b = typesOf(words(c.local)); return !a.length || !b.length || a.some((t) => b.includes(t)) && (a.includes(TYPES.at(-1)) === b.includes(TYPES.at(-1))); };
