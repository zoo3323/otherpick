import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createSearch, buildIndex, findProducts } from '../src/lib/search.js';

const read = p => JSON.parse(fs.readFileSync(new URL('../content/' + p, import.meta.url), 'utf8'));
const items = read('items.config.json').items;
const aliases = read('aliases.json');
const names = { ...read('jp/names.json'), ...read('us/names.json') };
const questions = { ...read('jp/questions.ko.json') };
const search = createSearch(buildIndex(items, aliases));
const slugs = r => r.matches.map(m => m.slug);

// 한 품목으로 바로 이어져야 하는 말
const FOUND = {
  '세안제': 'cleansing', '폼클렌징': 'cleansing', '클렌징 폼': 'cleansing', '클렌징오일': 'cleansing', '클렌징밤': 'cleansing',
  '토너': 'toner', '스킨': 'toner', '토너 패드': 'toner', '세럼': 'serum', '에센스': 'serum', '앰플': 'serum',
  '수분크림': 'moisturizer', '로션': 'moisturizer', '크림': 'moisturizer', '마스크팩': 'masks', '시트 마스크': 'masks', '팩': 'masks',
  '선크림': 'suncare', '썬크림': 'suncare', '자외선 차단제': 'suncare', '쿠션': 'base-makeup', '파운데이션': 'base-makeup',
  '립밤': 'lip', '립스틱': 'lip', '틴트': 'lip', '샴푸': 'haircare', '린스': 'haircare', '염색약': 'haircare', '헤어 오일': 'haircare',
  '핸드크림': 'bodycare', '바디워시': 'bodycare', '입욕제': 'bodycare', '데오드란트': 'bodycare', '치약': 'oral', '칫솔': 'oral', '가글': 'oral', '향수': 'fragrance',
  '과자': 'snacks', '감자칩': 'snacks', '초콜릿': 'chocolate', '젤리': 'chocolate', '사탕': 'chocolate', '아이스크림': 'icecream',
  '라면': 'instant', '컵라면': 'instant', '즉석밥': 'instant', '기념품': 'souvenirs', '간장': 'condiments', '소스': 'condiments',
  '시리얼': 'cereal', '그래놀라': 'cereal', '식빵': 'bread', '빵': 'bread', '우유': 'dairy', '두유': 'dairy', '요거트': 'dairy',
  '커피': 'coffee', '드립백': 'coffee', '녹차': 'tea', '차': 'tea', '콜라': 'softdrinks', '탄산수': 'softdrinks', '에너지 드링크': 'energy', '이온음료': 'energy',
  '생수': 'water', '물': 'water', '맥주': 'beer', '츄하이': 'chuhai', '호로요이': 'chuhai', '사케': 'sake', '일본술': 'sake', '위스키': 'whisky', '양주': 'whisky',
  '세제': 'cleaning', '섬유유연제': 'cleaning', '휴지': 'paper', '키친타월': 'paper', '티슈': 'paper', '식칼': 'cookware', '프라이팬': 'cookware',
  '그릇': 'tableware', '텀블러': 'tableware', '수건': 'towels', '이불': 'towels', '보관용기': 'storage', '지퍼백': 'storage',
  '생리대': 'feminine', '탐폰': 'feminine', '기저귀': 'diapers', '물티슈': 'diapers', '이유식': 'babyfood',
  '볼펜': 'pens', '만년필': 'pens', '노트': 'notebooks', '다이어리': 'notebooks', '물감': 'art', '색연필': 'art', '크레파스': 'art', '파스텔': 'art',
  '보드게임': 'boardgames', '퍼즐': 'boardgames', '장난감': 'toys', '레고': 'toys', '피규어': 'figures', '프라모델': 'figures',
};
// 문장이나 꾸밈말이 붙은 말
const SENTENCE = {
  '세안제 추천해 줘': 'cleansing', '일본에서 유명한 세안제 추천해줘': 'cleansing', '샴푸 뭐가 좋아?': 'haircare', '선크림을 사고 싶어': 'suncare', '편의점 맥주 추천': 'beer',
  '순한 세안제': 'cleansing', '녹차아이스크림': 'icecream', '녹차 아이스크림': 'icecream', '초코 우유': 'dairy',
  '비타민C 세럼': 'serum', '콜라겐 팩': 'masks', '세안제 순한 거': 'cleansing', '오로나민C 추천해 줘': 'energy', '오로나민 추천해 줘': 'energy',
};
// 여러 품목에 걸치는 말: 적은 품목이 전부 보여야 한다
const MAYBE = {
  '하이볼': ['chuhai', 'whisky'], '술': ['beer', 'chuhai', 'sake', 'whisky'], '카레': ['instant', 'condiments'], '커피우유': ['dairy', 'coffee'],
  '문구': ['pens', 'notebooks'], '오일': ['cleansing', 'haircare', 'bodycare'], '가챠': ['toys', 'figures'], '카스테라': ['bread', 'souvenirs'], '톤업크림': ['suncare', 'base-makeup'], '마스크': ['masks'],
};
const NONE = ['운동화', '노트북', '신발', '카메라', '여행자보험', '가방', '우산', '이어폰', '보조배터리', '유심', '교통카드', '호텔', '비행기표', '커피머신', '커피숍', '맥주집', '빵집',
  '아이패드', '마우스', '키보드', '안경', '손목시계', '양말', '티셔츠', '자전거', '자동차', '기차표', '핫팩', '파스타', '친구', '강아지 간식', '고양이 사료', '자동차 왁스', '구두약', '구두 크림', '면도 크림',
  '전자담배', '콘택트렌즈', '아이라이너', '식기세척기', '로봇청소기', '펜션', '소주', '분유', '화상회의', '데이터베이스'];
