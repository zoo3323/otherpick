// AI 답 원문에서 세어 본 것을 다시 확인한다. README 의 "데이터에서 찾은 것"과 /about/ 의 숫자가 여기서 나온다.
//   1. 일본어 답 가운데 포장 색, 매장 안 자리를 알려준 답은 몇 편인가 (data/raw 가 있을 때만)
//   2. 한국어로 물은 1~3위가 현지어 1~3위에도 있는가 (저장소만 받아도 된다)
//   3. 현지어 1~3위에 든 한국 제품이 같은 주 한국어 1~3위에도 있는가 (저장소만 받아도 된다)
// 사용: node scripts/count-answers.mjs
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
const json = (f) => JSON.parse(fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const COLOR = '(赤|青|緑|黄|白|黒|金|銀|ピンク|オレンジ|紫|水色|茶|透明|ゴールド|シルバー|ブルー|レッド|グリーン|イエロー)', PACK = '(缶|箱|袋|瓶|ボトル|パッケージ|容器|チューブ|ラベル|パック|パウチ|フタ|キャップ|ワックス|封蝋|ロゴ)';
// 후보를 넓게 뽑는 말. 제품 이름(黒ラベル)이나 맛(ブラック)도 걸려서, 문장을 읽고 맞는 것만 content/jp/answer-facts.json 에 적었다.
export const WIDE = { color: new RegExp(`${COLOR}[^。\\n]{0,8}${PACK}`), place: /売り場|売場|コーナー|レジ横|レジ前|陳列|棚の(上|下|中)段/ };

/** 한국어 1~3위가 현지어 1~3위에 있는지. 짝은 따로 적어 둔 표(ko-match, ko-known)에서 찾는다. */
export function overlap(country) {
  const site = json(`src/data/${country}.json`), first = json(`content/${country}/ko-match.json`), rest = json('content/ko-known.json')[country] ?? {};
  const out = { asked: 0, near: 0, same: [], items: 0, none: 0 };
  for (const i of site.items) {
    let near = 0;
    (i.koLeaders ?? []).forEach((ko, n) => {
      const pair = n === 0 ? first[i.slug] : rest[i.slug]?.find((x) => x.ko === ko), twin = pair?.ko === ko && i.products.find((p) => p.local === pair.local);
      out.asked++;
      if (twin?.rank) { near++; if (pair.same === '제품') out.same.push(`${i.name}: ${ko}`); }
    });
    out.near += near;
    if (i.koLeaders?.length) { out.items++; if (!near) out.none++; }
  }
  return out;
}

/** 현지어 1~3위에 든 한국 제품. away 는 같은 주 한국어 1~3위에 그 브랜드가 없는 것. 브랜드는 한국어 이름의 첫 낱말로 본다. */
export function koreanAbroad() {
  return ['jp', 'us'].flatMap((country) => json(`src/data/${country}.json`).items.flatMap((i) => i.products.filter((p) => p.kr && p.rank).map((p) => ({ country, item: i.name, rank: p.rank, ko: p.ko, away: i.koLeaders?.length > 0 && !i.koLeaders.some((k) => k.includes(p.ko.split(' ')[0])) }))));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  for (const [id, tongue] of [['jp', '일본어'], ['us', '영어']]) {
    const o = overlap(id);
    console.log(`한국어 1~3위 ${o.asked}개 중 ${tongue} 1~3위에도 있는 것 ${o.near}개, 제품까지 같은 것 ${o.same.length}개 (${o.same.join(', ')}). 품목 ${o.items}개 중 ${o.none}개는 하나도 안 겹침`);
  }
  const kr = koreanAbroad();
  console.log(`현지어 1~3위에 든 한국 제품 ${kr.length}개 중 같은 주 한국어 1~3위에 그 브랜드가 없는 것 ${kr.filter((k) => k.away).length}개: ${kr.map((k) => `${k.ko}(${k.country} ${k.item} ${k.rank}위, 한국어 1~3위에 ${k.away ? '없음' : '있음'})`).join(', ')}`);
  const facts = json('content/jp/answer-facts.json');
  if (!fs.existsSync(new URL('../../data/raw/ja/', import.meta.url))) { console.log('data/raw 가 없어 답 원문은 세지 않음. 세어 둔 값은 content/jp/answer-facts.json'); process.exit(); }
  const { pickLatest, readInputs, validResponses } = await import('./build-data.mjs');
  const rows = pickLatest(readInputs('jp').results), answers = rows.flatMap((r) => validResponses(r).map((a) => ({ q: r.question.slug, week: r.week_start, ai: a.model_id, text: (a.response_text ?? '').replace(/https?:\S+/g, '') })));
  const wrong = [];
  if (rows.length !== facts.questions || answers.length !== facts.answers || answers.some((a) => a.week !== facts.week)) wrong.push(`질문 ${rows.length}개, 답 ${answers.length}편`);
  for (const kind of ['color', 'place']) {
    for (const f of facts[kind]) if (!answers.some((a) => a.q === f.q && a.ai === f.ai && a.text.includes(f.words))) wrong.push(`${f.q} ${f.words}`);
    console.log(`${kind === 'color' ? '포장 색' : '매장 안 자리'}: 답 ${answers.length}편 중 후보 ${answers.filter((a) => WIDE[kind].test(a.text)).length}편, 읽고 확인한 답 ${facts[kind].length}편`);
  }
  if (wrong.length) { console.error('answer-facts.json 과 다름. 다시 읽고 고쳐야 함:\n' + wrong.join('\n')); process.exit(1); }
}
