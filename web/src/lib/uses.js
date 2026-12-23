// 한 품목 안에서도 쓰임이 다른 제품이 있다(주방세제와 빨래 세제). 쓰임이 같은 것끼리만 대신 보여준다.
import uses from '../../content/uses.json' with { type: 'json' };
/** 제품의 쓰임. 나눌 필요가 없는 품목은 '', 쓰임을 모르는 이름은 null. ko 는 화면에 나오는 한국어 이름. */
export function useOf(slug, ko) {
  const groups = uses[slug];
  return groups ? Object.keys(groups).find((name) => groups[name].includes(ko)) ?? null : '';
}
export const sameUse = (a, b) => a !== null && a === b;
/** 세 언어 1위의 쓰임이 서로 다르면 그 까닭을 한 문장으로, 같거나 견줄 수 없으면 null. tops: [[언어, 한국어 이름]] */
export function mixedText(slug, tops) {
  const by = new Map();
  for (const [tongue, ko] of tops) { const use = useOf(slug, ko); if (use) by.set(use, [...(by.get(use) ?? []), tongue]); }
  if (by.size < 2) return null;
  const text = [...by].map(([use, tongues]) => `${tongues.join('와 ')}는 ${use}`).join(', '), code = text.charCodeAt(text.length - 1) - 0xac00;
  return `${text}${code >= 0 && code % 28 ? '이에요' : '예요'}.`;
}
