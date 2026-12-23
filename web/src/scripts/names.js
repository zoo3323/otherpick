import { layoutName } from '../lib/name.js';
/** 상품 이름을 낱말마다 묶어 만든 요소들. LocalName.astro 와 같은 모양이다. */
export const nameNodes = (name, lang) => layoutName(name, lang).parts.flatMap((p, i) => {
  const word = Object.assign(document.createElement('span'), { className: 't' });
  p.forEach((s, j) => { if (j) word.append(document.createElement('wbr')); word.append(s); });
  return i ? [' ', word] : [word];
});
