// 품목 검색. 브라우저와 Node에서 똑같이 돌고 의존성이 없다.
// 원칙: 틀린 품목을 자신 있게 보여주느니 'none'이 낫다.
//   found  : 같은 말이거나, 확실한 꾸밈말만 붙었거나, 세 글자 이상에서 자모 하나쯤 틀린 경우
//   maybe  : 여러 품목에 걸치거나 일부만 맞은 경우
//   blocked: 약과 건강식품
import { t } from './copy-ui.js';

const MAX_INPUT = 200;   // 이보다 긴 입력은 앞부분만 본다
const MAX_FUZZY = 14;    // 오타 비교는 짧은 말에만 한다
const MAX_MAYBE = 4;

const DRUG_MESSAGE = t('search.drug');
const HEALTH_MESSAGE = t('search.health');

// ---- 약과 건강식품 ----
// '약'으로 끝나지만 약이 아닌 말
const NOT_DRUG = /(치약|칫약|염색약|탈색약|파마약|펌약|구두약|곤약|예약|계약|절약|요약|유약|화약|공약|조약|서약|제약|쥐약|농약|마약)$/;
// '파스'로 끝나지만 붙이는 파스가 아닌 말
const NOT_PATCH = /(크레파스|컴파스|콤파스|캄파스)$/;
// 어디에 들어 있어도 약으로 보는 말
const DRUG_ANYWHERE = [
  '진통제', '해열제', '해열', '소화제', '수면제', '수면유도제', '지사제', '제산제', '소염제', '항생제', '항히스타민', '진정제', '진해거담',
  '감기약', '두통약', '타이레놀', '이부프로펜', '아스피린', '아세트아미노펜', '게보린', '펜잘', '애드빌', '록소닌', '로키소닌', '버퍼린', '이브퀵', '이브a',
  '파브론', '콘택600', '판콜', '판피린', '오타이산', '카베진', '캬베진', '정로환', '비오페르민', '코락쿠', '활명수', '우황청심', '용각산',
  '동전파스', '로이히', '샤론파스', '살론파스', '아이봉', '산테fx', '무히', '오로나인', '멜라토닌', '자양강장제', '피임약', '물파스', '점안액', '인공눈물',
];
// 이 말로 끝나면 약으로 보는 말
const DRUG_ENDING = ['연고', '좌약', '파스', '한약'];
// 낱말 하나가 통째로 이 말일 때만 약으로 보는 말(다른 뜻이 있어서)
const DRUG_WORD = ['약', '이브', '감기', '두통', '배탈', '설사', '변비', '멀미', '치통', '복통', '생리통', '근육통', '소화불량', '몸살', '비염', '무좀', '숙취'];
const DRUG_STEM = /^(감기|두통|배탈|설사|변비|멀미|치통|복통|생리통|근육통|소화불량|몸살|상처|화상(?=$|에|연고|크림|입)|가려움|두드러기|벌레물|모기물|아토피|습진|통증|기침|콧물|코막힘|속쓰림|위염|구내염|결막염|다래끼|치질)/;
const DRUG_FOREIGN = /薬(?!用)|鎮痛|湿布|\b(medicine|painkillers?|drugs?|aspirin|tylenol|ibuprofen|eve quick|loxonin)\b/i;

const HEALTH_ANYWHERE = [
  '영양제', '비타민', '유산균', '프로바이오틱스', '오메가3', '콜라겐', '홍삼', '루테인', '밀크씨슬', '글루코사민', '프로틴', '단백질보충제',
  '건강식품', '건강기능식품', '건강보조식품', '보충제', '보조제', '마그네슘', '철분제', '엽산', '칼슘제', '숙취해소', '다이어트약', '효소',
];
const HEALTH_FOREIGN = /サプリ|ビタミン|プロテイン|\b(vitamins?|supplements?|probiotics?|protein)\b/i;
// 비타민 세럼, 콜라겐 팩처럼 바르는 물건은 막지 않는다
const TOPICAL = new Set(['cleansing', 'toner', 'serum', 'moisturizer', 'masks', 'suncare', 'base-makeup', 'lip', 'haircare', 'bodycare', 'oral', 'fragrance']);