const DRUG = ['감기약', '진통제', '두통약', '소화제', '안약', '파스', '연고', '수면제', '동전파스', '위장약', '멀미약', '이브', '카베진', '감기약 추천해 줘', '아기 감기약', '두통이 심해', '생리통', '상처 연고', '약', '頭痛薬', '目薬', 'painkiller'];
const HEALTH = ['영양제', '비타민', '비타민 c', '유산균', '콜라겐', '오메가3', '홍삼', '비타민 젤리', '프로틴', 'サプリ', 'vitamin'];
const TYPO = {
  '클린징': 'cleansing', '크렌징폼': 'cleansing', '폼클랜징': 'cleansing', '샴프': 'haircare', '선크링': 'suncare', '컵나면': 'instant', '초코랫': 'chocolate', '아이스크립': 'icecream',
  '기져귀': 'diapers', '맥쥬': 'beer', '핸드크린': 'bodycare', '보드개임': 'boardgames', '피규아': 'figures', '애센스': 'serum', '다이어뤼': 'notebooks', '생리데': 'feminine', '섬유유연재': 'cleaning', '휴쥐': 'paper', '칫쏠': 'oral',
};

test('시험 개수', () => {
  assert.ok(Object.keys(FOUND).length >= 60); assert.ok(NONE.length >= 20); assert.ok(DRUG.length + HEALTH.length >= 10); assert.ok(Object.keys(TYPO).length >= 10);
});
for (const [q, slug] of Object.entries({ ...FOUND, ...SENTENCE })) test(`찾음: ${q}`, () => {
  const r = search(q); assert.equal(r.status, 'found', JSON.stringify(r)); assert.deepEqual(slugs(r), [slug]); assert.equal(r.message, null);
});
for (const [q, want] of Object.entries(MAYBE)) test(`둘 이상이거나 애매함: ${q}`, () => {
  const r = search(q); assert.equal(r.status, 'maybe', JSON.stringify(r)); for (const s of want) assert.ok(slugs(r).includes(s), `${s} 없음: ${slugs(r)}`);
});
for (const q of NONE) test(`없음: ${q}`, () => assert.deepEqual(search(q), { status: 'none', matches: [], message: null }));
for (const q of DRUG) test(`약: ${q}`, () => { const r = search(q); assert.equal(r.status, 'blocked', JSON.stringify(r)); assert.deepEqual(r.matches, []); assert.match(r.message, /^약은 .*약사/); });
for (const q of HEALTH) test(`건강식품: ${q}`, () => { const r = search(q); assert.equal(r.status, 'blocked', JSON.stringify(r)); assert.deepEqual(r.matches, []); assert.match(r.message, /건강식품/); });
for (const q of ['감기악', '진통재', '소화재', '영양재']) test(`약 오타도 막음: ${q}`, () => assert.equal(search(q).status, 'blocked'));
for (const [q, slug] of Object.entries(TYPO)) test(`오타: ${q}`, () => { const r = search(q); assert.ok(['found', 'maybe'].includes(r.status), JSON.stringify(r)); assert.equal(slugs(r)[0], slug); });

