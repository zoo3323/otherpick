// 진열대 사진 조각에서 제품 이름을 읽는다. 아래 영어 문장은 functions/api/shelf.js 가 사진과 함께 Gemma 4(Cloudflare Workers AI)에 보내는 질문이다. 추천 목록은 모델에 주지 않는다.
// 목록을 주면 사진에 없는 제품을 있다고 답하는 일이 있어서, 먼저 보이는 대로 읽게 하고 나중에 맞춘다.
export const MODEL = '@cf/google/gemma-4-26b-a4b-it';
const SHOP = { jp: 'a Japanese', us: 'an American' };
// 같은 제품을 줄줄이 적다가 다른 제품을 빠뜨리지 않게, 이름을 열쇠로 쓰는 JSON 하나로 받는다.
export const prompt = (country) => `Part of a shelf in ${SHOP[country]} shop. Read the names of the products.
The same package is repeated many times. Name every DIFFERENT product once, shelf by shelf from top to bottom.
Output only one JSON object. Key: "brand + product name + variant" copied exactly as printed on the package, including the small maker or brand name (flavour, number, letter are variants). Value: the box of one package, [ymin,xmin,ymax,xmax], scaled 0-1000. Never use the same key twice. At most 14 keys.
The maker logo alone is not enough: add the product name printed under or above it, even if it is small.${country === 'jp' ? ' Write Japanese words in Japanese characters exactly as printed. Never romanize or translate them.' : ''}
Use the price tag if the package is unclear. Skip blurred or cut off names. Do not guess. Ignore prices, sizes, slogans and discount signs.`;

// 찾은 제품을 크게 잘라 한 번 더 읽는 질문. 첫 읽기에서 사진에 없는 이름을 지어낸 적이 있어서, 두 번 다 같은 제품으로 읽혀야 믿는다.
export const closePrompt = `Close-up of one product on a shop shelf. Copy the letters printed on the package in the centre, exactly as you see them: brand, product name, variant. Do not add anything from memory. If you cannot read the name, answer NONE. Output one line only.`;
export const parseClose = (answer) => { const text = String(answer).replace(/\s+/g, ' ').replace(/^[\s"'`]+|[\s"'`]+$/g, '').slice(0, 120); return !text || /^NONE\b/i.test(text) ? '' : text; };

/** 모델 답에서 [{ text, box: [왼쪽, 위, 오른쪽, 아래] }] 를 꺼낸다. 상자는 0~1. 답이 중간에 끊겨도 읽은 데까지 쓴다. */
export function parseRead(answer) {
  const out = new Map();
  for (const [, raw, ...nums] of String(answer).matchAll(/("(?:[^"\\]|\\.)*")\s*[:,]\s*\[?\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/g)) {
    let text;
    try { text = JSON.parse(raw); } catch { continue; }
    text = text.replace(/\[?ymin.*$/i, '').replace(/\s*\[[^\]]*\]?\s*$/, '').replace(/\((small|large|top|bottom|left|right|unknown)?\s*\d*\)?\s*$/i, '').replace(/\(?\b(variant|unclear)\b\s*\d*\)?/gi, '').replace(/\s+/g, ' ').trim().slice(0, 80);
    const [y0, x0, y1, x1] = nums.map((n) => Math.min(1000, Math.max(0, Number(n))) / 1000);
    if (!text || out.has(text)) continue;
    out.set(text, { text, box: x1 > x0 && y1 > y0 ? [x0, y0, x1, y1] : null });
  }
  return [...out.values()].slice(0, 24);
}
export const answerText = (r) => { const t = r?.response ?? r?.choices?.[0]?.message?.content ?? ''; return typeof t === 'string' ? t : JSON.stringify(t); };