// ---- 뜻에 영향이 없는 말 ----
const FILLER = new Set([
  '추천', '추천해', '추천해줘', '추천해주세요', '추천좀', '추천템', '좀', '줘', '주세요', '알려줘', '알려주세요', '찾아줘', '찾아요', '찾는중', '보여줘', '뭐', '뭐가', '뭐야', '뭐써', '뭐사', '뭐사지', '뭘', '무슨', '어떤', '어떤게', '어떤거',
  '어디', '있어', '있어요', '있나요', '있나', '좋아', '좋아요', '좋은', '좋을까', '유명한', '유명', '인기', '인기있는', '인기많은', '제일', '가장', '살만한', '살', '살까', '사고', '사고싶어', '싶어', '필요해', '브랜드', '제품', '상품', '종류', '순위', '랭킹',
  '일본', '일본에서', '일본의', '일본어로', '미국', '미국에서', '미국의', '영어로', '하와이', '뉴욕', '코스트코', '월마트', '타겟', '트레이더조', '세포라', '현지', '현지인', '현지에서', '드럭스토어', '드럭스토어에서', '편의점', '편의점에서', '돈키호테', '돈키', '마트', '마트에서', '요즘', '진짜', '제발', 'best', 'top',
]);
// 품목 앞에 붙어도 같은 품목인 말
const SAFE = new Set([
  '수분', '보습', '촉촉한', '순한', '무향', '무향료', '저자극', '민감성', '민감한', '민감성피부', '건성', '건성피부', '지성', '지성피부', '복합성', '약산성', '성인용', '업소용', '가정용', '주방용', '욕실용', '선물용', '아기용', '유아용', '어린이용', '남자용', '여자용', '얼굴', '페이스', '여성', '여성용', '여자', '남자', '남성', '남성용', '맨즈', '아기', '유아', '어린이', '아이', '키즈',
  '대용량', '소용량', '미니', '작은', '큰', '휴대용', '여행용', '일회용', '저렴한', '싼', '비싼', '가성비', '고급', '맛있는', '달달한', '매운', '안매운', '짭짤한', '시원한', '따뜻한', '차가운', '뜨거운',
  '초코', '딸기', '바닐라', '말차', '녹차', '레몬', '복숭아', '포도', '치즈', '저당', '무설탕', '무가당', '제로', '저지방', '무알콜', '무알코올', '논알콜', '디카페인', '미백', '비건', '유기농', '드라이', '블랙', '모공',
]);
// 이 조건에 맞는지는 순위만 보고 알 수 없다. 품목은 찾아 주되 조건은 확인하지 못했다고 알린다.
const CONDITION = /^(무알콜|무알코올|논알콜|논알코올|디카페인|비건|유기농|저당|무설탕|무가당|제로|저지방|무향|무향료|저자극|약산성|글루텐프리|아기|아기용|유아|유아용|어린이|어린이용|아이|키즈)$/;
const CONDITION_HEAD = /^(무알콜|무알코올|논알콜|논알코올|디카페인|비건|유기농|무설탕|무가당|글루텐프리)/; // 붙여 써도 뜻이 하나뿐인 말
// 품목 말이 들어 있어도 전혀 다른 물건인 경우
const OTHER_WORLD = /(강아지|고양이|반려|애견|애완|댕댕이|냥이|자동차|차량|세차|오토바이|자전거|구두|신발|운동화|가방|휴대폰|핸드폰|스마트폰|아이폰|갤럭시|노트북|컴퓨터|카메라|프린터|면도|의료|수술|낚시|골프|캠핑)/;
// 다른 말의 앞뒤와 우연히 겹치는 말. 통째로 이 말이면 없는 품목이다
const FALSE_FRIEND = new Set(['마우스', '바나나', '딸기', '과일', '소주', '도시락', '스키', '링크', '기장', '도시', '결제', '소수', '소파', '그림', '난자', '카드', '유리',
  '오픈소스', '데이터베이스', '임팩트', '렌즈삽입술']);
// 이런 말로 끝나면 품목이 아니라 장소나 기계 이야기
const NOT_GOODS = /(머신|메이커|기계|기기|케이스|거치대|냉장고|세척기|자판기|가게|맛집|집|점|숍|샵|카페|식당|호텔|공장|투어|박물관|축제|체험|학원|자격증|회사|주식|쿠폰|배달|만들기|레시피|뜻|영어로|일본어로)$/;
const TAIL_OK = /^(류|들|종류|세트|용품|제품|브랜드|거|것)$/;
const PARTICLE = /(으로|에서|이랑|하고|은|는|을|를|이|가|도|로|랑|요)$/;

