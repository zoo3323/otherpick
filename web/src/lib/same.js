// 같은 AI에 똑같은 질문을 언어만 바꿔 물은 결과(src/data/same.json)를 화면이 쓰는 모양으로 바꾼다.
import data from '../data/same.json';
import origin from '../../content/origin.json';
import { genrank } from './genrank.js';
import { t } from './copy.js';
import shorts from '../../content/ask-names.json';
export const TONGUES = [{ id: 'ko', lang: 'ko', tongue: '한국어', country: '한국', code: 'KR', tail: '-ko' }, { id: 'jp', lang: 'ja', tongue: '일본어', country: '일본', code: 'JP', tail: '-ja' }, { id: 'us', lang: 'en', tongue: '영어', country: '미국', code: 'US', tail: '' }];
export const { week, asked, repeat } = data;
export const questions = data.questions.map((q) => ({
  ...q, short: shorts[q.slug] ?? q.texts[0], from: TONGUES.map((l) => genrank(l.lang, 'q', q.slug + l.tail)),
  rows: q.rows.map((r) => ({ ...r, cells: r.cells.map((c, n) => ({ ...c, home: c.from === TONGUES[n].code, place: !c.from ? null : origin.now[c.brand] ? t('origin.now', { country: origin.names[c.from], now: origin.now[c.brand] }) : t('origin.brand', { country: origin.names[c.from] }) })) })),
}));
const rows = questions.flatMap((q) => q.rows);
export const total = rows.length;
/** 맨 먼저 추천한 브랜드가 세 언어에서 [모두 같음, 둘만 같음, 모두 다름] */
export const split = [1, 2, 3].map((k) => rows.filter((r) => r.kinds === k).length);
/** AI마다, 물은 언어를 쓰는 나라의 브랜드를 맨 먼저 추천한 횟수. of 는 브랜드 나라를 아는 답의 수. */
export const ais = data.ais.map((ai) => { const mine = rows.filter((r) => r.ai === ai); return { ai, of: TONGUES.map((_, n) => mine.filter((r) => r.cells[n].from).length), home: TONGUES.map((_, n) => mine.filter((r) => r.cells[n].home).length) }; });
/** 언어마다 [그 나라 브랜드를 맨 먼저 추천한 횟수, 브랜드 나라를 아는 답의 수] */
export const homes = TONGUES.map((_, n) => ['home', 'of'].map((k) => ais.reduce((sum, a) => sum + a[k][n], 0)));
/** 맨 처음 보여줄 질문. 세 언어가 저마다 그 나라 브랜드를 고른 AI가 가장 많은 것 */
export const best = questions.toSorted((a, b) => b.rows.filter((r) => r.kinds === 3 && r.cells.every((c) => c.home)).length - a.rows.filter((r) => r.kinds === 3 && r.cells.every((c) => c.home)).length)[0];
