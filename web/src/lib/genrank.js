// 화면에 보여주는 데이터가 나온 GenRank.com 페이지 주소를 만든다.
// c: 품목 순위, e: 제품이나 브랜드, q: 질문과 AI 답 원문
const SITE = { ko: 'ko-kr', ja: 'ja-jp', en: 'en-us' };
export const genrank = (lang, type, id) => `https://www.genrank.com/${SITE[lang]}/${type}/${encodeURIComponent(id)}`;
/** 2026-11-29 → 2026년 11월 29일. year 를 끄면 11월 29일. */
export const day = (iso, year = true) => { const [y, m, d] = iso.split('-').map(Number); return `${year ? `${y}년 ` : ''}${m}월 ${d}일`; };