// ---- 글자 다루기 ----
const clean = s => s.normalize('NFKC').toLowerCase().normalize('NFC');
const compact = s => clean(s).replace(/[^\p{L}\p{N}]+/gu, '');
const words = s => clean(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const len = s => [...s].length;

const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
const JUNG = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
const JONG = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
function jamo(s) {
  const out = [];
  for (const ch of s) {
    const c = ch.codePointAt(0) - 0xac00;
    if (c < 0 || c > 11171) { out.push(ch); continue; }
    out.push(CHO[Math.floor(c / 588)], JUNG[Math.floor((c % 588) / 28)]);
    if (c % 28) out.push(JONG[c % 28]);
  }
  return out;
}
// 소리가 비슷하거나 자주 바꿔 쓰는 자모는 반만 틀린 것으로 친다
const CLOSE = new Set();
for (const g of ['ㅐㅔㅖㅒ', 'ㅅㅆ', 'ㅈㅉ', 'ㄱㄲ', 'ㄷㄸ', 'ㅂㅃ', 'ㅏㅑ', 'ㅓㅕ', 'ㅗㅛ', 'ㅜㅠ', 'ㅡㅜ', 'ㅗㅜ', 'ㅙㅚㅞ', 'ㅟㅣ', 'ㅢㅣ', 'ㅢㅡ']) {
  for (const a of g) for (const b of g) if (a !== b) CLOSE.add(a + b);
}
function distance(a, b, limit) {
  if (Math.abs(a.length - b.length) > limit) return Infinity;
  let prev2 = null, prev = b.map((_, j) => j + 1); prev.unshift(0);
  for (let i = 1; i <= a.length; i++) {
    const row = [i]; let best = i;
    for (let j = 1; j <= b.length; j++) {
      const x = a[i - 1], y = b[j - 1];
      let v = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (x === y ? 0 : CLOSE.has(x + y) ? 0.5 : 1));
      if (prev2 && i > 1 && j > 1 && x === b[j - 2] && a[i - 2] === y) v = Math.min(v, prev2[j - 2] + 1);
      row[j] = v; if (v < best) best = v;
    }
    if (best > limit) return Infinity;
    prev2 = prev; prev = row;
  }
  return prev[b.length];
}
// 두 글자 말은 비슷한 소리만, 길수록 조금 더 봐준다
const allowance = n => (n < 2 ? 0 : n === 2 ? 0.5 : n === 3 ? 1 : n === 4 ? 1.5 : 2);

// ---- 막는 말 ----
const DRUG_TYPO = DRUG_ANYWHERE.filter(t => len(t) >= 3).map(t => ({ n: len(t), j: jamo(t) }));
const HEALTH_TYPO = HEALTH_ANYWHERE.filter(t => len(t) >= 3).map(t => ({ n: len(t), j: jamo(t) }));
const nearAny = (w, list) => {
  const n = len(w); if (n < 3 || n > MAX_FUZZY) return false; const j = jamo(w);
  return list.some(t => t.n === n && distance(j, t.j, 1) <= 1);
};
function blockedKind(raw, whole, tokens, isTerm) {
  if (DRUG_FOREIGN.test(raw)) return 'drug';
  const list = [...tokens, whole];
  for (const t of list) {
    if (DRUG_ANYWHERE.some(d => t.includes(d))) return 'drug';
    if (DRUG_WORD.includes(t) || DRUG_WORD.includes(t.replace(PARTICLE, ''))) return 'drug';
    if (DRUG_STEM.test(t)) return 'drug';
    if (len(t) >= 2 && t.endsWith('약') && !NOT_DRUG.test(t)) return 'drug';
    if (DRUG_ENDING.some(d => t.endsWith(d)) && !NOT_PATCH.test(t)) return 'drug';
  }
  if (HEALTH_FOREIGN.test(raw) || list.some(t => HEALTH_ANYWHERE.some(d => t.includes(d)))) return 'health';
  const unknown = list.filter(t => !isTerm(t)); // 아는 품목 말(오로나민 등)은 약 오타로 보지 않는다
  if (unknown.some(t => nearAny(t, DRUG_TYPO))) return 'drug';
  if (unknown.some(t => nearAny(t, HEALTH_TYPO))) return 'health';
  return null;
}