test('이상한 입력에도 멈추지 않는다', () => {
  for (const q of ['', '   ', '\n\t', '!!!', '···', '😀', 'ㅋㅋㅋ', 'ㅅㅋㄹ', 'a', '1', '<script>alert(1)</script>', "' or 1=1 --", '.*+?^${}()|[]\\', '\u0000', '\ud800', '가'.repeat(5000), 'x'.repeat(100000), null, undefined, 0, {}, []]) {
    const r = search(q); assert.equal(r.status, 'none', String(q).slice(0, 30)); assert.deepEqual(r.matches, []);
  }
  const long = '세안제 ' + '아무말 '.repeat(20000), t = performance.now(); search(long); assert.ok(performance.now() - t < 200);
  for (const q of ['シャンプー', '日本酒', 'shampoo', 'クレンジング']) assert.ok(['none', 'found', 'maybe'].includes(search(q).status));
});
test('띄어쓰기, 대소문자, 자모가 풀린 글자도 같은 결과', () => {
  for (const q of [' 클렌징 오일 ', '클 렌 징 오 일', '클렌징오일!!', '클렌징오일'.normalize('NFD')]) assert.deepEqual(slugs(search(q)), ['cleansing'], q);
  assert.deepEqual(slugs(search('BB크림')), slugs(search('bb 크림')));
});
test('품목 이름과 비슷한 말은 전부 자기 품목으로 이어진다', () => {
  for (const it of items) for (const a of [it.name, ...aliases[it.slug]]) assert.ok(slugs(search(a)).includes(it.slug), `${a} → ${it.slug}`);
});
test('점수 순서: 같은 말 > 앞부분 > 포함 > 오타', () => {
  const s = q => search(q).matches[0].score;
  assert.ok(s('클렌징오일') > s('클렌징오')); assert.ok(s('클렌징오') > s('수박아이스크림')); assert.ok(s('수박아이스크림') > s('아이스크립'));
});
test('빈 목록으로도 만들 수 있다', () => {
  for (const s of [createSearch([]), createSearch(undefined), createSearch(buildIndex([], {}))]) assert.equal(s('맥주').status, 'none');
  assert.deepEqual(buildIndex([{ slug: 'beer', name: '맥주', products: [] }]), [{ slug: 'beer', name: '맥주', aliases: [] }]);
});
test('비슷한 말 파일: 45개 품목, 8~20개, 겹침 없음', () => {
  assert.equal(items.length, 45); assert.deepEqual(Object.keys(aliases).sort(), items.map(i => i.slug).sort());
  for (const [k, v] of Object.entries(aliases)) { assert.ok(v.length >= 8 && v.length <= 20, `${k} ${v.length}`); assert.equal(new Set(v).size, v.length, k); }
});
test('이름표와 번역 형식', () => {
  for (const [ja, n] of Object.entries(names)) {
    assert.ok(n.ko && typeof n.ko === 'string', ja); assert.ok(['product', 'brand'].includes(n.kind), ja); assert.equal(typeof n.drop, 'boolean', ja);
    assert.ok(n.what === null || (typeof n.what === 'string' && n.what.length <= 24), ja); if (n.drop) assert.ok(n.why, ja);
    assert.doesNotMatch(n.ko, /[ぁ-んァ-ヶ一-龯]/, ja); assert.doesNotMatch(JSON.stringify(n), /[—–]|\p{Extended_Pictographic}/u, ja);
    assert.doesNotMatch(n.what || '', /효과|효능|개선|치료|회복|최고|1위|[0-9]+엔/, ja);
  }
  for (const [k, v] of Object.entries(questions)) assert.ok(k && v && /(줘|\?)$/.test(v), k);
});

// 조건을 확인할 수 없으면 품목은 찾아 주되 확실하다고 하지 않는다(확실하면 엔터로 바로 넘어간다).
for (const [q, condition, slug] of [['무알코올 맥주', '무알코올', 'beer'], ['디카페인 커피', '디카페인', 'coffee'], ['무향 핸드크림', '무향', 'bodycare'], ['아기 샴푸', '아기', 'haircare'], ['약산성 클렌징폼', '약산성', 'cleansing']]) {
  test(`조건은 확인하지 못한다: ${q}`, () => {
    const r = search(q);
    assert.equal(r.status, 'maybe');
    assert.equal(r.condition, condition);
    assert.ok(r.matches.some((m) => m.slug === slug), JSON.stringify(r.matches));
  });
}
test('제품 이름으로 찾기', () => {
  const goods = [{ ko: '큐렐 촉촉 보습 거품 세안제', local: 'キュレル 潤浸保湿 泡洗顔料' }, { ko: '세라비 하이드레이팅 클렌저', local: 'CeraVe Hydrating Cleanser' }];
  assert.deepEqual(findProducts(goods, '큐렐'), [goods[0]]);
  assert.deepEqual(findProducts(goods, 'cerave'), [goods[1]]);
  assert.deepEqual(findProducts(goods, 'キュレル'), [goods[0]]);
  assert.deepEqual(findProducts(goods, '큐'), []);
  assert.deepEqual(findProducts(goods, '없는 이름'), []);
});