export function buildIndex(items, aliases) {
  const table = aliases || {};
  return (items || []).map(({ slug, name }) => ({ slug, name, aliases: Array.isArray(table[slug]) ? [...table[slug]] : [] }));
}

export function createSearch(index) {
  const names = new Map(), order = new Map(), terms = new Map(); // terms: 말 -> { n, j, slugs }
  const add = (word, slug) => {
    const t = compact(String(word ?? '')); if (!t) return;
    if (!terms.has(t)) terms.set(t, { t, n: len(t), j: jamo(t), slugs: new Set() });
    terms.get(t).slugs.add(slug);
  };
  for (const [i, it] of (index || []).entries()) {
    names.set(it.slug, it.name); order.set(it.slug, i);
    add(it.name, it.slug);
    for (const part of String(it.name).split(/[·,/]/)) add(part, it.slug); // "크림·로션"은 "크림"과 "로션"으로도 찾는다
    for (const a of it.aliases || []) add(a, it.slug);
  }
  const all = [...terms.values()];
  const none = () => ({ status: 'none', matches: [], message: null });

  // 말 하나를 네 단계로 견준다. 반환: { score, slugs, how, rest }
  function lookup(q) {
    const n = len(q); if (!n) return null;
    if (terms.has(q)) return { score: 100, slugs: [...terms.get(q).slugs], how: 'exact', rest: '' };
    if (n < 2) return null;
    const starts = all.filter(x => x.t.startsWith(q) && n / x.n >= 0.4);
    const ends = all.filter(x => x.n > n && x.t.endsWith(q) && n / x.n >= 0.4); // "오일"은 클렌징오일, 바디오일, 헤어오일
    if (starts.length) {
      const near = n >= 4 && starts.some(x => n / x.n >= 0.7);
      return { score: near ? 85 : 75, slugs: [...new Set([...uniq(ends), ...uniq(starts)])], how: near ? 'prefix' : 'part', rest: '' };
    }
    const typo = fuzzy(q, n);
    if (typo && n >= 3 && typo.d <= 0.5) return typo;
    // 우리말은 뒤에 오는 말이 진짜 물건이다: "녹차아이스크림"은 아이스크림, "노트북"은 노트가 아니다
    let tail = null;
    for (const x of all) if (x.n >= 2 && x.n < n && q.endsWith(x.t) && (!tail || x.n > tail.n)) tail = x;
    if (tail) return { score: 70, slugs: [...tail.slugs], how: 'tail', rest: q.slice(0, -tail.t.length) };
    let head = null;
    for (const x of all) if (x.n >= 2 && x.n < n && q.startsWith(x.t) && TAIL_OK.test(q.slice(x.t.length)) && (!head || x.n > head.n)) head = x;
    if (head) return { score: 90, slugs: [...head.slugs], how: 'prefix', rest: '' };
    if (ends.length && !(typo && typo.d <= 0.5)) return { score: 60, slugs: uniq(ends), how: 'part', rest: '' };
    return typo;
  }
  function uniq(list) {
    return [...new Set([...list].sort((a, b) => a.n - b.n).flatMap(x => [...x.slugs]))];
  }
  function fuzzy(q, n) {
    if (n < 2 || n > MAX_FUZZY || !/[가-힣]/.test(q)) return null;
    const j = jamo(q); let best = Infinity, hit = [];
    for (const x of all) {
      if (x.n < 2 || Math.abs(x.n - n) > 1) continue;
      const limit = Math.min(allowance(n), allowance(x.n));
      const d = distance(j, x.j, limit); if (d > limit) continue;
      if (d < best) { best = d; hit = [x]; } else if (d === best) hit.push(x);
    }
    if (!hit.length) return null;
    return { score: Math.round(55 - best * 10), slugs: uniq(hit), how: n >= 3 && best <= 1 ? 'typo' : 'part', rest: '', d: best };
  }

  return function search(input) {
    const raw = String(input ?? '').slice(0, MAX_INPUT);
    const whole = compact(raw); if (!whole) return none();
    let content = null;
    const condition = words(raw).map((w) => w.match(CONDITION)?.[1] ?? w.match(CONDITION_HEAD)?.[1]).find(Boolean) ?? null;
    const answer = (slugs, score, sure) => {
      const list = [...slugs]; if (!list.length) return none();
      const found = sure && list.length === 1;
      if (!found && score >= 100) list.sort((a, b) => order.get(a) - order.get(b));
      if (condition) return { status: 'maybe', condition, matches: list.slice(0, MAX_MAYBE).map((slug) => ({ slug, name: names.get(slug), score })), message: null };
      return { status: found ? 'found' : 'maybe', matches: list.slice(0, found ? 1 : MAX_MAYBE).map(slug => ({ slug, name: names.get(slug), score })), message: null };
    };
    // 1. 통째로 같은 말이면 끝
    if (terms.has(whole)) return answer(terms.get(whole).slugs, 100, true);

    // 2. 조사와 군말을 걷어낸다
    const tokens = words(raw);
    const known = t => terms.has(t) || SAFE.has(t);
    const strip = t => { if (known(t) || FILLER.has(t)) return t; const s = t.replace(PARTICLE, ''); return s !== t && (known(s) || FILLER.has(s)) ? s : t; };
    content = tokens.map(strip).filter(t => !FILLER.has(t) && !/^(추천|알려|찾아|사고싶)/.test(t))
      .map(t => { const s = t.replace(/(추천|추천해줘|추천좀)$/, ''); return s || t; });
    const last = content.at(-1);

    // 3. 약과 건강식품
    const kind = blockedKind(raw, whole, tokens, t => terms.has(t));
    if (kind === 'drug') return { status: 'blocked', matches: [], message: DRUG_MESSAGE };
    if (kind === 'health') {
      const hit = last && lookup(last);
      const topical = hit && ['exact', 'tail', 'prefix'].includes(hit.how) && hit.slugs.every(s => TOPICAL.has(s));
      if (!topical) return { status: 'blocked', matches: [], message: HEALTH_MESSAGE };
    }
    if (!content.length) return none();

    // 4. 다른 물건 이야기
    const joined = content.join('');
    if (terms.has(joined)) return answer(terms.get(joined).slugs, 100, true);
    if (FALSE_FRIEND.has(joined) || OTHER_WORLD.test(joined) || NOT_GOODS.test(joined)) return none();

    // 5. 붙여 쓴 전체, 마지막 낱말, 그 앞 낱말 순서로 견준다
    const safeRest = list => list.every(t => SAFE.has(t) || kind === 'health' || /(한|은|는|있는|없는|맛)$/.test(t) && len(t) >= 2);
    const sureOf = (hit, before) => (['exact', 'prefix', 'typo'].includes(hit.how) || (hit.how === 'tail' && safeRest([hit.rest]))) && safeRest(before);
    const a = lookup(joined);
    if (a && a.how !== 'tail') return answer(a.slugs, a.score, sureOf(a, []));
    const b = content.length > 1 ? lookup(last) : null;
    if (b && ['exact', 'tail', 'prefix', 'typo'].includes(b.how)) {
      const sure = sureOf(b, content.slice(0, -1));
      return answer(b.slugs, sure ? Math.min(b.score, 95) : Math.min(b.score, 65), sure);
    }
    if (a) return answer(a.slugs, a.score, sureOf(a, []));
    for (let i = content.length - 2; i >= 0; i--) { // "세안제 순한 거"처럼 품목이 앞에 온 말
      if (!terms.has(content[i])) continue;
      const after = content.slice(i + 1), sure = after.every(t => SAFE.has(t) || /^(거|것|걸|걸로|거로)$|.(거|것|걸|걸로|거로|한|은|로)$/.test(t));
      return answer(terms.get(content[i]).slugs, sure ? 90 : 50, sure);
    }
    return none();
  };
}

/** 제품 이름으로 찾는다. products: [{ ko, local, href, item }]. 한국어와 현지어 이름 어느 쪽이든 두 글자 이상 이어서 맞으면 된다. */
export function findProducts(products, input, limit = 5) {
  const q = compact(String(input ?? '').slice(0, MAX_INPUT));
  if (len(q) < 2) return [];
  return products
    .map((p) => { const at = [p.ko, p.local].map((s) => compact(s || '').indexOf(q)).filter((n) => n >= 0); return { p, at: at.length ? Math.min(...at) : -1 }; })
    .filter((x) => x.at >= 0)
    .sort((a, b) => (a.p.far ?? 0) - (b.p.far ?? 0) || a.at - b.at)
    .slice(0, limit)
    .map((x) => x.p);
}
